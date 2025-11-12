# Quick Fix for Login Glitching
# Run this script to apply the fixes and restart the server

Write-Host "=== Fixing Login Glitching ===" -ForegroundColor Cyan
Write-Host ""

# Stop all Node processes
Write-Host "[1/4] Stopping Node processes..." -ForegroundColor Yellow
$nodeProcesses = Get-Process node -ErrorAction SilentlyContinue
if ($nodeProcesses) {
    $nodeProcesses | Stop-Process -Force -ErrorAction Continue
    Start-Sleep -Seconds 2
    Write-Host "  ✓ Stopped" -ForegroundColor Green
} else {
    Write-Host "  ✓ No processes running" -ForegroundColor Green
}
Write-Host ""

# Clear caches
Write-Host "[2/4] Clearing build caches..." -ForegroundColor Yellow
$cleaned = @()
if (Test-Path ".next") {
    Remove-Item -Recurse -Force ".next" -ErrorAction Continue
    $cleaned += ".next"
}
if (Test-Path ".turbo") {
    Remove-Item -Recurse -Force ".turbo" -ErrorAction Continue
    $cleaned += ".turbo"
}
if (Test-Path "tsconfig.tsbuildinfo") {
    Remove-Item "tsconfig.tsbuildinfo" -ErrorAction Continue
    $cleaned += "tsconfig.tsbuildinfo"
}
if ($cleaned.Count -gt 0) {
    Write-Host "  ✓ Cleared: $($cleaned -join ', ')" -ForegroundColor Green
} else {
    Write-Host "  ✓ No caches to clear" -ForegroundColor Green
}
Write-Host ""

# Verify Prisma client
Write-Host "[3/4] Verifying Prisma client..." -ForegroundColor Yellow
if (Test-Path ".\node_modules\.prisma\client\index.js") {
    Write-Host "  ✓ Prisma client ready" -ForegroundColor Green
} else {
    Write-Host "  ⚠ Prisma client missing, generating..." -ForegroundColor Yellow
    npx prisma generate | Out-Null
    Write-Host "  ✓ Prisma client generated" -ForegroundColor Green
}
Write-Host ""

# Final instructions
Write-Host "[4/4] Next steps:" -ForegroundColor Yellow
Write-Host ""
Write-Host "1. Start dev server:" -ForegroundColor White
Write-Host "   npm run dev" -ForegroundColor Gray
Write-Host ""
Write-Host "2. In your browser:" -ForegroundColor White
Write-Host "   - Press Ctrl+Shift+Delete" -ForegroundColor Gray
Write-Host "   - Clear cached images and files" -ForegroundColor Gray
Write-Host "   - Close and reopen browser" -ForegroundColor Gray
Write-Host ""
Write-Host "3. Test login:" -ForegroundColor White
Write-Host "   - Go to http://localhost:3000/login" -ForegroundColor Gray
Write-Host "   - Login with valid credentials" -ForegroundColor Gray
Write-Host "   - Should redirect smoothly without glitching" -ForegroundColor Gray
Write-Host ""

Write-Host "=== Changes Applied ===" -ForegroundColor Green
Write-Host ""
Write-Host "✓ Login now uses full page reload (window.location)" -ForegroundColor Green
Write-Host "✓ Added 300ms delay to ensure session is established" -ForegroundColor Green
Write-Host "✓ Dashboard waits for mounting before rendering" -ForegroundColor Green
Write-Host "✓ Prevents data fetching before session is ready" -ForegroundColor Green
Write-Host ""
Write-Host "This should eliminate the glitching after login!" -ForegroundColor Cyan