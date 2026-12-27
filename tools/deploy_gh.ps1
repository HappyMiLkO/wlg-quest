# Публикация игры на GitHub Pages.
#
#   powershell -ExecutionPolicy Bypass -File tools/deploy_gh.ps1            # собрать dist и выложить
#   powershell -ExecutionPolicy Bypass -File tools/deploy_gh.ps1 -WithSource # ещё и запушить исходники в main
#
# Авторизация берётся из Git Credential Manager (Windows), токен нигде не сохраняется.
param(
  [string]$Owner = 'HappyMiLkO',
  [string]$Repo = 'wlg-quest',
  [switch]$SkipBuild,
  [switch]$WithSource
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root 'dist'

function Get-GitHubToken {
  $out = "protocol=https`nhost=github.com`n`n" | git credential fill 2>$null
  $tok = ($out | Where-Object { $_ -match '^password=' }) -replace '^password=', ''
  if (-not $tok) { throw 'Нет сохранённых учётных данных GitHub (git credential fill вернул пусто)' }
  return $tok
}

$token = Get-GitHubToken
$headers = @{ Authorization = "Bearer $token"; 'User-Agent' = 'wlg-quest-deploy'; Accept = 'application/vnd.github+json' }

function Invoke-GitHub($method, $path, $body) {
  $uri = "https://api.github.com$path"
  $params = @{ Method = $method; Uri = $uri; Headers = $headers; UseBasicParsing = $true }
  if ($null -ne $body) {
    $params.ContentType = 'application/json'
    $params.Body = ($body | ConvertTo-Json -Depth 6)
  }
  try {
    $r = Invoke-WebRequest @params
    if ($r.Content) { return ($r.Content | ConvertFrom-Json) }
    return $null
  } catch {
    return @{ __error = $_.Exception.Message; __status = [int]$_.Exception.Response.StatusCode }
  }
}

if (-not $SkipBuild) {
  Write-Host '== npm run build'
  Push-Location $root
  npm run build
  if ($LASTEXITCODE -ne 0) { Pop-Location; throw 'сборка упала' }
  Pop-Location
}
if (-not (Test-Path (Join-Path $dist 'index.html'))) { throw 'нет dist/index.html — сначала соберите проект' }

Write-Host "== репозиторий $Owner/$Repo"
$repoInfo = Invoke-GitHub 'GET' "/repos/$Owner/$Repo" $null
if ($repoInfo.__status -eq 404) {
  Write-Host '   создаю публичный репозиторий…'
  $repoInfo = Invoke-GitHub 'POST' '/user/repos' @{
    name        = $Repo
    description = 'WELOVEGAMES: Квартирный вопрос — браузерный point-and-click квест (конкурс ИИ-работ, эфир 30.12.2026)'
    homepage    = "https://$($Owner.ToLower()).github.io/$Repo/"
    private     = $false
    has_issues  = $true
  }
  if ($repoInfo.__error) { throw "не удалось создать репозиторий: $($repoInfo.__error)" }
} elseif ($repoInfo.__error) {
  throw "GitHub API: $($repoInfo.__error)"
} else {
  Write-Host "   репозиторий уже есть: $($repoInfo.html_url) (private=$($repoInfo.private))"
}

$remote = "https://github.com/$Owner/$Repo.git"

Write-Host '== публикация dist в ветку gh-pages'
$stage = Join-Path ([System.IO.Path]::GetTempPath()) "wlg-pages-$Repo"
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Path $stage | Out-Null
Copy-Item (Join-Path $dist '*') $stage -Recurse -Force
# PHP-API живёт только на основном сайте (happymilko.site); зеркало на GitHub Pages
# обращается к нему кросс-доменно, поэтому исходник .php в gh-pages не публикуем.
$stageApi = Join-Path $stage 'api'
if (Test-Path $stageApi) { Remove-Item $stageApi -Recurse -Force }
New-Item -ItemType File -Path (Join-Path $stage '.nojekyll') -Force | Out-Null
Push-Location $stage
git init -q -b gh-pages
git config user.name 'WLG Quest Deploy'
git config user.email 'deploy@users.noreply.github.com'
git add -A
git commit -q -m 'deploy: WELOVEGAMES: Квартирный вопрос'
git remote add origin $remote
git push -q -f origin gh-pages
if ($LASTEXITCODE -ne 0) { Pop-Location; throw 'git push gh-pages не удался' }
Pop-Location

Write-Host '== включаю GitHub Pages'
$pages = Invoke-GitHub 'GET' "/repos/$Owner/$Repo/pages" $null
if ($pages.__status -eq 404) {
  $pages = Invoke-GitHub 'POST' "/repos/$Owner/$Repo/pages" @{ source = @{ branch = 'gh-pages'; path = '/' } }
} else {
  $pages = Invoke-GitHub 'PUT' "/repos/$Owner/$Repo/pages" @{ source = @{ branch = 'gh-pages'; path = '/' } }
}
if ($pages.__error) { Write-Warning "Pages API: $($pages.__error)" }

$url = "https://$($Owner.ToLower()).github.io/$Repo/"
for ($i = 0; $i -lt 30; $i++) {
  $p = Invoke-GitHub 'GET' "/repos/$Owner/$Repo/pages" $null
  if ($p.status -eq 'built') { break }
  Start-Sleep -Seconds 5
}
$p = Invoke-GitHub 'GET' "/repos/$Owner/$Repo/pages" $null
Write-Host "   Pages: status=$($p.status) url=$($p.html_url)"

if ($WithSource) {
  Write-Host '== исходники в ветку main'
  Push-Location $root
  if (-not (Test-Path (Join-Path $root '.git'))) { git init -q -b main }
  git add -A
  git commit -q -m 'WELOVEGAMES: Квартирный вопрос — исходники' 2>$null
  $hasOrigin = git remote 2>$null | Where-Object { $_ -eq 'origin' }
  if (-not $hasOrigin) { git remote add origin $remote }
  git push -q -f origin main
  if ($LASTEXITCODE -ne 0) { Write-Warning 'push main не удался' }
  Pop-Location
}

Write-Host ''
Write-Host "Готово. Страница игры: $url"
Write-Host "Репозиторий: https://github.com/$Owner/$Repo"
Write-Host 'Первый деплой Pages может занимать 1–2 минуты.'
