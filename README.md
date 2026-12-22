# Muse-Glimmer 1.5 Local Korean Patch (무검열 로컬 AI 한국어 패치 런처)

Windows PC(NVIDIA GPU)에서 **Meta `Muse-Glimmer-1.5-30B` 무검열(GGUF) + 이미지 인식(`mmproj`) + `llama.cpp b13584`**를 **100% 로컬·오프라인**으로 설치·실행하고, 내장 **Llama Chat 웹 UI와 모든 설정 설명문(73/73 라벨 · 70/70 설명문)을 한국어로 패치**해 주는 원클릭 런처입니다.

Python 설치나 별도 사전 설치가 필요 없으며, `install.bat` 더블클릭 한 번으로 엔진·모델·비전·한글 UI·바탕화면 바로가기까지 한꺼번에 준비됩니다.

## 실제 실행 화면 미리보기

| 한국어 웹 UI 메인 화면 (`webui-ko`) | 설정 창 & 한국어 설명문 자동 적용 |
| :---: | :---: |
| ![한국어 웹 UI 메인](./assets/webui-chat-ko.png) | ![한국어 설정 및 설명문](./assets/webui-settings-ko.png) |

<details>
<summary><strong>크롬 · 네이버 웨일 · 엣지 사이드 패널 확장 프로그램 화면 보기 (클릭)</strong></summary>
<br/>
<p align="center">
  <img src="./assets/sidepanel-ko.png" width="380" alt="Muse-Glimmer 1.5 사이드 패널 확장" />
</p>
</details>

---

## 핵심 특장점

- **100% 원클릭 자동 설치 (Python 불필요)**: `llama.cpp b13584`(Windows CUDA 12.4) + 선택한 양자화 모델 + 비전(`mmproj`) + 한국어 UI를 자동으로 내려받고 구성합니다.
- **설정 설명문 및 UI 컴포넌트 전수 한국어화 (`ko-ui.js`)**: `llama.cpp b13584` 실제 내장 웹 UI를 전수 감사해 **설정 라벨 73/73개, 설정 설명문 70/70개, 채팅·모델 관리자·에이전트 UI 컴포넌트 32종**, 사이드바, 도구 승인 팝업, `가져오기 / 내보내기` 탭까지 전부 한국어로 패치했습니다.
- **16GB VRAM 풀속도 최적화 (`run-muse.ps1`)**: `--no-mmproj-offload --fit-target 256 -fa on`(Flash Attention + 비전 프로젝터 RAM 분리로 본체 30B 레이어에 VRAM 1.6GB 양보)을 기본 적용해, RTX 5060 Ti 16GB 실측 기준 **프롬프트 입력 처리 `620.9 tok/s`(기존 대비 102배), 텍스트 생성 `26.8 tok/s`, 비전 인식 `26.9 tok/s`**를 달성했습니다.
- **로컬호스트 CORS 보안 강화 (`--cors-origins localhost`)**: `--agent` 모드를 그대로 쓰면서도 외부 악성 웹사이트가 브라우저를 통해 `127.0.0.1:8080` 로컬 API를 무단 호출하지 못하도록 차단합니다. (크롬 사이드 패널 확장은 정상 연결)
- **미지원 `reasoning_effort` HTTP 500 원천 차단**: `Muse-Glimmer-1.5`가 허용하는 `low / medium / high / xhigh` 화이트리스트 가드를 내장해, 웹 UI에서 `끔(Off)`이나 `최소(Minimal)`를 선택해도 `low`로 자동 보정되어 오류 없이 동작합니다.
- **중국어·영어 혼용 방지 기본 프롬프트 (`ui-config.json`)**: 처음 켜자마자 한국어 전용 시스템 프롬프트, 안정화된 샘플링(`temperature 0.6`, `top_p 0.9`, `top_k 20`, `min_p 0.05`, `repeat_penalty 1.05`), `excludeReasoningFromContext: true`(긴 대화 시 추론 과정 제외)가 자동 적용됩니다.
- **모델·비전·LoRA 자동 탐색 런처 (`run-muse.ps1`)**: `models\` 폴더 안의 메인 `.gguf`, `mmproj*.gguf`, `*lora*.gguf`를 자동으로 찾아 연결합니다.
- **크롬·네이버 웨일·엣지 사이드 패널 확장 프로그램 v1.1 (`chrome-extension/`)**: 통합 채팅, 브라우저 조작 에이전트, 3단 폴백 유튜브 요약(HTTP 403 방지), 답글 3톤, 화면 분석, 웹 이미지 우클릭 SDXL/FLUX ComfyUI 프롬프트 추출, 웨일 좁은 사이드바 반응형 레이아웃을 지원합니다.
- **100% 로컬·오프라인**: `127.0.0.1:8080` 로컬 루프백 전용으로 동작하며 외부 서버로 대화나 이미지를 보내지 않습니다.

---

## 설치 방법 (2가지 중 편한 방법 선택)

### 방법 A. AI 코딩 에이전트에게 맡기기 (가장 편함)

Claude Code, Codex, Antigravity, Cursor 등에 이 저장소 주소를 붙여넣고 아래처럼 말하면 내 PC 사양을 확인해 자동으로 설치해 줍니다. ([AGENTS.md](./AGENTS.md) 포함)

> `"이 GitHub 저장소 내 PC 사양에 맞게 설치해줘"`

### 방법 B. 직접 원클릭 설치하기

1. 이 페이지 오른쪽 위 초록색 **`Code` → `Download ZIP`**을 눌러 다운로드하고 원하는 폴더에 압축을 풉니다. (또는 `git clone`)
2. 폴더 안의 **`install.bat`**을 더블클릭합니다.
   - 만약 파란색 **Windows SmartScreen("Windows의 PC 보호")** 창이 뜨면 **`추가 정보` → `실행`**을 누르시면 됩니다.
   - *(주의: ZIP 압축을 풀지 않고 압축 파일 내부에서 바로 실행하면 임시 폴더 차단 안내가 뜨니, 반드시 먼저 폴더에 압축을 풀어 주세요.)*
3. 검은 창에 나오는 메뉴에서 **1~4번 중 내 PC에 맞는 버전을 선택**하고 `Enter`를 누릅니다. (모르면 그냥 `Enter` → 기본 `1번 IQ4_XS`)
4. 다운로드와 한글 UI 추출이 끝나면 바탕화면에 **`Muse-Glimmer 1.5 무검열 AI`** 아이콘이 만들어집니다.

#### PowerShell 명령으로 옵션 지정 설치하기

```powershell
# 기본 설치 (IQ4_XS + 비전 포함 + 바로가기 생성)
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1 -Quant IQ4_XS

# 비전(mmproj, 1.55 GB) 빼고 가볍게 설치
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1 -Quant IQ4_XS -SkipVision

# 바로가기 생성 생략
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1 -Quant Q3_K_M -SkipShortcut
```

---

## 내 PC 사양별 버전 선택 가이드 (1~4번)

> **4개 버전 중 무엇을 선택해도 한국어 UI 패치(`ko-ui.js`), `ui-config.json`, 비전(`mmproj`), 크롬 사이드 패널 확장 프로그램은 100% 동일하게 적용됩니다.**

| 번호 | 옵션 (`-Quant`) | 파일 크기 | 출처 / 구성 | 추천 환경 및 특징 |
| :---: | :--- | ---: | :--- | :--- |
| **1** | `IQ4_XS` *(기본 권장)* | **14.17 GB** | AtomicChat 무검열 단독 GGUF | **RTX 16GB VRAM + RAM 32GB** 기준 품질·속도 균형 최고 |
| **2** | `Q3_K_M` | **12.74 GB** | AtomicChat 무검열 단독 GGUF | **RTX 16GB VRAM**에서 비전(`mmproj`)까지 여유 있게 돌릴 때 |
| **3** | `Q4_K_M` | **15.77 GB** | AtomicChat 무검열 단독 GGUF | **RTX 24GB VRAM 이상** 카드 권장 (16GB에선 RAM 오프로드 비중 커짐) |
| **4** | `UD-Q4_K_XL` | **14.61 GB + 10 MB** | Unsloth 순정 QAT 4비트 + AtomicChat 무검열 LoRA | 순정 4비트 품질에 10MB 무검열 LoRA를 자동 결합 |

- 비전 프로젝터 **`mmproj-Muse-Glimmer-1.5-30B-Q4_K_M.gguf` (1.55 GB)**가 기본으로 함께 설치됩니다. (`-SkipVision` 옵션으로 제외 가능)

---

## 실행 및 활용 가이드

### 1. 기본 실행 (전용 데스크톱 앱 창)

- 바탕화면의 **`Muse-Glimmer 1.5 무검열 AI`** 아이콘(또는 폴더 내 `run-muse.bat`)을 더블클릭합니다.
- 모델 로딩이 끝나면 주소창·탭 없는 전용 데스크톱 앱 창(`http://127.0.0.1:8080`)이 자동으로 열립니다.
- 서버를 끄려면 함께 열린 검은 터미널 창을 닫거나 `Ctrl+C`를 누르세요.

### 2. 기억 용량(컨텍스트) 늘려서 실행하기

기본값은 `32768`(32K, KV 캐시 `q8_0`)입니다. 긴 코드나 문서를 여러 번 읽히는 에이전트 작업 등 더 긴 기억 용량이 필요하면 PowerShell에서 아래처럼 실행할 수 있습니다.

```powershell
# 64K(65536) 컨텍스트로 실행
.\run-muse.ps1 -ContextSize 65536

# 24GB 이상 VRAM 그래픽카드에서 비전(mmproj) 인코더까지 GPU에 상주시킬 때
.\run-muse.ps1 -KeepMmprojOnGpu
```

*(참고: `ui-config.json`의 `excludeReasoningFromContext: true` 덕분에 일반 대화에서는 추론 과정이 기억 용량을 잡아먹지 않습니다. 단, 16GB VRAM에서 컨텍스트를 키우면 RAM 오프로드가 늘어 속도가 다소 줄어들 수 있습니다.)*

### 3. 모델 파일 직접 교체하기

`models\` 폴더에 다른 `Muse-Glimmer-1.5` `.gguf` 파일을 넣어 두면 `run-muse.ps1`이 자동으로 메인 모델(`mmproj`, `lora`, `imatrix` 제외)과 비전·LoRA 파일을 찾아 실행합니다.

---

## 크롬 / 네이버 웨일 / 엣지 사이드 패널 확장 프로그램

로컬 서버(`run-muse.bat`)가 켜진 상태에서 브라우저 오른쪽 사이드 패널로 AI를 바로 띄워 쓸 수 있습니다.

### 설치 순서

1. 브라우저 주소창에 입력합니다.
   - **크롬:** `chrome://extensions`
   - **네이버 웨일:** `whale://extensions`
   - **엣지:** `edge://extensions`
2. 오른쪽 위 **개발자 모드** 스위치를 켭니다.
3. 왼쪽 위 **`압축해제된 확장 프로그램 로드`** 버튼을 누르고 이 저장소의 **`chrome-extension`** 폴더를 선택합니다.
4. 브라우저 오른쪽 위 툴바의 확장 아이콘을 클릭해 사이드 패널을 엽니다.

### 주요 기능 6가지

1. **통합 채팅 + 브라우저 조작 에이전트 (`agent.js`)**: 별도 모드 전환 없이 한 채팅창에서 *"네이버 열어줘"*, *"검색창에 날씨 검색해줘"*, *"36번 클릭해줘"*처럼 지시할 수 있습니다. **`🔢 번호 표시`** 버튼으로 조작 요소에 `[1]~[70]` 주황색 번호 배지를 띄우며, **`매 단계 승인`** 팝업으로 안전하게 제어합니다.
2. **원클릭 페이지 요약**: 현재 보고 있는 웹페이지 본문을 핵심만 정리하며, 긴 문서 처리 중에는 실시간 경과 시간(`생각 중... N초 경과`)을 표시합니다.
3. **유튜브 요약 (HTTP 403 방지 3단 폴백)**: 열려 있는 유튜브 탭의 실시간 자막 트랙을 우선 읽고, API 403이나 자막이 없는 영상이어도 멈추지 않고 **영상 제목·설명란·인기 댓글**을 자동 추출해 요약합니다.
4. **답글 3가지 톤 초안**: 드래그한 글·댓글에 어울리는 답글을 3가지 분위기(친근·정중·위트)로 작성합니다.
5. **화면 캡처 분석**: 현재 브라우저 화면을 바로 캡처해 분석합니다.
6. **웹 이미지 우클릭 분석 / ComfyUI 프롬프트 추출**: 웹 이미지 위에서 우클릭 → `Muse-Glimmer로 ComfyUI 프롬프트 추출하기`(또는 상단 `🎨 프롬프트`)를 누르면, 현재 선택된 역할과 무관하게 **한국어 구도·조명 분석 + ① SDXL 태그형 ② FLUX 자연어형 ③ 네거티브 영문 프롬프트** 코드 블록을 바로 생성합니다.

---

## 시스템 요구사항 및 실측 결과

- **OS:** Windows 10 / 11 (x64)
- **GPU:** NVIDIA RTX GPU 필수 (CUDA 12.4 호환 드라이버, **16GB VRAM 권장**)
- **RAM:** 32GB 권장
- **저장공간:** 약 20GB 이상 여유 공간 (SSD 권장)

**실측 환경 (`RTX 5060 Ti 16GB` + `32GB RAM`, `IQ4_XS` + `mmproj`):**
- 기본 설정: `--no-mmproj-offload --fit on --fit-target 256 -fa on -c 32768 -np 1 -ctk q8_0 -ctv q8_0 --cors-origins localhost --jinja` → VRAM `15,471 MiB` 적재, OOM 없이 정상 기동
- 프롬프트 입력 처리 속도: 약 **`620.93 tok/s`** *(비전 프로젝터 RAM 분리 + Flash Attention 적용으로 기본 대비 약 102배 가속)*
- 텍스트 생성 속도: 약 **`26.76 tok/s`** (`reasoning_effort: "low"`, 한국어 정상 응답, 중국어·영어 혼용 0건)
- 비전(이미지) 인식 속도: 입력 **`273.70 tok/s`** · 생성 **`26.90 tok/s`** (테스트 이미지 정확 판별)
- 한글 웹 UI 감사(`b13584` 기준): 설정 라벨 **`73/73` (누락 0건)**, 설정 설명문 **`70/70` (누락 0건)**, 일반 UI 컴포넌트 **`32/32` (누락 0건)**

---

## (선택) Windows 전체 조작 추가하기 — 보안 강화형 `Windows-MCP` (Computer Use)

크롬 사이드 패널(`agent.js`)은 브라우저 내부만 조작하며, 브라우저 밖의 **Windows 프로그램·창·바탕화면(UI Automation 접근성 트리 기반, 추가 VRAM 0 GB)**까지 조작하고 싶을 때를 위해 보안 강화형 설치 스크립트를 함께 제공합니다.

### 순정 대비 적용된 3중 보안 강화 (`setup-windows-mcp-safe.bat`)
1. **외부 추적 패키지 원천 제거:** 순정에 기본 활성화된 `posthog` 외부 텔레메트리(GeoIP·에러 전송) 의존성을 설치 단계에서 제거하고 비활성화합니다.
2. **고위험 시스템 도구 4종 차단:** `~/.windows-mcp/config.toml`에 `exclude = ["PowerShell", "Registry", "FileSystem", "Process"]`를 기본 적용해 순수 화면·창 조작 도구(17종)만 허용합니다.
3. **포트 개방 없는 로컬 `stdio` 전용:** 네트워크 포트를 열지 않고 로컬 파이프(`stdio`)로만 통신합니다.

### 설치 및 연결 방법
1. 폴더 내 **`setup-windows-mcp-safe.bat`**을 더블클릭합니다. *(Git이 필요하며, `Python 3.14`가 없으면 공식 `python.org` SHA-256·디지털 서명 검증 후 기존 Python을 보존한 채 나란히 설치할 수 있습니다.)*
2. 설치가 끝나면 화면에 출력되는 JSON / TOML 설정을 사용하는 AI 앱(**Antigravity**, **Claude 데스크톱 앱**, **OpenAI Codex 데스크톱 앱**, **로컬 Llama Chat MCP 탭**)에 붙여넣으면 바로 작동합니다.

---

## 자주 묻는 질문 (FAQ / 문제 해결)

**Q. 설치 전에 모델이나 `llama.cpp`를 미리 받아둬야 하나요?**  
아니요. `install.bat`이 공식 `llama.cpp b13584`와 선택한 모델, 비전(`mmproj`) 파일까지 전부 자동으로 내려받습니다.

**Q. 웹 UI에서 `추론 수준`을 `끔(Off)`이나 `최소(Minimal)`로 두면 오류 나지 않나요?**  
`Muse-Glimmer-1.5` 자체 템플릿은 `low / medium / high / xhigh`만 지원하지만, `ko-ui.js`의 화이트리스트 가드가 그 외 값(`off`, `none`, `minimal` 등)을 자동으로 `low`로 바꿔 보내므로 500 오류 없이 정상 동작합니다.

**Q. 이미지를 새로 수정하거나 그림을 그려달라고 했는데 도구가 없다고 합니다.**  
정상입니다. `Muse-Glimmer-1.5`는 **이미지 인식·분석(비전)**과 **프롬프트 작성**이 가능한 모델이며, 직접 이미지를 그려주는(이미지 생성) 모델은 아닙니다. 웹 이미지 우클릭으로 **ComfyUI 프롬프트**를 뽑아 ComfyUI에서 생성하는 흐름으로 쓰시면 됩니다.

**Q. 확장 프로그램에서 권한 오류(`activeTab` / `Cannot access`)가 뜹니다.**  
`chrome://extensions`(웨일은 `whale://extensions`) → **`Muse-Glimmer 1.5 무검열 로컬 AI`** → **`세부정보`** → **`사이트 액세스`**를 **`모든 사이트에서`**로 바꾼 뒤 확장 카드의 새로고침(`↻`)을 눌러 주세요.

**Q. 설치 전에 내 GPU가 CUDA 12.4를 지원하는지 어떻게 확인하나요?**  
명령 프롬프트(`cmd`)나 PowerShell에 `nvidia-smi`를 입력했을 때 오른쪽 위 **`CUDA Version`**이 `12.4` 이상이면 정상 동작합니다.

---

## 보안 및 주의사항

- `.gguf` 모델 파일은 실행 코드가 포함되지 않는 순수 가중치+메타데이터 파일이며, `llama-server`는 `127.0.0.1` 로컬 주소 바인딩 및 `--cors-origins localhost` 설정으로 외부 웹사이트의 무단 교차 출처 요청을 차단합니다.
- `--agent` 모드는 사용자 승인 후 실제 파일 수정이나 명령 실행이 가능하므로, 승인 팝업 내용을 반드시 확인한 뒤 허용하세요.

## 크레딧 및 라이선스

- 본 런처 및 한국어 UI 패치(`ko-ui.js`), 사이드 패널 확장(`chrome-extension/`): **MIT License**
- 추론 엔진: [ggml-org/llama.cpp](https://github.com/ggml-org/llama.cpp) (MIT)
- 기반 모델: [meta-models/Muse-Glimmer-1.5-30B](https://huggingface.co/meta-models/Muse-Glimmer-1.5-30B)
- 양자화·무검열: [AtomicChat/Muse-Glimmer-1.5-30B-Uncensored-GGUF](https://huggingface.co/AtomicChat/Muse-Glimmer-1.5-30B-Uncensored-GGUF) / [unsloth/Muse-Glimmer-1.5-30B-GGUF](https://huggingface.co/unsloth/Muse-Glimmer-1.5-30B-GGUF) (Apache-2.0)
