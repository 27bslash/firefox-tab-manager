chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "CloseAllTabsOfType",
    title: "Close all tabs of this domain",
    contexts: ["all"],
  });
});

chrome.contextMenus.onClicked.addListener(function (clickData) {
  if (clickData.menuItemId === "CloseAllTabsOfType") {
    closeTabsOfSameDomain();
  }
});

async function closeTabsOfSameDomain() {
  const domainRegex = /^(?:https?:\/\/)?(?:[^@\/\n]+@)?(?:www\.)?([^:\/?\n]+)/;
  const currentTab = await getCurrentTab();
  if (!currentTab || !currentTab.url) return;

  const targetDomain = currentTab.url.match(domainRegex)?.[0];
  if (!targetDomain) return;

  const allTabs = await getAllTabs();

  for (const windowTabs of allTabs) {
    for (const tab of windowTabs) {
      if (tab.groupId !== -1) continue;
      const decodedUrl = decodeUrl(tab.url) || tab.url;
      const domain = decodedUrl.match(domainRegex)?.[0];
      if (domain === targetDomain) {
        chrome.tabs.remove(tab.id);
      }
    }
  }
}

const decodeUrl = (url) => {
  const frozenUrl = url.match(/(?=url=).*?(?=&)/g);
  if (frozenUrl) {
    let unFrozenUrl = frozenUrl[0].match(/(?<=url=).*/g)[0];
    let decoded = unescape(unFrozenUrl).replace(/#res:ner-page.*/, "");
    return decoded;
  }
  return null;
};

async function getCurrentTab() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
      resolve(tabs[0]);
    });
  });
}

async function getAllTabs() {
  return new Promise((resolve) => {
    chrome.windows.getAll({ populate: true }, (windows) => {
      resolve(windows.map((window) => window.tabs));
    });
  });
}

const controlTabs = async (newTab) => {
  const allTabs = await getAllTabs();
  for (const windowTabs of allTabs) {
    for (const tab of windowTabs) {
      let toRemove = false;
      const tabUrl = tab.url.replace(/#res:ner-page.*/, "");
      const decoded = decodeUrl(tab.url);

      if (
        tab.id !== newTab.id &&
        newTab.url !== "about:newtab" &&
        ((decoded && decoded === newTab.url.replace(/#res:ner-page.*/, "")) ||
          (newTab.windowId === tab.windowId &&
            tabUrl === newTab.url.replace(/#res:ner-page.*/, "")))
      ) {
        toRemove = true;
      }

      if (toRemove) {
        chrome.tabs.remove(tab.id);
      }
    }
  }
};

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.title) {
    controlTabs(tab);
  }
});
