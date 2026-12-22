param(
  [ValidateSet("IQ4_XS", "Q3_K_M", "Q4_K_M", "UD-Q4_K_XL")]
  [string]$Quant = "IQ4_XS",
  [string]$LlamaTag = "b13584",
  [switch]$Interactive,
  [switch]$SkipVision,
  [switch]$SkipShortcut
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$base      = $PSScriptRoot
if ($base -match '(?i)(\\AppData\\Local\\Temp\\|\\Temp\\Temp\d+_|\.zip\\)') {
  Write-Host "[오류] ZIP 압축 파일 내부(임시 폴더)에서 직접 실행되었습니다." -ForegroundColor Red
  Write-Host "먼저 ZIP 파일의 압축을 일반 폴더(예: C:\AI\muse-glimmer)에 모두 푼 뒤 install.bat을 실행해 주세요." -ForegroundColor Yellow
  Read-Host "창을 닫으려면 Enter를 누르세요"
  exit 1
}
$llamaDir  = Join-Path $base "llama-cpp"
$modelsDir = Join-Path $base "models"
$webuiDir  = Join-Path $base "webui-ko"
$tmpDir    = Join-Path $base "_downloads"

if ($Interactive) {
  Write-Host "============================================================" -ForegroundColor Cyan
  Write-Host " Muse-Glimmer-1.5-30B 무검열 로컬 AI (한국어 UI 패치) 설치" -ForegroundColor Cyan
  Write-Host "============================================================" -ForegroundColor Cyan
  Write-Host " 1. IQ4_XS     (14.17 GB) - 권장: RTX 16GB VRAM 풀속도 최적화 (~27 tok/s, AtomicChat 무검열)"
  Write-Host " 2. Q3_K_M     (12.74 GB) - RTX 16GB VRAM 여유·장문 컨텍스트 우선 (AtomicChat 무검열)"
  Write-Host " 3. Q4_K_M     (15.77 GB) - RTX 24GB VRAM 이상 권장 (AtomicChat 무검열)"
  Write-Host " 4. UD-Q4_K_XL (14.61 GB) - Unsloth 순정 QAT 4비트 + 10MB 무검열 LoRA 자동 결합"
  Write-Host ""
  $pick = Read-Host "다운로드할 버전 번호를 입력하세요 (기본값 1)"
  switch ($pick.Trim()) {
    "2" { $Quant = "Q3_K_M" }
    "3" { $Quant = "Q4_K_M" }
    "4" { $Quant = "UD-Q4_K_XL" }
    default { $Quant = "IQ4_XS" }
  }
  Write-Host "선택한 모델: $Quant" -ForegroundColor Green
  Write-Host ""
}

New-Item -ItemType Directory -Force -Path $llamaDir, $modelsDir, $webuiDir, $tmpDir | Out-Null

# Pre-flight hardware & disk check
if (-not (Get-Command "nvidia-smi" -ErrorAction SilentlyContinue)) {
  Write-Host "[경고] nvidia-smi를 찾을 수 없습니다. 본 런처는 NVIDIA RTX GPU(CUDA 12.4 호환 드라이버)가 필요합니다." -ForegroundColor Yellow
}
try {
  $drvName = (Split-Path -Qualifier $base).TrimEnd(':')
  $freeGB = [math]::Round((Get-PSDrive -Name $drvName).Free / 1GB, 1)
  if ($freeGB -lt 20) {
    Write-Host "[경고] ${drvName}: 드라이브 여유 공간이 ${freeGB} GB입니다. 최소 20 GB 이상 확보하는 것을 권장합니다." -ForegroundColor Yellow
  }
} catch {}

Write-Host "=== 1/4. llama.cpp ($LlamaTag, Windows CUDA 12.4) 다운로드 ===" -ForegroundColor Cyan
$zip1 = Join-Path $tmpDir "llama-$LlamaTag-bin-win-cuda-12.4-x64.zip"
$zip2 = Join-Path $tmpDir "cudart-llama-bin-win-cuda-12.4-x64.zip"
$tagMarker = Join-Path $llamaDir ".llama-tag"
$installedTag = if (Test-Path $tagMarker) { (Get-Content $tagMarker -Raw -ErrorAction SilentlyContinue).Trim() } else { "" }

if (-not (Test-Path (Join-Path $llamaDir "llama-server.exe")) -or $installedTag -ne $LlamaTag) {
  & curl.exe -fL -C - --retry 5 --retry-delay 3 -o $zip1 "https://github.com/ggml-org/llama.cpp/releases/download/$LlamaTag/llama-$LlamaTag-bin-win-cuda-12.4-x64.zip"
  if ($LASTEXITCODE -ne 0) { throw "llama.cpp 다운로드 실패" }
  & curl.exe -fL -C - --retry 5 --retry-delay 3 -o $zip2 "https://github.com/ggml-org/llama.cpp/releases/download/$LlamaTag/cudart-llama-bin-win-cuda-12.4-x64.zip"
  if ($LASTEXITCODE -ne 0) { throw "cudart 다운로드 실패" }
  $tarExe = Join-Path $env:SystemRoot "System32\tar.exe"
  if (Test-Path $tarExe) {
    & $tarExe -xf $zip2 -C $llamaDir
    if ($LASTEXITCODE -ne 0) { Expand-Archive -Path $zip2 -DestinationPath $llamaDir -Force }
    & $tarExe -xf $zip1 -C $llamaDir
    if ($LASTEXITCODE -ne 0) { Expand-Archive -Path $zip1 -DestinationPath $llamaDir -Force }
  } else {
    Expand-Archive -Path $zip2 -DestinationPath $llamaDir -Force
    Expand-Archive -Path $zip1 -DestinationPath $llamaDir -Force
  }
  Set-Content -Path $tagMarker -Value $LlamaTag -Encoding ASCII
  Remove-Item -Path $zip1, $zip2 -Force -ErrorAction SilentlyContinue
} else {
  Write-Host "이미 llama-server.exe ($LlamaTag)가 존재합니다. 건너뜁니다." -ForegroundColor Gray
}

Write-Host "=== 2/4. Muse-Glimmer-1.5-30B ($Quant) 다운로드 ===" -ForegroundColor Cyan
if ($Quant -eq "UD-Q4_K_XL") {
  $model = Join-Path $modelsDir "Muse-Glimmer-1.5-30B-UD-Q4_K_XL.gguf"
  $lora  = Join-Path $modelsDir "Muse-Glimmer-1.5-30B-Uncensored-LoRA.gguf"
  & curl.exe -fL -C - --retry 10 --retry-delay 5 -o $model "https://huggingface.co/unsloth/Muse-Glimmer-1.5-30B-GGUF/resolve/main/Muse-Glimmer-1.5-30B-UD-Q4_K_XL.gguf"
  if ($LASTEXITCODE -ne 0) { throw "모델 다운로드 실패" }
  & curl.exe -fL -C - --retry 10 --retry-delay 5 -o $lora "https://huggingface.co/AtomicChat/Muse-Glimmer-1.5-30B-Uncensored-GGUF/resolve/main/Muse-Glimmer-1.5-30B-Uncensored-LoRA.gguf"
  if ($LASTEXITCODE -ne 0) { throw "무검열 LoRA 다운로드 실패" }
} else {
  $model = Join-Path $modelsDir "Muse-Glimmer-1.5-30B-Uncensored-$Quant.gguf"
  & curl.exe -fL -C - --retry 10 --retry-delay 5 -o $model "https://huggingface.co/AtomicChat/Muse-Glimmer-1.5-30B-Uncensored-GGUF/resolve/main/Muse-Glimmer-1.5-30B-Uncensored-$Quant.gguf"
  if ($LASTEXITCODE -ne 0) { throw "모델 다운로드 실패" }
}

if (-not $SkipVision) {
  $mmproj = Join-Path $modelsDir "mmproj-Muse-Glimmer-1.5-30B-Q4_K_M.gguf"
  & curl.exe -fL -C - --retry 10 --retry-delay 5 -o $mmproj "https://huggingface.co/unsloth/Muse-Glimmer-1.5-30B-GGUF/resolve/main/mmproj-Muse-Glimmer-1.5-30B-Q4_K_M.gguf"
  if ($LASTEXITCODE -ne 0) { throw "비전(mmproj) 다운로드 실패" }
}

Write-Host "=== 3/4. 한국어 UI 패치 (webui-ko) 자동 추출 (Python 불필요) ===" -ForegroundColor Cyan
Copy-Item -Path (Join-Path $base "ko-ui.js") -Destination (Join-Path $webuiDir "ko-ui.js") -Force

function Fetch-GzipBytes([string]$url) {
  $req = [System.Net.HttpWebRequest]::Create($url)
  $req.AutomaticDecompression = [System.Net.DecompressionMethods]::GZip -bor [System.Net.DecompressionMethods]::Deflate
  $req.Timeout = 10000
  $resp = $req.GetResponse()
  try {
    $ms = New-Object System.IO.MemoryStream
    $resp.GetResponseStream().CopyTo($ms)
    return $ms.ToArray()
  } finally {
    $resp.Close()
  }
}

$tempPort = 18089
$tempBaseUrl = "http://127.0.0.1:$tempPort"
$quotedModel = "`"$model`""
$tempProc = Start-Process -FilePath (Join-Path $llamaDir "llama-server.exe") -ArgumentList @(
  "-m", $quotedModel, "--host", "127.0.0.1", "--port", "$tempPort",
  "-ngl", "0", "-c", "512", "--no-warmup"
) -PassThru -WindowStyle Hidden

$ok = $false
for ($i = 0; $i -lt 90; $i++) {
  Start-Sleep -Seconds 2
  if ($tempProc.HasExited) { break }
  try {
    $r = Invoke-WebRequest -Uri "$tempBaseUrl/health" -TimeoutSec 2 -UseBasicParsing
    if ($r.StatusCode -eq 200) { $ok = $true; break }
  } catch {}
}

if ($ok) {
  $visited = New-Object 'System.Collections.Generic.HashSet[string]'
  $queue = New-Object 'System.Collections.Generic.Queue[string]'
  foreach ($seed in @("/index.html", "/favicon.ico", "/favicon.svg", "/apple-touch-icon-180x180.png", "/manifest.webmanifest", "/pwa-192x192.png", "/pwa-512x512.png")) {
    $queue.Enqueue($seed)
  }
  $patterns = @(
    '(?:src|href)=["''`]([^"''`#?]+)["''`]',
    'from\s*["''`]([^"''`#?]+\.(?:js|mjs|css))["''`]',
    'import\s*\(\s*["''`]([^"''`#?]+\.(?:js|mjs|css))["''`]\s*\)',
    '["''`]((?:\.\.?/)+[^"''`#?\s]+\.(?:js|mjs|css|woff2?|png|svg|ico|wasm|json|webmanifest))["''`]',
    '["''`](\.?/_app/[^"''`#?\s]+)["''`]',
    '["''`](/[^"''`#?\s]+\.(?:png|svg|ico|webmanifest|woff2?))["''`]'
  )
  $count = 0
  while ($queue.Count -gt 0) {
    $rel = $queue.Dequeue()
    if (-not $visited.Add($rel)) { continue }
    try {
      $bytes = Fetch-GzipBytes ($tempBaseUrl + $rel)
    } catch { continue }
    $localFile = Join-Path $webuiDir ($rel.TrimStart('/').Replace('/', '\'))
    $parentDir = Split-Path -Parent $localFile
    if (-not (Test-Path $parentDir)) { New-Item -ItemType Directory -Force -Path $parentDir | Out-Null }
    [System.IO.File]::WriteAllBytes($localFile, $bytes)
    $count++
    if ($rel -match '\.(html|js|mjs|css|webmanifest)$') {
      $txt = [System.Text.Encoding]::UTF8.GetString($bytes)
      $baseUri = New-Object System.Uri ($tempBaseUrl + $rel)
      foreach ($pat in $patterns) {
        foreach ($m in [regex]::Matches($txt, $pat)) {
          $ref = $m.Groups[1].Value
          if ($ref -match '^(https?:|data:|blob:|mailto:)' -or $ref -match '\$\{') { continue }
          try {
            $resolved = (New-Object System.Uri ($baseUri, $ref)).AbsolutePath
            if ($resolved.StartsWith('/') -and -not $visited.Contains($resolved)) {
              $queue.Enqueue($resolved)
            }
          } catch {}
        }
      }
    }
  }
  $idxPath = Join-Path $webuiDir "index.html"
  if (Test-Path $idxPath) {
    $html = [System.IO.File]::ReadAllText($idxPath, [System.Text.Encoding]::UTF8)
    if ($html -notmatch 'ko-ui\.js') {
      $html = $html -replace '</body>', "`t`t<script src=`"/ko-ui.js`"></script>`r`n`t</body>"
      [System.IO.File]::WriteAllText($idxPath, $html, (New-Object System.Text.UTF8Encoding($false)))
    }
    Write-Host "한국어 UI 패치 완료 ($count 개 정적 파일 추출 + ko-ui.js 적용)" -ForegroundColor Green
  }
} else {
  Write-Host "[경고] 임시 서버 응답이 지연되어 webui-ko 자동 추출을 완료하지 못했습니다." -ForegroundColor Yellow
}

if (-not $tempProc.HasExited) { Stop-Process -Id $tempProc.Id -Force -ErrorAction SilentlyContinue }
Remove-Item -Path $tmpDir -Recurse -Force -ErrorAction SilentlyContinue

if (-not $SkipShortcut) {
  Write-Host "=== 4/4. 바탕화면 바로가기 생성 ===" -ForegroundColor Cyan
  $desktop = [Environment]::GetFolderPath("Desktop")
  $lnkPath = Join-Path $desktop "Muse-Glimmer 1.5 무검열 AI.lnk"
  $ws = New-Object -ComObject WScript.Shell
  $sc = $ws.CreateShortcut($lnkPath)
  $sc.TargetPath = Join-Path $base "run-muse.bat"
  $sc.WorkingDirectory = $base
  $sc.Description = "Muse-Glimmer-1.5-30B Uncensored 로컬 AI (한국어 UI + 비전)"
  $sc.IconLocation = "%SystemRoot%\System32\shell32.dll,23"
  $sc.Save()
}

Write-Host ""
Write-Host "설치가 완료되었습니다! 바탕화면의 'Muse-Glimmer 1.5 무검열 AI' 또는 run-muse.bat를 실행하세요." -ForegroundColor Green
if ($Interactive) { Read-Host "창을 닫으려면 Enter를 누르세요" }
