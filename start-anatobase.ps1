Set-Location $PSScriptRoot
Write-Host "Starting AnatoBase Local at http://127.0.0.1:4173 ..." -ForegroundColor Cyan
Start-Process "http://127.0.0.1:4173"
npm run preview -- --host 127.0.0.1 --port 4173
