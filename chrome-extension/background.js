chrome.runtime.onInstalled.addListener(() => {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
  }

  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "muse-explain",
      title: "Muse-Glimmer로 설명·분석하기",
      contexts: ["selection"]
    });
    chrome.contextMenus.create({
      id: "muse-translate",
      title: "Muse-Glimmer로 자연스럽게 한국어 번역",
      contexts: ["selection"]
    });
    chrome.contextMenus.create({
      id: "muse-reply-3tone",
      title: "Muse-Glimmer로 답글 초안 3가지 톤 만들기",
      contexts: ["selection"]
    });
    chrome.contextMenus.create({
      id: "muse-image-analyze",
      title: "Muse-Glimmer로 이 이미지 분석하기",
      contexts: ["image"]
    });
    chrome.contextMenus.create({
      id: "muse-image-prompt",
      title: "Muse-Glimmer로 ComfyUI 프롬프트 추출하기",
      contexts: ["image"]
    });
    chrome.contextMenus.create({
      id: "muse-summarize-page",
      title: "Muse-Glimmer로 이 페이지 요약하기",
      contexts: ["page"]
    });
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab || !tab.id) return;

  if (chrome.sidePanel && chrome.sidePanel.open) {
    try {
      await chrome.sidePanel.open({ tabId: tab.id });
    } catch {}
  }

  const payload = {
    type: "CONTEXT_ACTION",
    menuItemId: info.menuItemId,
    selectionText: info.selectionText || "",
    srcUrl: info.srcUrl || "",
    pageUrl: info.pageUrl || tab.url || "",
    pageTitle: tab.title || "",
    ts: Date.now()
  };

  await chrome.storage.local.set({ pendingAction: payload });
  chrome.runtime.sendMessage(payload).catch(() => {});
});
