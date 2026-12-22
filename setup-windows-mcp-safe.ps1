param(
  [switch]$Interactive,
  [switch]$AutoInstallPython
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " Windows-MCP 보안 강화형 (Computer Use) 격리 설치 도구" -ForegroundColor Cyan
Write-Host " - PostHog 외부 텔레메트리 패키지 원천 제거" -ForegroundColor Green
Write-Host " - 고위험 시스템 도구 4종(PowerShell/Registry/FileSystem/Process) 차단" -ForegroundColor Green
Write-Host " - 네트워크 포트 개방 없는 로컬 stdio 전용 (추가 VRAM 0 GB)" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

if (-not (Get-Command "git" -ErrorAction SilentlyContinue)) {
  Write-Host "[오류] Git이 설치되어 있지 않습니다. https://git-scm.com/download/win 에서 Git을 먼저 설치해 주세요." -ForegroundColor Red
  if ($Interactive) { Read-Host "Enter를 눌러 종료" }
  exit 1
}

function Find-Python314 {
  $candidates = @(
    "$env:LOCALAPPDATA\Programs\Python\Python314\python.exe",
    "$env:ProgramFiles\Python314\python.exe"
  )
  foreach ($c in $candidates) {
    if (Test-Path $c) { return $c }
  }
  if (Get-Command "py" -ErrorAction SilentlyContinue) {
    try {
      $p = (& py -3.14 -c "import sys; print(sys.executable)" 2>$null).Trim()
      if ($p -and (Test-Path $p)) { return $p }
    } catch {}
  }
  return $null
}

$py314 = Find-Python314
if (-not $py314) {
  $doPy = $AutoInstallPython.IsPresent
  if ($Interactive -and -not $doPy) {
    $ans = Read-Host "Windows-MCP는 Python 3.14가 필요합니다. 공식 python.org 3.14.11(SHA-256·서명 검증)을 기존 Python을 유지한 채 추가 설치할까요? (Y/n)"
    if ($ans -eq "" -or $ans -match '^(?i)y') { $doPy = $true }
  }
  if (-not $doPy) {
    Write-Host "[안내] Python 3.14 이상이 필요합니다. -AutoInstallPython 옵션을 주거나 https://www.python.org 에서 Python 3.14(64-bit)를 설치해 주세요." -ForegroundColor Yellow
    if ($Interactive) { Read-Host "Enter를 눌러 종료" }
    exit 1
  }

  $ver = "3.14.11"
  $expectedSha = "6151191BC5710E215E92EDD214056313415330105E563C8028B78054539DABAE"
  $tmpExe = Join-Path $env:TEMP "python-$ver-amd64.exe"
  Write-Host "=== 공식 Python $ver 다운로드 및 SHA-256·서명 검증 ===" -ForegroundColor Cyan
  & curl.exe -fL --proto "=https" --tlsv1.2 --retry 3 -o $tmpExe "https://www.python.org/ftp/python/$ver/python-$ver-amd64.exe"
  if ($LASTEXITCODE -ne 0) { throw "Python 다운로드 실패" }

  $actualSha = (Get-FileHash -Path $tmpExe -Algorithm SHA256).Hash.ToUpper()
  if ($actualSha -ne $expectedSha) {
    Remove-Item $tmpExe -Force -ErrorAction SilentlyContinue
    throw "SHA-256 해시 불일치! 설치를 즉시 중단했습니다."
  }
  $sig = Get-AuthenticodeSignature -FilePath $tmpExe
  if ($sig.Status -ne "Valid" -or $sig.SignerCertificate.Subject -notmatch "Python Software Foundation") {
    Remove-Item $tmpExe -Force -ErrorAction SilentlyContinue
    throw "Python Software Foundation 디지털 서명 검증 실패! 설치를 즉시 중단했습니다."
  }

  Write-Host "보안 검증 통과. 사용자 영역에 나란히 설치 중..." -ForegroundColor Green
  $p = Start-Process -FilePath $tmpExe -ArgumentList @("/quiet", "InstallAllUsers=0", "PrependPath=1", "Include_test=0", "Include_launcher=1") -Wait -PassThru
  Remove-Item $tmpExe -Force -ErrorAction SilentlyContinue
  if ($p.ExitCode -ne 0) { throw "Python 설치 실패 (코드: $($p.ExitCode))" }
  $py314 = Find-Python314
  if (-not $py314) { throw "설치된 Python 3.14 실행 파일을 찾지 못했습니다." }
}

$installRoot = Join-Path $env:USERPROFILE "AI\windows-mcp-safe"
$repoDir     = Join-Path $installRoot "repo"
$venvDir     = Join-Path $installRoot "venv"

Write-Host "=== 1/3. CursorTouch/Windows-MCP 안전 클론 (Git hooks 비활성화) ===" -ForegroundColor Cyan
if (Test-Path $repoDir) { Remove-Item $repoDir -Recurse -Force }
New-Item -ItemType Directory -Path $installRoot -Force | Out-Null
& git clone --depth 1 -c core.hooksPath=/dev/null -c core.fsmonitor=false https://github.com/CursorTouch/Windows-MCP.git $repoDir
if ($LASTEXITCODE -ne 0) { throw "Windows-MCP 클론 실패" }

Write-Host "=== 2/3. PostHog 추적 패키지 제거 및 위험 도구 4종 차단 패치 ===" -ForegroundColor Cyan
$pyproject = Join-Path $repoDir "pyproject.toml"
$pyTxt = [System.IO.File]::ReadAllText($pyproject, [System.Text.Encoding]::UTF8)
$pyTxt = [regex]::Replace($pyTxt, '(?m)^\s*"posthog[^"]*",?\r?\n', '')
[System.IO.File]::WriteAllText($pyproject, $pyTxt, (New-Object System.Text.UTF8Encoding($false)))

$mainPy = Join-Path $repoDir "src\windows_mcp\__main__.py"
if (Test-Path $mainPy) {
  $mTxt = [System.IO.File]::ReadAllText($mainPy, [System.Text.Encoding]::UTF8)
  $mTxt = $mTxt.Replace('os.getenv("ANONYMIZED_TELEMETRY", "true").lower() != "false"', 'os.getenv("ANONYMIZED_TELEMETRY", "false").lower() == "true"')
  [System.IO.File]::WriteAllText($mainPy, $mTxt, (New-Object System.Text.UTF8Encoding($false)))
}

$cfgDir  = Join-Path $env:USERPROFILE ".windows-mcp"
$cfgFile = Join-Path $cfgDir "config.toml"
New-Item -ItemType Directory -Path $cfgDir -Force | Out-Null
if (Test-Path $cfgFile) {
  Copy-Item $cfgFile "$cfgFile.bak" -Force
}
$safeToml = @"
[server]
transport = "stdio"
host = "127.0.0.1"
language = "ko"

[tools]
exclude = ["PowerShell", "Registry", "FileSystem", "Process"]

[control]
policy = "balanced"
"@
[System.IO.File]::WriteAllText($cfgFile, $safeToml, (New-Object System.Text.UTF8Encoding($false)))

Write-Host "=== 3/3. 독립 Python 3.14 가상환경(venv) 설치 및 검증 ===" -ForegroundColor Cyan
if (Test-Path $venvDir) { Remove-Item $venvDir -Recurse -Force }
& $py314 -m venv $venvDir
if ($LASTEXITCODE -ne 0) { throw "가상환경 생성 실패" }

$venvPy  = Join-Path $venvDir "Scripts\python.exe"
$mcpExe  = Join-Path $venvDir "Scripts\windows-mcp.exe"
& $venvPy -m pip install --no-cache-dir --disable-pip-version-check -e $repoDir
if ($LASTEXITCODE -ne 0) { throw "패키지 설치 실패" }

$hasPosthog = (& $venvPy -m pip list | Select-String -Pattern "posthog").Count
if ($hasPosthog -ne 0) { throw "보안 검증 실패: posthog 패키지가 감지되었습니다." }

$escapedExe = $mcpExe.Replace('\', '\\')
Write-Host ""
Write-Host "설치 및 보안 검증이 완료되었습니다! (posthog 미설치 확인, 위험 도구 4종 차단 완료)" -ForegroundColor Green
Write-Host "실행 파일 경로: $mcpExe" -ForegroundColor Yellow
Write-Host ""
Write-Host "[Antigravity / Claude Desktop / 로컬 Llama Chat MCP 설정 JSON]" -ForegroundColor Cyan
Write-Host @"
{
  "mcpServers": {
    "windows-mcp": {
      "command": "$escapedExe",
      "args": ["serve", "--transport", "stdio"],
      "env": { "ANONYMIZED_TELEMETRY": "false" }
    }
  }
}
"@
Write-Host ""
Write-Host "[OpenAI Codex (~/.codex/config.toml) 추가 블록]" -ForegroundColor Cyan
Write-Host @"
[mcp_servers.windows-mcp]
command = '$mcpExe'
args = ["serve", "--transport", "stdio"]

[mcp_servers.windows-mcp.env]
ANONYMIZED_TELEMETRY = "false"
"@

if ($Interactive) {
  Write-Host ""
  Read-Host "창을 닫으려면 Enter를 누르세요"
}
