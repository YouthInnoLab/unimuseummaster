"use client";

import { useEffect, useState } from "react";
import { useAppState } from "@/state/app-state";
import { useAssistantActions } from "@/hooks/use-assistant-actions";
import type { ResponseMode } from "@/types/api";

export function AssistantPage(): React.ReactElement {
  const { state, dispatch } = useAppState();
  const actions = useAssistantActions();
  const [history, setHistory] = useState<Array<Record<string, unknown>>>([]);
  const [voiceId, setVoiceId] = useState("alloy");
  const [audioFormat, setAudioFormat] = useState<"mp3" | "wav">("mp3");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!state.photoFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(state.photoFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [state.photoFile]);

  const onModeChange = (mode: ResponseMode) => dispatch({ type: "SET_MODE", payload: mode });

  return (
    <main className="page">
      <header className="hero">
        <h1>UniMuseum Assistant (Next.js)</h1>
        <p>Responsive museum guide UI with stateful flow and offline-ready PWA shell.</p>
      </header>

      <section className="card">
        <h2>Connection</h2>
        <div className="grid two">
          <label>
            API Base URL
            <input
              value={state.apiBaseUrl}
              onChange={(e) => dispatch({ type: "SET_API_BASE_URL", payload: e.target.value })}
            />
          </label>
          <label>
            Museum Code
            <input
              placeholder="global / met / louvre..."
              value={state.museumCode}
              onChange={(e) => dispatch({ type: "SET_MUSEUM_CODE", payload: e.target.value })}
            />
          </label>
        </div>
        <button onClick={() => void actions.createSession()}>Create Session</button>
        <p className="small">Session ID: {state.sessionId || "not created"}</p>
      </section>

      <section className="card">
        <h2>1) Capture or Upload</h2>
        <div className="grid two">
          <label>
            Photo Input
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => dispatch({ type: "SET_PHOTO_FILE", payload: e.target.files?.[0] ?? null })}
            />
          </label>
          <label>
            Language
            <input
              value={state.language}
              onChange={(e) => dispatch({ type: "SET_LANGUAGE", payload: e.target.value })}
            />
          </label>
        </div>
        <button onClick={() => void actions.analyzePhoto()}>Analyze Photo</button>
        {previewUrl ? <img className="preview" src={previewUrl} alt="Photo preview" /> : null}
        <pre className="output">{JSON.stringify(state.analyzeResult, null, 2)}</pre>
      </section>

      <section className="card">
        <h2>2) Choose Output</h2>
        <div className="grid three">
          {(["summary", "details", "intensive"] as ResponseMode[]).map((m) => (
            <label className="radio" key={m}>
              <input type="radio" checked={state.mode === m} onChange={() => onModeChange(m)} />
              <span>{m}</span>
            </label>
          ))}
        </div>
        <button onClick={() => void actions.generateNarration()}>Generate Narration</button>
        <article className="narration">
          <h3>{state.narration?.title || "No narration yet"}</h3>
          <p>{state.narration?.text || "Analyze photo, then generate narration."}</p>
        </article>
      </section>

      <section className="card">
        <h2>3) Voice Playback</h2>
        <div className="grid two">
          <label>
            Voice ID
            <input value={voiceId} onChange={(e) => setVoiceId(e.target.value)} />
          </label>
          <label>
            Format
            <select value={audioFormat} onChange={(e) => setAudioFormat(e.target.value as "mp3" | "wav")}>
              <option value="mp3">mp3</option>
              <option value="wav">wav</option>
            </select>
          </label>
        </div>
        <button onClick={() => void actions.synthesizeAudio(voiceId, audioFormat)}>Synthesize Audio</button>
        <audio className="audio" src={state.audioUrl || ""} controls />
      </section>

      <section className="card">
        <h2>Saved Records</h2>
        <button
          onClick={() =>
            void actions.loadHistory().then((result) => setHistory(result.items || [])).catch(() => {})
          }
        >
          Load History
        </button>
        <ul className="history">
          {history.length === 0 ? (
            <li className="historyItem">No records loaded.</li>
          ) : (
            history.map((item) => (
              <li key={String(item.id)} className="historyItem">
                <strong>{String(item.title || item.id)}</strong>
                <p>
                  {String(item.created_at || "")} | {String(item.mode || "")}
                </p>
                <div className="actions">
                  <button onClick={() => void actions.loadRecord(String(item.id))}>Open</button>
                  <button
                    onClick={() =>
                      void actions
                        .exportRecord(String(item.id))
                        .then((url) => window.open(url, "_blank"))
                        .catch(() => {})
                    }
                  >
                    Export TXT
                  </button>
                </div>
              </li>
            ))
          )}
        </ul>
      </section>

      <section className="card">
        <h2>Status</h2>
        <p>{state.status}</p>
      </section>
    </main>
  );
}
