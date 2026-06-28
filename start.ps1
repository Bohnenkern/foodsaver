# FoodSaver – Start Script
# Reads APP_ENV from .env and launches the correct Docker Compose stack.
#
# Usage:
#   .\start.ps1
#   .\start.ps1 -d       (detached / background)
#
# In .env set:
#   APP_ENV=local        -> local dev mode
#   APP_ENV=production   -> production mode

$ErrorActionPreference = "Stop"

# ── Read APP_ENV from .env ─────────────────────────────────────────────────
if (-not (Test-Path ".env")) {
    Write-Host "ERROR: .env file not found." -ForegroundColor Red
    exit 1
}

$envLine = Get-Content ".env" | Where-Object { $_ -match "^APP_ENV\s*=" } | Select-Object -First 1
if (-not $envLine) {
    Write-Host "ERROR: APP_ENV not set in .env" -ForegroundColor Red
    exit 1
}

$appEnv = ($envLine -split "=", 2)[1].Trim().Trim('"').Trim("'")

# ── Launch correct stack ───────────────────────────────────────────────────
switch ($appEnv) {
    "local" {
        Write-Host ""
        Write-Host "  FoodSaver - LOCAL mode" -ForegroundColor Green
        Write-Host "  Frontend : http://localhost" -ForegroundColor Cyan
        Write-Host "  API Docs : http://localhost:8000/docs" -ForegroundColor Cyan
        Write-Host ""
        docker-compose -f docker-compose.yml -f docker-compose.local.yml up --build @args
    }
    "production" {
        Write-Host ""
        Write-Host "  FoodSaver - PRODUCTION mode" -ForegroundColor Yellow
        Write-Host "  Frontend : https://foodsaver.fabiankern.com" -ForegroundColor Cyan
        Write-Host "  Backend  : internal only via nginx proxy" -ForegroundColor Cyan
        Write-Host ""
        docker-compose -f docker-compose.yml up --build @args
    }
    default {
        Write-Host "ERROR: Unknown APP_ENV value '$appEnv'. Must be 'local' or 'production'." -ForegroundColor Red
        exit 1
    }
}
