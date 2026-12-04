"use client";

import { useSyncExternalStore } from "react";
import { CLAUDE_MODEL_KEY, DEFAULT_CLAUDE_MODEL, parseClaudeModel, type ClaudeModelId } from "./claudeModels";

const listeners = new Set<() => void>();
/** Kept here so the choice survives blocked storage for the rest of the visit. */
let current: ClaudeModelId | undefined;

function readStored(): ClaudeModelId {
  try {
    return parseClaudeModel(window.localStorage.getItem(CLAUDE_MODEL_KEY));
  } catch {
    return DEFAULT_CLAUDE_MODEL;
  }
}

function getSnapshot(): ClaudeModelId {
  current ??= readStored();
  return current;
}

// Other tabs are not followed: the model only changes here, where the Evaluator clears the answers of the previous one.
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function save(model: ClaudeModelId): void {
  current = model;
  try {
    window.localStorage.setItem(CLAUDE_MODEL_KEY, model);
  } catch {
    // Storage is unavailable (private window): keep the choice for this page only.
  }
  listeners.forEach((listener) => listener());
}

/** The Claude model that runs the comparison, kept in this browser. */
export function useClaudeModel() {
  const model = useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_CLAUDE_MODEL);
  return { model, setModel: save };
}
