# Netlify 部署脚本 (PowerShell)

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "      记账助手 - Netlify 部署工具" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 检查 Netlify CLI 是否已安装
$netlifyInstalled = Get-Command netlify -ErrorAction SilentlyContinue

if (-not $netlifyInstalled) {
    Write-Host "⚠️  Netlify CLI 未安装，正在安装..." -ForegroundColor Yellow
    npm install -g netlify-cli
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ 安装失败，请手动安装: npm install -g netlify-cli" -ForegroundColor Red
        exit 1
    }
    Write-Host "✓ Netlify CLI 安装成功" -ForegroundColor Green
}

# 检查是否已登录
Write-Host ""
Write-Host "检查登录状态..." -ForegroundColor Cyan
$loginStatus = netlify status 2>&1

if ($LASTEXITCODE -ne 0 -or $loginStatus -match "You are not logged in") {
    Write-Host "⚠️  未登录，正在打开浏览器进行登录..." -ForegroundColor Yellow
    netlify login
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ 登录失败" -ForegroundColor Red
        exit 1
    }
    Write-Host "✓ 登录成功" -ForegroundColor Green
} else {
    Write-Host "✓ 已登录" -ForegroundColor Green
}

# 初始化站点（如果需要）
Write-Host ""
Write-Host "检查站点配置..." -ForegroundColor Cyan

if (-not (Test-Path ".netlify\state.json")) {
    Write-Host "⚠️  未初始化站点，正在初始化..." -ForegroundColor Yellow
    netlify init
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ 初始化失败" -ForegroundColor Red
        exit 1
    }
    Write-Host "✓ 站点初始化成功" -ForegroundColor Green
}

# 部署
Write-Host ""
Write-Host "开始部署..." -ForegroundColor Cyan
Write-Host "这可能需要几分钟时间，请耐心等待..." -ForegroundColor Gray
Write-Host ""

netlify deploy --prod

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Green
    Write-Host "      ✓ 部署成功！" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green
    Write-Host ""
} else {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Red
    Write-Host "      ❌ 部署失败" -ForegroundColor Red
    Write-Host "========================================" -ForegroundColor Red
    Write-Host ""
    exit 1
}
