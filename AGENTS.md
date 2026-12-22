# AGENTS.md — AI 에이전트 설치·운영 지침

사용자가 이 GitHub 저장소 URL을 전달하며 **"설치해줘"**라고 요청하면 아래 순서대로 실행하세요.

## 1. 사전 환경 확인 (Windows x64 + NVIDIA GPU)
- `nvidia-smi`로 NVIDIA GPU VRAM과 드라이버 CUDA 버전을 확인합니다. (CUDA 12.4 이상 호환 드라이버 필요)
- `Get-CimInstance Win32_ComputerSystem`으로 시스템 RAM을 확인하고, `Get-PSDrive C`로 디스크 여유 공간을 확인합니다.

## 2. 사양별 권장 양자화 선택
- **RTX 16GB VRAM + RAM 32GB (기본 권장)**: `IQ4_XS` (14.17 GB, AtomicChat 무검열)
- **RTX 16GB VRAM + 비전(`mmproj`) GPU 풀로드 우선**: `Q3_K_M` (12.74 GB, AtomicChat 무검열)
- **RTX 24GB VRAM 이상**: `Q4_K_M` (15.77 GB, AtomicChat 무검열)
- **순정 QAT 4비트 + 무검열 LoRA 결합**: `UD-Q4_K_XL` (14.61 GB + 10 MB LoRA)

## 3. 비대화형 원클릭 설치 실행
Python 등 별도 런타임 없이 순수 PowerShell + Windows 기본 `curl.exe`로 동작합니다.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1 -Quant IQ4_XS
```

- 추가 옵션:
  - `-SkipVision`: 비전(`mmproj-Muse-Glimmer-1.5-30B-Q4_K_M.gguf`, 1.55 GB) 다운로드 생략
  - `-SkipShortcut`: 바탕화면 바로가기 생성 생략
  - `-LlamaTag b13584`: 설치할 `llama.cpp` 릴리스 태그 지정 (기본 `b13584`)

## 4. 실행 및 검증
- 실행: `.\run-muse.bat` (또는 바탕화면 `Muse-Glimmer 1.5 무검열 AI.lnk`)
- `run-muse.ps1`은 `models\` 폴더의 메인 `.gguf`, `mmproj*.gguf`, `*lora*.gguf`를 자동 탐색해 연결하며, 16GB VRAM 최적화를 위해 `--no-mmproj-offload --fit on --fit-target 256 -fa on --cors-origins localhost`를 기본 적용합니다 (24GB+ GPU는 `-KeepMmprojOnGpu` 스위치 사용 가능).
- 확인:
  - `http://127.0.0.1:8080/health`가 `200 OK`를 반환
  - `http://127.0.0.1:8080/ko-ui.js`가 로드
- 주의: `Muse-Glimmer-1.5`의 Jinja 템플릿은 `reasoning_effort`로 `low / medium / high / xhigh`만 허용합니다. `ko-ui.js`와 `chrome-extension/`에는 미지원 값(`off`, `none`, `minimal` 등)을 `low`로 자동 보정하는 화이트리스트 가드가 기본 포함돼 있습니다.
