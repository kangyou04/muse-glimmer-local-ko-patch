param(
  [int]$ContextSize = 32768,
  [switch]$KeepMmprojOnGpu
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = "Stop"

$base      = $PSScriptRoot
$server    = Join-Path $base "llama-cpp\llama-server.exe"
$modelsDir = Join-Path $base "models"
$webui     = Join-Path $base "webui-ko"
$uiConfig  = Join-Path $base "ui-config.json"
$port      = 8080
$url       = "http://127.0.0.1:$port"

# Auto-detect main model, optional mmproj (vision), and optional LoRA adapter
$model  = Get-ChildItem $modelsDir -Filter "*.gguf" -File -ErrorAction SilentlyContinue |
          Where-Object { $_.Name -notmatch '(?i)(mmproj|lora|imatrix)' } |
          Sort-Object Name |
          Select-Object -First 1 -ExpandProperty FullName
$mmproj = Get-ChildItem $modelsDir -Filter "*mmproj*.gguf" -File -ErrorAction SilentlyContinue |
          Select-Object -First 1 -ExpandProperty FullName
$lora   = Get-ChildItem $modelsDir -Filter "*lora*.gguf" -File -ErrorAction SilentlyContinue |
          Select-Object -First 1 -ExpandProperty FullName

function Open-AppWindow([string]$targetUrl) {
  $candidates = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
  )
  foreach ($exe in $candidates) {
    if (Test-Path $exe) {
      Start-Process -FilePath $exe -ArgumentList @("--app=$targetUrl", "--window-size=1280,860")
      return
    }
  }
  Start-Process $targetUrl
}

if (-not (Test-Path $server)) { Write-Host "[오류] llama-server.exe를 찾을 수 없습니다: $server" -ForegroundColor Red; Read-Host "Enter를 눌러 종료"; exit 1 }
if (-not $model)              { Write-Host "[오류] models 폴더에 메인 .gguf 모델 파일이 없습니다: $modelsDir" -ForegroundColor Red; Read-Host "Enter를 눌러 종료"; exit 1 }

try {
  $r = Invoke-WebRequest -Uri "$url/health" -TimeoutSec 2 -UseBasicParsing
  if ($r.StatusCode -eq 200) {
    $runningModel = ""
    try {
      $mInfo = Invoke-RestMethod -Uri "$url/v1/models" -TimeoutSec 2
      $runningModel = $mInfo.data[0].id
    } catch {}
    Write-Host "이미 로컬 AI 서버(127.0.0.1:$port)가 실행 중입니다. 전용 앱 창을 엽니다..." -ForegroundColor Green
    if ($runningModel) {
      Write-Host "현재 실행 중인 모델: $runningModel" -ForegroundColor Yellow
    }
    Open-AppWindow $url
    Start-Sleep -Seconds 2
    exit 0
  }
} catch {}

$modelName = Split-Path $model -Leaf
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " Muse-Glimmer-1.5-30B Local AI (한국어 UI + Agent)" -ForegroundColor Cyan
Write-Host " 모델: $modelName" -ForegroundColor Green
if ($mmproj) {
  $mmprojName = Split-Path $mmproj -Leaf
  Write-Host " 비전: $mmprojName" -ForegroundColor Green
}
$useLora = $false
if ($lora) {
  $loraName = Split-Path $lora -Leaf
  if ($modelName -match '(?i)uncensored') {
    Write-Host " [안내] 이미 무검열 모델($modelName)이므로 LoRA($loraName) 자동 적용을 건너뜁니다." -ForegroundColor Yellow
  } else {
    $useLora = $true
    Write-Host " LoRA: $loraName" -ForegroundColor Green
  }
}
Write-Host " 컨텍스트: $ContextSize (KV q8_0, Flash-Attn) | 보안: CORS localhost 전용 | 앱 창 모드" -ForegroundColor Green
Write-Host " 모델 로딩이 끝나면 전용 창이 자동으로 열립니다: $url" -ForegroundColor Yellow
Write-Host " 종료하려면 이 창을 닫거나 Ctrl+C 를 누르세요." -ForegroundColor Gray
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

$watcherCmd = @"
`$candidates = @(
  "`$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "`${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "`$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
  "`${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "`$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
)
for (`$i=0; `$i -lt 180; `$i++) {
  Start-Sleep -Seconds 2
  try {
    `$r = Invoke-WebRequest -Uri '$url/health' -TimeoutSec 2 -UseBasicParsing
    if (`$r.StatusCode -eq 200) {
      `$opened = `$false
      foreach (`$exe in `$candidates) {
        if (Test-Path `$exe) { Start-Process -FilePath `$exe -ArgumentList @('--app=$url', '--window-size=1280,860'); `$opened = `$true; break }
      }
      if (-not `$opened) { Start-Process '$url' }
      break
    }
  } catch {}
}
"@
Start-Process -FilePath "powershell.exe" -ArgumentList @("-NoProfile", "-WindowStyle", "Hidden", "-Command", $watcherCmd) -WindowStyle Hidden

$argsList = @("-m", $model)
if ($mmproj) {
  $argsList += @("--mmproj", $mmproj)
  if (-not $KeepMmprojOnGpu) {
    $argsList += @("--no-mmproj-offload")
  }
}
if ($useLora) { $argsList += @("--lora", $lora) }
$argsList += @("--agent", "--cors-origins", "localhost")
if (Test-Path (Join-Path $webui "index.html")) {
  $argsList += @("--path", $webui)
} else {
  Write-Host "[안내] webui-ko/index.html이 없어 llama.cpp 기본 내장 UI로 실행합니다." -ForegroundColor Yellow
}
$argsList += @(
  "--ui-config-file", $uiConfig,
  "--host", "127.0.0.1",
  "--port", "$port",
  "--fit", "on",
  "--fit-target", "256",
  "-fa", "on",
  "--no-warmup",
  "-c", "$ContextSize",
  "-np", "1",
  "-ctk", "q8_0",
  "-ctv", "q8_0",
  "--jinja"
)

& $server @argsList

Write-Host ""
Read-Host "서버가 종료되었습니다. 창을 닫으려면 Enter를 누르세요"
