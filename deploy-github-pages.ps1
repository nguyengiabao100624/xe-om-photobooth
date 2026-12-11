$ErrorActionPreference = "Stop"
Set-Location "D:\Study\kroma-photobooth"

$repoName = "xe-om-photobooth"
$owner = (gh api user --jq ".login").Trim()
if (-not $owner) {
  Write-Error "Chua dang nhap gh CLI. Hay chay: gh auth status"
  exit 1
}

Write-Host ">>> Tai khoan GitHub: $owner" -ForegroundColor Cyan

# 1. Tao repo public neu chua ton tai
$exists = $false
try {
  gh repo view "$owner/$repoName" --json name 2>$null | Out-Null
  if ($LASTEXITCODE -eq 0) { $exists = $true }
} catch {}

if (-not $exists) {
  Write-Host ">>> Dang tao repo public $owner/$repoName..." -ForegroundColor Cyan
  gh repo create $repoName --public --description "XE OM PTB - KROMA STUDIO: 100% Client-Side 4-Cut Photobooth, Life Check-In Time-Card, 25 Frames, 20 WebGL2 LUTs, 42 300-DPI Vector Props, Offline VietQR & Rider Back-Decal Maker"
} else {
  Write-Host ">>> Repo $owner/$repoName da ton tai, se cap nhat len repo nay." -ForegroundColor Yellow
}

# 2. Cau hinh remote origin & bat GitHub Pages truoc khi push (tranh race condition lan dau)
$remoteUrl = "https://github.com/$owner/$repoName.git"
$hasOrigin = (git remote) -contains "origin"
if ($hasOrigin) {
  git remote set-url origin $remoteUrl
} else {
  git remote add origin $remoteUrl
}

Write-Host ">>> Dang kich hoat GitHub Pages (Workflow HTTPS)..." -ForegroundColor Cyan
try {
  gh api -X POST "repos/$owner/$repoName/pages" -f build_type=workflow 2>$null | Out-Null
} catch {
  try {
    gh api -X PUT "repos/$owner/$repoName/pages" -f build_type=workflow 2>$null | Out-Null
  } catch {}
}

gh auth setup-git
Write-Host ">>> Dang day code nhanh main len GitHub..." -ForegroundColor Cyan
git push -u origin main

# 3. Dam bao GitHub Pages da o che do workflow sau khi push
try {
  gh api -X POST "repos/$owner/$repoName/pages" -f build_type=workflow 2>$null | Out-Null
} catch {}

# 4. Cap nhat homepage URL cho repo
$liveUrl = "https://$owner.github.io/$repoName/"
try {
  gh repo edit "$owner/$repoName" --homepage $liveUrl 2>$null | Out-Null
} catch {}

# 5. Cho GitHub Actions build & deploy xong
Write-Host ">>> Dang cho GitHub Actions build & deploy len $liveUrl ..." -ForegroundColor Cyan
Start-Sleep -Seconds 5
$runId = (gh run list --repo "$owner/$repoName" --limit 1 --json databaseId --jq ".[0].databaseId")
if (-not $runId) {
  gh workflow run deploy-pages.yml --repo "$owner/$repoName"
  Start-Sleep -Seconds 5
  $runId = (gh run list --repo "$owner/$repoName" --limit 1 --json databaseId --jq ".[0].databaseId")
}
if ($runId) {
  gh run watch $runId --repo "$owner/$repoName" --exit-status
}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "  DEPLOY THANH CONG! WEB DA ONLINE TAI:" -ForegroundColor Green
Write-Host "  $liveUrl" -ForegroundColor Yellow
Write-Host "  Repo: https://github.com/$owner/$repoName" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Green
