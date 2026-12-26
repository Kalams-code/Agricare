const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const ALLOWED_MODELS = new Set([
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash'
]);
const MAX_BODY_BYTES = 850_000;
const MAX_INPUT_TEXT = 20_000;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: { message: 'Method not allowed' } }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const authorization = request.headers.get('Authorization') || '';
  if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: { message: 'Shared AI service is not configured' } }, 503);
  if (!/^Bearer\s+\S+$/i.test(authorization)) return json({ error: { message: 'Sign in to use AgriCare AI' } }, 401);

  let body: { model?: unknown; request?: unknown };
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return json({ error: { message: 'AI request is too large' } }, 413);
    body = JSON.parse(raw);
  } catch {
    return json({ error: { message: 'Invalid request body' } }, 400);
  }

  const model = String(body.model || '');
  if (!ALLOWED_MODELS.has(model) || !body.request || typeof body.request !== 'object') {
    return json({ error: { message: 'Unsupported AI request' } }, 400);
  }
  const aiRequest = body.request as Record<string, unknown>;
  const serializedRequest = JSON.stringify(aiRequest);
  if (serializedRequest.length > MAX_BODY_BYTES) return json({ error: { message: 'AI request is too large' } }, 413);
  if (!Array.isArray(aiRequest.contents) || !aiRequest.contents.length) {
    return json({ error: { message: 'AI content is required' } }, 400);
  }
  let textCharacters = 0;
  let imageCharacters = 0;
  const inspectParts = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(inspectParts);
      return;
    }
    if (!value || typeof value !== 'object') return;
    const item = value as Record<string, unknown>;
    if (typeof item.text === 'string') textCharacters += item.text.length;
    if (item.inline_data && typeof item.inline_data === 'object') {
      const imageData = (item.inline_data as Record<string, unknown>).data;
      if (typeof imageData === 'string') imageCharacters += imageData.length;
    }
    Object.values(item).forEach(inspectParts);
  };
  inspectParts(aiRequest);
  if (textCharacters > MAX_INPUT_TEXT || imageCharacters > 760_000) {
    return json({ error: { message: 'AI text or image is too large' } }, 413);
  }

  const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: authorization }
  });
  if (!userResponse.ok) return json({ error: { message: 'Your sign-in session is invalid or expired' } }, 401);
  const user = await userResponse.json();

  const serverHeaders = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
  const [settingsResponse, accessResponse] = await Promise.all([
    fetch(`${supabaseUrl}/rest/v1/agricare_ai_settings?id=eq.1&select=gemini_api_key,ai_enabled&limit=1`, { headers: serverHeaders }),
    fetch(`${supabaseUrl}/rest/v1/agricare_ai_user_access?user_id=eq.${encodeURIComponent(user.id)}&select=ai_allowed&limit=1`, { headers: serverHeaders })
  ]);
  if (!settingsResponse.ok || !accessResponse.ok) return json({ error: { message: 'Shared AI service is not configured' } }, 503);
  const settingsRows = await settingsResponse.json();
  const accessRows = await accessResponse.json();
  const aiSettings = settingsRows[0];
  const geminiKey = aiSettings?.gemini_api_key;
  if (aiSettings?.ai_enabled !== true || !geminiKey) return json({ error: { message: 'AgriCare AI is currently unavailable' } }, 503);
  if (accessRows[0]?.ai_allowed === false) return json({ error: { message: 'AgriCare AI access is disabled for this account' } }, 403);

  const quotaResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/consume_agricare_ai_quota`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      Authorization: authorization,
      'Content-Type': 'application/json'
    },
    body: '{}'
  });
  if (!quotaResponse.ok) return json({ error: { message: 'AI usage limit could not be checked' } }, 503);
  if (await quotaResponse.json() !== true) return json({ error: { message: 'Daily AgriCare AI limit reached. Try again tomorrow.' } }, 429);

  const generationConfig = aiRequest.generationConfig && typeof aiRequest.generationConfig === 'object'
    ? aiRequest.generationConfig as Record<string, unknown>
    : {};
  const maxOutputTokens = Number(generationConfig.maxOutputTokens ?? 700);
  if (!Number.isFinite(maxOutputTokens) || maxOutputTokens < 1 || maxOutputTokens > 1200) {
    return json({ error: { message: 'Invalid output token limit' } }, 400);
  }
  aiRequest.generationConfig = { ...generationConfig, maxOutputTokens };

  const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(aiRequest)
  });
  const upstreamBody = await upstream.text();
  if (!upstream.ok) {
    let message = `AgriCare AI provider error (${upstream.status})`;
    try {
      const parsed = JSON.parse(upstreamBody);
      message = String(parsed.error?.message || message).slice(0, 240);
    } catch { /* Do not return an unparsed upstream response. */ }
    const status = [400, 404, 429].includes(upstream.status) ? upstream.status : 502;
    return json({ error: { message } }, status);
  }

  try {
    return json(JSON.parse(upstreamBody));
  } catch {
    return json({ error: { message: 'AI provider returned an invalid response' } }, 502);
  }
});
