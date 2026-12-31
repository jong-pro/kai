const $ = (id) => document.getElementById(id);
async function render() {
  const { login } = await chrome.storage.session.get("login");
  $("copy").disabled = !login;
  $("info").textContent = login
    ? `Account uid: ${login.uid}\nServer: ${new URL(login.endpoint).host} (${login.routeId || "no route"})\nVersion: ${login.clientVersionString}\nToken: ${login.token.length} characters, hidden\nSeen: ${new Date(login.capturedAt).toLocaleTimeString()}`
    : "Nothing yet. Reload the game and wait for the lobby.";
}
$("copy").onclick = async () => {
  const { login } = await chrome.storage.session.get("login");
  await navigator.clipboard.writeText(JSON.stringify(login, null, 2));
  $("copy").textContent = "Copied";
};
$("clear").onclick = async () => {
  await chrome.storage.session.clear();
  render();
};
chrome.storage.session.onChanged.addListener(render);
render();
