import fs from "node:fs/promises";
import path from "node:path";

const EMPTY_STATE = {
  events: {}
};

export async function loadState(statePath) {
  try {
    const raw = await fs.readFile(statePath, "utf8");
    const parsed = JSON.parse(raw);
    return {
      ...EMPTY_STATE,
      ...parsed,
      events: parsed?.events ?? {}
    };
  } catch (error) {
    if (error.code === "ENOENT") {
      return structuredClone(EMPTY_STATE);
    }
    throw error;
  }
}

export async function saveState(statePath, state) {
  await fs.mkdir(path.dirname(statePath), { recursive: true });
  await fs.writeFile(statePath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
}

