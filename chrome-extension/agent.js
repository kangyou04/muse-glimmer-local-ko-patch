// Muse-Glimmer 1.5 Chrome Side Panel — Browser Control Agent (v1.1)
// Zero-dependency Manifest V3 browser automation using Set-of-Mark element numbering.

(function () {
  const MAX_STEPS = 10;
  const DANGER_RE = /(결제|구매|주문|송금|이체|삭제|탈퇴|해지|전송|보내기|게시|등록|발행|제출|신고|차단|pay|purchase|checkout|delete|remove|submit|post|publish|send|confirm|buy)/i;

  let agentRunning = false;
  let agentAbort = null;
  let pendingApprovalResolver = null;
  let overlayVisible = false;

  // Injected into the active web page: scans interactive elements & draws [1]..[N] badges
  function pageScanAndMark(showBadges) {
    const OLD_ROOT = document.getElementById("__muse_som_root");
    if (OLD_ROOT) OLD_ROOT.remove();
    document.querySelectorAll("[data-muse-id]").forEach((el) => el.removeAttribute("data-muse-id"));

    const selector = [
      "a[href]",
      "button",
      "input:not([type='hidden'])",
      "textarea",
      "select",
      "[role='button']",
      "[role='link']",
      "[role='textbox']",
      "[role='combobox']",
      "[role='searchbox']",
      "[role='tab']",
      "[contenteditable='true']"
    ].join(",");

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const nodes = Array.from(document.querySelectorAll(selector));
    const items = [];
    let overlayRoot = null;

    if (showBadges) {
      overlayRoot = document.createElement("div");
      overlayRoot.id = "__muse_som_root";
      overlayRoot.style.cssText =
        "position:fixed;inset:0;pointer-events:none;z-index:2147483647;font-family:Consolas,Malgun Gothic,sans-serif;";
      document.documentElement.appendChild(overlayRoot);
    }

    for (const el of nodes) {
      if (items.length >= 70) break;
      const rect = el.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) continue;
      if (rect.bottom < 0 || rect.top > vh || rect.right < 0 || rect.left > vw) continue;
      const st = window.getComputedStyle(el);
      if (st.display === "none" || st.visibility === "hidden" || parseFloat(st.opacity) < 0.05) continue;
      if (el.disabled) continue;

      const id = items.length + 1;
      el.setAttribute("data-muse-id", String(id));

      const tag = el.tagName.toLowerCase();
      const type = el.getAttribute("type") || "";
      const role = el.getAttribute("role") || "";
      const aria = el.getAttribute("aria-label") || "";
      const ph = el.getAttribute("placeholder") || "";
      const title = el.getAttribute("title") || "";
      const rawText = (el.innerText || el.value || aria || ph || title || "").replace(/\s+/g, " ").trim().slice(0, 60);
      const label = rawText || aria || ph || title || (tag === "a" ? (el.getAttribute("href") || "").slice(0, 40) : tag);

      items.push({
        id,
        tag,
        type,
        role,
        label,
        href: tag === "a" ? (el.getAttribute("href") || "").slice(0, 90) : ""
      });

      if (overlayRoot) {
        const badge = document.createElement("div");
        badge.textContent = String(id);
        const top = Math.max(2, Math.min(vh - 20, rect.top));
        const left = Math.max(2, Math.min(vw - 26, rect.left));
        badge.style.cssText =
          `position:fixed;top:${top}px;left:${left}px;` +
          "background:#ff6b35;color:#fff;font-size:11px;font-weight:800;line-height:1;" +
          "padding:2px 5px;border-radius:4px;border:1px solid #fff;" +
          "box-shadow:0 1px 4px rgba(0,0,0,0.65);pointer-events:none;";
        overlayRoot.appendChild(badge);
      }
    }

    return {
      url: location.href,
      title: document.title,
      scrollY: Math.round(window.scrollY),
      scrollHeight: document.documentElement.scrollHeight,
      viewportHeight: vh,
      snippet: (document.body ? document.body.innerText : "").replace(/\s+/g, " ").trim().slice(0, 1200),
      items
    };
  }

  function pageClearMarks() {
    const root = document.getElementById("__muse_som_root");
    if (root) root.remove();
    document.querySelectorAll("[data-muse-id]").forEach((el) => el.removeAttribute("data-muse-id"));
    return true;
  }

  function pageExecuteAction(act) {
    if (act.action === "scroll") {
      const amt = Number(act.amount) || 550;
      const dy = act.direction === "up" ? -Math.abs(amt) : Math.abs(amt);
      window.scrollBy({ top: dy, behavior: "smooth" });
      return { ok: true, detail: `스크롤 ${dy > 0 ? "아래로" : "위로"} ${Math.abs(dy)}px` };
    }

    const id = Number(act.id);
    const el = document.querySelector(`[data-muse-id="${id}"]`);
    if (!el) {
      return { ok: false, detail: `요소 [${id}]를 현재 화면에서 찾을 수 없습니다.` };
    }

    el.scrollIntoView({ behavior: "instant", block: "center", inline: "center" });
    const prevOutline = el.style.outline;
    el.style.outline = "3px solid #ff6b35";
    setTimeout(() => {
      try { el.style.outline = prevOutline; } catch {}
    }, 900);

    if (act.action === "click") {
      el.focus({ preventScroll: true });
      el.click();
      return { ok: true, detail: `요소 [${id}] 클릭 완료` };
    }

    if (act.action === "type") {
      const text = String(act.text ?? "");
      el.focus({ preventScroll: true });

      if (el.isContentEditable) {
        el.textContent = text;
        el.dispatchEvent(new InputEvent("input", { bubbles: true, data: text, inputType: "insertText" }));
      } else {
        const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
        if (setter) setter.call(el, text);
        else el.value = text;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }

      if (act.submit) {
        const form = el.closest("form");
        const enterOpts = { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true };
        el.dispatchEvent(new KeyboardEvent("keydown", enterOpts));
        el.dispatchEvent(new KeyboardEvent("keypress", enterOpts));
        el.dispatchEvent(new KeyboardEvent("keyup", enterOpts));
        if (form) {
          try { form.requestSubmit ? form.requestSubmit() : form.submit(); } catch {}
        }
      }
      return { ok: true, detail: `요소 [${id}]에 "${text}" 입력${act.submit ? " + Enter" : ""}` };
    }

    return { ok: false, detail: `지원하지 않는 액션: ${act.action}` };
  }

  function extractJsonObject(raw) {
    if (!raw) return null;
    const cleaned = String(raw).replace(/```json\s*/gi, "").replace(/```/g, "").trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) return null;
    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      return null;
    }
  }

  function isDangerousAction(act, targetItem) {
    if (act.action === "scroll" || act.action === "wait" || act.action === "done") return false;
    if (act.action === "navigate") return false;
    const text = `${act.reason || ""} ${act.text || ""} ${targetItem ? targetItem.label : ""} ${targetItem ? targetItem.type : ""}`;
    if (act.submit) return DANGER_RE.test(text);
    return DANGER_RE.test(text);
  }

  function describeAction(act, targetItem) {
    const label = targetItem ? `"${targetItem.label}" (${targetItem.tag})` : "";
    switch (act.action) {
      case "click":
        return `🖱️ 클릭: [${act.id}] ${label}`;
      case "type":
        return `⌨️ 입력: [${act.id}] ${label} ← "${act.text || ""}"${act.submit ? " + Enter" : ""}`;
      case "scroll":
        return `↕️ 스크롤: ${act.direction === "up" ? "위로" : "아래로"} ${act.amount || 550}px`;
      case "navigate":
        return `🌐 페이지 이동: ${act.url || ""}`;
      case "wait":
        return `⏳ 대기: ${act.ms || 1200}ms`;
      case "done":
        return `✅ 완료`;
      default:
        return `⚡ ${act.action}`;
    }
  }

  function waitForTabComplete(tabId, timeoutMs = 8000) {
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        chrome.tabs.onUpdated.removeListener(onUpdated);
        clearTimeout(timer);
        setTimeout(resolve, 600);
      };
      const onUpdated = (id, info) => {
        if (id === tabId && info.status === "complete") finish();
      };
      chrome.tabs.onUpdated.addListener(onUpdated);
      const timer = setTimeout(finish, timeoutMs);
    });
  }

  function askUserApproval(act, targetItem, isDanger) {
    return new Promise((resolve) => {
      const modal = document.getElementById("approvalModal");
      const badge = document.getElementById("approvalDangerBadge");
      const actionEl = document.getElementById("approvalActionText");
      const reasonEl = document.getElementById("approvalReasonText");
      const btnAllow = document.getElementById("btnApproveAllow");
      const btnDeny = document.getElementById("btnApproveDeny");

      if (isDanger) {
        badge.classList.remove("hidden");
      } else {
        badge.classList.add("hidden");
      }
      actionEl.textContent = describeAction(act, targetItem);
      reasonEl.textContent = act.reason || "다음 단계 진행을 위해 요청했습니다.";
      modal.classList.remove("hidden");

      const cleanup = (allowed) => {
        modal.classList.add("hidden");
        btnAllow.onclick = null;
        btnDeny.onclick = null;
        pendingApprovalResolver = null;
        resolve(allowed);
      };

      pendingApprovalResolver = cleanup;
      btnAllow.onclick = () => cleanup(true);
      btnDeny.onclick = () => cleanup(false);
    });
  }

  async function toggleMarks(getActiveTab, showInlineNotice) {
    const tab = await getActiveTab();
    if (!tab || !tab.id || /^(chrome|edge|whale|about):/i.test(tab.url || "")) {
      showInlineNotice("⚠️ 브라우저 내부 설정 페이지에서는 요소 번호를 표시할 수 없습니다.", true);
      return;
    }
    try {
      if (overlayVisible) {
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: pageClearMarks });
        overlayVisible = false;
        const btn = document.getElementById("btnToggleMarks");
        if (btn) btn.textContent = "🔢 번호 표시";
      } else {
        const [{ result }] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: pageScanAndMark,
          args: [true]
        });
        overlayVisible = true;
        const btn = document.getElementById("btnToggleMarks");
        if (btn) btn.textContent = `🔢 번호 숨기기 (${result?.items?.length || 0})`;
      }
    } catch (e) {
      showInlineNotice(`⚠️ 요소 표시 실패: ${e.message}`, true);
    }
  }

  async function clearMarksSafe(tabId) {
    overlayVisible = false;
    const btn = document.getElementById("btnToggleMarks");
    if (btn) btn.textContent = "🔢 번호 표시";
    if (!tabId) return;
    try {
      await chrome.scripting.executeScript({ target: { tabId }, func: pageClearMarks });
    } catch {}
  }

  function stop() {
    agentRunning = false;
    if (agentAbort) {
      agentAbort.abort();
      agentAbort = null;
    }
    if (pendingApprovalResolver) {
      pendingApprovalResolver(false);
    }
  }

  async function runTask(goal, deps) {
    const { settings, getActiveTab, checkServer, appendUserBubble, elMessages, elBtnSend, elBtnStop, elChkThinking } = deps;
    if (agentRunning) return;
    if (!goal || !goal.trim()) return;

    const online = await checkServer();
    if (!online) {
      deps.showInlineNotice("⚠️ 로컬 AI 서버가 꺼져 있습니다. 먼저 'Muse-Glimmer 1.5 무검열 AI'를 실행하세요.", true);
      return;
    }

    function extractInitialUrlFromGoal(g) {
      const mUrl = g.match(/https?:\/\/[^\s"'<>]+/i);
      if (mUrl) return mUrl[0];
      const mDom = g.match(/\b([a-z0-9-]+\.(?:com|co\.kr|kr|net|org|io|ai))\b/i);
      if (mDom) return `https://${mDom[1]}`;
      if (/구글/.test(g)) return "https://www.google.com";
      if (/네이버/.test(g)) return "https://www.naver.com";
      if (/유튜브/.test(g)) return "https://www.youtube.com";
      if (/쿠팡/.test(g)) return "https://www.coupang.com";
      if (/다나와/.test(g)) return "https://www.danawa.com";
      return null;
    }

    let tab = await getActiveTab();
    if (!tab || !tab.id) {
      deps.showInlineNotice("⚠️ 활성 브라우저 탭을 찾을 수 없습니다.", true);
      return;
    }
    if (/^(chrome|edge|whale|about):/i.test(tab.url || "")) {
      const targetUrl = extractInitialUrlFromGoal(goal);
      if (targetUrl) {
        await chrome.tabs.update(tab.id, { url: targetUrl });
        await waitForTabComplete(tab.id, 10000);
        tab = (await getActiveTab()) || tab;
      } else {
        deps.showInlineNotice("⚠️ 새 탭/설정 페이지에서는 먼저 이동할 사이트(예: 'google.com 열어줘')를 말하거나 일반 웹페이지에서 실행하세요.", true);
        return;
      }
    }

    agentRunning = true;
    elBtnSend.classList.add("hidden");
    elBtnStop.classList.remove("hidden");

    const welcome = elMessages.querySelector(".welcome");
    if (welcome) welcome.remove();
    appendUserBubble(`🤖 [브라우저 조작] ${goal}`, null, null, false);

    const logCard = document.createElement("div");
    logCard.className = "msg assistant agent-card";
    logCard.innerHTML = `<div class="agent-head">🤖 브라우저 에이전트 실행 중...</div><div class="agent-steps"></div>`;
    elMessages.appendChild(logCard);
    const stepsEl = logCard.querySelector(".agent-steps");
    const headEl = logCard.querySelector(".agent-head");

    const addStepLog = (text, cls = "") => {
      const row = document.createElement("div");
      row.className = `agent-step ${cls}`;
      row.textContent = text;
      stepsEl.appendChild(row);
      elMessages.scrollTop = elMessages.scrollHeight;
    };

    const historyLog = [];
    const approveEveryStep = () => {
      const chk = document.getElementById("chkApproveEvery");
      return chk ? chk.checked : true;
    };

    try {
      for (let step = 1; step <= MAX_STEPS; step++) {
        if (!agentRunning) {
          addStepLog("⛔ 사용자가 작업을 중지했습니다.", "err");
          break;
        }

        const activeTab = (await getActiveTab()) || tab;
        if (/^(chrome|edge|whale|about):/i.test(activeTab.url || "")) {
          addStepLog("⚠️ 브라우저 내부 페이지로 이동되어 작업을 종료합니다.", "err");
          break;
        }

        const [{ result: snap }] = await chrome.scripting.executeScript({
          target: { tabId: activeTab.id },
          func: pageScanAndMark,
          args: [true]
        });
        overlayVisible = true;

        const elemLines = (snap.items || [])
          .map((it) => `[${it.id}] <${it.tag}${it.type ? ` type=${it.type}` : ""}> ${it.label}${it.href ? ` (${it.href})` : ""}`)
          .join("\n");

        const sysPrompt =
          "당신은 크롬 브라우저를 단계별로 조작하는 로컬 AI 에이전트입니다.\n" +
          "반드시 아래 형식의 순수 JSON 객체 하나만 출력하세요. 다른 설명이나 마크다운을 붙이지 마세요.\n" +
          "허용 액션:\n" +
          '1) {"action":"click","id":번호,"reason":"한국어 이유"}\n' +
          '2) {"action":"type","id":번호,"text":"입력할 텍스트","submit":true 또는 false,"reason":"한국어 이유"}\n' +
          '3) {"action":"scroll","direction":"down" 또는 "up","amount":600,"reason":"한국어 이유"}\n' +
          '4) {"action":"navigate","url":"https://...","reason":"한국어 이유"}\n' +
          '5) {"action":"wait","ms":1500,"reason":"한국어 이유"}\n' +
          '6) {"action":"done","summary":"완료 결과를 한국어로 간결히 요약"}\n' +
          "규칙: 목록에 있는 [번호]만 사용하세요. 목표가 달성되었으면 즉시 done을 반환하세요.";

        const userPrompt =
          `[목표]\n${goal}\n\n` +
          `[현재 페이지]\n제목: ${snap.title}\nURL: ${snap.url}\n스크롤: ${snap.scrollY} / ${snap.scrollHeight}\n\n` +
          `[이전 수행 기록]\n${historyLog.length ? historyLog.join("\n") : "없음"}\n\n` +
          `[화면 요약]\n${snap.snippet.slice(0, 700)}\n\n` +
          `[조작 가능한 요소 목록]\n${elemLines || "(없음)"}\n\n` +
          `지금 바로 다음 1개 액션을 JSON으로만 출력하세요.`;

        addStepLog(`Step ${step}/${MAX_STEPS} · 화면 요소 ${snap.items.length}개 분석 중...`, "muted");

        agentAbort = new AbortController();
        const res = await fetch(`${settings.apiBase}/v1/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: agentAbort.signal,
          body: JSON.stringify({
            model: "muse-glimmer",
            stream: false,
            max_tokens: 350,
            temperature: 0.2,
            top_p: 0.9,
            messages: [
              { role: "system", content: sysPrompt },
              { role: "user", content: userPrompt }
            ],
            chat_template_kwargs: (window.isMuseGlimmerModel && window.isMuseGlimmerModel())
              ? { reasoning_effort: "low" }
              : {
                  enable_thinking: Boolean(elChkThinking && elChkThinking.checked),
                  reasoning_effort: elChkThinking && elChkThinking.checked ? "low" : "off"
                }
          })
        });

        if (!res.ok) throw new Error(`서버 응답 오류 (HTTP ${res.status})`);
        const data = await res.json();
        const rawContent = data?.choices?.[0]?.message?.content || "";
        const act = extractJsonObject(rawContent);

        if (!act || !act.action) {
          addStepLog(`⚠️ AI 응답을 액션 JSON으로 해석하지 못했습니다: ${rawContent.slice(0, 120)}`, "err");
          break;
        }

        if (act.action === "done") {
          addStepLog(`✅ 완료: ${act.summary || "요청하신 작업을 마쳤습니다."}`, "ok");
          break;
        }

        const targetItem = (snap.items || []).find((x) => x.id === Number(act.id)) || null;
        const danger = isDangerousAction(act, targetItem);
        const desc = describeAction(act, targetItem);

        if (approveEveryStep() || danger) {
          addStepLog(`⏸️ 승인 대기: ${desc}`, "warn");
          const allowed = await askUserApproval(act, targetItem, danger);
          if (!allowed || !agentRunning) {
            addStepLog("⛔ 사용자가 실행을 거부하거나 중지했습니다.", "err");
            break;
          }
        }

        if (act.action === "navigate" && act.url) {
          const url = /^https?:\/\//i.test(act.url) ? act.url : `https://${act.url}`;
          addStepLog(`▶ ${desc}`);
          await chrome.tabs.update(activeTab.id, { url });
          await waitForTabComplete(activeTab.id);
          historyLog.push(`Step ${step}: navigate -> ${url}`);
        } else if (act.action === "wait") {
          const ms = Math.min(5000, Math.max(300, Number(act.ms) || 1200));
          addStepLog(`▶ ${desc}`);
          await new Promise((r) => setTimeout(r, ms));
          historyLog.push(`Step ${step}: wait ${ms}ms`);
        } else {
          addStepLog(`▶ ${desc}`);
          const [{ result: execRes }] = await chrome.scripting.executeScript({
            target: { tabId: activeTab.id },
            func: pageExecuteAction,
            args: [act]
          });
          if (!execRes || !execRes.ok) {
            addStepLog(`⚠️ 실행 실패: ${execRes ? execRes.detail : "알 수 없음"}`, "err");
            historyLog.push(`Step ${step}: FAILED (${execRes ? execRes.detail : "error"})`);
          } else {
            historyLog.push(`Step ${step}: OK (${execRes.detail})`);
          }
          await new Promise((r) => setTimeout(r, 900));
        }

        if (step === MAX_STEPS) {
          addStepLog(`ℹ️ 최대 단계(${MAX_STEPS}회)에 도달해 안전 종료했습니다.`, "muted");
        }
      }
    } catch (err) {
      if (err && err.name === "AbortError") {
        addStepLog("⛔ 작업이 즉시 중지되었습니다.", "err");
      } else {
        addStepLog(`⚠️ 오류: ${err ? err.message : String(err)}`, "err");
      }
    } finally {
      agentRunning = false;
      agentAbort = null;
      headEl.textContent = "🤖 브라우저 에이전트 실행 완료";
      const cur = await getActiveTab();
      await clearMarksSafe(cur && cur.id);
      elBtnSend.classList.remove("hidden");
      elBtnStop.classList.add("hidden");
    }
  }

  const api = {
    isRunning: () => agentRunning,
    runTask,
    stop,
    toggleMarks,
    clearMarksSafe
  };
  window.MuseBrowserAgent = api;
  window.QwenBrowserAgent = api;
})();
