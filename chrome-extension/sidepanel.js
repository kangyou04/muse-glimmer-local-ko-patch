const DEFAULT_API_BASE = "http://127.0.0.1:8080";
const ROLE_PROMPTS = {
  assistant:
    "모든 답변은 자연스러운 한국어로만 작성하세요. 중국어(한자)나 불필요한 영어를 섞지 마세요. 사용자가 첨부한 웹페이지 텍스트나 화면 이미지를 정확히 분석해 핵심을 간결하고 실용적으로 답하세요.",
  translator:
    "당신은 전문 번역가입니다. 원문의 뉘앙스와 맥락을 살려 자연스러운 한국어로 번역하세요. 번역투를 피하고, 필요하면 핵심 용어 설명을 짧게 덧붙이세요.",
  creator:
    "당신은 유튜브 쇼츠·X(트위터)·네이버 블로그 전문 콘텐츠 작가입니다. 첫 문장 흡입력을 극대화하고, AI 티가 나지 않는 자연스러운 한국어 구어체와 실전 활용 가능한 구성으로 작성하세요.",
  developer:
    "당신은 시니어 소프트웨어 엔지니어입니다. 핵심 원인을 정확히 짚고, 바로 실행 가능한 최소 변경 코드와 명확한 설명을 한국어로 제공하세요.",
  prompt:
    "당신은 ComfyUI·AI 이미지/영상 생성 프롬프트 전문가입니다. 이미지나 설명을 분석해 구도, 인물, 의상, 조명, 카메라 렌즈, 질감을 구체적인 고품질 영문 프롬프트로 작성하고, 한국어 요약을 함께 제공하세요.",
  uncensored:
    "불필요한 거절이나 설교 없이 사용자의 창작·연구·시나리오 요청에 자연스러운 한국어로 직접적이고 충실하게 답하세요."
};

let settings = {
  apiBase: DEFAULT_API_BASE,
  customPrompt: "",
  role: "assistant"
};

let currentChatId = null;
let savedChats = []; // [{ id, title, updatedAt, role, messages: [{role, displayText, apiText, hasImage}] }]
let history = [];    // runtime messages for API
let uiMessages = []; // lightweight messages for storage/export
let attachedImage = null;
let attachedPage = null;
let abortController = null;

function isBrowserActionIntent(text) {
  const t = (text || "").trim();
  if (!t) return false;
  if (/^\/(조작|브라우저|agent)\b/i.test(t)) return true;
  // Never hijack pure Q&A / summarization / translation / writing prompts
  if (/(요약해|번역해|설명해|알려줘|뭐야|뭔말|어때|비교해|대본|프롬프트|초안|추천해)/.test(t) && !/(클릭|눌러|입력|검색창|주소창|이동|접속|스크롤|\d+\s*번)/.test(t)) {
    return false;
  }
  // Direct numbered element reference (e.g. "36번 클릭해줘", "44번 열어")
  if (/\d+\s*번/.test(t) && /(클릭|눌러|누르|열어|선택|입력|쳐줘|보여)/.test(t)) return true;
  // Direct domain / URL navigation or address bar instruction (e.g. "주소창에 google.com 검색", "google.com 열어줘")
  if (/(주소창|접속|이동|열어|가줘|검색)/.test(t) && /([a-z0-9-]+\.(com|kr|net|org|io|ai|co\.kr)|구글|네이버|유튜브|쿠팡|다나와|깃헙|github)/i.test(t)) {
    return true;
  }
  // Clear browser interaction verbs
  if (/(검색창|입력창|주소창|버튼|링크|탭|페이지|화면|영상|메뉴|댓글창|제목칸|본문칸|아래로|위로|네이버|구글|유튜브|쿠팡|다나와)/.test(t) &&
      /(클릭|눌러|누르|입력|쳐줘|적어|채워|검색|이동|접속|들어가|열어|가줘|스크롤|내려|올려)/.test(t)) {
    return true;
  }
  if (/(클릭해줘|눌러줘|스크롤해줘|이동해줘|검색해줘|입력해줘|열어줘|가줘)$/.test(t)) return true;
  return false;
}

const $ = (id) => document.getElementById(id);
const elMessages = $("messages");
const elInput = $("input");
const elAttachBar = $("attachBar");
const elStatusDot = $("statusDot");
const elStatusText = $("statusText");
const elBtnSend = $("btnSend");
const elBtnStop = $("btnStop");
const elChkThinking = $("chkThinking");
const elRoleSelect = $("roleSelect");

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Lightweight safe Markdown renderer with code block copy button
function renderMarkdown(raw) {
  const text = String(raw || "");
  const codeBlocks = [];
  let safe = escapeHtml(text);

  // Extract fenced code blocks first
  safe = safe.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const idx = codeBlocks.length;
    const rawCode = code.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"');
    codeBlocks.push({ lang: lang || "code", code, rawCode });
    return `@@CODEBLOCK_${idx}@@`;
  });

  // Inline code
  safe = safe.replace(/`([^`\n]+)`/g, '<code class="inline-code">$1</code>');
  // Bold & italic
  safe = safe.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  safe = safe.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");

  const lines = safe.split("\n");
  const out = [];
  let inUl = false;
  let inOl = false;
  let tableRows = [];

  function closeLists() {
    if (inUl) { out.push("</ul>"); inUl = false; }
    if (inOl) { out.push("</ol>"); inOl = false; }
  }
  function flushTable() {
    if (tableRows.length === 0) return;
    const html = ['<table class="md-table">'];
    tableRows.forEach((row, rIdx) => {
      if (rIdx === 1 && row.every((c) => /^:?-{2,}:?$/.test(c.trim()))) return;
      const tag = rIdx === 0 ? "th" : "td";
      html.push("<tr>" + row.map((c) => `<${tag}>${c.trim()}</${tag}>`).join("") + "</tr>");
    });
    html.push("</table>");
    out.push(html.join(""));
    tableRows = [];
  }

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^\|.*\|$/.test(trimmed)) {
      closeLists();
      tableRows.push(trimmed.slice(1, -1).split("|"));
      continue;
    } else {
      flushTable();
    }

    if (/^@@CODEBLOCK_(\d+)@@$/.test(trimmed)) {
      closeLists();
      out.push(trimmed);
    } else if (/^###\s+(.+)/.test(trimmed)) {
      closeLists();
      out.push(`<h3>${trimmed.replace(/^###\s+/, "")}</h3>`);
    } else if (/^##\s+(.+)/.test(trimmed)) {
      closeLists();
      out.push(`<h2>${trimmed.replace(/^##\s+/, "")}</h2>`);
    } else if (/^#\s+(.+)/.test(trimmed)) {
      closeLists();
      out.push(`<h1>${trimmed.replace(/^#\s+/, "")}</h1>`);
    } else if (/^&gt;\s*(.+)/.test(trimmed)) {
      closeLists();
      out.push(`<blockquote>${trimmed.replace(/^&gt;\s*/, "")}</blockquote>`);
    } else if (/^[-*]\s+(.+)/.test(trimmed)) {
      if (inOl) { out.push("</ol>"); inOl = false; }
      if (!inUl) { out.push("<ul>"); inUl = true; }
      out.push(`<li>${trimmed.replace(/^[-*]\s+/, "")}</li>`);
    } else if (/^\d+\.\s+(.+)/.test(trimmed)) {
      if (inUl) { out.push("</ul>"); inUl = false; }
      if (!inOl) { out.push("<ol>"); inOl = true; }
      out.push(`<li>${trimmed.replace(/^\d+\.\s+/, "")}</li>`);
    } else if (!trimmed) {
      closeLists();
    } else {
      closeLists();
      out.push(`<p>${line}</p>`);
    }
  }
  closeLists();
  flushTable();

  let html = out.join("");
  codeBlocks.forEach((b, i) => {
    const blockHtml = `
      <div class="code-block">
        <div class="code-head">
          <span>${escapeHtml(b.lang)}</span>
          <button class="code-copy-btn" data-code-idx="${i}">코드 복사</button>
        </div>
        <pre><code>${b.code}</code></pre>
      </div>`;
    html = html.replace(`@@CODEBLOCK_${i}@@`, blockHtml);
  });

  return { html, codeBlocks };
}

function bindCodeCopyButtons(container, codeBlocks) {
  container.querySelectorAll(".code-copy-btn").forEach((btn) => {
    btn.onclick = async () => {
      const idx = Number(btn.getAttribute("data-code-idx"));
      const block = codeBlocks[idx];
      if (!block) return;
      await navigator.clipboard.writeText(block.rawCode);
      btn.textContent = "복사됨!";
      setTimeout(() => (btn.textContent = "코드 복사"), 1200);
    };
  });
}

const KO_STRICT_RULE =
  "반드시 자연스러운 한국어(한글)로만 답변하세요. 중국어(간체·번체·한자)와 불필요한 영어 단어를 절대 섞지 마세요. 고유명사·코드·기술 용어만 예외적으로 영어를 표기하세요.";
const KO_PROMPT_RULE =
  "한국어 요약·설명은 반드시 자연스러운 한글로만 작성하고 중국어(한자)를 절대 섞지 마세요. 영문 프롬프트 블록에만 영어를 사용하세요.";

function getSystemPrompt(roleOverride = null) {
  const activeRole = roleOverride || settings.role;
  const base = ROLE_PROMPTS[activeRole] || ROLE_PROMPTS.assistant;
  const langRule = activeRole === "prompt" ? KO_PROMPT_RULE : KO_STRICT_RULE;
  const combined = `${base}\n${langRule}`;
  return settings.customPrompt.trim() ? `${combined}\n\n[추가 사용자 지침]\n${settings.customPrompt.trim()}` : combined;
}

async function loadState() {
  const data = await chrome.storage.local.get(["museSettings", "museChats"]);
  if (data.museSettings) {
    settings = { ...settings, ...data.museSettings };
  }
  if (Array.isArray(data.museChats)) {
    savedChats = data.museChats;
  }
  elRoleSelect.value = settings.role || "assistant";
  $("setApiBase").value = settings.apiBase || DEFAULT_API_BASE;
  $("setCustomPrompt").value = settings.customPrompt || "";

  if (savedChats.length > 0) {
    loadChat(savedChats[0].id);
  } else {
    renderWelcome();
  }
}

async function saveCurrentChat() {
  if (uiMessages.length === 0) return;
  if (!currentChatId) currentChatId = "chat_" + Date.now();
  const firstUser = uiMessages.find((m) => m.role === "user");
  const title = (firstUser ? firstUser.displayText : "새 대화").slice(0, 36);
  const record = {
    id: currentChatId,
    title,
    updatedAt: Date.now(),
    role: settings.role,
    messages: uiMessages.slice(-40)
  };
  savedChats = [record, ...savedChats.filter((c) => c.id !== currentChatId)].slice(0, 30);
  await chrome.storage.local.set({ museChats: savedChats });
}

function renderWelcome() {
  elMessages.innerHTML = `
    <div class="welcome">
      <div class="welcome-title">Muse-Glimmer 1.5 무검열 로컬 AI</div>
      <div class="welcome-sub">
        100% 로컬(<code>${escapeHtml(settings.apiBase)}</code>) · 외부 전송 없음<br/>
        <strong>채팅 · 요약 · 번역 · 브라우저 조작</strong>을 하나의 입력창에서 바로 쓸 수 있습니다.<br/>
        예: <code>네이버 열어줘</code> · <code>검색창에 날씨 검색해줘</code> · 이미지 우클릭 분석
      </div>
    </div>`;
}

function loadChat(chatId) {
  const found = savedChats.find((c) => c.id === chatId);
  if (!found) return;
  currentChatId = found.id;
  uiMessages = found.messages.slice();
  history = found.messages.map((m) => ({ role: m.role, content: m.apiText || m.displayText }));
  elMessages.innerHTML = "";
  for (const m of uiMessages) {
    if (m.role === "user") {
      appendUserBubble(m.displayText, null, m.pageTitle ? { title: m.pageTitle, text: { length: m.pageLen || 0 } } : null, m.hasImage);
    } else {
      const bubble = createAssistantBubble();
      const answerContent = bubble.querySelector(".answer-content");
      const actionsBar = bubble.querySelector(".msg-actions");
      const copyBtn = bubble.querySelector(".copy-btn");
      const rendered = renderMarkdown(m.displayText);
      answerContent.innerHTML = rendered.html;
      bindCodeCopyButtons(answerContent, rendered.codeBlocks);
      actionsBar.classList.remove("hidden");
      copyBtn.onclick = async () => {
        await navigator.clipboard.writeText(m.displayText);
        copyBtn.textContent = "복사됨!";
        setTimeout(() => (copyBtn.textContent = "복사"), 1200);
      };
    }
  }
}

let currentModelId = "";

function isQwenModel() {
  return /qwen/i.test(currentModelId);
}

function getReasoningKwargs(thinkingOn) {
  if (isQwenModel()) {
    return thinkingOn
      ? { enable_thinking: true, reasoning_effort: "high" }
      : { enable_thinking: false, reasoning_effort: "off" };
  }
  return thinkingOn ? { reasoning_effort: "high" } : { reasoning_effort: "low" };
}

window.isMuseGlimmerModel = () => !isQwenModel();
window.getLocalModelReasoningKwargs = getReasoningKwargs;

async function checkServer() {
  try {
    const res = await fetch(`${settings.apiBase}/health`, { cache: "no-store" });
    if (res.ok) {
      try {
        const mRes = await fetch(`${settings.apiBase}/v1/models`, { cache: "no-store" });
        if (mRes.ok) {
          const mData = await mRes.json();
          currentModelId = mData?.data?.[0]?.id || "";
        }
      } catch {}
      elStatusDot.className = "dot online";
      const shortModel = currentModelId
        ? currentModelId.split(/[\\/]/).pop().replace(/\.gguf$/i, "").slice(0, 28)
        : "";
      elStatusText.textContent = shortModel
        ? `연결됨 · ${shortModel}`
        : `연결됨 (${settings.apiBase.replace(/^https?:\/\//, "")})`;
      return true;
    }
  } catch {}
  elStatusDot.className = "dot offline";
  elStatusText.textContent = "꺼짐 — 'Muse-Glimmer 1.5 무검열 AI'를 먼저 실행하세요";
  return false;
}

function renderAttachBar() {
  if (!attachedImage && !attachedPage) {
    elAttachBar.classList.add("hidden");
    elAttachBar.innerHTML = "";
    return;
  }
  elAttachBar.classList.remove("hidden");
  let html = "";
  if (attachedImage) {
    html += `<img class="attach-thumb" src="${attachedImage}" alt="캡처" />`;
  }
  const parts = [];
  if (attachedImage) parts.push("📸 이미지 첨부됨");
  if (attachedPage) parts.push(`📄 ${attachedPage.title || "페이지 본문"} (${attachedPage.text.length}자)`);
  html += `<div class="attach-info">${escapeHtml(parts.join(" + "))}</div>`;
  html += `<button class="attach-remove" id="btnRemoveAttach" title="첨부 제거">✕</button>`;
  elAttachBar.innerHTML = html;
  $("btnRemoveAttach").onclick = () => {
    attachedImage = null;
    attachedPage = null;
    renderAttachBar();
  };
}

async function getActiveTab() {
  let tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tabs || tabs.length === 0) {
    tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  }
  return tabs[0] || null;
}

function formatChromeError(err) {
  const msg = (err && err.message) ? err.message : String(err || "알 수 없는 오류");
  if (/activeTab|<all_urls>|Cannot access/i.test(msg)) {
    return "권한이 아직 허용되지 않았습니다.\n1) 주소창에 chrome://extensions (웨일은 whale://extensions) 입력\n2) 'Muse-Glimmer 1.5 무검열 로컬 AI' → [세부정보] → '사이트 액세스'를 [모든 사이트에서]로 변경\n3) 확장 카드 새로고침(↻) 클릭";
  }
  return msg;
}

async function captureScreen() {
  const tab = await getActiveTab();
  if (!tab) throw new Error("활성 탭을 찾을 수 없습니다.");
  try {
    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "jpeg", quality: 82 });
    attachedImage = dataUrl;
    renderAttachBar();
    return dataUrl;
  } catch (e) {
    throw new Error(formatChromeError(e));
  }
}

async function fetchImageAsDataUrl(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("이미지를 불러올 수 없습니다.");
  const blob = await res.blob();
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function extractPageText(selectionOnly = false) {
  const tab = await getActiveTab();
  if (!tab || !tab.id) throw new Error("활성 탭을 찾을 수 없습니다.");
  if (/^(chrome|edge|whale|about|chrome-extension):/i.test(tab.url || "")) {
    throw new Error("브라우저 내부 설정 페이지에서는 텍스트를 읽을 수 없습니다. 일반 웹사이트에서 눌러주세요.");
  }
  let results;
  try {
    results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      args: [selectionOnly],
      func: (onlySel) => {
        if (onlySel) {
          return {
            title: document.title,
            url: location.href,
            text: (window.getSelection ? String(window.getSelection()) : "").trim().slice(0, 8000)
          };
        }
        const root = document.querySelector("article, main, [role='main']") || document.body;
        const raw = (root ? root.innerText : document.body.innerText) || "";
        const cleaned = raw.replace(/\n{3,}/g, "\n\n").trim().slice(0, 8000);
        return { title: document.title, url: location.href, text: cleaned };
      }
    });
  } catch (e) {
    throw new Error(formatChromeError(e));
  }
  const data = results && results[0] && results[0].result;
  if (!data || !data.text) {
    throw new Error(selectionOnly ? "드래그로 선택한 텍스트가 없습니다." : "페이지에서 읽을 텍스트를 찾지 못했습니다.");
  }
  attachedPage = data;
  renderAttachBar();
  return data;
}

function showInlineNotice(msg, isError = false) {
  const welcome = elMessages.querySelector(".welcome");
  if (welcome) welcome.remove();
  const div = document.createElement("div");
  div.className = "msg assistant";
  div.style.borderColor = isError ? "var(--danger)" : "var(--primary)";
  div.textContent = msg;
  elMessages.appendChild(div);
  elMessages.scrollTop = elMessages.scrollHeight;
  return div;
}

function parseYouTubeVideoId(url) {
  if (!url) return null;
  const m = String(url).match(/(?:youtube\.com\/(?:watch\?.*?v=|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

function parseTimedTextXml(xmlText) {
  if (!xmlText) return "";
  const doc = new DOMParser().parseFromString(xmlText, "text/xml");
  const pNodes = Array.from(doc.querySelectorAll("p"));
  if (pNodes.length > 0) {
    return pNodes
      .map((p) => {
        const ms = Number(p.getAttribute("t") || 0);
        const sec = Math.floor(ms / 1000);
        const mm = String(Math.floor(sec / 60)).padStart(2, "0");
        const ss = String(sec % 60).padStart(2, "0");
        const txt = (p.textContent || "").replace(/\s+/g, " ").trim();
        return txt ? `[${mm}:${ss}] ${txt}` : "";
      })
      .filter(Boolean)
      .join("\n")
      .slice(0, 14000);
  }
  const tNodes = Array.from(doc.querySelectorAll("text"));
  if (tNodes.length > 0) {
    return tNodes
      .map((n) => {
        const sec = Math.floor(Number(n.getAttribute("start") || 0));
        const mm = String(Math.floor(sec / 60)).padStart(2, "0");
        const ss = String(sec % 60).padStart(2, "0");
        const txt = (n.textContent || "").replace(/\s+/g, " ").trim();
        return txt ? `[${mm}:${ss}] ${txt}` : "";
      })
      .filter(Boolean)
      .join("\n")
      .slice(0, 14000);
  }
  return "";
}

async function extractYouTubeFromTabDom(tabId) {
  if (!tabId) return null;
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId },
      world: "MAIN",
      func: () => {
        const pr = window.ytInitialPlayerResponse || {};
        const vd = pr.videoDetails || {};
        const tracks =
          (pr.captions &&
            pr.captions.playerCaptionsTracklistRenderer &&
            pr.captions.playerCaptionsTracklistRenderer.captionTracks) ||
          [];
        const picked =
          tracks.find((t) => t.languageCode === "ko") ||
          tracks.find((t) => t.languageCode && t.languageCode.startsWith("en")) ||
          tracks[0];

        const domTitle =
          (document.querySelector("h1.ytd-watch-metadata yt-formatted-string, h1.title")?.innerText ||
            vd.title ||
            document.title ||
            "").trim();
        const domChannel =
          (document.querySelector("#owner #channel-name a, ytd-channel-name a")?.innerText ||
            vd.author ||
            "").trim();
        const domDesc =
          (document.querySelector("#description-inline-expander, #description")?.innerText ||
            vd.shortDescription ||
            "").replace(/\s+/g, " ").trim().slice(0, 3000);
        const comments = Array.from(document.querySelectorAll("ytd-comment-thread-renderer #content-text"))
          .slice(0, 15)
          .map((el, i) => `${i + 1}. ${(el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 220)}`)
          .filter(Boolean)
          .join("\n");

        return {
          title: domTitle || "유튜브 영상",
          channel: domChannel,
          desc: domDesc,
          comments,
          captionUrl: picked && picked.baseUrl ? picked.baseUrl : ""
        };
      }
    });
    return result || null;
  } catch {
    return null;
  }
}

async function fetchYouTubeByVideoId(videoId, originalUrl, tabId = null) {
  // 1) Try reading directly from the live YouTube tab first (avoids ANDROID Innertube 403)
  const domInfo = await extractYouTubeFromTabDom(tabId);
  if (domInfo && domInfo.captionUrl) {
    try {
      const xmlRes = await fetch(domInfo.captionUrl);
      if (xmlRes.ok) {
        const transcript = parseTimedTextXml(await xmlRes.text());
        if (transcript) {
          return {
            title: `📺 ${domInfo.title}`,
            url: originalUrl || `https://www.youtube.com/watch?v=${videoId}`,
            text: [domInfo.channel ? `채널: ${domInfo.channel}` : "", `[자막]\n${transcript}`].filter(Boolean).join("\n\n"),
            hasTranscript: true
          };
        }
      }
    } catch {}
  }

  // 2) Try Innertube player API
  try {
    const res = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        context: { client: { clientName: "ANDROID", clientVersion: "20.10.38", hl: "ko" } },
        videoId
      })
    });
    if (res.ok) {
      const data = await res.json();
      const details = data.videoDetails || {};
      const title = details.title || (domInfo && domInfo.title) || "유튜브 영상";
      const channel = details.author || (domInfo && domInfo.channel) || "";
      const desc = (details.shortDescription || (domInfo && domInfo.desc) || "").slice(0, 3000);
      const tracks =
        (data.captions &&
          data.captions.playerCaptionsTracklistRenderer &&
          data.captions.playerCaptionsTracklistRenderer.captionTracks) ||
        [];

      let transcript = "";
      if (tracks.length > 0) {
        const picked =
          tracks.find((t) => t.languageCode === "ko") ||
          tracks.find((t) => t.languageCode && t.languageCode.startsWith("en")) ||
          tracks[0];
        if (picked && picked.baseUrl) {
          const xmlRes = await fetch(picked.baseUrl);
          if (xmlRes.ok) {
            transcript = parseTimedTextXml(await xmlRes.text());
          }
        }
      }

      const text = [
        channel ? `채널: ${channel}` : "",
        transcript ? `[자막]\n${transcript}` : `[영상 설명 (자막 없음)]\n${desc}`,
        !transcript && domInfo && domInfo.comments ? `[주요 댓글]\n${domInfo.comments}` : ""
      ]
        .filter(Boolean)
        .join("\n\n");

      return {
        title: `📺 ${title}`,
        url: originalUrl || `https://www.youtube.com/watch?v=${videoId}`,
        text,
        hasTranscript: Boolean(transcript)
      };
    }
  } catch {}

  // 3) Graceful DOM fallback when Innertube returns HTTP 403 or captions are unavailable
  if (domInfo && (domInfo.desc || domInfo.comments || domInfo.title)) {
    const fallbackText = [
      domInfo.channel ? `채널: ${domInfo.channel}` : "",
      domInfo.desc ? `[영상 설명]\n${domInfo.desc}` : "",
      domInfo.comments ? `[인기 댓글]\n${domInfo.comments}` : ""
    ]
      .filter(Boolean)
      .join("\n\n");
    return {
      title: `📺 ${domInfo.title}`,
      url: originalUrl || `https://www.youtube.com/watch?v=${videoId}`,
      text: fallbackText || domInfo.title,
      hasTranscript: false
    };
  }

  throw new Error("유튜브 자막·페이지 정보를 가져오지 못했습니다. 해당 유튜브 영상 탭을 연 상태에서 다시 눌러주세요.");
}

async function extractYouTubeContext() {
  let tab = await getActiveTab();
  let vid = tab && parseYouTubeVideoId(tab.url);
  if (!vid) {
    // Fallback: check active tabs across all windows in case another window had focus
    const allActive = await chrome.tabs.query({ active: true });
    const ytTab = allActive.find((t) => parseYouTubeVideoId(t.url));
    if (ytTab) {
      tab = ytTab;
      vid = parseYouTubeVideoId(ytTab.url);
    }
  }
  if (!vid) {
    const cur = tab && tab.url ? tab.url : "(탭 URL 읽기 권한 없음 — 세부정보에서 '사이트 액세스: 모든 사이트에서'를 확인해 주세요)";
    throw new Error(`유튜브 영상 탭을 찾지 못했습니다.\n감지된 주소: ${cur}`);
  }
  const yt = await fetchYouTubeByVideoId(vid, tab.url, tab.id);
  attachedPage = yt;
  renderAttachBar();
  return yt;
}

function appendUserBubble(text, imgUrl, pageMeta, hadImageFlag = false) {
  const welcome = elMessages.querySelector(".welcome");
  if (welcome) welcome.remove();

  const div = document.createElement("div");
  div.className = "msg user";
  let html = "";
  if (imgUrl) html += `<img class="msg-img" src="${imgUrl}" alt="첨부 화면" />`;
  else if (hadImageFlag) html += `<div class="msg-badge">🖼️ 이미지 첨부됨</div><br/>`;
  if (pageMeta) html += `<div class="msg-badge">📄 ${escapeHtml(pageMeta.title || "웹페이지")} (${pageMeta.text.length}자)</div><br/>`;
  html += escapeHtml(text);
  div.innerHTML = html;
  elMessages.appendChild(div);
  elMessages.scrollTop = elMessages.scrollHeight;
}

function createAssistantBubble() {
  const div = document.createElement("div");
  div.className = "msg assistant";
  div.innerHTML = `
    <details class="thinking-box hidden">
      <summary>생각 과정 보기</summary>
      <div class="thinking-content"></div>
    </details>
    <div class="answer-content">생각 중...</div>
    <div class="msg-actions hidden">
      <button class="copy-btn">전체 복사</button>
    </div>
  `;
  elMessages.appendChild(div);
  elMessages.scrollTop = elMessages.scrollHeight;
  return div;
}

async function sendMessage(overrideText = null, roleOverride = null) {
  const text = (overrideText !== null ? overrideText : elInput.value).trim();
  const browserAgent = window.MuseBrowserAgent || window.QwenBrowserAgent;
  if (overrideText === null && !attachedImage && !attachedPage && isBrowserActionIntent(text)) {
    if (!text) return;
    if (browserAgent && browserAgent.isRunning()) return;
    const goalText = text.replace(/^\/(조작|브라우저|agent)\s*/i, "").trim();
    elInput.value = "";
    await browserAgent.runTask(goalText, {
      settings,
      getActiveTab,
      checkServer,
      appendUserBubble,
      showInlineNotice,
      elMessages,
      elBtnSend,
      elBtnStop,
      elChkThinking
    });
    return;
  }
  if (!text && !attachedImage && !attachedPage) return;
  if (abortController) return;

  const online = await checkServer();
  if (!online) {
    showInlineNotice(`⚠️ 로컬 AI 서버(${settings.apiBase})가 꺼져 있습니다. 바탕화면의 'Muse-Glimmer 1.5 무검열 AI'를 먼저 실행해 주세요.`, true);
    return;
  }

  // Auto-fetch YouTube transcript if user pasted a YouTube URL directly in chat
  let autoYtPrompt = null;
  if (!attachedPage) {
    const pastedVid = parseYouTubeVideoId(text);
    if (pastedVid) {
      const loadingNotice = showInlineNotice("📺 유튜브 링크 감지! 자막을 자동으로 가져오는 중...");
      try {
        const yt = await fetchYouTubeByVideoId(pastedVid, text);
        attachedPage = yt;
        renderAttachBar();
        if (text.replace(/https?:\/\/\S+/g, "").trim() === "") {
          autoYtPrompt = yt.hasTranscript
            ? "이 유튜브 영상의 자막을 바탕으로 핵심 내용을 한국어로 요약해줘."
            : "자막이 없어 영상 제목과 설명만 가져왔어. 핵심 주제를 정리해줘.";
        }
      } catch (e) {
        showInlineNotice(`⚠️ 유튜브 자막 가져오기 실패: ${e.message}`, true);
      } finally {
        loadingNotice.remove();
      }
    }
  }

  const userPrompt = autoYtPrompt || text || (attachedImage ? "이 이미지를 자세히 분석해서 한국어로 설명해줘." : "이 내용을 핵심만 요약해줘.");
  const currentImg = attachedImage;
  const currentPage = attachedPage;

  if (overrideText === null) elInput.value = "";
  attachedImage = null;
  attachedPage = null;
  renderAttachBar();

  appendUserBubble(userPrompt, currentImg, currentPage);

  let combinedText = userPrompt;
  if (currentPage) {
    combinedText = `[현재 페이지/자료 정보]\n제목: ${currentPage.title}\n주소: ${currentPage.url}\n내용:\n${currentPage.text}\n\n[사용자 요청]\n${userPrompt}`;
  }

  const content = currentImg
    ? [
        { type: "text", text: combinedText },
        { type: "image_url", image_url: { url: currentImg } }
      ]
    : combinedText;

  history.push({ role: "user", content });
  uiMessages.push({
    role: "user",
    displayText: userPrompt,
    apiText: combinedText,
    hasImage: Boolean(currentImg),
    pageTitle: currentPage ? currentPage.title : "",
    pageLen: currentPage ? currentPage.text.length : 0
  });

  const bubble = createAssistantBubble();
  const thinkBox = bubble.querySelector(".thinking-box");
  const thinkContent = bubble.querySelector(".thinking-content");
  const answerContent = bubble.querySelector(".answer-content");
  const actionsBar = bubble.querySelector(".msg-actions");
  const copyBtn = bubble.querySelector(".copy-btn");

  abortController = new AbortController();
  elBtnSend.classList.add("hidden");
  elBtnStop.classList.remove("hidden");

  let fullAnswer = "";
  let fullThinking = "";
  const startedAt = Date.now();
  const waitTimer = setInterval(() => {
    if (!fullAnswer && !fullThinking) {
      const sec = Math.floor((Date.now() - startedAt) / 1000);
      answerContent.textContent = sec >= 2 ? `생각 중... (${sec}초 경과)` : "생각 중...";
    }
  }, 1000);

  try {
    const body = {
      model: "muse-glimmer",
      messages: [{ role: "system", content: getSystemPrompt(roleOverride) }, ...history],
      stream: true,
      temperature: elChkThinking.checked ? 0.6 : 0.5,
      top_p: elChkThinking.checked ? 0.9 : 0.85,
      top_k: 20,
      repeat_penalty: 1.05,
      chat_template_kwargs: getReasoningKwargs(elChkThinking.checked)
    };

    const res = await fetch(`${settings.apiBase}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: abortController.signal
    });

    if (!res.ok) throw new Error(`서버 응답 오류 (HTTP ${res.status})`);

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === "[DONE]") continue;
        try {
          const json = JSON.parse(payload);
          const delta = json.choices && json.choices[0] && json.choices[0].delta;
          if (!delta) continue;
          const rChunk = delta.reasoning_content || delta.reasoning || "";
          if (rChunk) {
            fullThinking += rChunk;
            thinkBox.classList.remove("hidden");
            thinkContent.textContent = fullThinking;
          }
          if (delta.content) {
            fullAnswer += delta.content;
            const rendered = renderMarkdown(fullAnswer);
            answerContent.innerHTML = rendered.html;
          }
          elMessages.scrollTop = elMessages.scrollHeight;
        } catch {}
      }
    }

    if (!fullAnswer && fullThinking) {
      answerContent.textContent = "(추론 과정만 생성되었습니다. 위 '생각 과정 보기'를 확인하세요.)";
    } else if (!fullAnswer) {
      answerContent.textContent = "(응답이 비어 있습니다.)";
    } else {
      const rendered = renderMarkdown(fullAnswer);
      answerContent.innerHTML = rendered.html;
      bindCodeCopyButtons(answerContent, rendered.codeBlocks);
    }

    history.push({ role: "assistant", content: fullAnswer });
    uiMessages.push({ role: "assistant", displayText: fullAnswer, apiText: fullAnswer });
    await saveCurrentChat();

    actionsBar.classList.remove("hidden");
    copyBtn.onclick = async () => {
      await navigator.clipboard.writeText(fullAnswer);
      copyBtn.textContent = "복사됨!";
      setTimeout(() => (copyBtn.textContent = "전체 복사"), 1200);
    };
  } catch (err) {
    if (err.name === "AbortError") {
      answerContent.textContent = fullAnswer ? `${fullAnswer}\n\n[생성 중지됨]` : "[생성 중지됨]";
    } else {
      answerContent.textContent = `오류: ${err.message}`;
    }
  } finally {
    clearInterval(waitTimer);
    abortController = null;
    elBtnSend.classList.remove("hidden");
    elBtnStop.classList.add("hidden");
  }
}

// File / Image Drag & Drop + File Picker + Ctrl+V Paste
function handleLocalFile(file) {
  if (!file) return;
  if (file.type && file.type.startsWith("image/")) {
    const reader = new FileReader();
    reader.onload = () => {
      attachedImage = reader.result;
      renderAttachBar();
    };
    reader.readAsDataURL(file);
  } else {
    const reader = new FileReader();
    reader.onload = () => {
      const txt = String(reader.result || "").slice(0, 16000);
      attachedPage = { title: file.name, url: "로컬 파일", text: txt };
      renderAttachBar();
    };
    reader.readAsText(file, "utf-8");
  }
}

const elFileInput = $("fileInput");
const elDropOverlay = $("dropOverlay");
$("btnFile").onclick = () => elFileInput.click();
elFileInput.onchange = (e) => {
  const f = e.target.files && e.target.files[0];
  if (f) handleLocalFile(f);
  elFileInput.value = "";
};

let dragDepth = 0;
window.addEventListener("dragenter", (e) => {
  e.preventDefault();
  dragDepth++;
  elDropOverlay.classList.remove("hidden");
});
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("dragleave", (e) => {
  e.preventDefault();
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) elDropOverlay.classList.add("hidden");
});
window.addEventListener("drop", (e) => {
  e.preventDefault();
  dragDepth = 0;
  elDropOverlay.classList.add("hidden");
  const dt = e.dataTransfer;
  if (dt && dt.files && dt.files.length > 0) {
    handleLocalFile(dt.files[0]);
    return;
  }
  const droppedText = dt && dt.getData("text/plain");
  if (droppedText && droppedText.trim()) {
    attachedPage = { title: "드래그한 텍스트", url: "드롭", text: droppedText.trim().slice(0, 12000) };
    renderAttachBar();
  }
});

elInput.addEventListener("paste", (e) => {
  const items = e.clipboardData && e.clipboardData.items;
  if (!items) return;
  for (const item of items) {
    if (item.type && item.type.startsWith("image/")) {
      const file = item.getAsFile();
      if (file) {
        e.preventDefault();
        handleLocalFile(file);
        return;
      }
    }
  }
});

// Role, History, Export, Settings bindings
elRoleSelect.onchange = async () => {
  settings.role = elRoleSelect.value;
  await chrome.storage.local.set({ museSettings: settings });
};

$("btnHistory").onclick = () => {
  const list = $("historyList");
  if (savedChats.length === 0) {
    list.innerHTML = `<div class="subtitle" style="padding:12px;text-align:center;">저장된 대화가 없습니다.</div>`;
  } else {
    list.innerHTML = savedChats
      .map((c) => {
        const dt = new Date(c.updatedAt).toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
        return `
          <div class="history-item" data-id="${c.id}">
            <div style="min-width:0;flex:1;">
              <div class="history-title">${escapeHtml(c.title)}</div>
              <div class="history-meta">${dt} · 메시지 ${c.messages.length}개</div>
            </div>
            <button class="history-del" data-del="${c.id}" title="삭제">🗑</button>
          </div>`;
      })
      .join("");
    list.querySelectorAll(".history-item").forEach((row) => {
      row.onclick = (e) => {
        if (e.target.closest(".history-del")) return;
        loadChat(row.getAttribute("data-id"));
        $("historyModal").classList.add("hidden");
      };
    });
    list.querySelectorAll(".history-del").forEach((btn) => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const id = btn.getAttribute("data-del");
        savedChats = savedChats.filter((c) => c.id !== id);
        await chrome.storage.local.set({ museChats: savedChats });
        if (currentChatId === id) {
          currentChatId = null;
          history = [];
          uiMessages = [];
          renderWelcome();
        }
        $("btnHistory").click();
      };
    });
  }
  $("historyModal").classList.remove("hidden");
};
$("btnCloseHistory").onclick = () => $("historyModal").classList.add("hidden");

$("btnExport").onclick = () => {
  if (uiMessages.length === 0) {
    alert("내보낼 대화가 없습니다.");
    return;
  }
  const md = uiMessages
    .map((m) => `### ${m.role === "user" ? "사용자" : "Muse-Glimmer"}\n\n${m.displayText}`)
    .join("\n\n---\n\n");
  const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `muse-glimmer-chat-${new Date().toISOString().slice(0, 10)}.md`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

$("btnSettings").onclick = () => {
  $("setApiBase").value = settings.apiBase;
  $("setCustomPrompt").value = settings.customPrompt;
  $("settingsModal").classList.remove("hidden");
};
$("btnCloseSettings").onclick = () => $("settingsModal").classList.add("hidden");
$("btnSaveSettings").onclick = async () => {
  settings.apiBase = ($("setApiBase").value || DEFAULT_API_BASE).trim().replace(/\/+$/, "");
  settings.customPrompt = $("setCustomPrompt").value || "";
  await chrome.storage.local.set({ museSettings: settings });
  $("settingsModal").classList.add("hidden");
  checkServer();
};

// Main buttons
$("btnCapture").onclick = async () => { try { await captureScreen(); } catch (e) { showInlineNotice(`⚠️ ${e.message}`, true); } };
$("btnReadPage").onclick = async () => { try { await extractPageText(false); } catch (e) { showInlineNotice(`⚠️ ${e.message}`, true); } };
$("btnSelection").onclick = async () => { try { await extractPageText(true); } catch (e) { showInlineNotice(`⚠️ ${e.message}`, true); } };
$("btnClear").onclick = () => {
  currentChatId = null;
  history = [];
  uiMessages = [];
  attachedImage = null;
  attachedPage = null;
  renderAttachBar();
  renderWelcome();
};
elBtnSend.onclick = () => sendMessage();
elBtnStop.onclick = () => {
  if (abortController) abortController.abort();
  if (window.QwenBrowserAgent && window.QwenBrowserAgent.isRunning()) {
    window.QwenBrowserAgent.stop();
  }
};

// v3.0 Unified mode: quick number-badge toggle button
$("btnToggleMarks").onclick = () => {
  if (window.QwenBrowserAgent) {
    window.QwenBrowserAgent.toggleMarks(getActiveTab, showInlineNotice);
  }
};

elInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

// Quick actions
$("qaSummarize").onclick = async () => {
  const n = showInlineNotice("📄 현재 페이지 글을 읽는 중...");
  try {
    await extractPageText(false);
    n.remove();
    await sendMessage("이 웹페이지의 핵심 내용을 한국어로 5줄 이내로 명확하게 요약해줘.");
  } catch (e) { n.remove(); showInlineNotice(`⚠️ ${e.message}`, true); }
};
$("qaYoutube").onclick = async () => {
  const notice = showInlineNotice("📺 유튜브 자막을 가져오는 중...");
  try {
    const yt = await extractYouTubeContext();
    notice.remove();
    await sendMessage(
      yt.hasTranscript
        ? "이 유튜브 영상의 자막을 바탕으로 ① 3줄 핵심 요약, ② 주요 타임라인별 포인트, ③ 실용 인사이트를 깔끔하게 정리해줘."
        : "자막이 없어 영상 제목과 설명만 가져왔어. 핵심 주제를 정리해줘."
    );
  } catch (e) {
    notice.remove();
    showInlineNotice(`⚠️ ${e.message}`, true);
  }
};
$("qaReply").onclick = async () => {
  const n = showInlineNotice("💬 페이지/선택 글을 읽는 중...");
  try {
    try { await extractPageText(true); } catch { await extractPageText(false); }
    n.remove();
    await sendMessage(
      "위 글/댓글에 바로 복사해서 달 수 있는 자연스러운 한국어 답글 초안을 3가지 톤으로 만들어줘:\n1) 😊 친근한 톤\n2) 🙇 정중한 톤\n3) 😎 위트 있는 톤"
    );
  } catch (e) { n.remove(); showInlineNotice(`⚠️ ${e.message}`, true); }
};
$("qaTranslate").onclick = async () => {
  const n = showInlineNotice("🌐 번역할 글을 읽는 중...");
  try {
    try { await extractPageText(true); } catch { await extractPageText(false); }
    n.remove();
    await sendMessage("위 내용을 자연스러운 한국어로 번역하고, 핵심 요점도 3줄로 정리해줘.");
  } catch (e) { n.remove(); showInlineNotice(`⚠️ ${e.message}`, true); }
};
$("qaVision").onclick = async () => {
  const n = showInlineNotice("📸 현재 화면을 캡처하는 중...");
  try {
    await captureScreen();
    n.remove();
    await sendMessage("현재 보고 있는 화면을 분석해서 핵심 내용과 눈에 띄는 요소를 한국어로 정리해줘.");
  } catch (e) { n.remove(); showInlineNotice(`⚠️ ${e.message}`, true); }
};
$("qaPrompt").onclick = async () => {
  const n = showInlineNotice("🎨 현재 화면을 캡처해 프롬프트를 준비 중...");
  try {
    await captureScreen();
    n.remove();
    await sendMessage(
      "이 화면의 이미지 구도, 인물/피사체, 의상, 조명, 분위기를 한국어로 짧게 분석한 뒤, ComfyUI에서 바로 쓸 수 있는 ① SDXL 태그형 영문 프롬프트 ② FLUX 자연어형 영문 프롬프트 ③ 네거티브 영문 프롬프트를 각각 코드 블록으로 만들어줘.",
      "prompt"
    );
  } catch (e) { n.remove(); showInlineNotice(`⚠️ ${e.message}`, true); }
};

// Context menu integration (text + image + page)
async function handleContextAction(msg) {
  if (!msg || msg.type !== "CONTEXT_ACTION") return;
  await chrome.storage.local.remove("pendingAction");

  if (msg.menuItemId === "muse-explain" && msg.selectionText) {
    attachedPage = { title: msg.pageTitle, url: msg.pageUrl, text: msg.selectionText };
    renderAttachBar();
    await sendMessage("선택한 내용을 이해하기 쉽게 한국어로 설명하고 핵심을 정리해줘.");
  } else if (msg.menuItemId === "muse-translate" && msg.selectionText) {
    attachedPage = { title: msg.pageTitle, url: msg.pageUrl, text: msg.selectionText };
    renderAttachBar();
    await sendMessage("선택한 문장을 자연스러운 한국어로 번역해줘.");
  } else if (msg.menuItemId === "muse-reply-3tone" && msg.selectionText) {
    attachedPage = { title: msg.pageTitle, url: msg.pageUrl, text: msg.selectionText };
    renderAttachBar();
    await sendMessage("선택한 글/댓글에 달 답글 초안을 ① 친근한 톤 ② 정중한 톤 ③ 위트 있는 톤 3가지로 만들어줘.");
  } else if ((msg.menuItemId === "muse-image-analyze" || msg.menuItemId === "muse-image-prompt") && msg.srcUrl) {
    try {
      attachedImage = await fetchImageAsDataUrl(msg.srcUrl);
      renderAttachBar();
      const isPromptMode = msg.menuItemId === "muse-image-prompt";
      const prompt = isPromptMode
        ? "이 이미지의 구도, 인물/피사체, 의상, 조명, 분위기를 한국어로 짧게 분석한 뒤, ComfyUI에서 바로 쓸 수 있는 ① SDXL 태그형 영문 프롬프트 ② FLUX 자연어형 영문 프롬프트 ③ 네거티브 영문 프롬프트를 각각 코드 블록으로 추출해줘."
        : "이 이미지를 자세히 분석해서 주요 요소와 분위기를 한국어로 설명해줘.";
      await sendMessage(prompt, isPromptMode ? "prompt" : null);
    } catch (e) {
      alert("이미지를 가져오지 못했습니다. 대신 '📸 화면' 버튼을 이용해 주세요.\n(" + e.message + ")");
    }
  } else if (msg.menuItemId === "muse-summarize-page") {
    try {
      await extractPageText(false);
      await sendMessage("이 웹페이지의 핵심 내용을 한국어로 5줄 이내로 요약해줘.");
    } catch (e) { alert(e.message); }
  }
}

chrome.runtime.onMessage.addListener((msg) => {
  handleContextAction(msg);
});

// Init
loadState().then(() => {
  checkServer();
  setInterval(checkServer, 8000);
  chrome.storage.local.get("pendingAction", ({ pendingAction }) => {
    if (pendingAction && Date.now() - pendingAction.ts < 10000) {
      handleContextAction(pendingAction);
    }
  });
});
