# Launch ZeroAgent NG FastAPI backend and Next.js PWA frontend in separate terminals
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\backend'; .\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\frontend'; npm run dev"
Write-Host "ZeroAgent NG Backend (http://localhost:8000) and PWA Frontend (http://localhost:3000) started!" -ForegroundColor Green
