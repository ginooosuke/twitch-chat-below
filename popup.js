const STORAGE_KEY = "tcb_enabled";
const toggle = document.getElementById("toggle");
const status = document.getElementById("status");

function updateStatus(enabled) {
  status.textContent = enabled ? "ON" : "OFF";
  toggle.checked = enabled;
}

// Load current state
chrome.storage.sync.get([STORAGE_KEY], (result) => {
  updateStatus(result[STORAGE_KEY] === true);
});

// Handle toggle
toggle.addEventListener("change", () => {
  const enabled = toggle.checked;
  chrome.storage.sync.set({ [STORAGE_KEY]: enabled });
  updateStatus(enabled);

  // Notify active tab
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) {
      chrome.tabs.sendMessage(tabs[0].id, {
        type: "tcb_toggle",
        enabled,
      });
    }
  });
});
