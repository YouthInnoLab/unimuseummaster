"use client";

import React, { createContext, useContext, useMemo, useReducer } from "react";
import type { AnalyzePhotoResponse, ResponseMode } from "@/types/api";

interface AppState {
  apiBaseUrl: string;
  museumCode: string;
  language: string;
  sessionId: string | null;
  photoFile: File | null;
  analyzeResult: AnalyzePhotoResponse | null;
  mode: ResponseMode;
  narration: { recordId: string; title: string; text: string } | null;
  audioUrl: string | null;
  status: string;
}

type Action =
  | { type: "SET_API_BASE_URL"; payload: string }
  | { type: "SET_MUSEUM_CODE"; payload: string }
  | { type: "SET_LANGUAGE"; payload: string }
  | { type: "SET_SESSION_ID"; payload: string }
  | { type: "SET_PHOTO_FILE"; payload: File | null }
  | { type: "SET_ANALYZE_RESULT"; payload: AnalyzePhotoResponse | null }
  | { type: "SET_MODE"; payload: ResponseMode }
  | { type: "SET_NARRATION"; payload: { recordId: string; title: string; text: string } | null }
  | { type: "SET_AUDIO_URL"; payload: string | null }
  | { type: "SET_STATUS"; payload: string };

const initialState: AppState = {
  apiBaseUrl: "http://localhost:3000",
  museumCode: "",
  language: "en",
  sessionId: null,
  photoFile: null,
  analyzeResult: null,
  mode: "summary",
  narration: null,
  audioUrl: null,
  status: "Ready.",
};

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "SET_API_BASE_URL":
      return { ...state, apiBaseUrl: action.payload };
    case "SET_MUSEUM_CODE":
      return { ...state, museumCode: action.payload };
    case "SET_LANGUAGE":
      return { ...state, language: action.payload };
    case "SET_SESSION_ID":
      return { ...state, sessionId: action.payload };
    case "SET_PHOTO_FILE":
      return { ...state, photoFile: action.payload };
    case "SET_ANALYZE_RESULT":
      return { ...state, analyzeResult: action.payload };
    case "SET_MODE":
      return { ...state, mode: action.payload };
    case "SET_NARRATION":
      return { ...state, narration: action.payload };
    case "SET_AUDIO_URL":
      return { ...state, audioUrl: action.payload };
    case "SET_STATUS":
      return { ...state, status: action.payload };
    default:
      return state;
  }
}

interface AppContextShape {
  state: AppState;
  dispatch: React.Dispatch<Action>;
}

const AppStateContext = createContext<AppContextShape | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const [state, dispatch] = useReducer(reducer, initialState);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppContextShape {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error("useAppState must be used inside AppStateProvider");
  }
  return ctx;
}
