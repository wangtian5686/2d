// ============================================
// 幻境征途 · 存档管理
// ============================================
import type { SaveSlot } from "./types";

const SAVE_KEY = "realm_quest_saves_v1";
const MAX_SLOTS = 3;

export function listSaves(): (SaveSlot | null)[] {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return [null, null, null];
    const parsed = JSON.parse(raw) as (SaveSlot | null)[];
    if (!Array.isArray(parsed)) return [null, null, null];
    const out: (SaveSlot | null)[] = [];
    for (let i = 0; i < MAX_SLOTS; i++) out.push(parsed[i] ?? null);
    return out;
  } catch {
    return [null, null, null];
  }
}

export function saveToSlot(slot: number, data: SaveSlot): boolean {
  try {
    const list = listSaves();
    if (slot < 0 || slot >= MAX_SLOTS) return false;
    list[slot] = { ...data, updatedAt: Date.now() };
    localStorage.setItem(SAVE_KEY, JSON.stringify(list));
    return true;
  } catch (e) {
    console.error("Save failed:", e);
    return false;
  }
}

export function loadFromSlot(slot: number): SaveSlot | null {
  const list = listSaves();
  if (slot < 0 || slot >= MAX_SLOTS) return null;
  return list[slot];
}

export function deleteSlot(slot: number): void {
  const list = listSaves();
  if (slot < 0 || slot >= MAX_SLOTS) return;
  list[slot] = null;
  localStorage.setItem(SAVE_KEY, JSON.stringify(list));
}

export function hasAnySave(): boolean {
  return listSaves().some((s) => s !== null);
}

export const SAVE_VERSION = "1.0.0";
