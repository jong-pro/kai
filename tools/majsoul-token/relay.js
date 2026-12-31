window.addEventListener("message", (ev) => {
  if (ev.source === window && ev.origin === location.origin && ev.data?.__msToken) chrome.runtime.sendMessage(ev.data.__msToken);
});
