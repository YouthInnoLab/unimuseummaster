const state = {
  sessionId: null,
  photoId: null,
  visionResultId: null,
  lastRecordId: null,
  lastAnalysis: null,
};

const el = {
  apiBaseUrl: document.getElementById("apiBaseUrl"),
  museumCode: document.getElementById("museumCode"),
  sessionId: document.getElementById("sessionId"),
  photoInput: document.getElementById("photoInput"),
  language: document.getElementById("language"),
  photoPreview: document.getElementById("photoPreview"),
  analysisOutput: document.getElementById("analysisOutput"),
  narrationTitle: document.getElementById("narrationTitle"),
  narrationText: document.getElementById("narrationText"),
  voiceId: document.getElementById("voiceId"),
  audioFormat: document.getElementById("audioFormat"),
  audioPlayer: document.getElementById("audioPlayer"),
  historyList: document.getElementById("historyList"),
  statusText: document.getElementById("statusText"),
};

const btn = {
  createSession: document.getElementById("btnCreateSession"),
  analyze: document.getElementById("btnAnalyze"),
  generate: document.getElementById("btnGenerate"),
  synthesize: document.getElementById("btnSynthesize"),
  loadHistory: document.getElementById("btnLoadHistory"),
};

function status(message) {
  el.statusText.textContent = message;
}

function apiUrl(path) {
  return `${el.apiBaseUrl.value.replace(/\/$/, "")}${path}`;
}

function selectedMode() {
  const checked = document.querySelector('input[name="mode"]:checked');
  return checked ? checked.value : "summary";
}

async function requestJson(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data?.error?.message || `Request failed: ${res.status}`;
    throw new Error(message);
  }
  return data;
}

function setPreview(file) {
  const url = URL.createObjectURL(file);
  el.photoPreview.src = url;
  el.photoPreview.hidden = false;
}

async function createSession() {
  status("Creating session...");
  const data = await requestJson(apiUrl("/v1/sessions"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  state.sessionId = data.session_id;
  el.sessionId.textContent = state.sessionId;
  status("Session created.");
}

async function analyzePhoto() {
  const file = el.photoInput.files?.[0];
  if (!file) throw new Error("Please choose a photo first.");
  if (!state.sessionId) await createSession();

  status("Analyzing photo...");
  setPreview(file);
  const form = new FormData();
  form.append("file", file);
  form.append("session_id", state.sessionId);
  form.append("language", el.language.value || "en");
  if (el.museumCode.value.trim()) {
    form.append("museum_code", el.museumCode.value.trim());
  }

  const data = await requestJson(apiUrl("/v1/photos/analyze"), {
    method: "POST",
    body: form,
  });

  state.photoId = data.photo_id;
  state.visionResultId = data.vision_result_id;
  state.lastAnalysis = data;
  el.analysisOutput.textContent = JSON.stringify(data, null, 2);
  status("Photo analyzed. Choose output mode and generate narration.");
}

async function generateNarration() {
  if (!state.photoId || !state.visionResultId || !state.sessionId) {
    throw new Error("Analyze a photo first.");
  }
  status("Generating narration...");
  const data = await requestJson(apiUrl("/v1/responses/generate"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      session_id: state.sessionId,
      photo_id: state.photoId,
      vision_result_id: state.visionResultId,
      mode: selectedMode(),
      language: el.language.value || "en",
      museum_code: el.museumCode.value.trim() || undefined,
    }),
  });

  state.lastRecordId = data.record_id;
  el.narrationTitle.textContent = data.title || "Generated Narration";
  el.narrationText.textContent = data.text_output || "";
  status(`Narration ready (${data.mode}). You can synthesize audio now.`);
}

async function synthesizeAudio() {
  if (!state.lastRecordId) {
    throw new Error("Generate narration first.");
  }
  status("Synthesizing voice...");
  const data = await requestJson(apiUrl("/v1/audio/synthesize"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      record_id: state.lastRecordId,
      voice_id: el.voiceId.value.trim() || "alloy",
      audio_format: el.audioFormat.value,
    }),
  });

  const fullUrl = apiUrl(data.audio_uri);
  el.audioPlayer.src = fullUrl;
  await el.audioPlayer.play().catch(() => {});
  status("Audio synthesized and loaded in player.");
}

function recordRow(item) {
  const li = document.createElement("li");
  li.className = "history-item";
  const meta = document.createElement("p");
  meta.textContent = `${item.created_at} | ${item.mode} | confidence: ${Number(item.confidence || 0).toFixed(2)}`;

  const title = document.createElement("strong");
  title.textContent = item.title || item.id;

  const openBtn = document.createElement("button");
  openBtn.textContent = "Open";
  openBtn.addEventListener("click", async () => {
    const detail = await requestJson(apiUrl(`/v1/records/${item.id}`));
    state.lastRecordId = detail.record_id;
    el.narrationTitle.textContent = detail.title || "Record";
    el.narrationText.textContent = detail.text_output || "";
    if (detail.audio?.audio_uri) {
      el.audioPlayer.src = apiUrl(detail.audio.audio_uri);
    }
    status("Record loaded.");
  });

  const exportBtn = document.createElement("button");
  exportBtn.textContent = "Export TXT";
  exportBtn.addEventListener("click", async () => {
    const exported = await requestJson(apiUrl(`/v1/records/${item.id}/export`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ format: "txt" }),
    });
    window.open(apiUrl(exported.export_uri), "_blank");
  });

  li.append(title, meta, openBtn, exportBtn);
  return li;
}

async function loadHistory() {
  if (!state.sessionId) {
    throw new Error("Create a session first.");
  }
  status("Loading session history...");
  const data = await requestJson(apiUrl(`/v1/records?session_id=${encodeURIComponent(state.sessionId)}`));
  el.historyList.innerHTML = "";
  for (const item of data.items || []) {
    el.historyList.appendChild(recordRow(item));
  }
  if (!data.items || data.items.length === 0) {
    el.historyList.innerHTML = "<li class='history-item'>No records yet.</li>";
  }
  status("History loaded.");
}

async function wrap(action) {
  try {
    await action();
  } catch (error) {
    status(error instanceof Error ? error.message : "Unknown error");
  }
}

btn.createSession.addEventListener("click", () => wrap(createSession));
btn.analyze.addEventListener("click", () => wrap(analyzePhoto));
btn.generate.addEventListener("click", () => wrap(generateNarration));
btn.synthesize.addEventListener("click", () => wrap(synthesizeAudio));
btn.loadHistory.addEventListener("click", () => wrap(loadHistory));
