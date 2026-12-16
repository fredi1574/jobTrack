const appUrlInput = document.getElementById("appUrl");
const apiKeyInput = document.getElementById("apiKey");
const saveSettingsBtn = document.getElementById("saveSettingsBtn");
const autofillBtn = document.getElementById("autofillBtn");
const saveJobBtn = document.getElementById("saveJobBtn");
const statusEl = document.getElementById("status");
const settingsDetails = document.getElementById("settingsDetails");

function setStatus(msg, type = "") {
  statusEl.textContent = msg;
  statusEl.className = `status ${type}`.trim();
}

async function getConfig() {
  const { appUrl = "", apiKey = "" } = await chrome.storage.sync.get([
    "appUrl",
    "apiKey",
  ]);
  return {
    appUrl: appUrl.replace(/\/$/, ""),
    apiKey: apiKey.trim(),
  };
}

async function init() {
  const { appUrl, apiKey } = await getConfig();
  appUrlInput.value = appUrl;
  apiKeyInput.value = apiKey;
  if (!appUrl || !apiKey) {
    settingsDetails.open = true;
    setStatus("Enter your jobTrack URL and API Key below to get started.");
  }
}

saveSettingsBtn.addEventListener("click", async () => {
  const appUrl = appUrlInput.value.trim().replace(/\/$/, "");
  const apiKey = apiKeyInput.value.trim();
  await chrome.storage.sync.set({ appUrl, apiKey });
  setStatus("Settings saved.", "success");
  settingsDetails.open = false;
});

autofillBtn.addEventListener("click", async () => {
  const { appUrl, apiKey } = await getConfig();
  if (!appUrl || !apiKey) {
    settingsDetails.open = true;
    setStatus("Configure your jobTrack URL and API Key first.", "error");
    return;
  }

  autofillBtn.disabled = true;
  setStatus("Fetching your profile from jobTrack...");

  try {
    const res = await fetch(`${appUrl}/api/v1/profile`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) {
      throw new Error(`Profile fetch failed (HTTP ${res.status})`);
    }
    const { profile } = await res.json();

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error("No active tab found.");

    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"],
    }).then(() =>
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (p) => window.__jobTrackAutoFill?.(p) || 0,
        args: [profile],
      }),
    );

    setStatus(
      result > 0
        ? `Filled ${result} field(s). Review and attach your tailored CV!`
        : "No matching form fields found on this page.",
      result > 0 ? "success" : "",
    );
  } catch (err) {
    setStatus(err.message || "Auto-fill failed.", "error");
  } finally {
    autofillBtn.disabled = false;
  }
});

saveJobBtn.addEventListener("click", async () => {
  const { appUrl, apiKey } = await getConfig();
  if (!appUrl || !apiKey) {
    settingsDetails.open = true;
    setStatus("Configure your jobTrack URL and API Key first.", "error");
    return;
  }

  saveJobBtn.disabled = true;
  setStatus("Saving job to jobTrack...");

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url) throw new Error("No active tab URL.");

    const titleParts = (tab.title || "New Role").split(/\s+[-|–—]\s+/);
    const position = titleParts[0]?.trim() || "Software Engineer";
    const company = titleParts[1]?.trim() || new URL(tab.url).hostname.replace(/^www\./, "");

    const res = await fetch(`${appUrl}/api/v1/applications`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        company,
        position,
        location: "Remote / TBD",
        status: "To Apply",
        url: tab.url,
        jobSource: "Chrome Extension",
        skipIfDuplicate: true,
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || `Save failed (HTTP ${res.status})`);
    }
    setStatus(`Saved "${position}" at ${company} to To Apply!`, "success");
  } catch (err) {
    setStatus(err.message || "Could not save job.", "error");
  } finally {
    saveJobBtn.disabled = false;
  }
});

init();
