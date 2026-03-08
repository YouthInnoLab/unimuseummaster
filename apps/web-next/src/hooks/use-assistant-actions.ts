"use client";

import { useMemo } from "react";
import { ApiClient } from "@/lib/api-client";
import { useAppState } from "@/state/app-state";

export function useAssistantActions() {
  const { state, dispatch } = useAppState();
  const api = useMemo(() => new ApiClient(state.apiBaseUrl.replace(/\/$/, "")), [state.apiBaseUrl]);

  const run = async <T,>(statusText: string, fn: () => Promise<T>): Promise<T> => {
    dispatch({ type: "SET_STATUS", payload: statusText });
    try {
      const out = await fn();
      dispatch({ type: "SET_STATUS", payload: "Done." });
      return out;
    } catch (error) {
      dispatch({
        type: "SET_STATUS",
        payload: error instanceof Error ? error.message : "Unknown error",
      });
      throw error;
    }
  };

  const createSession = async () =>
    run("Creating session...", async () => {
      const data = await api.createSession();
      dispatch({ type: "SET_SESSION_ID", payload: data.session_id });
      return data.session_id;
    });

  const analyzePhoto = async () =>
    run("Analyzing photo...", async () => {
      if (!state.photoFile) {
        throw new Error("Choose a photo first.");
      }
      const sessionId = state.sessionId || (await createSession());
      const data = await api.analyzePhoto({
        file: state.photoFile,
        sessionId,
        language: state.language,
        museumCode: state.museumCode.trim() || undefined,
      });
      dispatch({ type: "SET_ANALYZE_RESULT", payload: data });
      return data;
    });

  const generateNarration = async () =>
    run("Generating narration...", async () => {
      const analyze = state.analyzeResult;
      if (!analyze || !state.sessionId) {
        throw new Error("Analyze a photo first.");
      }
      const data = await api.generateResponse({
        session_id: state.sessionId,
        photo_id: analyze.photo_id,
        vision_result_id: analyze.vision_result_id,
        mode: state.mode,
        language: state.language,
        museum_code: state.museumCode.trim() || undefined,
      });
      dispatch({
        type: "SET_NARRATION",
        payload: { recordId: data.record_id, title: data.title, text: data.text_output },
      });
      return data;
    });

  const synthesizeAudio = async (voiceId: string, audioFormat: "mp3" | "wav") =>
    run("Synthesizing audio...", async () => {
      if (!state.narration?.recordId) {
        throw new Error("Generate narration first.");
      }
      const data = await api.synthesizeAudio({
        recordId: state.narration.recordId,
        voiceId,
        audioFormat,
      });
      dispatch({ type: "SET_AUDIO_URL", payload: `${state.apiBaseUrl.replace(/\/$/, "")}${data.audio_uri}` });
      return data;
    });

  const loadHistory = async () =>
    run("Loading history...", async () => {
      if (!state.sessionId) throw new Error("Create session first.");
      return api.listRecords(state.sessionId);
    });

  const loadRecord = async (recordId: string) =>
    run("Loading record...", async () => {
      const data = await api.getRecord(recordId);
      const title = String(data.title || "Record");
      const text = String(data.text_output || "");
      dispatch({ type: "SET_NARRATION", payload: { recordId, title, text } });
      const audio = data.audio as { audio_uri?: string } | null;
      if (audio?.audio_uri) {
        dispatch({
          type: "SET_AUDIO_URL",
          payload: `${state.apiBaseUrl.replace(/\/$/, "")}${audio.audio_uri}`,
        });
      }
      return data;
    });

  const exportRecord = async (recordId: string) =>
    run("Exporting text...", async () => {
      const data = await api.exportRecord(recordId);
      return `${state.apiBaseUrl.replace(/\/$/, "")}${data.export_uri}`;
    });

  return {
    createSession,
    analyzePhoto,
    generateNarration,
    synthesizeAudio,
    loadHistory,
    loadRecord,
    exportRecord,
  };
}
