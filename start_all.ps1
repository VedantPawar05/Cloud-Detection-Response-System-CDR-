# PowerShell launcher to start all CDR and Simulated Cloud services

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   Starting Cloud Detection & Response (CDR) System       " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Start Ollama
Write-Host "[1/5] Starting Ollama server..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$host.UI.RawUI.WindowTitle='Ollama Server'; ollama serve"

# 2. Start Simulated Cloud Backend (Port 9000)
Write-Host "[2/5] Starting Simulated Cloud Backend (Port 9000)..." -ForegroundColor Yellow
$SimCloudDir = Join-Path $Root "simulated-cloud\backend"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location -LiteralPath '$SimCloudDir'; `$host.UI.RawUI.WindowTitle='Simulated Cloud Backend (9000)'; python run.py"

# 3. Start Simulated Cloud Frontend (Port 3000)
Write-Host "[3/5] Starting Simulated Cloud Frontend (Port 3000)..." -ForegroundColor Yellow
$SimCloudFrontendDir = Join-Path $Root "simulated-cloud\frontend"
if (Test-Path $SimCloudFrontendDir) {
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location -LiteralPath '$SimCloudFrontendDir'; `$host.UI.RawUI.WindowTitle='Simulated Cloud Frontend (3000)'; npm run dev -- -p 3000"
}

# 4. Start CDR FastAPI Backend (Port 8000)
Write-Host "[4/5] Starting CDR FastAPI Backend (Port 8000)..." -ForegroundColor Yellow
$CdrDir = Join-Path $Root "ai-incident-response-agent-toolkit"
$VenvPython = Join-Path $CdrDir ".venv\Scripts\python.exe"
if (Test-Path $VenvPython) {
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location -LiteralPath '$CdrDir'; `$host.UI.RawUI.WindowTitle='CDR Backend (8000)'; & '$VenvPython' -m uvicorn web.api.main:app --port 8000 --reload"
} else {
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location -LiteralPath '$CdrDir'; `$host.UI.RawUI.WindowTitle='CDR Backend (8000)'; python -m uvicorn web.api.main:app --port 8000 --reload"
}

# 5. Start CDR Next.js Frontend Dashboard (Port 3001)
Write-Host "[5/5] Starting CDR Frontend Dashboard (Port 3001)..." -ForegroundColor Yellow
$CdrFrontendDir = Join-Path $Root "ai-incident-response-agent-toolkit\web\frontend"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location -LiteralPath '$CdrFrontendDir'; `$host.UI.RawUI.WindowTitle='CDR Dashboard (3001)'; npm run dev -- -p 3001"

Write-Host ""
Write-Host "All services launched!" -ForegroundColor Green
Write-Host "Once initialized in a few seconds, open:" -ForegroundColor White
Write-Host "  👉 CDR Dashboard: http://localhost:3001" -ForegroundColor Cyan
Write-Host "  👉 Simulated Cloud Console: http://localhost:3000" -ForegroundColor Cyan
Write-Host "  👉 CDR Backend Docs: http://localhost:8000/docs" -ForegroundColor Cyan
Write-Host "  👉 Simulated Cloud Docs: http://localhost:9000/docs" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
