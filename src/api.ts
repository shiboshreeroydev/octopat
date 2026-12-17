// Static-hosting build: there is no save server behind this site.
//
// The game talks to saves through ./saveStore, which tries this API first
// and falls back to localStorage when it is unavailable. In the static
// (Netlify) build every call rejects immediately — no network request is
// made — so all three save slots live in the player's browser storage.

const unavailable = async <T,>(): Promise<T> => {
  throw new Error("No save server in the static build");
};

export const api = {
  listSaves: (_args: Record<string, never>) =>
    unavailable<{ saves: { slot: number; label: string; updated_at: string }[] }>(),
  saveGame: (_args: { slot: number; label: string; data: string }) =>
    unavailable<{ ok: boolean; updated_at: string }>(),
  loadGame: (_args: { slot: number }) =>
    unavailable<{ found: boolean; label: string | null; data: string | null }>(),
  deleteSave: (_args: { slot: number }) => unavailable<{ ok: boolean }>(),
};
