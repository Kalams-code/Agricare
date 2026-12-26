const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const SETTINGS_TABLE = 'agricare_ai_settings';
const ACCESS_TABLE = 'agricare_ai_user_access';
const USAGE_TABLE = 'agricare_ai_daily_usage';
const MAX_BODY_BYTES = 32_000;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

function serviceHeaders(serviceKey: string) {
  return { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: { message: 'Method not allowed' } }, 405);

  const supabaseUrl = String(Deno.env.get('SUPABASE_URL') || '').replace(/\/+$/, '');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const authorization = request.headers.get('Authorization') || '';
  if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: { message: 'Admin AI controls are not configured on the server' } }, 503);
  if (!/^Bearer\s+\S+$/i.test(authorization)) return json({ error: { message: 'Sign in as an AgriCare admin' } }, 401);

  const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: authorization }
  });
  if (!userResponse.ok) return json({ error: { message: 'Your sign-in session is invalid or expired' } }, 401);

  const adminResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/is_agricare_admin`, {
    method: 'POST',
    headers: { apikey: anonKey, Authorization: authorization, 'Content-Type': 'application/json' },
    body: '{}'
  });
  if (!adminResponse.ok || await adminResponse.json() !== true) {
    return json({ error: { message: 'Only AgriCare admins can manage AI settings' } }, 403);
  }

  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return json({ error: { message: 'Request is too large' } }, 413);
    body = JSON.parse(raw);
  } catch {
    return json({ error: { message: 'Invalid request body' } }, 400);
  }

  const service = serviceHeaders(serviceKey);
  const readSettings = async () => {
    const response = await fetch(`${supabaseUrl}/rest/v1/${SETTINGS_TABLE}?id=eq.1&select=ai_enabled,gemini_api_key&limit=1`, { headers: service });
    if (!response.ok) throw new Error('AI settings table unavailable; run the latest Supabase schema first');
    const rows = await response.json();
    return rows[0] || { ai_enabled: false, gemini_api_key: null };
  };

  try {
    if (body.action === 'status') {
      const settings = await readSettings();
      return json({ ai_enabled: settings.ai_enabled === true, key_configured: Boolean(settings.gemini_api_key) });
    }

    if (body.action === 'configure') {
      const current = await readSettings();
      const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (typeof body.ai_enabled === 'boolean') update.ai_enabled = body.ai_enabled;
      if (typeof body.api_key === 'string' && body.api_key.trim()) {
        const apiKey = body.api_key.trim();
        if (apiKey.length < 20 || apiKey.length > 512 || /\s/.test(apiKey)) {
          return json({ error: { message: 'Enter a valid Gemini API key (20–512 characters, no spaces)' } }, 400);
        }
        update.gemini_api_key = apiKey;
      } else if (body.api_key !== undefined && body.api_key !== '') {
        return json({ error: { message: 'Invalid Gemini API key' } }, 400);
      }
      const nextAiEnabled = typeof update.ai_enabled === 'boolean' ? update.ai_enabled : current.ai_enabled === true;
      if (nextAiEnabled && !update.gemini_api_key && !current.gemini_api_key) {
        return json({ error: { message: 'Save the Gemini API key before enabling AI' } }, 400);
      }
      const response = await fetch(`${supabaseUrl}/rest/v1/${SETTINGS_TABLE}?id=eq.1`, {
        method: 'PATCH',
        headers: { ...service, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify(update)
      });
      if (!response.ok) return json({ error: { message: 'Could not save AI settings' } }, 503);
      return json({ ok: true, ai_enabled: typeof update.ai_enabled === 'boolean' ? update.ai_enabled : current.ai_enabled === true, key_configured: Boolean(update.gemini_api_key || current.gemini_api_key) });
    }

    if (body.action === 'users') {
      const page = Math.min(10_000, Math.max(1, Math.floor(Number(body.page) || 1)));
      const perPage = Math.min(100, Math.max(1, Math.floor(Number(body.per_page) || 50)));
      const response = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=${page}&per_page=${perPage}`, { headers: service });
      if (!response.ok) return json({ error: { message: 'Could not load user list' } }, 503);
      const result = await response.json();
      const users = Array.isArray(result.users) ? result.users : [];
      const ids = users.map((user: { id?: string }) => user.id).filter((id: unknown) => typeof id === 'string');
      if (!ids.length) return json({ users: [], page, per_page: perPage, has_more: false });
      const inFilter = `in.(${ids.join(',')})`;
      const [accessResponse, usageResponse] = await Promise.all([
        fetch(`${supabaseUrl}/rest/v1/${ACCESS_TABLE}?select=user_id,ai_allowed&user_id=${encodeURIComponent(inFilter)}&limit=100`, { headers: service }),
        fetch(`${supabaseUrl}/rest/v1/${USAGE_TABLE}?select=user_id,request_count&usage_date=eq.${new Date().toISOString().slice(0, 10)}&user_id=${encodeURIComponent(inFilter)}&limit=100`, { headers: service })
      ]);
      if (!accessResponse.ok || !usageResponse.ok) return json({ error: { message: 'Could not load AI access or usage records' } }, 503);
      const accessRows = await accessResponse.json();
      const usageRows = await usageResponse.json();
      const access = new Map(accessRows.map((row: { user_id: string; ai_allowed: boolean }) => [row.user_id, row.ai_allowed]));
      const usage = new Map(usageRows.map((row: { user_id: string; request_count: number }) => [row.user_id, row.request_count]));
      return json({
        users: users.map((user: { id: string; email?: string }) => ({
          id: user.id,
          email: user.email || '(email unavailable)',
          ai_allowed: access.get(user.id) !== false,
          requests_today: usage.get(user.id) || 0
        })),
        page,
        per_page: perPage,
        has_more: users.length === perPage
      });
    }

    if (body.action === 'set-user-access') {
      const userId = String(body.user_id || '');
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId) || typeof body.ai_allowed !== 'boolean') {
        return json({ error: { message: 'Invalid user or access setting' } }, 400);
      }
      const response = await fetch(`${supabaseUrl}/rest/v1/${ACCESS_TABLE}?on_conflict=user_id`, {
        method: 'POST',
        headers: { ...service, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ user_id: userId, ai_allowed: body.ai_allowed, updated_at: new Date().toISOString() })
      });
      if (!response.ok) return json({ error: { message: 'Could not update this user’s AI access' } }, 503);
      return json({ ok: true, user_id: userId, ai_allowed: body.ai_allowed });
    }

    return json({ error: { message: 'Unsupported admin action' } }, 400);
  } catch (error) {
    console.error('AgriCare admin AI operation failed:', error);
    return json({ error: { message: error instanceof Error ? error.message : 'Admin AI operation failed' } }, 503);
  }
});
