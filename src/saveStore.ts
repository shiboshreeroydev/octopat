// Save-slot storage with a localStorage fallback.
//
// Inside the Muse Space the three slots live on the server (typed actions),
// so a journey follows the player across devices. Every save is also mirrored
// into localStorage. When the server API is unavailable — e.g. the static
// Netlify build, where there is no actions endpoint — listing, saving,
// loading and deleting all transparently use the local mirror, so the game
// stays fully playable offline-of-the-server.

import { api } from "./api";

export interface SaveMeta {
  slot: number;
  label: string;
  updated_at: string;
}

interface LocalSave extends SaveMeta {
  data: string;
  /** True once this exact save also reached the server. */
  serverSynced: boolean;
}

const SLOTS = [1, 2, 3];
const localKey = (slot: number) => `octopat-save-slot-${slot}`;

function readLocal(slot: number): LocalSave | null {
  try {
    const raw = localStorage.getItem(localKey(slot));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalSave>;
    if (
      typeof parsed.label !== "string" ||
      typeof parsed.data !== "string" ||
      typeof parsed.updated_at !== "string"
    ) {
      return null;
    }
    return {
      slot,
      label: parsed.label,
      data: parsed.data,
      updated_at: parsed.updated_at,
      serverSynced: parsed.serverSynced === true,
    };
  } catch {
    return null;
  }
}

function writeLocal(save: LocalSave): void {
  try {
    localStorage.setItem(localKey(save.slot), JSON.stringify(save));
  } catch {
    /* storage full or unavailable — the server copy may still succeed */
  }
}

function removeLocal(slot: number): void {
  try {
    localStorage.removeItem(localKey(slot));
  } catch {
    /* ignore */
  }
}

function listLocal(): SaveMeta[] {
  const out: SaveMeta[] = [];
  for (const slot of SLOTS) {
    const save = readLocal(slot);
    if (save) out.push({ slot: save.slot, label: save.label, updated_at: save.updated_at });
  }
  return out;
}

/** All occupied slots: server list merged with any local-only saves. */
export async function listSaves(): Promise<{ saves: SaveMeta[] }> {
  const local = listLocal();
  try {
    const res = await api.listSaves({});
    const bySlot = new Map<number, SaveMeta>();
    for (const entry of local) bySlot.set(entry.slot, entry);
    for (const entry of res.saves) {
      const existing = bySlot.get(entry.slot);
      // A local save that never reached the server is newer than the
      // server copy of that slot; otherwise the later timestamp wins.
      const localSave = readLocal(entry.slot);
      if (localSave && !localSave.serverSynced) continue;
      if (!existing || entry.updated_at >= existing.updated_at) {
        bySlot.set(entry.slot, entry);
      }
    }
    return { saves: [...bySlot.values()].sort((a, b) => a.slot - b.slot) };
  } catch {
    return { saves: local };
  }
}

/** Writes a slot locally first, then to the server when one is reachable. */
export async function saveGame(args: {
  slot: number;
  label: string;
  data: string;
}): Promise<{ ok: boolean; updated_at: string }> {
  const updatedAt = new Date().toISOString();
  writeLocal({ ...args, updated_at: updatedAt, serverSynced: false });
  try {
    const res = await api.saveGame(args);
    writeLocal({ ...args, updated_at: res.updated_at, serverSynced: true });
    return res;
  } catch {
    // No server (static hosting): the local mirror is the save.
    if (!readLocal(args.slot)) {
      throw new Error("Could not save — browser storage is unavailable.");
    }
    return { ok: true, updated_at: updatedAt };
  }
}

/** Loads a slot, preferring the server copy unless the local one is newer. */
export async function loadGame(
  slot: number,
): Promise<{ found: boolean; label: string | null; data: string | null }> {
  const local = readLocal(slot);
  if (local && !local.serverSynced) {
    return { found: true, label: local.label, data: local.data };
  }
  try {
    const res = await api.loadGame({ slot });
    if (res.found && res.data) return res;
  } catch {
    /* fall through to the local mirror */
  }
  if (local) return { found: true, label: local.label, data: local.data };
  return { found: false, label: null, data: null };
}

/** Deletes a slot locally and on the server when one is reachable. */
export async function deleteSave(slot: number): Promise<{ ok: boolean }> {
  removeLocal(slot);
  try {
    return await api.deleteSave({ slot });
  } catch {
    return { ok: true };
  }
}
