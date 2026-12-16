param(
    [string]$BindHost = "127.0.0.1",
    [int]$Port = 0
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$VenvPython = Join-Path $RepoRoot ".venv\Scripts\python.exe"
$PythonExe = if (Test-Path $VenvPython) { $VenvPython } else { "python" }

function Test-PortAvailable([string]$Address, [int]$CheckPort) {
    $listener = $null
    try {
        $ip = [System.Net.IPAddress]::Parse($Address)
        $listener = [System.Net.Sockets.TcpListener]::new($ip, $CheckPort)
        $listener.Start()
        return $true
    } catch {
        return $false
    } finally {
        if ($listener) {
            $listener.Stop()
        }
    }
}

if ($Port -eq 0) {
    if ($env:PORT) {
        $Port = [int]$env:PORT
    } elseif (Test-PortAvailable $BindHost 8080) {
        $Port = 8080
    } else {
        $Port = 8081
        Write-Warning "Port 8080 is unavailable on $BindHost; using port $Port instead."
    }
}

$DotEnvPath = Join-Path $RepoRoot ".env"
$DotEnvHasGeminiKey = $false
if (Test-Path $DotEnvPath) {
    $DotEnvHasGeminiKey = [bool](Select-String -Path $DotEnvPath -Pattern '^\s*GEMINI_API_KEY\s*=\s*\S+' -Quiet)
}

if (-not $env:GEMINI_API_KEY -and -not $DotEnvHasGeminiKey) {
    Write-Warning "GEMINI_API_KEY is not set. Static pages will load, but /api/ai/* endpoints will return 503."
}

Write-Host "Starting AgriCare server at http://${BindHost}:${Port}/"
& $PythonExe -m uvicorn app:app --app-dir (Join-Path $RepoRoot "backend-python") --host $BindHost --port $Port
