const STORAGE_KEY = "tcb_enabled";

function updateIcon(enabled) {
  const suffix = enabled ? "" : "_off";
  chrome.action.setIcon({
    path: {
      16: `icons/icon16${suffix}.png`,
      48: `icons/icon48${suffix}.png`,
      128: `icons/icon128${suffix}.png`,
    },
  });
}

// Initialize icon on startup
chrome.storage.sync.get([STORAGE_KEY], (result) => {
  updateIcon(result[STORAGE_KEY] === true);
});

// Toggle on icon click
chrome.action.onClicked.addListener((tab) => {
  chrome.storage.sync.get([STORAGE_KEY], (result) => {
    const newState = !(result[STORAGE_KEY] === true);
    chrome.storage.sync.set({ [STORAGE_KEY]: newState });
    updateIcon(newState);

    // Notify content script
    chrome.tabs.sendMessage(tab.id, {
      type: "tcb_toggle",
      enabled: newState,
    });
  });
});
