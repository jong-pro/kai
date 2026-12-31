// Kept in memory only (storage.session): gone when the browser closes. Parts are merged per login socket.
let queue = Promise.resolve();
chrome.runtime.onMessage.addListener((part) => {
  queue = queue.then(async () => {
    const { route = {}, login = null } = await chrome.storage.session.get(["route", "login"]);
    if ("routeId" in part) await chrome.storage.session.set({ route: { ...route, [part.endpoint]: part } });
    else if ("token" in part) await chrome.storage.session.set({ login: { ...route[part.endpoint], ...part, capturedAt: new Date().toISOString() } });
    else if (login && login.endpoint === part.endpoint) await chrome.storage.session.set({ login: { ...login, ...part } });
  });
});
