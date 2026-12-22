(function () {
  // Muse-Glimmer-1.5 Jinja template only allows: low, medium, high, xhigh.
  // Remap any unsupported reasoning_effort (off, none, minimal, etc.) to "low" to prevent HTTP 500.
  const ALLOWED_EFFORTS = new Set(["low", "medium", "high", "xhigh"]);
  const origFetch = window.fetch;
  if (typeof origFetch === "function") {
    window.fetch = function (input, init) {
      try {
        const url = typeof input === "string" ? input : (input && input.url) || "";
        if (url.includes("/chat/completions") && init && typeof init.body === "string") {
          const parsed = JSON.parse(init.body);
          let changed = false;
          if (parsed && typeof parsed === "object") {
            if (parsed.chat_template_kwargs && typeof parsed.chat_template_kwargs === "object") {
              if (typeof parsed.chat_template_kwargs.reasoning_effort === "string") {
                const eff = parsed.chat_template_kwargs.reasoning_effort.trim().toLowerCase();
                if (eff && !ALLOWED_EFFORTS.has(eff)) {
                  parsed.chat_template_kwargs.reasoning_effort = "low";
                  changed = true;
                }
              }
              if (parsed.chat_template_kwargs.enable_thinking === false) {
                delete parsed.chat_template_kwargs.enable_thinking;
                changed = true;
              }
            }
            if (typeof parsed.reasoning_effort === "string") {
              const topEff = parsed.reasoning_effort.trim().toLowerCase();
              if (topEff && !ALLOWED_EFFORTS.has(topEff)) {
                parsed.reasoning_effort = "low";
                changed = true;
              }
            }
          }
          if (changed) {
            init = Object.assign({}, init, { body: JSON.stringify(parsed) });
          }
        }
      } catch (_) {}
      return origFetch.call(this, input, init);
    };
  }
})();
(function () {
  const EXACT = new Map([
    // Main greeting & input
    ["Hello there", "안녕하세요! 무엇을 도와드릴까요?"],
    ["Type a message or upload files to get started", "메시지를 입력하거나 파일을 첨부해 시작하세요"],
    ["Send", "전송"],
    ["Stop", "중지"],
    ["New", "새 대화"],
    ["New chat", "새 채팅"],
    ["New Chat", "새 채팅"],
    ["Recent conversations", "최근 대화"],
    ["Search", "검색"],
    ["Search settings", "설정 검색"],
    ["Search conversations...", "대화 검색..."],
    ["No conversations yet", "아직 대화가 없습니다"],
    ["No conversations found", "검색된 대화가 없습니다"],
    ["Expand navigation", "사이드바 열기"],
    ["Collapse navigation", "사이드바 닫기"],
    ["Add files, prompts, tools or MCP Servers", "파일, 프롬프트, 도구 또는 MCP 서버 추가"],
    ["Add files", "파일 추가"],
    ["Vision", "이미지 인식"],

    // Bottom bar & agent controls
    ["Set working directory", "작업 폴더 설정"],
    ["Working directory", "작업 폴더"],
    ["Change working directory", "작업 폴더 변경"],
    ["Reasoning effort", "추론 수준"],
    ["Reasoning Effort", "추론 수준"],
    ["Extra High", "최대"],
    ["High", "높음"],
    ["Medium", "보통"],
    ["Low", "낮음"],
    ["Minimal", "최소"],
    ["Off", "끔"],
    ["Auto", "자동"],
    ["Default", "기본값"],
    ["None", "없음"],
    ["Context usage", "기억 용량 (컨텍스트)"],
    ["Context", "기억 용량"],
    ["Average prefill speed", "평균 입력 처리 속도"],
    ["Average decode speed", "평균 생성 속도"],

    // Tool approval & agent status (the screenshot!)
    ["Allow once", "이번 한 번만 허용"],
    ["Allow for this session", "이번 세션 동안 허용"],
    ["Allow always", "항상 허용"],
    ["Always allow", "항상 허용"],
    ["Allow", "허용"],
    ["Deny", "거부"],
    ["Reject", "거부"],
    ["Server Tools", "서버 도구"],
    ["Browser Tools", "브라우저 도구"],
    ["MCP Servers", "MCP 서버"],
    ["Tools", "도구"],
    ["Prompts", "프롬프트"],
    ["Files", "파일"],
    ["Upload files", "파일 업로드"],
    ["Attach files", "파일 첨부"],
    ["Thinking...", "깊게 생각하는 중..."],
    ["Thinking", "생각 과정"],
    ["Thought process", "생각 과정"],
    ["Show thinking", "생각 과정 보기"],
    ["Hide thinking", "생각 과정 숨기기"],
    ["Approved", "허용됨"],
    ["Denied", "거부됨"],
    ["Running...", "실행 중..."],
    ["Completed", "완료됨"],
    ["Error", "오류"],

    // Settings — All tabs (General, Advanced, Composer, Messages, Models, Agent, Voice, Tools, Developer, Import/Export)
    ["Settings", "설정"],
    ["General", "일반"],
    ["Advanced", "고급"],
    ["Advanced settings", "고급 설정"],
    ["Appearance", "화면"],
    ["Display", "표시"],
    ["Developer", "개발자"],
    ["Models", "모델"],
    ["Connections", "연결"],
    ["Import/Export", "가져오기 / 내보내기"],
    ["Back to settings", "설정으로 돌아가기"],
    ["Composer", "입력창"],
    ["Messages", "메시지"],
    ["Agent", "에이전트"],
    ["Voice", "음성"],
    ["Features", "기능"],
    ["Input", "입력"],
    ["Attachments", "첨부 파일"],
    ["File mentions", "파일 멘션"],
    ["Layout", "레이아웃"],
    ["Rendering", "렌더링"],
    ["While generating", "생성 중 표시"],
    ["Statistics", "통계"],
    ["Titles", "제목"],
    ["Other", "기타"],

    // Import / Export tab
    ["Import", "가져오기"],
    ["Export", "내보내기"],
    ["Conversations", "대화 내역"],
    ["Everything", "전체 (대화 + 설정)"],
    ["Delete All", "모두 삭제"],
    ["Delete all conversations", "모든 대화 삭제"],
    ["Permanently delete all conversations and their messages. This action cannot be undone. Consider exporting your conversations first if you want to keep a backup.", "모든 대화와 메시지를 영구 삭제합니다. 되돌릴 수 없으므로 필요하면 먼저 내보내기로 백업하세요."],
    ["Conversations, your settings or both, from a .jsonl, a .zip or a .json. You see what each file holds before anything changes.", ".jsonl, .zip, .json 파일에서 대화나 설정을 가져옵니다. 적용 전에 파일 내용을 미리 확인할 수 있습니다."],
    ["Bring in one or more conversations, your settings, or both at once. You see what each file holds before anything changes; conversations already in your library are left as they are.", "하나 이상의 대화, 설정 또는 둘 다 한 번에 가져옵니다. 적용 전에 파일 내용을 미리 확인할 수 있으며 기존 대화는 그대로 유지됩니다."],
    ["Drop files here or click to browse", "여기에 파일을 끌어다 놓거나 클릭해서 선택하세요"],
    ["A conversation (.jsonl), several in a .zip, settings (.json) or a full backup", "대화 1개(.jsonl), 여러 대화(.zip), 설정(.json) 또는 전체 백업 파일"],
    ["Include API keys and MCP server headers", "API 키 및 MCP 서버 헤더 포함"],
    ["The file will hold your credentials: share it with no one you do not trust.", "파일에 인증 정보가 포함됩니다. 신뢰할 수 없는 사람과 공유하지 마세요."],
    ["Left out by default to keep your credentials safe.", "보안을 위해 기본값에서는 제외됩니다."],
    ["Pick which ones: one is saved as a JSONL file, several as a ZIP.", "원하는 대화를 선택하세요. 1개는 JSONL, 여러 개는 ZIP 파일로 저장됩니다."],
    ["Your chat settings and preferences as a JSON file.", "채팅 설정과 환경설정을 JSON 파일로 저장합니다."],
    ["All conversations and settings in one ZIP, to restore in one drop.", "모든 대화와 설정을 하나의 ZIP 파일로 묶어 한 번에 복원할 수 있습니다."],
    ["Settings exported", "설정을 내보냈습니다"],
    ["Export failed", "내보내기 실패"],
    ["No conversations to export", "내보낼 대화가 없습니다"],
    ["Failed to export conversations", "대화 내보내기에 실패했습니다"],
    ["No conversations to delete", "삭제할 대화가 없습니다"],
    ["All conversations deleted", "모든 대화가 삭제되었습니다"],
    ["Conversation exported", "대화를 내보냈습니다"],
    ["All settings go back to their default values: the server's /props values where it has them. Your conversations are kept.", "모든 설정이 기본값으로 돌아갑니다. 저장된 대화 내역은 유지됩니다."],

    // General & Composer
    ["API Key", "API 키"],
    ["Enable models manager", "모델 관리자 사용"],
    ["Use the Hugging Face Hub API", "Hugging Face Hub API 사용"],
    ["Show system message", "시스템 프롬프트 표시"],
    ["Send message on Enter", "Enter 키로 메시지 전송"],
    ["Show statistics", "통계 표시"],
    ["Speed and token counts under each reply.", "각 답변 아래에 생성 속도와 토큰 수를 표시합니다."],
    ["Enable MCP", "MCP 사용"],
    ["Use your MCP servers in chats.", "채팅에서 MCP 서버 도구를 사용합니다."],
    ["The starting message that defines how model should behave.", "모델의 말투와 동작 방식을 정하는 기본 지침입니다."],
    ["Settings are saved in browser's localStorage", "설정은 이 브라우저의 로컬 저장소에 자동 저장됩니다"],
    ["Live markdown preview in the message input", "입력창 실시간 마크다운 미리보기"],
    ["Show microphone on empty input", "입력창이 비어 있을 때 마이크 버튼 표시"],
    ["Paste long text to file length", "긴 텍스트 붙여넣기 시 파일 변환 기준 길이"],
    ["Parse PDF as image", "PDF를 이미지로 변환해 읽기"],
    ["PDF image DPI", "PDF 이미지 해상도 (DPI)"],
    ["Maximum image resolution (megapixels)", "최대 이미지 해상도 (메가픽셀)"],
    ["Copy text attachments as plain text", "텍스트 첨부 파일을 일반 텍스트로 복사"],
    ["Show full path in mentions", "파일 멘션에 전체 경로 표시"],
    ["Mention search depth", "파일 멘션 검색 깊이"],
    ['Enable "Continue" button', '"계속 생성" 버튼 표시'],
    ["Show draft badges in the models selector button", "모델 선택 버튼에 드래프트 배지 표시"],

    // Messages, Display, Models
    ["Conversation title", "대화 제목"],
    ["Use first non-empty line for the conversation title", "첫 번째 줄을 대화 제목으로 사용"],
    ["Generate title with LLM", "AI로 대화 제목 자동 생성"],
    ["LLM title generation prompt", "AI 제목 생성 프롬프트"],
    ["Compaction prompt", "대화 압축 프롬프트"],
    ["Compaction preserved steps", "압축 시 유지할 최근 단계 수"],
    ["Show statistics for individual agentic turns", "에이전트 턴별 세부 통계 표시"],
    ["Always show message statistics", "메시지 통계 항상 표시"],
    ["Show thought in progress", "생각 과정 실시간 표시"],
    ["Show tool call in progress", "도구 호출 실시간 표시"],
    ["Always show tool call content", "도구 호출 내용 항상 펼치기"],
    ["Tool call argument to show", "표시할 도구 인자"],
    ["Tool call argument to show, per tool", "도구별 표시 인자 설정"],
    ["Render user content as Markdown", "내 메시지도 마크다운으로 표시"],
    ["Render thinking as Markdown", "생각 과정을 마크다운으로 표시"],
    ["Use full height code blocks", "코드 블록 전체 높이 표시"],
    ["Disable automatic scroll", "자동 스크롤 끄기"],
    ["Single-row chat form for short messages", "짧은 메시지용 한 줄 입력창"],
    ["Always show sidebar on desktop", "데스크톱에서 사이드바 항상 표시"],
    ["Conversation tabs", "대화 탭 사용"],
    ["Show raw model names", "원본 모델 파일명 표시"],
    ["Show quantization in the models selector button", "모델 선택 버튼에 양자화 표시"],
    ["Show model tags", "모델 태그 표시"],
    ["Show model modalities & capabilities in models selector", "모델 선택기에 지원 기능(비전 등) 표시"],
    ["Show all model badges in models selector", "모델 선택기에 모든 배지 표시"],
    ["Show organization name in model selector", "모델 선택기에 제작사명 표시"],
    ["Always show organization names on mobile", "모바일에서도 제작사명 항상 표시"],
    ["Show build version information", "빌드 버전 정보 표시"],
    ["Group models by family", "모델 계열별 그룹화"],

    // Voice & Agent & Developer
    ["Voice input", "음성 입력"],
    ["Automatic", "자동"],
    ["Always dictate", "항상 받아쓰기"],
    ["Transcription model", "음성 인식 모델"],
    ["Microphone", "마이크"],
    ["Transcribe voice messages", "음성 메시지 텍스트 변환"],
    ["Boost quiet speech", "작은 목소리 증폭"],
    ["Noise suppression", "노이즈 억제"],
    ["Echo cancellation", "에코 제거"],
    ["Automatic gain", "자동 음량 조절"],
    ["Transcription language", "음성 인식 언어"],
    ["MCP servers", "MCP 서버"],
    ["Agentic turns", "에이전트 최대 연속 횟수"],
    ["MCP request timeout (seconds)", "MCP 요청 제한 시간 (초)"],
    ["Pre-fill KV cache after response", "응답 후 KV 캐시 미리 채우기"],
    ["Disable reasoning content parsing", "추론 내용 분리 파싱 끄기"],
    ["Exclude reasoning from context", "컨텍스트에서 추론 내용 제외"],
    ["Enable raw output toggle", "원문 출력 전환 버튼 표시"],
    ["Symbolic math (nerdamer)", "기호 수학 계산 (nerdamer)"],
    ["Custom JSON", "사용자 지정 JSON"],
    ["Custom CSS", "사용자 지정 CSS"],
    ["Custom JSON and CSS", "사용자 지정 JSON 및 CSS"],
    ["System Message", "시스템 프롬프트"],
    ["System message", "시스템 프롬프트"],
    ["System Prompt", "시스템 프롬프트"],
    ["Sampling & Penalties", "샘플링 및 페널티"],
    ["Sampling", "샘플링"],
    ["Penalties", "페널티"],
    ["Temperature", "온도 (Temperature)"],
    ["Dynamic temperature range", "동적 온도 범위"],
    ["Dynamic temperature exponent", "동적 온도 지수"],
    ["XTC probability", "XTC 확률"],
    ["XTC threshold", "XTC 임계값"],
    ["Typical P", "Typical P"],
    ["Samplers", "샘플러 순서"],
    ["Backend sampling", "백엔드 샘플링"],
    ["Repeat last N", "반복 검사 범위 (Last N)"],
    ["Repeat penalty", "반복 페널티"],
    ["Presence penalty", "존재 페널티"],
    ["Frequency penalty", "빈도 페널티"],
    ["DRY multiplier", "DRY 배수"],
    ["DRY base", "DRY 기준값"],
    ["DRY allowed length", "DRY 허용 길이"],
    ["DRY penalty last N", "DRY 페널티 범위"],
    ["Max tokens", "최대 출력 토큰"],
    ["Save settings", "설정 저장"],
    ["Save", "저장"],
    ["Cancel", "취소"],
    ["Close", "닫기"],
    ["Reset", "초기화"],
    ["Reset to default", "기본값으로 초기화"],
    ["Reset to defaults", "기본값으로 초기화"],
    ["Reset view", "화면 초기화"],
    ["Custom", "사용자 지정"],
    ["Theme", "테마"],
    ["Light", "라이트"],
    ["Dark", "다크"],
    ["System", "시스템 설정"],
    ["Language", "언어"],

    // All 87 Settings help descriptions
    ["Choose the color theme for the interface. You can choose between System (follows your device settings), Light, or Dark.", "화면 색상 테마를 선택합니다. 시스템 설정, 라이트, 다크 중 고를 수 있습니다."],
    ["Adds Models to the sidebar and \"Manage models\" to the model selector, to see, load and configure the models on the server.", "사이드바에 '모델' 메뉴와 모델 선택기에 '모델 관리'를 추가해 서버의 모델을 조회·로딩·설정합니다."],
    ["Fetch model details (avatars, context length, chat template) from the Hugging Face Hub API, and with the models manager on, let the search find models on the Hub to view and download.", "Hugging Face Hub API에서 모델 상세 정보(아이콘, 컨텍스트 길이, 템플릿)를 가져오고, 모델 관리자가 켜져 있으면 Hub 모델 검색·다운로드를 지원합니다."],
    ["Display the system message at the top of each conversation.", "각 대화 맨 위에 시스템 프롬프트를 표시합니다."],
    ["On pasting long text, it will be converted to a file. You can control the file length by setting the value of this parameter. Value 0 means disable.", "긴 텍스트를 붙여넣으면 자동으로 파일로 변환합니다. 기준 글자 수를 지정할 수 있으며 0이면 비활성화됩니다."],
    ["Use Enter to send messages, and Shift + Enter or Ctrl/Cmd + Enter for new lines. When disabled, and always on a touch screen, Enter adds a line and Ctrl/Cmd + Enter sends.", "Enter로 메시지를 전송하고 Shift+Enter 또는 Ctrl/Cmd+Enter로 줄바꿈합니다. 끄면 Enter가 줄바꿈, Ctrl/Cmd+Enter가 전송이 됩니다."],
    ["Render the markdown in the message input as you write it: every line but the one you are on shows as it will look in the conversation. When disabled, the input shows the plain markdown text.", "입력창에 글을 쓸 때 마크다운을 실시간으로 미리 보여줍니다. 끄면 일반 마크다운 원문으로 표시됩니다."],
    ["Show the microphone beside the send button while the message is empty, whenever voice input is available (see Voice).", "음성 입력이 가능할 때 입력창이 비어 있으면 전송 버튼 옆에 마이크 아이콘을 표시합니다."],
    ["Enable \"Continue\" button for assistant messages, including reasoning models.", "AI 답변이 길거나 끊겼을 때 이어서 생성하는 '계속 생성' 버튼을 표시합니다."],
    ["Choose how conversation titles are generated. The first non-empty line uses a fast deterministic rule; the LLM option uses a model-generated title from the first message exchange.", "대화 제목 생성 방식을 선택합니다. 첫 줄 사용은 즉시 적용되고, AI 생성은 첫 대화를 요약해 제목을 짓습니다."],
    ["Optional template for the title generation prompt. Use {{USER}} for the user message and {{ASSISTANT}} for the assistant message.", "제목 생성에 쓸 사용자 지정 프롬프트입니다. {{USER}}와 {{ASSISTANT}} 변수를 사용할 수 있습니다."],
    ["Optional override for the instruction sent to the model when compacting a conversation.", "대화를 압축할 때 모델에 보내는 기본 지침을 직접 수정할 수 있습니다."],
    ["Last steps a compaction keeps as written after the summary: a user message, or an assistant message with its tool results.", "대화 압축 후 요약 뒤에 원문 그대로 유지할 최근 단계 수입니다."],
    ["When copying a message with text attachments, combine them into a single plain text string instead of a special format that can be pasted back as attachments.", "텍스트 첨부 파일이 있는 메시지를 복사할 때 하나의 일반 텍스트로 합쳐서 복사합니다."],
    ["Parse PDF as image instead of text. Automatically falls back to text processing for non-vision models.", "PDF를 텍스트 대신 이미지로 변환해 읽습니다. 비전 미지원 모델에서는 자동으로 텍스트로 처리합니다."],
    ["Pixels per inch each PDF page renders as when it is parsed as images. 108 is the default; 216 is a good fit for dense tables.", "PDF를 이미지로 읽을 때의 해상도(DPI)입니다. 기본값 108이며 촘촘한 표가 많으면 216을 권장합니다."],
    ["Images larger than this will be resized before sending to server. Set to 0 to disable.", "이 크기보다 큰 이미지는 서버 전송 전에 크기를 줄입니다. 0이면 원본 크기를 유지합니다."],
    ["Display per-turn statistics (tokens, duration) under each turn in agentic responses. Shown only when \"Show statistics\" is on.", "에이전트 응답의 각 턴 아래에 토큰 수와 소요 시간을 표시합니다. ('통계 표시'가 켜져 있을 때만 동작)"],
    ["Keep the generation statistics under every message in view. When off, they show under the latest exchange and appear on earlier messages when you point at them. Message actions always work that way.", "모든 메시지 아래에 생성 통계를 항상 표시합니다. 끄면 최신 답변에만 표시되고 이전 답변은 마우스를 올릴 때 나타납니다."],
    ["Expand thought process by default when generating messages.", "메시지 생성 중 AI의 생각 과정을 기본으로 펼쳐서 보여줍니다."],
    ["Expand tool call details while the call is being generated and executed, and collapse them again once its result is in. Mirrors \"Show thought in progress\". Tool calls you expand or collapse by hand keep your choice.", "도구가 실행되는 동안 상세 내용을 펼쳤다가 끝나면 자동으로 접습니다. 직접 펼치거나 접은 항목은 유지됩니다."],
    ["Keep tool call details expanded after completion. Takes precedence over \"Show tool call in progress\", which only covers the in-flight phases.", "도구 실행이 끝난 뒤에도 상세 내용을 접지 않고 계속 펼쳐 둡니다."],
    ["A tool call's line shows this argument when the call has it, for any tool, built-in or MCP. Calls without it read as a plain sentence, e.g. \"Read package.json\". Settings > Tools can pick another argument for each tool. Leave it empty to always use the sentence.", "도구 호출 줄에 표시할 기본 인자 이름입니다. 비워 두면 자연스러운 문장 형태로 표시됩니다."],
    ["Render user messages using markdown formatting in the chat. Turn this off to keep a message exactly as typed; @-mention badges show either way.", "내가 보낸 메시지도 마크다운 서식으로 표시합니다. 끄면 입력한 원문 그대로 표시됩니다."],
    ["Render the reasoning/thinking block content as formatted Markdown instead of plain text.", "AI의 생각 과정(Thinking) 내용을 일반 텍스트 대신 마크다운 서식으로 표시합니다."],
    ["Always display code blocks at their full natural height, overriding any height limits.", "코드 블록의 높이 제한을 없애고 전체 길이를 그대로 표시합니다."],
    ["Stop the view from following new content while messages stream, so you control the viewport position yourself.", "답변이 생성될 때 화면이 자동으로 아래로 스크롤되지 않게 끕니다."],
    ["On desktop, keep a one-line message on the same row as the + button, the model selector and the send button. A second line, or a line too long for the row, brings back the two-row form.", "PC 화면에서 짧은 한 줄 메시지를 입력할 때 입력창과 버튼을 한 줄로 깔끔하게 배치합니다."],
    ["Always keep the sidebar visible on desktop instead of auto-hiding it.", "PC 화면에서 왼쪽 사이드바를 자동 숨김하지 않고 항상 열어 둡니다."],
    ["Show open chats as browser-style tabs above the conversation, one per open chat. When disabled, only one chat is shown at a time.", "열려 있는 대화들을 상단에 브라우저 탭처럼 나란히 표시합니다."],
    ["Display full raw model identifiers (e.g. \"ggml-org/GLM-4.7-Flash-GGUF:Q8_0\") instead of parsed names with badges.", "정리된 모델 이름 대신 원본 전체 모델 식별자(파일명/경로)를 그대로 표시합니다."],
    ["Keep the quantization (e.g. Q8_0, Q4_K_M) on the model shown in the selector button. The models list and the models manager always show it.", "모델 선택 버튼에 양자화 정보(Q4_K_M, Q8_0 등)를 함께 표시합니다."],
    ["Display model tags (e.g. \"vision\", \"reasoning\") next to model names throughout the interface.", "모델 이름 옆에 기능 태그(vision, reasoning 등)를 표시합니다."],
    ["Show the modality and capability icons (vision, audio, reasoning, tools) on the models selector rows.", "모델 선택 목록에 지원 기능 아이콘(이미지, 음성, 추론, 도구)을 표시합니다."],
    ["Keep the quantization and draft badges (e.g. Q8_0, MTP) on the model shown in the selector button. Off keeps the button to the model name alone; the badges stay in the list.", "모델 선택 버튼에 양자화 및 드래프트 배지를 함께 표시합니다."],
    ["The models selector list shows the parameters, quantization and drafts of each model. On, it also shows the rest of its badges: tags (e.g. \"chat\", \"Instruct\") and aliases.", "모델 선택 목록에 모든 태그와 별칭 배지를 함께 표시합니다."],
    ["Display the organization name alongside model names in the models selector: its button, and the rows of its dropdown and sheet.", "모델 선택기에 모델 제작사/조직 이름을 함께 표시합니다."],
    ["Keep organization names on a phone too, where the model selector is narrow. Applies only while organization names are always shown.", "좁은 모바일 화면에서도 모델 제작사 이름을 계속 표시합니다."],
    ["Display the current build version in the bottom-right corner of the interface.", "화면 오른쪽 아래에 현재 빌드 버전 정보를 표시합니다."],
    ["Display the full file system path inside file and folder @-mention badges instead of just the file or folder name.", "파일·폴더 @멘션 배지에 이름 대신 전체 경로를 표시합니다."],
    ["Group models into families (e.g. \"Qwen\") in the model picker and the models manager. Turn it off to list every model on its own.", "모델 선택기에서 같은 계열(예: Qwen) 모델끼리 묶어서 보여줍니다."],
    ["How your voice reaches the chat.", "음성 입력이 채팅에 전달되는 방식을 선택합니다."],
    ["Turns speech into text for a chat model without audio input.", "오디오 입력이 없는 채팅 모델을 위해 음성을 텍스트로 변환합니다."],
    ["The microphone you record from.", "녹음에 사용할 마이크 장치를 선택합니다."],
    ["Write down what was said in each voice message, to read under its waveform. The chat model writes it, and a model without audio input gets it in place of the audio.", "음성 메시지의 내용을 텍스트로 변환해 파형 아래에 표시합니다."],
    ["Raise quiet speech to a level the model hears well, up to eight times louder, so a quiet microphone or a voice from afar is still understood. Only speech is measured, never the silence around it, and loud speech is left as it is.", "작은 목소리나 먼 소리도 잘 인식하도록 음성 구간만 최대 8배까지 증폭합니다."],
    ["Let the browser filter background noise out of what the microphone records. Off, the model gets the raw signal, which speech models take well.", "브라우저가 마이크 배경 소음을 줄여줍니다. 끄면 원본 음성이 그대로 전달됩니다."],
    ["Let the browser remove what your speakers play from the recording. It makes the system treat a recording as a call, which can lower or pause music and other sound while you record.", "스피커 소리가 마이크에 섞여 들어가는 울림(에코)을 제거합니다."],
    ["Let the browser even out how loud you sound. It fades the microphone in, so the first words of a recording can come out quiet.", "마이크 음량을 자동으로 일정하게 맞춥니다."],
    ["The language you speak, as a two-letter code such as en or de, passed to the transcription. Leave it empty to let the model tell.", "음성 인식 언어 코드(예: ko, en)를 지정합니다. 비워 두면 자동 감지합니다."],
    ["Argument shown in the line of each tool, by tool name, as a JSON object. Use the Tools tab to edit.", "도구별로 표시할 인자를 JSON 형식으로 지정합니다. '도구' 탭에서 편집하세요."],
    ["Maximum number of tool execution cycles before stopping (prevents infinite loops).", "무한 루프를 막기 위한 에이전트 도구 최대 연속 실행 횟수입니다."],
    ["Timeout for individual MCP tool calls.", "개별 MCP 도구 호출의 최대 대기 시간(초)입니다."],
    ["How many directory levels below the working directory the @-mention file search descends. Larger values surface deeply nested files but take longer on large trees.", "@멘션 파일 검색 시 하위 폴더를 몇 단계까지 탐색할지 정합니다."],
    ["Controls the randomness of the generated text by affecting the probability distribution of the output tokens. Higher = more random, lower = more focused.", "답변의 창의성/무작위성을 조절합니다. 높을수록 다양하고, 낮을수록 일관된 답을 냅니다."],
    ["Addon for the temperature sampler. The added value to the range of dynamic temperature, which adjusts probabilities by entropy of tokens.", "토큰 불확실성(엔트로피)에 따라 온도를 유동적으로 조절하는 범위입니다."],
    ["Addon for the temperature sampler. Smoothes out the probability redistribution based on the most probable token.", "동적 온도 적용 시 확률 분포를 부드럽게 조절하는 지수입니다."],
    ["Keeps only k top tokens.", "확률이 가장 높은 상위 K개 토큰만 후보로 남깁니다."],
    ["Limits tokens to those that together have a cumulative probability of at least p", "누적 확률이 P 이상이 되는 상위 토큰들만 후보로 사용합니다."],
    ["Limits tokens based on the minimum probability for a token to be considered, relative to the probability of the most likely token.", "가장 확률 높은 토큰 대비 최소 확률 비율(Min P) 미만인 후보를 제외합니다."],
    ["XTC sampler cuts out top tokens; this parameter controls the chance of cutting tokens at all. 0 disables XTC.", "상위 뻔한 표현을 걸러내는 XTC 샘플러의 적용 확률입니다. 0이면 끕니다."],
    ["XTC sampler cuts out top tokens; this parameter controls the token probability that is required to cut that token.", "XTC 샘플러가 토큰을 제외할 기준 확률 임계값입니다."],
    ["Sorts and limits tokens based on the difference between log-probability and entropy.", "로그 확률과 엔트로피 차이를 기준으로 자연스러운 토큰만 남깁니다."],
    ["The maximum number of token per output. Use -1 for infinite (no limit).", "한 번에 생성할 최대 토큰 수입니다. -1이면 제한이 없습니다."],
    ["The order at which samplers are applied, in simplified way. Default is \"top_k;typ_p;top_p;min_p;temperature\": top_k->typ_p->top_p->min_p->temperature", "샘플러가 적용되는 순서입니다. 기본값은 top_k → typ_p → top_p → min_p → temperature 입니다."],
    ["Enable backend-based samplers. When enabled, supported samplers run on the accelerator backend for faster sampling.", "GPU/백엔드에서 샘플링을 직접 처리해 속도를 높입니다."],
    ["Last n tokens to consider for penalizing repetition", "반복 페널티를 계산할 때 참고할 최근 토큰 수입니다."],
    ["Controls the repetition of token sequences in the generated text", "같은 단어나 문장이 반복되는 정도를 억제합니다."],
    ["Limits tokens based on whether they appear in the output or not.", "이미 한 번 등장한 토큰의 재등장을 억제해 새로운 주제를 유도합니다."],
    ["Limits tokens based on how often they appear in the output.", "자주 등장한 토큰일수록 다시 나올 확률을 낮춥니다."],
    ["DRY sampling reduces repetition in generated text even across long contexts. This parameter sets the DRY sampling multiplier.", "긴 글에서도 반복을 줄이는 DRY 샘플링의 강도(배수)입니다."],
    ["DRY sampling reduces repetition in generated text even across long contexts. This parameter sets the DRY sampling base value.", "DRY 샘플링의 기본 지수 값입니다."],
    ["DRY sampling reduces repetition in generated text even across long contexts. This parameter sets the allowed length for DRY sampling.", "DRY 샘플링에서 반복을 허용할 최소 길이입니다."],
    ["DRY sampling reduces repetition in generated text even across long contexts. This parameter sets DRY penalty for the last n tokens.", "DRY 페널티를 적용할 최근 토큰 범위입니다."],
    ["After each response, re-submit the conversation to pre-fill the server KV cache. Makes the next turn faster since the prompt is already encoded while you read the response.", "답변 직후 다음 질문을 위해 서버 KV 캐시를 미리 채워 두어 다음 응답 속도를 높입니다."],
    ["Send reasoning_format=none so the server returns thinking tokens inline instead of extracting them into a separate field.", "생각 과정(Thinking)을 분리하지 않고 본문에 그대로 함께 출력합니다."],
    ["Strip thinking from previous messages before sending. When off, thinking is sent back via the reasoning_content field so the model sees its own chain-of-thought across turns.", "이전 대화의 생각 과정을 빼고 보냅니다. 끄면 이전 추론 맥락까지 함께 전달됩니다."],
    ["Show toggle button to display messages as plain text instead of Markdown-formatted content", "메시지를 마크다운 대신 원문 텍스트로 보는 전환 버튼을 표시합니다."],
    ["Pre-load nerdamer in the run_javascript sandbox for symbolic computation: simplify, diff, integrate, solve, and more.", "JavaScript 실행 환경에 기호 수학(미분·적분·방정식 풀이) 라이브러리(nerdamer)를 미리 불러옵니다."],
    ["Custom JSON parameters to send to the API. Must be valid JSON format.", "API 요청에 추가로 보낼 사용자 지정 JSON 파라미터입니다. 올바른 JSON 형식이어야 합니다."],
    ["CSS injected into the page at runtime. Set it here, or ship it server side via the --ui-config customCss field.", "화면 디자인을 바꿀 사용자 지정 CSS를 입력합니다."],
    ["You are a helpful assistant. Answer briefly and ask when something is unclear.", "도움이 되는 AI 비서입니다. 간결하게 답하고 불분명한 점은 되물어 보세요."],

    // Common actions
    ["Copy", "복사"],
    ["Copied", "복사됨"],
    ["Edit", "수정"],
    ["Delete", "삭제"],
    ["Rename", "이름 변경"],
    ["Regenerate", "다시 생성"],
    ["Continue", "계속 생성"],
    ["Export", "내보내기"],
    ["Import", "가져오기"],
    ["Confirm", "확인"],
    ["OK", "확인"],
    ["Clear", "지우기"],
    ["Clear all", "모두 지우기"],
    ["Select folder", "폴더 선택"],
    ["Select", "선택"],
    ["Apply", "적용"],
    ["Back", "뒤로"],
    ["Done", "완료"],
    ["Today", "오늘"],
    ["Yesterday", "어제"],
    ["Previous 7 days", "최근 7일"],
    ["Previous 30 days", "최근 30일"],
    ["Older", "이전"],

    // llama.cpp b13584 missing settings labels (11)
    ["Enable MCP and browser tools", "MCP 및 브라우저 도구 활성화"],
    ["Enable Models Manager", "모델 관리자 활성화"],
    ["Search Hugging Face models", "Hugging Face 모델 검색"],
    ["Show advanced settings", "고급 설정 표시"],
    ["Show work in progress", "작업 진행 과정 자동 펼치기"],
    ["Model names", "모델 이름 표시 방식"],
    ["Compact automatically", "대화 자동 압축"],
    ["Auto-compact context budget (%)", "자동 압축 컨텍스트 한도 (%)"],
    ["Top K", "상위 K (Top K)"],
    ["Top P", "누적 확률 (Top P)"],
    ["Min P", "최소 확률 (Min P)"],

    // llama.cpp b13584 missing settings descriptions (12 static)
    ["Let the model call tools in chats: your MCP servers, and the tools that run in the browser (current time, JavaScript sandbox, search chats).", "대화 중 모델이 MCP 서버와 브라우저 내장 도구(현재 시각, JavaScript 샌드박스, 대화 검색)를 호출할 수 있게 합니다."],
    ["Adds Models to the sidebar, to load and configure models.", "사이드바에 모델 메뉴를 추가해 모델을 불러오고 설정할 수 있게 합니다."],
    ["Let the search look for models on Hugging Face too, besides the suggested ones.", "추천 모델 외에 Hugging Face에 올라온 모델도 함께 검색합니다."],
    ["Tells the model how to respond.", "모델이 어떤 말투와 규칙으로 답할지 지정합니다."],
    ["When off, Enter adds a new line and Ctrl/Cmd + Enter sends.", "끄면 Enter는 줄바꿈이 되고 Ctrl/Cmd + Enter로 전송합니다."],
    ["Counterpart of the conversation title radio; stored and synced without a dedicated UI field.", "대화 제목 설정과 연동되어 별도 입력 칸 없이 저장·동기화됩니다."],
    ["Expand the thought process and the tool calls of a reply while it generates, and fold them again once it is done. Sections you expand or collapse by hand keep your choice.", "답변 생성 중에는 생각 과정과 도구 호출을 펼치고 완료되면 다시 접습니다. 직접 펼치거나 접은 영역은 선택 상태가 유지됩니다."],
    ["A tool call's line shows this argument when the call has it, for any tool, built-in or MCP. Calls without it read as a plain sentence, e.g. \"Read package.json\". The tools panel beside the chat form can pick another argument for each tool. Leave it empty to always use the sentence.", "내장·MCP 도구 호출 줄에 해당 인자가 있으면 표시하고, 없으면 일반 문장(예: \"Read package.json\")으로 보여줍니다. 비워 두면 항상 문장으로 표시합니다."],
    ["Show open chats as tabs above the conversation.", "열려 있는 대화를 상단에 탭 형태로 표시합니다."],
    ["Short: the name alone. Detailed: the organization and every badge too. Raw: the full identifier, e.g. \"ggml-org/GLM-4.7-Flash-GGUF:Q8_0\".", "짧게: 모델명만 표시. 자세히: 조직명과 배지 포함. 원본: 전체 식별자 표시 (예: \"ggml-org/GLM-4.7-Flash-GGUF:Q8_0\")."],
    ["Summarize an agentic conversation once it reaches the budget below: before a message goes out, between the steps of a run, and when a run ends. A run that overflows the model context is compacted and runs again once.", "에이전트 대화가 아래 한도에 도달하면 전송 전·단계 사이·실행 종료 시 자동 요약합니다. 컨텍스트를 넘기면 압축 후 한 번 다시 실행합니다."],
    ["The percentage of the model context an agentic conversation may hold, keeping room for a response of Max tokens when that is set. Past it the conversation is compacted; below it nothing is summarized.", "에이전트 대화가 사용할 모델 컨텍스트 비율입니다(최대 토큰 여유 포함). 이 비율을 넘으면 압축하고, 아래면 요약하지 않습니다."],

    // llama.cpp b13584 UI components, section headers, tooltips & placeholders (32+)
    ["Leave system message", "시스템 메시지 입력"],
    ["Skip reasoning", "추론 건너뛰기"],
    ["Choose working directory", "작업 폴더 선택"],
    ["Delete Message", "메시지 삭제"],
    ["Fork Conversation", "대화 분기하기"],
    ["Enter fork name", "분기할 대화 이름 입력"],
    ["Edit your message...", "메시지를 수정하세요..."],
    ["Discard changes?", "변경 사항을 취소할까요?"],
    ["Put back the value before this change", "변경 전 값으로 되돌리기"],
    ["Archived", "보관됨"],
    ["Suggested models", "추천 모델"],
    ["On Hugging Face", "Hugging Face에서 찾기"],
    ["In messages", "메시지 내용에서"],
    ["Cancel download", "다운로드 취소"],
    ["Delete model", "모델 삭제"],
    ["Archive Conversation", "대화 보관"],
    ["Delete Conversation", "대화 삭제"],
    ["Search or create a group", "그룹 검색 또는 새 그룹 만들기"],
    ["System message...", "시스템 메시지..."],
    ["Search models...", "모델 검색..."],
    ["Search groups", "그룹 검색"],
    ["Enter your API key...", "API 키 입력..."],
    ["Maximum reasoning effort with extended context usage", "최대 추론 수준 (컨텍스트 더 많이 사용)"],
    ["Chat", "채팅"],
    ["Writing", "작성"],
    ["Data", "데이터"],
    ["Hugging Face", "Hugging Face"],
    ["Names", "이름 표시"],
    ["Agent loop", "에이전트 루프"],
    ["Compaction", "대화 압축"],
    ["Tool calls", "도구 호출"],
    ["Requests", "요청"],
    ["Paste token here", "여기에 토큰 붙여넣기"],
    ["Search resources...", "리소스 검색..."],
    ["Refresh resources", "리소스 새로고침"],
    ["Download content", "콘텐츠 다운로드"],
    ["Add MCP server", "MCP 서버 추가"],
    ["Search your models", "내 모델 검색"],
    ["Search...", "검색..."],
    ["Search models on Hugging Face", "Hugging Face 모델 검색"],
    ["Conversation title", "대화 제목"],
    ["No items found", "항목이 없습니다"]
  ]);

  const PARTIAL_PATTERNS = [
    [/^Allow use of\s*$/i, "다음 도구 사용을 허용할까요: "],
    [/^\s*from\s*$/i, " — 출처: "],
    [/^Allow use of\s+(.+?)\s+from\s+(.+?)\??$/i, (_, tool, src) => `${src}의 '${tool}' 도구 사용을 허용할까요?`],
    [/^Set the API Key if you are using .+ option for the server\.$/i, "서버에서 --api-key 옵션을 사용할 때 API 키를 입력합니다."],
    [/^Configure MCP servers as a JSON list\. Edit them in the (.+) section\.$/i, "MCP 서버를 JSON 목록으로 구성합니다. $1 탭에서 편집할 수 있습니다."],
    [/^Last steps a compaction keeps as written after the summary:.*Past (\d+)% of the model context, the older ones are summarized too\.$/i, "압축 후 요약 뒤에 원문 그대로 유지할 최근 단계 수입니다. 모델 컨텍스트의 $1%를 넘으면 오래된 단계도 함께 요약됩니다."],
    [/^Default:\s*(.+)$/i, "기본값: $1"],
    [/^(\d+(?:\.\d+)?)%\s*used$/i, "$1% 사용됨"],
    [/^([0-9.,]+[KMG]?)\s*remaining$/i, "$1 남음"],
    [/^Thought for\s+(.+)$/i, "$1 동안 추론함"],
    [/^Searched\s+(\d+)\s+times?$/i, "검색 $1회"],
    [/^Searched once$/i, "검색 1회"]
  ];

  function translateText(raw) {
    const trimmed = raw.trim().replace(/\s+/g, " ");
    if (!trimmed) return null;
    if (EXACT.has(trimmed)) {
      return raw.replace(raw.trim(), EXACT.get(trimmed));
    }
    for (const [re, rep] of PARTIAL_PATTERNS) {
      if (re.test(trimmed)) {
        const replaced = trimmed.replace(re, rep);
        if (replaced !== trimmed) {
          return raw.replace(raw.trim(), replaced);
        }
      }
    }
    return null;
  }

  function isSkippedNode(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "CODE" || tag === "PRE" || tag === "TEXTAREA" || tag === "INPUT") {
      return true;
    }
    if (el.isContentEditable || el.getAttribute("contenteditable") === "true" || el.getAttribute("role") === "textbox") {
      return true;
    }
    if (el.classList && (el.classList.contains("cm-editor") || el.classList.contains("cm-content") || el.classList.contains("cm-placeholder"))) {
      return true;
    }
    return false;
  }

  function walkAndTranslate(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      const parent = root.parentElement;
      if (!parent || isSkippedNode(parent)) return;
      if (parent.closest("pre, code, textarea, [contenteditable], .cm-editor, [role='textbox']")) return;
      const next = translateText(root.nodeValue);
      if (next !== null && next !== root.nodeValue) {
        root.nodeValue = next;
      }
      return;
    }
    if (root.nodeType !== 1) return;
    if (isSkippedNode(root)) {
      if (root.placeholder) {
        if (root.placeholder.trim() === "Type a message...") {
          root.placeholder = "메시지를 입력하세요...";
        } else {
          const np = translateText(root.placeholder);
          if (np !== null) root.placeholder = np;
        }
      }
      return;
    }
    for (const attr of ["placeholder", "aria-label", "title"]) {
      const v = root.getAttribute && root.getAttribute(attr);
      if (v) {
        const nv = translateText(v);
        if (nv !== null && nv !== v) root.setAttribute(attr, nv);
      }
    }
    // Also handle compact description blocks that contain inline <code> tags (e.g. Settings help text)
    if ((root.tagName === "P" || root.tagName === "DIV" || root.tagName === "SPAN") &&
        root.children.length > 0 && root.children.length <= 4 &&
        !root.querySelector("button, input, select, textarea, a, div, p, ul, ol, table")) {
      const combined = (root.textContent || "").trim().replace(/\s+/g, " ");
      const nt = translateText(combined);
      if (nt !== null && nt !== combined) {
        root.textContent = nt;
        return;
      }
    }
    const children = root.childNodes;
    for (let i = 0; i < children.length; i++) {
      walkAndTranslate(children[i]);
    }
  }

  let scheduled = false;
  function scheduleRun() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      walkAndTranslate(document.body);
    });
  }

  function init() {
    document.documentElement.lang = "ko";
    if (!document.getElementById("ko-ui-cm-style") && document.head) {
      const st = document.createElement("style");
      st.id = "ko-ui-cm-style";
      st.textContent =
        '.cm-placeholder { font-size: 0 !important; } ' +
        '.cm-placeholder::after { content: "메시지를 입력하세요..."; font-size: 14px; color: #888; }';
      document.head.appendChild(st);
    }
    walkAndTranslate(document.body);
    const observer = new MutationObserver(() => scheduleRun());
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
