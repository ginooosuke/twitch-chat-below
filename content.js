(() => {
  "use strict";

  const TAG = "[TCB]";
  const STORAGE_KEY = "tcb_enabled";

  let observer = null;
  let resizeHandler = null;
  let isApplyingFix = false;

  function log(...args) {
    console.log(TAG, ...args);
  }

  /**
   * Fix inline styles that Twitch JS sets on player elements.
   * Video: full width, height = width * 9/16.
   * Below video: info on the left, chat fixed on the right.
   */
  function fixPlayerLayout() {
    if (isApplyingFix) return;
    isApplyingFix = true;

    const sideNav = document.querySelector(".side-nav");
    const sideNavWidth = sideNav ? sideNav.offsetWidth : 0;
    const availableWidth = window.innerWidth - sideNavWidth;
    const topNavHeight = 50;

    // Video: full available width, 16:9 aspect ratio
    const playerHeight = availableWidth * 9 / 16;
    const playerWidth = availableWidth;

    // Remaining space below video
    const remainingHeight = Math.max(0, window.innerHeight - topNavHeight - playerHeight);

    log(`Layout: availW=${availableWidth}, playerW=${playerWidth}, playerH=${playerHeight}, remaining=${remainingHeight}`);

    // Set CSS variable for remaining height
    document.body.style.setProperty("--tcb-remaining-height", `${remainingHeight}px`);

    // Fix persistent-player
    const persistentPlayer = document.querySelector(".persistent-player");
    if (persistentPlayer) {
      persistentPlayer.style.setProperty("width", `${playerWidth}px`, "important");
      persistentPlayer.style.setProperty("max-height", `${playerHeight}px`, "important");
      persistentPlayer.style.setProperty("left", `${(availableWidth - playerWidth) / 2}px`, "important");
    }

    // Fix channel-root__player placeholder height
    const playerContainer = document.querySelector(".channel-root__player");
    if (playerContainer) {
      playerContainer.style.setProperty("max-height", `${playerHeight}px`, "important");
      playerContainer.style.setProperty("height", `${playerHeight}px`, "important");
      playerContainer.style.setProperty("width", "100%", "important");
    }

    // Fix channel-page__video-player
    const channelVideoPlayer = document.querySelector(".channel-page__video-player");
    if (channelVideoPlayer) {
      channelVideoPlayer.style.setProperty("max-height", `${playerHeight}px`, "important");
    }

    // Fix video-player__container
    const videoPlayerContainer = document.querySelector(".video-player__container");
    if (videoPlayerContainer) {
      videoPlayerContainer.style.setProperty("max-height", `${playerHeight}px`, "important");
    }

    // Fix channel-root__info margin-top
    const infoSection = document.querySelector(".channel-root__info");
    if (infoSection) {
      infoSection.style.setProperty("margin-top", `${playerHeight}px`, "important");
    }

    // Release the re-entrancy guard after a microtask
    requestAnimationFrame(() => {
      isApplyingFix = false;
    });
  }

  function startObserving() {
    // Watch for Twitch's JS re-applying inline styles
    observer = new MutationObserver((mutations) => {
      let needsFix = false;
      for (const mutation of mutations) {
        if (mutation.type === "attributes" && mutation.attributeName === "style") {
          const target = mutation.target;
          if (
            target.classList.contains("persistent-player") ||
            target.classList.contains("channel-root__player") ||
            target.classList.contains("channel-root__info") ||
            target.classList.contains("channel-page__video-player") ||
            target.classList.contains("video-player__container")
          ) {
            needsFix = true;
            break;
          }
        }
      }
      if (needsFix) {
        fixPlayerLayout();
      }
    });

    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["style"],
      subtree: true,
    });

    // Watch for window resize
    resizeHandler = () => fixPlayerLayout();
    window.addEventListener("resize", resizeHandler);
  }

  function stopObserving() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (resizeHandler) {
      window.removeEventListener("resize", resizeHandler);
      resizeHandler = null;
    }
  }

  function clearInlineOverrides() {
    const selectors = [
      ".persistent-player",
      ".channel-root__player",
      ".channel-page__video-player",
      ".video-player__container",
      ".channel-root__info",
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) {
        el.style.removeProperty("width");
        el.style.removeProperty("max-height");
        el.style.removeProperty("height");
        el.style.removeProperty("left");
        el.style.removeProperty("margin-top");
      }
    }
    document.body.style.removeProperty("--tcb-remaining-height");
  }

  function applyState(enabled) {
    log(`Applying state: ${enabled ? "ON" : "OFF"}`);
    if (enabled) {
      document.body.classList.add("tcb-enabled");
      requestAnimationFrame(() => {
        fixPlayerLayout();
        startObserving();
      });
    } else {
      stopObserving();
      clearInlineOverrides();
      document.body.classList.remove("tcb-enabled");
    }
  }

  function init() {
    log("Initializing...");
    log(`Current URL: ${location.href}`);

    chrome.storage.sync.get([STORAGE_KEY], (result) => {
      const enabled = result[STORAGE_KEY] === true;
      log(`Loaded saved state: ${enabled}`);
      applyState(enabled);
    });
  }

  // Listen for toggle messages from background
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    log("Received message:", message);
    if (message.type === "tcb_toggle") {
      applyState(message.enabled);
      sendResponse({ success: true });
    }
  });

  // Initialize
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
