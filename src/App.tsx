import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listSaves, saveGame, loadGame, deleteSave } from "./saveStore";
import {
TRAVELERS, travelerById, ITEMS, itemById, EQUIPMENT, equipById, SHOP_STOCK,
ENEMIES, MAPS, SOLID, QUEST_STAGES, TRAVELER_SPOTS,
ELEMENT_LABEL, ELEMENT_ICON,
type ElementType, type Palette, type Skill, type NpcDef, type MapDef,
} from "./game/data";
import { drawCharacter, drawEnemy, drawPortrait, drawGround, drawObject, drawChest, drawShadow, hash2 } from "./game/render";
import { audio } from "./game/audio";

// ---------------- types & state ----------------
interface Settings { quality: number; volume: number; muted: boolean; textSpeed: number; showTouch: boolean; }
interface Member { level: number; exp: number; hp: number; mp: number; weapon: string | null; armor: string | null; accessory: string | null; }
interface GameState {
  version: number; leaderId: string; partyIds: string[]; recruited: string[];
  members: Record<string, Member>; gold: number;
  inventory: Record<string, number>; equipmentOwned: string[];
  mapId: string; x: number; y: number; questStage: number;
  petals: number; petalQuestDone: boolean; alphaDefeated: boolean; bossDefeated: boolean;
  chestsOpened: string[]; petalsTaken: string[]; pathUsed: string[];
  playSeconds: number; battlesWon: number; steps: number;
}
type Screen = "title" | "select" | "game";
type Overlay = null | "menu" | "dialogue" | "shop" | "inn" | "battle" | "gameover" | "ending" | "help" | "settings" | "saves";
type Dir = "down" | "up" | "left" | "right";

interface BEnemy {
  uid: number; defId: string; hp: number; maxHp: number; atk: number; def: number; mag: number; spd: number;
  shield: number; maxShield: number; broken: boolean; status: Record<string, number>; discovered: boolean;
}
interface BCommand {
  memberId: string; kind: "attack" | "skill" | "item" | "defend" | "flee";
  skillId?: string; itemId?: string; targetUid?: number; targetMember?: string; boost: number;
}
interface Floater { id: number; key: string; text: string; color: string; born: number; }
interface Battle {
  enemies: BEnemy[]; bp: Record<string, number>; round: number;
  phase: "command" | "exec" | "victory" | "defeat";
  commands: BCommand[]; log: string[]; floaters: Floater[];
  partyStatus: Record<string, Record<string, number>>; defending: string[];
  animActor: string | null; animTarget: string | null; animStart: number; flashKey: string | null;
  isBoss: boolean; isAlpha: boolean; duelReward: number; ambient: string;
  rewards: { exp: number; gold: number; loot: string[]; levelUps: string[] } | null;
}
interface Dialogue {
  name: string; palette: Palette; hairStyle: number; lines: string[];
  choices: { label: string; run: () => void }[];
}
interface Interactable { id: string; label: string; x: number; y: number; run: () => void; }

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const expNeed = (level: number) => Math.floor(42 * Math.pow(level, 1.32));
let uidCounter = 1;

function memberStats(gs: GameState, id: string) {
  const def = travelerById(id);
  const m = gs.members[id]!;
  const lvl = m.level - 1;
  const eqs = [equipById(m.weapon), equipById(m.armor), equipById(m.accessory)];
  const sum = (k: "atk" | "def" | "mag" | "spd" | "hp") => eqs.reduce((s, e) => s + (e ? e[k] : 0), 0);
  return {
    maxHp: def.base.hp + def.growth.hp * lvl + sum("hp"),
    maxMp: def.base.mp + def.growth.mp * lvl,
    atk: def.base.atk + def.growth.atk * lvl + sum("atk"),
    def: def.base.def + def.growth.def * lvl + sum("def"),
    mag: def.base.mag + def.growth.mag * lvl + sum("mag"),
    spd: def.base.spd + def.growth.spd * lvl + sum("spd"),
  };
}
function freshMember(level: number): Member {
  return { level, exp: 0, hp: 9999, mp: 9999, weapon: null, armor: null, accessory: null };
}
function startingWeapon(weapon: ElementType): string {
  const found = EQUIPMENT.find((e) => e.slot === "weapon" && e.weaponType === weapon && e.price < 1000);
  return found ? found.id : "w_sword1";
}
function newGameState(leaderId: string): GameState {
  const members: Record<string, Member> = {};
  for (const t of TRAVELERS) members[t.id] = freshMember(1);
  const gs: GameState = {
    version: 1, leaderId, partyIds: [leaderId], recruited: [leaderId], members,
    gold: 420, inventory: { potion: 3, plum: 1, leaf: 1, antidote: 2 },
    equipmentOwned: [], mapId: "town", x: 14.7, y: 14.3, questStage: 0,
    petals: 0, petalQuestDone: false, alphaDefeated: false, bossDefeated: false,
    chestsOpened: [], petalsTaken: [], pathUsed: [], playSeconds: 0, battlesWon: 0, steps: 0,
  };
  const w = startingWeapon(travelerById(leaderId).weapon);
  gs.equipmentOwned.push(w);
  gs.members[leaderId]!.weapon = w;
  for (const t of TRAVELERS) {
    const st = memberStats(gs, t.id);
    gs.members[t.id]!.hp = st.maxHp; gs.members[t.id]!.mp = st.maxMp;
  }
  return gs;
}
function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem("octopat-settings");
    if (raw) return { quality: 1, volume: 0.7, muted: false, textSpeed: 1, showTouch: false, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { quality: 1, volume: 0.7, muted: false, textSpeed: 1, showTouch: false };
}

// ---------------- small components ----------------
function Portrait({ palette, hairStyle, size = 64, className = "" }: { palette: Palette; hairStyle: number; size?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    ctx.clearRect(0, 0, size * 2, size * 2);
    drawPortrait(ctx, size * 2, palette, hairStyle);
  }, [palette, hairStyle, size]);
  return <canvas ref={ref} width={size * 2} height={size * 2} style={{ width: size, height: size }} className={`rounded-lg ${className}`} aria-hidden="true" />;
}
function Bar({ value, max, kind = "hp", height = 8 }: { value: number; max: number; kind?: string; height?: number }) {
  const pct = clamp((value / Math.max(1, max)) * 100, 0, 100);
  const low = kind === "hp" && pct < 28;
  return (
    <div className={`bar bar-${low ? "hp-low" : kind}`} style={{ height }} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemax={max}>
      <div style={{ width: `${pct}%` }} />
    </div>
  );
}

// ---------------- main app ----------------
export function App() {
  const queryClient = useQueryClient();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const minimapRef = useRef<HTMLCanvasElement>(null);

  const [screen, setScreen] = useState<Screen>("title");
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [selected, setSelected] = useState<string>("kael");
  const [dialogue, setDialogue] = useState<Dialogue | null>(null);
  const [dlgLine, setDlgLine] = useState(0);
  const [dlgChars, setDlgChars] = useState(0);
  const [menuTab, setMenuTab] = useState<"party" | "items" | "equip" | "quests" | "settings" | "save">("party");
  const [shopTab, setShopTab] = useState<"buy" | "sell">("buy");
  const [saveMode, setSaveMode] = useState<"save" | "load">("load");
  const [toast, setToast] = useState<string>("");
  const [prompt, setPrompt] = useState<string>("");
  const [banner, setBanner] = useState<string>("");
  const [battleUi, setBattleUi] = useState<{ mode: "main" | "skills" | "items" | "target"; pending: BCommand | null; boost: number }>(
    { mode: "main", pending: null, boost: 0 });
  const [itemTarget, setItemTarget] = useState<string | null>(null);
  const [equipMember, setEquipMember] = useState<string>("");
  const [hasLocalSave, setHasLocalSave] = useState<boolean>(() => {
    try { return !!localStorage.getItem("octopat-autosave"); } catch { return false; }
  });

  const gsRef = useRef<GameState | null>(null);
  const battleRef = useRef<Battle | null>(null);
  const screenRef = useRef<Screen>("title");
  const overlayRef = useRef<Overlay>(null);
  const settingsRef = useRef(settings);
  const keysRef = useRef<Set<string>>(new Set());
  const joyRef = useRef({ x: 0, y: 0 });
  const moveTargetRef = useRef<{ x: number; y: number } | null>(null);
  const posRef = useRef({ x: 21.5, y: 19.5 });
  const dirRef = useRef<Dir>("up");
  const walkRef = useRef(0);
  const movingRef = useRef(false);
  const trailRef = useRef<{ x: number; y: number }[]>([]);
  const camRef = useRef({ x: 21.5, y: 17 });
  const particlesRef = useRef<{ x: number; y: number; vx: number; vy: number; r: number; hue: number }[]>([]);
  const encounterDistRef = useRef(0);
  const cooldownRef = useRef(0);
  const promptIdRef = useRef("");
  const interactRef = useRef<Interactable | null>(null);
  const toastTimer = useRef<number | null>(null);

  screenRef.current = screen;
  overlayRef.current = overlay;
  settingsRef.current = settings;

  const savesQuery = useQuery({ queryKey: ["saves"], queryFn: () => listSaves() });
  const saveMutation = useMutation({
    mutationFn: (args: { slot: number; label: string; data: string }) => saveGame(args),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["saves"] }); showToast("Game saved."); audio.sfx("confirm"); },
    onError: (e) => showToast(`Save failed: ${e instanceof Error ? e.message : "unknown error"}`),
  });
  const deleteMutation = useMutation({
    mutationFn: (slot: number) => deleteSave(slot),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["saves"] }); showToast("Save deleted."); },
    onError: (e) => showToast(`Delete failed: ${e instanceof Error ? e.message : "unknown error"}`),
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3400);
  }, []);

  // settings persistence + audio
  useEffect(() => {
    try { localStorage.setItem("octopat-settings", JSON.stringify(settings)); } catch { /* ignore */ }
    audio.setVolume(settings.volume);
    audio.setMuted(settings.muted);
  }, [settings]);

  const autosaveLocal = useCallback(() => {
    const gs = gsRef.current; if (!gs) return;
    gs.x = posRef.current.x; gs.y = posRef.current.y;
    try { localStorage.setItem("octopat-autosave", JSON.stringify(gs)); setHasLocalSave(true); } catch { /* ignore */ }
  }, []);

  // music mood
  useEffect(() => {
    if (screen === "title" || screen === "select") audio.setMood("title");
    else if (overlay === "battle" || overlay === "gameover") {
      const b = battleRef.current;
      audio.setMood(b && (b.isBoss || b.isAlpha) ? "boss" : "battle");
    } else if (gsRef.current) {
      const amb = MAPS[gsRef.current.mapId]?.ambient ?? "town";
      audio.setMood(amb);
    }
  });

  const startAudio = useCallback(() => { audio.ensure(); }, []);

  // ---------- game flow ----------
  const beginJourney = useCallback((leaderId: string) => {
    startAudio();
    const gs = newGameState(leaderId);
    gsRef.current = gs;
    battleRef.current = null;
    posRef.current = { x: gs.x, y: gs.y };
    camRef.current = { x: gs.x, y: gs.y - 1 };
    trailRef.current = [];
    dirRef.current = "up";
    setScreen("game"); setOverlay(null);
    setBanner("Emberfall — The Lantern Town");
    window.setTimeout(() => setBanner(""), 3600);
    audio.sfx("quest");
    autosaveLocal();
    bump();
  }, [autosaveLocal, bump, startAudio]);

  const adoptLoaded = useCallback((gs: GameState) => {
    gsRef.current = gs;
    battleRef.current = null;
    posRef.current = { x: gs.x, y: gs.y };
    camRef.current = { x: gs.x, y: gs.y - 1 };
    trailRef.current = [];
    setScreen("game"); setOverlay(null);
    setBanner(MAPS[gs.mapId]?.name ?? "");
    window.setTimeout(() => setBanner(""), 3000);
    showToast("Journey resumed.");
    bump();
  }, [bump, showToast]);

  const loadSlot = useCallback(async (slot: number) => {
    startAudio();
    try {
      const res = await loadGame(slot);
      if (!res.found || !res.data) { showToast("That slot is empty."); return; }
      const gs = JSON.parse(res.data) as GameState;
      if (!gs.members || !MAPS[gs.mapId]) { showToast("Save data looks corrupted."); return; }
      adoptLoaded(gs);
    } catch (e) {
      showToast(`Load failed: ${e instanceof Error ? e.message : "unknown error"}`);
    }
  }, [adoptLoaded, showToast, startAudio]);

  const continueGame = useCallback(async () => {
    startAudio();
    const saves = savesQuery.data?.saves ?? [];
    if (saves.length > 0) {
      const latest = [...saves].sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0]!;
      await loadSlot(latest.slot);
      return;
    }
    try {
      const raw = localStorage.getItem("octopat-autosave");
      if (raw) { adoptLoaded(JSON.parse(raw) as GameState); return; }
    } catch { /* ignore */ }
    showToast("No saved journey yet — start a new game.");
  }, [adoptLoaded, loadSlot, savesQuery.data, showToast, startAudio]);

  const saveToSlot = useCallback((slot: number) => {
    const gs = gsRef.current; if (!gs) return;
    gs.x = posRef.current.x; gs.y = posRef.current.y;
    const leader = travelerById(gs.leaderId);
    const label = `${leader.name} · Lv ${gs.members[gs.leaderId]?.level ?? 1} · ${MAPS[gs.mapId]?.name ?? ""} · ${Math.floor(gs.playSeconds / 60)}m`;
    saveMutation.mutate({ slot, label, data: JSON.stringify(gs) });
    autosaveLocal();
  }, [autosaveLocal, saveMutation]);

  // ---------- dialogue ----------
  const openDialogue = useCallback((d: Dialogue) => {
    setDialogue(d); setDlgLine(0); setDlgChars(0); setOverlay("dialogue");
    audio.sfx("talk");
  }, []);
  const closeDialogue = useCallback(() => { setDialogue(null); setOverlay(null); }, []);

  useEffect(() => {
    if (overlay !== "dialogue" || !dialogue) return;
    const line = dialogue.lines[dlgLine] ?? "";
    if (dlgChars >= line.length) return;
    const id = window.setInterval(() => {
      setDlgChars((c) => Math.min(line.length, c + Math.max(1, Math.round(settingsRef.current.textSpeed * 2))));
    }, 24);
    return () => window.clearInterval(id);
  }, [overlay, dialogue, dlgLine, dlgChars]);

  const advanceDialogue = useCallback(() => {
    if (!dialogue) return;
    const line = dialogue.lines[dlgLine] ?? "";
    if (dlgChars < line.length) { setDlgChars(line.length); return; }
    if (dlgLine < dialogue.lines.length - 1) { setDlgLine(dlgLine + 1); setDlgChars(0); audio.sfx("talk"); }
    else if (dialogue.choices.length === 0) closeDialogue();
  }, [dialogue, dlgLine, dlgChars, closeDialogue]);

  // ---------- helpers ----------
  const addItem = useCallback((gs: GameState, itemId: string, n = 1) => {
    gs.inventory[itemId] = (gs.inventory[itemId] ?? 0) + n;
  }, []);
  const giveReward = useCallback((gs: GameState, itemId?: string, gold?: number) => {
    const parts: string[] = [];
    if (gold) { gs.gold += gold; parts.push(`${gold} gold`); }
    if (itemId) {
      if (EQUIPMENT.some((e) => e.id === itemId)) { gs.equipmentOwned.push(itemId); parts.push(equipById(itemId)?.name ?? itemId); }
      else { addItem(gs, itemId); parts.push(itemById(itemId).name); }
    }
    return parts.join(" and ");
  }, [addItem]);

  const healPartyFull = useCallback((gs: GameState) => {
    for (const id of gs.recruited) {
      const st = memberStats(gs, id);
      gs.members[id]!.hp = st.maxHp; gs.members[id]!.mp = st.maxMp;
    }
  }, []);

  // ---------- battle ----------
  const makeEnemy = useCallback((defId: string, scale: number): BEnemy => {
    const def = ENEMIES[defId]!;
    return {
      uid: uidCounter++, defId,
      hp: Math.round(def.hp * scale), maxHp: Math.round(def.hp * scale),
      atk: Math.round(def.atk * (1 + (scale - 1) * 0.7)), def: def.def,
      mag: Math.round(def.mag * (1 + (scale - 1) * 0.7)), spd: def.spd,
      shield: def.shield, maxShield: def.shield, broken: false, status: {}, discovered: false,
    };
  }, []);

  const startBattle = useCallback((enemyIds: string[], opts: { isBoss?: boolean; isAlpha?: boolean; duelReward?: number } = {}) => {
    const gs = gsRef.current; if (!gs) return;
    const avgLvl = gs.partyIds.reduce((s, id) => s + (gs.members[id]?.level ?? 1), 0) / Math.max(1, gs.partyIds.length);
    const scale = opts.isBoss || opts.isAlpha ? 1 : 1 + Math.max(0, avgLvl - 1) * 0.07;
    const bp: Record<string, number> = {};
    for (const id of gs.partyIds) bp[id] = 1;
    battleRef.current = {
      enemies: enemyIds.map((id) => makeEnemy(id, scale)),
      bp, round: 1, phase: "command", commands: [],
      log: [opts.isBoss ? "The Ashen Warden rises from the ash!" : opts.isAlpha ? "The Alpha Thornwolf bares its fangs!" : "Enemies appear!"],
      floaters: [], partyStatus: {}, defending: [],
      animActor: null, animTarget: null, animStart: 0, flashKey: null,
      isBoss: !!opts.isBoss, isAlpha: !!opts.isAlpha, duelReward: opts.duelReward ?? 0,
      ambient: MAPS[gs.mapId]?.ambient ?? "town", rewards: null,
    };
    setBattleUi({ mode: "main", pending: null, boost: 0 });
    setOverlay("battle");
    audio.sfx("hit");
    bump();
  }, [bump, makeEnemy]);

  const randomEncounter = useCallback(() => {
    const gs = gsRef.current; if (!gs) return;
    const map = MAPS[gs.mapId]!;
    if (map.enemyPool.length === 0) return;
    const avgLvl = gs.partyIds.reduce((s, id) => s + (gs.members[id]?.level ?? 1), 0) / gs.partyIds.length;
    const count = avgLvl < 2 && gs.partyIds.length < 2 ? 2 : 2 + Math.floor(Math.random() * 3);
    const ids: string[] = [];
    for (let i = 0; i < count; i++) ids.push(map.enemyPool[Math.floor(Math.random() * map.enemyPool.length)]!);
    startBattle(ids);
  }, [startBattle]);

  const battleLog = useCallback((msg: string) => {
    const b = battleRef.current; if (!b) return;
    b.log = [...b.log.slice(-5), msg];
  }, []);
  const addFloater = useCallback((key: string, text: string, color: string) => {
    const b = battleRef.current; if (!b) return;
    b.floaters.push({ id: uidCounter++, key, text, color, born: performance.now() });
  }, []);

  const endBattleVictory = useCallback(async () => {
    const gs = gsRef.current; const b = battleRef.current;
    if (!gs || !b) return;
    b.phase = "victory";
    let exp = 0, gold = b.duelReward;
    const loot: string[] = [];
    for (const e of b.enemies) {
      const def = ENEMIES[e.defId]!;
      exp += def.exp; gold += Math.round(def.gold * rand(0.85, 1.2));
      if (def.loot && Math.random() < def.lootChance) loot.push(def.loot);
    }
    gs.gold += gold; gs.battlesWon += 1;
    const levelUps: string[] = [];
    for (const id of gs.partyIds) {
      const m = gs.members[id]!;
      if (m.hp <= 0) continue;
      m.exp += exp;
      while (m.exp >= expNeed(m.level)) {
        m.exp -= expNeed(m.level); m.level += 1;
        const st = memberStats(gs, id);
        m.hp = Math.min(st.maxHp, m.hp + Math.round(st.maxHp * 0.35));
        m.mp = Math.min(st.maxMp, m.mp + Math.round(st.maxMp * 0.35));
        levelUps.push(`${travelerById(id).name} reached Lv ${m.level}!`);
      }
    }
    for (const l of loot) giveReward(gs, l);
    b.rewards = { exp, gold, loot, levelUps };
    if (b.isBoss && !gs.bossDefeated) {
      gs.bossDefeated = true;
      if (gs.questStage < 3) gs.questStage = 3;
      battleLog("The Warden crumbles. The ash settles. Return to Elder Maren.");
    }
    if (b.isAlpha && !gs.alphaDefeated) {
      gs.alphaDefeated = true;
      battleLog("The alpha wolf flees into the trees. The Whisperwood breathes easier.");
    }
    audio.sfx(levelUps.length ? "levelup" : "coin");
    autosaveLocal();
    bump();
  }, [autosaveLocal, battleLog, bump, giveReward]);

  const closeBattle = useCallback(() => {
    battleRef.current = null;
    setOverlay(null);
    cooldownRef.current = performance.now() + 5000;
    encounterDistRef.current = 0;
    bump();
  }, [bump]);

  const executeRound = useCallback(async () => {
    const gs = gsRef.current; const b = battleRef.current;
    if (!gs || !b) return;
    b.phase = "exec";
    b.defending = b.commands.filter((c) => c.kind === "defend").map((c) => c.memberId);
    for (const c of b.commands) b.bp[c.memberId] = Math.max(0, (b.bp[c.memberId] ?? 0) - c.boost);
    bump();

    type Act = { spd: number; run: () => Promise<void> };
    const acts: Act[] = [];
    const aliveEnemies = () => b.enemies.filter((e) => e.hp > 0);
    const aliveParty = () => gs.partyIds.filter((id) => (gs.members[id]?.hp ?? 0) > 0);

    const damageEnemy = async (actorId: string, e: BEnemy, raw: number, type: ElementType, label: string) => {
      const def = ENEMIES[e.defId]!;
      const weak = def.weak.includes(type);
      let dmg = Math.max(1, Math.round(raw - e.def * 0.55));
      const crit = Math.random() < 0.1;
      if (crit) dmg = Math.round(dmg * 1.5);
      if (e.broken) dmg = Math.round(dmg * 1.5);
      e.hp = Math.max(0, e.hp - dmg);
      b.animActor = `p:${actorId}`; b.animTarget = `e:${e.uid}`; b.animStart = performance.now(); b.flashKey = `e:${e.uid}`;
      addFloater(`e:${e.uid}`, `${dmg}${crit ? "!" : ""}`, crit ? "#ffd97a" : weak ? "#ffe9b0" : "#ffffff");
      audio.sfx(crit ? "crit" : "hit");
      if (weak && !e.broken && e.hp > 0) {
        e.discovered = true;
        e.shield -= 1;
        addFloater(`e:${e.uid}`, "WEAK", "#c4a8ff");
        if (e.shield <= 0) {
          e.shield = 0; e.broken = true;
          battleLog(`${def.name}'s shield shatters — BREAK!`);
          addFloater(`e:${e.uid}`, "BREAK!", "#e8b34b");
          audio.sfx("break");
        }
      } else if (weak) e.discovered = true;
      battleLog(`${label} hits ${def.name} for ${dmg}${crit ? " (critical!)" : ""}${e.broken ? " — broken!" : ""}.`);
      if (e.hp <= 0) battleLog(`${def.name} is defeated!`);
      bump();
      await sleep(620);
      b.animActor = null; b.flashKey = null;
    };

    const applyStatusEnemy = (e: BEnemy, status: string, chance: number) => {
      if (e.hp <= 0 || Math.random() > chance) return;
      e.status[status] = 3;
      addFloater(`e:${e.uid}`, status.toUpperCase(), "#a8e6a0");
      battleLog(`${ENEMIES[e.defId]!.name} is afflicted with ${status}.`);
    };

    for (const cmd of b.commands) {
      const memberId = cmd.memberId;
      const st = memberStats(gs, memberId);
      const status = b.partyStatus[memberId] ?? {};
      const atkMul = (status.atkUp ? 1.35 : 1) * (status.atkDown ? 0.72 : 1);
      acts.push({
        spd: st.spd + rand(0, 6) + (cmd.kind === "defend" ? 100 : 0),
        run: async () => {
          const m = gs.members[memberId]!;
          if (m.hp <= 0 || aliveEnemies().length === 0) return;
          const def = travelerById(memberId);
          if (cmd.kind === "defend") {
            b.bp[memberId] = Math.min(5, (b.bp[memberId] ?? 0) + 1);
            battleLog(`${def.name} defends and gathers strength. (+1 BP)`);
            addFloater(`p:${memberId}`, "DEFEND", "#7db4ff");
            bump(); await sleep(480); return;
          }
          if (cmd.kind === "flee") {
            const chance = 0.62 + (st.spd - 14) * 0.012;
            if (Math.random() < chance && !b.isBoss && !b.isAlpha) {
              battleLog("The party escapes!");
              audio.sfx("flee"); bump(); await sleep(600);
              closeBattle();
            } else {
              battleLog(b.isBoss || b.isAlpha ? "There is no fleeing this foe!" : "Couldn't escape!");
              bump(); await sleep(550);
            }
            return;
          }
          if (cmd.kind === "attack") {
            const target = b.enemies.find((e) => e.uid === cmd.targetUid && e.hp > 0) ?? aliveEnemies()[0];
            if (!target) return;
            const hits = 1 + cmd.boost;
            for (let i = 0; i < hits && target.hp > 0; i++) {
              await damageEnemy(memberId, target, st.atk * atkMul * 1.18 * rand(0.9, 1.1), def.weapon, def.name);
            }
            return;
          }
          if (cmd.kind === "skill") {
            const skill = def.skills.find((s) => s.id === cmd.skillId);
            if (!skill) return;
            if (skill.id === "felix2") {
              if (gs.gold < 100) { battleLog("Not enough gold for Coin Toss!"); bump(); await sleep(450); return; }
              gs.gold -= 100;
            } else if (m.mp < skill.mp) { battleLog(`${def.name} lacks SP for ${skill.name}!`); bump(); await sleep(450); return; }
            else m.mp -= skill.mp;
            audio.sfx("magic");
            battleLog(`${def.name} uses ${skill.name}!`);
            bump(); await sleep(420);
            const physical = ["sword", "spear", "dagger", "bow", "axe"].includes(skill.type);
            if (skill.kind === "damage") {
              const targets = skill.target === "all" ? aliveEnemies()
                : [b.enemies.find((e) => e.uid === cmd.targetUid && e.hp > 0) ?? aliveEnemies()[0]].filter(Boolean) as BEnemy[];
              for (const target of targets) {
                const hits = skill.hits + (skill.target === "one" ? cmd.boost : 0);
                for (let i = 0; i < hits && target.hp > 0; i++) {
                  const base = (physical ? st.atk * atkMul : st.mag) * skill.power * (1 + cmd.boost * 0.28) * rand(0.9, 1.12);
                  await damageEnemy(memberId, target, base, skill.type, skill.name);
                }
                if (skill.status) applyStatusEnemy(target, skill.status, skill.statusChance ?? 0.5);
                if (skill.id === "ren2" && target.hp > 0) {
                  const stolen = Math.round(rand(25, 70));
                  gs.gold += stolen;
                  addFloater(`e:${target.uid}`, `+${stolen}g`, "#ffd97a");
                  battleLog(`Ren pilfers ${stolen} gold!`);
                  audio.sfx("coin");
                }
              }
            } else if (skill.kind === "heal" || skill.kind === "revive") {
              const targets = skill.target === "party" ? gs.partyIds : [cmd.targetMember ?? memberId];
              for (const tid of targets) {
                const tm = gs.members[tid]!; const tst = memberStats(gs, tid);
                if (skill.kind === "revive") {
                  if (tm.hp > 0) continue;
                  tm.hp = Math.round(tst.maxHp * skill.power);
                  addFloater(`p:${tid}`, "REVIVED", "#6fd3a7");
                  battleLog(`${travelerById(tid).name} rises again!`);
                } else {
                  if (tm.hp <= 0) continue;
                  const amount = Math.round(st.mag * skill.power * (1 + cmd.boost * 0.5) * rand(0.92, 1.1));
                  tm.hp = Math.min(tst.maxHp, tm.hp + amount);
                  addFloater(`p:${tid}`, `+${amount}`, "#6fd3a7");
                  battleLog(`${travelerById(tid).name} recovers ${amount} HP.`);
                }
              }
              b.animActor = `p:${memberId}`; b.animStart = performance.now();
              audio.sfx("heal"); bump(); await sleep(650); b.animActor = null;
            } else if (skill.kind === "buff") {
              const targets = skill.target === "party" ? gs.partyIds : [memberId];
              for (const tid of targets) {
                b.partyStatus[tid] = { ...(b.partyStatus[tid] ?? {}), [skill.status ?? "atkUp"]: 3 };
                addFloater(`p:${tid}`, (skill.status ?? "").toUpperCase(), "#7db4ff");
              }
              battleLog(`${skill.name} strengthens the party!`);
              bump(); await sleep(600);
            } else if (skill.kind === "debuff") {
              for (const e of aliveEnemies()) applyStatusEnemy(e, skill.status ?? "atkDown", 0.85);
              bump(); await sleep(600);
            }
            return;
          }
          if (cmd.kind === "item") {
            const item = itemById(cmd.itemId ?? "potion");
            if ((gs.inventory[item.id] ?? 0) <= 0) return;
            gs.inventory[item.id] = (gs.inventory[item.id] ?? 0) - 1;
            battleLog(`${def.name} uses ${item.name}.`);
            if (item.kind === "flee") {
              if (b.isBoss || b.isAlpha) { battleLog("The smoke clears… the foe remains!"); bump(); await sleep(550); return; }
              audio.sfx("flee"); bump(); await sleep(600); closeBattle(); return;
            }
            if (item.kind === "bomb") {
              for (const e of aliveEnemies()) await damageEnemy(memberId, e, item.power * (1 + cmd.boost * 0.3), "fire", item.name);
              return;
            }
            const tid = cmd.targetMember ?? memberId;
            const tm = gs.members[tid]!; const tst = memberStats(gs, tid);
            if (item.kind === "heal") { tm.hp = Math.min(tst.maxHp, tm.hp + item.power); addFloater(`p:${tid}`, `+${item.power}`, "#6fd3a7"); }
            if (item.kind === "mp") { tm.mp = Math.min(tst.maxMp, tm.mp + item.power); addFloater(`p:${tid}`, `+${item.power} SP`, "#7db4ff"); }
            if (item.kind === "revive") { tm.hp = Math.max(tm.hp, item.power); addFloater(`p:${tid}`, "REVIVED", "#6fd3a7"); }
            if (item.kind === "cure") { const s = b.partyStatus[tid] ?? {}; delete s.poison; delete s.burn; b.partyStatus[tid] = s; addFloater(`p:${tid}`, "CURED", "#a8e6a0"); }
            if (item.kind === "full") { tm.hp = tst.maxHp; tm.mp = tst.maxMp; addFloater(`p:${tid}`, "FULL", "#ffd97a"); }
            audio.sfx("heal"); bump(); await sleep(600);
          }
        },
      });
    }

    for (const e of b.enemies) {
      acts.push({
        spd: e.spd + rand(0, 6),
        run: async () => {
          if (e.hp <= 0 || aliveParty().length === 0 || !battleRef.current) return;
          const def = ENEMIES[e.defId]!;
          if (e.broken) {
            e.broken = false; e.shield = e.maxShield;
            battleLog(`${def.name} recovers its shield.`);
            addFloater(`e:${e.uid}`, "RECOVERED", "#c4a8ff");
            bump(); await sleep(520); return;
          }
          if (e.status.stun && Math.random() < 0.75) {
            battleLog(`${def.name} is stunned and cannot move!`);
            addFloater(`e:${e.uid}`, "STUNNED", "#ffd97a");
            bump(); await sleep(520); return;
          }
          const useSkill = Math.random() < (def.boss ? 0.5 : 0.34);
          const targets = def.boss && useSkill && Math.random() < 0.45 ? aliveParty()
            : [aliveParty()[Math.floor(Math.random() * aliveParty().length)]!];
          for (const tid of targets) {
            const tm = gs.members[tid]!; const tst = memberStats(gs, tid);
            const pStatus = b.partyStatus[tid] ?? {};
            const defMul = (pStatus.defUp ? 1.4 : 1) * (b.defending.includes(tid) ? 1.9 : 1);
            const atkMulE = (e.status.atkDown ? 0.7 : 1);
            const raw = useSkill ? e.mag * atkMulE * 1.32 : e.atk * atkMulE * 1.16;
            let dmg = Math.max(1, Math.round((raw - tst.def * defMul * 0.55) * rand(0.88, 1.12)));
            if (targets.length > 1) dmg = Math.round(dmg * 0.72);
            tm.hp = Math.max(0, tm.hp - dmg);
            b.animActor = `e:${e.uid}`; b.animTarget = `p:${tid}`; b.animStart = performance.now(); b.flashKey = `p:${tid}`;
            addFloater(`p:${tid}`, `${dmg}`, "#ff9a8a");
            battleLog(useSkill
              ? `${def.name} uses ${def.skillName} on ${travelerById(tid).name} for ${dmg}!`
              : `${def.name} strikes ${travelerById(tid).name} for ${dmg}.`);
            if (tm.hp <= 0) battleLog(`${travelerById(tid).name} has fallen!`);
            if (useSkill && Math.random() < 0.22) {
              const stName = def.element === "fire" ? "burn" : def.element === "dark" ? "poison" : null;
              if (stName) {
                b.partyStatus[tid] = { ...(b.partyStatus[tid] ?? {}), [stName]: 3 };
                addFloater(`p:${tid}`, stName.toUpperCase(), "#a8e6a0");
              }
            }
            audio.sfx("hurt");
            bump(); await sleep(640);
            b.animActor = null; b.flashKey = null;
          }
        },
      });
    }

    acts.sort((a, c) => c.spd - a.spd);
    for (const act of acts) {
      if (!battleRef.current) return; // fled
      if (aliveEnemies().length === 0 || aliveParty().length === 0) break;
      await act.run();
    }
    if (!battleRef.current) return;

    // end of round: damage over time + status tick + BP gain
    for (const e of aliveEnemies()) {
      for (const dot of ["poison", "burn"] as const) {
        if (e.status[dot]) {
          const dmg = Math.max(2, Math.round(e.maxHp * 0.07));
          e.hp = Math.max(0, e.hp - dmg);
          addFloater(`e:${e.uid}`, `${dmg} ${dot}`, dot === "poison" ? "#a8e6a0" : "#f2994a");
          battleLog(`${ENEMIES[e.defId]!.name} suffers ${dmg} ${dot} damage.`);
        }
      }
      for (const k of Object.keys(e.status)) {
        e.status[k] = (e.status[k] ?? 1) - 1;
        if ((e.status[k] ?? 0) <= 0) delete e.status[k];
      }
    }
    for (const id of gs.partyIds) {
      const m = gs.members[id]!;
      const s = b.partyStatus[id] ?? {};
      if (m.hp > 0) {
        for (const dot of ["poison", "burn"] as const) {
          if (s[dot]) {
            const dmg = Math.max(2, Math.round(memberStats(gs, id).maxHp * 0.06));
            m.hp = Math.max(1, m.hp - dmg);
            addFloater(`p:${id}`, `${dmg} ${dot}`, dot === "poison" ? "#a8e6a0" : "#f2994a");
          }
        }
        b.bp[id] = Math.min(5, (b.bp[id] ?? 0) + 1);
      }
      for (const k of Object.keys(s)) {
        s[k] = (s[k] ?? 1) - 1;
        if ((s[k] ?? 0) <= 0) delete s[k];
      }
      b.partyStatus[id] = s;
    }
    bump();
    await sleep(500);

    if (aliveEnemies().length === 0) { await endBattleVictory(); return; }
    if (aliveParty().length === 0) {
      b.phase = "defeat";
      battleLog("The party has fallen…");
      bump();
      await sleep(900);
      setOverlay("gameover");
      return;
    }
    b.round += 1;
    b.commands = [];
    b.phase = "command";
    setBattleUi({ mode: "main", pending: null, boost: 0 });
    bump();
  }, [addFloater, battleLog, bump, closeBattle, endBattleVictory]);

  const confirmCommand = useCallback((cmd: BCommand) => {
    const gs = gsRef.current; const b = battleRef.current;
    if (!gs || !b) return;
    b.commands.push(cmd);
    audio.sfx("confirm");
    const alive = gs.partyIds.filter((id) => (gs.members[id]?.hp ?? 0) > 0);
    setBattleUi({ mode: "main", pending: null, boost: 0 });
    bump();
    if (b.commands.length >= alive.length) void executeRound();
  }, [bump, executeRound]);

  const autoBattle = useCallback(() => {
    const gs = gsRef.current; const b = battleRef.current;
    if (!gs || !b || b.phase !== "command") return;
    const alive = gs.partyIds.filter((id) => (gs.members[id]?.hp ?? 0) > 0);
    const done = new Set(b.commands.map((c) => c.memberId));
    for (const id of alive) {
      if (done.has(id)) continue;
      const m = gs.members[id]!;
      const st = memberStats(gs, id);
      const def = travelerById(id);
      const healSkill = def.skills.find((s) => s.kind === "heal" && s.target === "ally" && m.level >= s.unlockLevel && m.mp >= s.mp);
      const hurt = gs.partyIds.find((pid) => {
        const pm = gs.members[pid]!;
        return pm.hp > 0 && pm.hp < memberStats(gs, pid).maxHp * 0.38;
      });
      if (healSkill && hurt) {
        b.commands.push({ memberId: id, kind: "skill", skillId: healSkill.id, targetMember: hurt, boost: 0 });
        continue;
      }
      const dmgSkill = [...def.skills].reverse().find((s) => s.kind === "damage" && s.target === "one" && m.level >= s.unlockLevel && m.mp >= s.mp && s.id !== "felix2");
      const target = b.enemies.filter((e) => e.hp > 0).sort((x, y) => x.hp - y.hp)[0];
      if (!target) break;
      const boost = Math.min(2, b.bp[id] ?? 0);
      if (dmgSkill && Math.random() < 0.75) {
        b.commands.push({ memberId: id, kind: "skill", skillId: dmgSkill.id, targetUid: target.uid, boost: target.broken ? boost : 0 });
      } else {
        b.commands.push({ memberId: id, kind: "attack", targetUid: target.uid, boost: target.broken ? boost : 0 });
      }
      void st;
    }
    setBattleUi({ mode: "main", pending: null, boost: 0 });
    bump();
    void executeRound();
  }, [bump, executeRound]);

  // ---------- NPCs & interaction ----------
  const recruitTraveler = useCallback((travelerId: string) => {
    const gs = gsRef.current; if (!gs) return;
    if (!gs.recruited.includes(travelerId)) {
      gs.recruited.push(travelerId);
      const leaderLvl = gs.members[gs.leaderId]?.level ?? 1;
      const m = gs.members[travelerId]!;
      m.level = leaderLvl; m.exp = 0;
      const w = startingWeapon(travelerById(travelerId).weapon);
      gs.equipmentOwned.push(w); m.weapon = w;
      const st = memberStats(gs, travelerId);
      m.hp = st.maxHp; m.mp = st.maxMp;
    }
    if (gs.partyIds.length < 4 && !gs.partyIds.includes(travelerId)) gs.partyIds.push(travelerId);
    audio.sfx("quest");
    showToast(`${travelerById(travelerId).name} joined ${gs.partyIds.includes(travelerId) ? "the party" : "your company (reserve)"}!`);
    autosaveLocal(); bump();
  }, [autosaveLocal, bump, showToast]);

  const pathAction = useCallback((npc: NpcDef) => {
    const gs = gsRef.current; if (!gs) return;
    const leader = travelerById(gs.leaderId);
    const key = `${npc.id}:${gs.leaderId}`;
    closeDialogue();
    if (leader.pathAction === "Challenge" || leader.pathAction === "Provoke") {
      gs.pathUsed.push(key);
      showToast(`${leader.name} ${leader.pathAction === "Challenge" ? "challenges" : "provokes"} ${npc.name}!`);
      startBattle([npc.duelEnemy ?? (gs.questStage >= 2 ? "skeleton" : "wolf")], { duelReward: npc.pathGold ?? 140 });
      return;
    }
    if (leader.pathAction === "Steal") {
      gs.pathUsed.push(key);
      if (Math.random() < 0.78) {
        const got = giveReward(gs, npc.pathItem ?? "potion", npc.pathGold);
        audio.sfx("coin");
        openDialogue({ name: leader.name, palette: leader.palette, hairStyle: leader.hairStyle,
          lines: [`Ren's fingers dance… and come away with ${got || "a little something"}. ${npc.name} never noticed.`], choices: [] });
      } else {
        audio.sfx("cancel");
        openDialogue({ name: npc.name, palette: npc.palette, hairStyle: npc.hairStyle,
          lines: ["Hey! Hands where I can see them, friend. Emberfall has a jail, you know."], choices: [] });
      }
      bump(); return;
    }
    if (leader.pathAction === "Purchase") {
      if (gs.gold < 120) { showToast("You need 120 gold to make an offer."); return; }
      gs.gold -= 120; gs.pathUsed.push(key);
      const got = giveReward(gs, npc.pathItem ?? "hipotion", npc.pathGold);
      audio.sfx("coin");
      openDialogue({ name: npc.name, palette: npc.palette, hairStyle: npc.hairStyle,
        lines: [`"A fair price, Felix. Pleasure doing business." You received ${got}.`], choices: [] });
      bump(); return;
    }
    // Guide / Allure / Scrutinize / Inquire
    gs.pathUsed.push(key);
    const got = giveReward(gs, npc.pathItem, npc.pathGold);
    audio.sfx("quest");
    openDialogue({ name: npc.name, palette: npc.palette, hairStyle: npc.hairStyle,
      lines: [npc.pathText ?? `${npc.name} shares a useful secret about the road ahead.`,
        ...(got ? [`You received ${got}.`] : [])], choices: [] });
    bump();
  }, [bump, closeDialogue, giveReward, openDialogue, showToast, startBattle]);

  const talkToNpc = useCallback((npc: NpcDef) => {
    const gs = gsRef.current; if (!gs) return;
    const leader = travelerById(gs.leaderId);
    const choices: Dialogue["choices"] = [];

    if (npc.role === "elder" && gs.questStage === 0) {
      choices.push({ label: "Accept the quest", run: () => {
        gs.questStage = 1; closeDialogue(); audio.sfx("quest");
        showToast("Quest updated: Through the Whisperwood — recruit companions, then head north.");
        autosaveLocal(); bump();
      }});
    }
    if (npc.role === "elder" && gs.questStage === 3) {
      choices.push({ label: "Tell her the shrine is quiet", run: () => {
        gs.questStage = 4; closeDialogue(); audio.sfx("levelup");
        setOverlay("ending"); autosaveLocal(); bump();
      }});
    }
    if (npc.role === "shop") choices.push({ label: "Browse wares", run: () => { closeDialogue(); setShopTab("buy"); setOverlay("shop"); } });
    if (npc.role === "inn") choices.push({ label: "Rest at the inn (80 gold)", run: () => { closeDialogue(); setOverlay("inn"); } });
    if (npc.role === "hermit") choices.push({ label: "Rest by the fire (free)", run: () => {
      healPartyFull(gs); closeDialogue(); audio.sfx("heal");
      showToast("The party rests. HP and SP fully restored."); autosaveLocal(); bump();
    }});
    if (npc.role === "quest" && !gs.petalQuestDone) {
      choices.push({ label: `Give moonpetals (${gs.petals}/3)`, run: () => {
        if (gs.petals < 3) { showToast("June needs 3 moonpetals from the Whisperwood."); return; }
        gs.petals -= 3; gs.petalQuestDone = true;
        const got = giveReward(gs, "elixir", 600);
        closeDialogue(); audio.sfx("quest");
        showToast(`Quest complete! June brewed you a reward: ${got}.`);
        autosaveLocal(); bump();
      }});
    }
    if (npc.travelerId && !gs.recruited.includes(npc.travelerId)) {
      const tid = npc.travelerId;
      choices.push({ label: `Invite ${travelerById(tid).name.split(" ")[0]} to join`, run: () => { closeDialogue(); recruitTraveler(tid); } });
    }
    const pathKey = `${npc.id}:${gs.leaderId}`;
    if (!npc.travelerId && !gs.pathUsed.includes(pathKey)) {
      choices.push({ label: `${leader.pathAction}: ${npc.name}`, run: () => pathAction(npc) });
    }
    choices.push({ label: "Leave", run: () => closeDialogue() });

    let lines = npc.lines;
    if (npc.role === "elder" && gs.questStage === 1) lines = ["The north road, through the Whisperwood. Gather companions first — the shrine is no place to walk alone.", "Strike weaknesses to break shields, then Boost while they're down. You've got this."];
    if (npc.role === "elder" && gs.questStage === 2) lines = ["The ash falls thicker today. Whatever waits in that shrine, end it — and come home."];
    if (npc.role === "elder" && gs.questStage === 3) lines = ["The bell… it rang clear this morning, all by itself. You did it, didn't you?"];
    if (npc.role === "elder" && gs.questStage >= 4) lines = ["Emberfall sleeps soundly thanks to you. The road is yours now, traveller — eight roads, wherever they lead."];
    if (npc.role === "quest" && gs.petalQuestDone) lines = ["That elixir will keep you standing through anything. Come back if the fever-spirits trouble you."];

    openDialogue({ name: npc.name, palette: npc.palette, hairStyle: npc.hairStyle, lines, choices });
  }, [autosaveLocal, bump, closeDialogue, giveReward, healPartyFull, openDialogue, pathAction, recruitTraveler, showToast]);

  const townTravelerNpcs = useCallback((gs: GameState): NpcDef[] => {
    if (gs.mapId !== "town") return [];
    return TRAVELERS.filter((t) => !gs.recruited.includes(t.id)).map((t) => {
      const spot = TRAVELER_SPOTS[t.id]!;
      return {
        id: `traveler-${t.id}`, name: `${t.name} · ${t.job}`, x: spot.x, y: spot.y,
        palette: t.palette, hairStyle: t.hairStyle, role: "traveler" as const, travelerId: t.id,
        lines: [spot.line, `"${t.quote}"`],
      };
    });
  }, []);

  const buildInteractables = useCallback((): Interactable[] => {
    const gs = gsRef.current; if (!gs) return [];
    const map = MAPS[gs.mapId]!;
    const list: Interactable[] = [];
    for (const npc of [...map.npcs, ...townTravelerNpcs(gs)]) {
      list.push({ id: `npc-${npc.id}`, label: `Talk to ${npc.name}`, x: npc.x + 0.5, y: npc.y + 0.5, run: () => talkToNpc(npc) });
    }
    for (const chest of map.chests) {
      if (gs.chestsOpened.includes(chest.id)) continue;
      list.push({ id: `chest-${chest.id}`, label: "Open chest", x: chest.x + 0.5, y: chest.y + 0.5, run: () => {
        gs.chestsOpened.push(chest.id);
        const got = giveReward(gs, chest.equip ?? chest.item, chest.gold);
        audio.sfx("chest");
        showToast(`Chest opened! Received ${got}.`);
        autosaveLocal(); bump();
      }});
    }
    for (const sign of map.signs) {
      list.push({ id: `sign-${sign.x}-${sign.y}`, label: "Read sign", x: sign.x + 0.5, y: sign.y + 0.5, run: () => {
        openDialogue({ name: "Signpost", palette: { hair: "#6b4a2f", skin: "#c9b18c", outfit: "#6b4a2f", accent: "#e8b34b", cape: "#6b4a2f" }, hairStyle: 0, lines: [sign.text], choices: [] });
      }});
    }
    if (map.boss && !gs.bossDefeated) {
      list.push({ id: "boss", label: "Face the Ashen Warden", x: map.boss.x + 0.5, y: map.boss.y + 0.5, run: () => {
        openDialogue({
          name: "The Ashen Warden", palette: ENEMIES.warden!.palette, hairStyle: 0,
          lines: ["Eight lanterns bound me. Eight roads freed me. Little flames… come and be extinguished."],
          choices: [
            { label: "Fight the Ashen Warden", run: () => { closeDialogue(); if (gs.questStage < 2) gs.questStage = 2; startBattle(["warden", "cultist"], { isBoss: true }); } },
            { label: "Not yet", run: () => closeDialogue() },
          ],
        });
      }});
    }
    if (map.alpha && !gs.alphaDefeated) {
      list.push({ id: "alpha", label: "Confront the Alpha Thornwolf", x: map.alpha.x + 0.5, y: map.alpha.y + 0.5, run: () => {
        openDialogue({
          name: "Alpha Thornwolf", palette: ENEMIES.alphawolf!.palette, hairStyle: 0,
          lines: ["A scarred alpha wolf paces the clearing, maddened by the ash on the wind. Driving it off would calm the whole Whisperwood."],
          choices: [
            { label: "Fight the alpha", run: () => { closeDialogue(); startBattle(["alphawolf", "wolf"], { isAlpha: true }); } },
            { label: "Back away slowly", run: () => closeDialogue() },
          ],
        });
      }});
    }
    return list;
  }, [autosaveLocal, bump, closeDialogue, giveReward, openDialogue, showToast, startBattle, talkToNpc, townTravelerNpcs]);

  const doInteract = useCallback(() => {
    if (overlayRef.current === "dialogue") { advanceDialogue(); return; }
    if (overlayRef.current !== null || screenRef.current !== "game") return;
    const target = interactRef.current;
    if (target) { startAudio(); target.run(); }
  }, [advanceDialogue, startAudio]);

  // ---------- keyboard ----------
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      keysRef.current.add(k);
      if (k === "e" || k === "enter" || k === " ") doInteract();
      if (k === "escape" || k === "m") {
        if (screenRef.current === "game") {
          if (overlayRef.current === "menu" || overlayRef.current === "shop" || overlayRef.current === "inn" || overlayRef.current === "help" || overlayRef.current === "settings" || overlayRef.current === "saves") setOverlay(null);
          else if (overlayRef.current === null) { setMenuTab("party"); setOverlay("menu"); audio.sfx("select"); }
        }
      }
    };
    const up = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [doInteract]);

  // play time
  useEffect(() => {
    const id = window.setInterval(() => {
      if (screenRef.current === "game" && gsRef.current) gsRef.current.playSeconds += 1;
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // ---------- canvas engine ----------
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const canvas = canvasRef.current; const wrap = wrapRef.current;
      if (!canvas || !wrap) return;
      const rect = wrap.getBoundingClientRect();
      const quality = settingsRef.current.quality;
      const dpr = quality === 0 ? 1 : quality === 1 ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2);
      const W = Math.max(320, Math.floor(rect.width));
      const H = Math.max(320, Math.floor(rect.height));
      if (canvas.width !== Math.floor(W * dpr) || canvas.height !== Math.floor(H * dpr)) {
        canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(H * dpr);
        canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const t = now / 1000;

      // particles
      const maxP = quality === 0 ? 18 : quality === 1 ? 55 : 110;
      const parts = particlesRef.current;
      while (parts.length < maxP) {
        parts.push({ x: Math.random() * W, y: Math.random() * H, vx: rand(-7, 7), vy: rand(-11, -3), r: rand(0.8, 2.6), hue: Math.random() });
      }
      if (parts.length > maxP) parts.length = maxP;
      for (const p of parts) {
        p.x += (p.vx + Math.sin(t + p.y * 0.02) * 6) * dt;
        p.y += p.vy * dt;
        if (p.y < -6) { p.y = H + 6; p.x = Math.random() * W; }
        if (p.x < -6) p.x = W + 6; if (p.x > W + 6) p.x = -6;
      }

      const gs = gsRef.current;
      const inBattle = (overlayRef.current === "battle" || overlayRef.current === "gameover") && battleRef.current;

      if (screenRef.current !== "game" || !gs) {
        // title / select backdrop: slow pan over Emberfall
        const map = MAPS.town!;
        const camX = 21 + Math.sin(t * 0.07) * 5;
        const camY = 15.5 + Math.cos(t * 0.05) * 2.4;
        drawWorld(ctx, W, H, map, camX, camY, t, quality, null);
        drawParticles(ctx, parts, "town");
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, "rgba(10,13,32,0.55)");
        grad.addColorStop(0.45, "rgba(10,13,32,0.18)");
        grad.addColorStop(1, "rgba(10,13,32,0.78)");
        ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
        return;
      }

      if (inBattle) {
        drawBattle(ctx, W, H, t, quality);
        drawParticles(ctx, parts, battleRef.current!.ambient);
        return;
      }

      // ---- exploration movement ----
      const map = MAPS[gs.mapId]!;
      if (overlayRef.current === null) {
        let mx = 0, my = 0;
        const keys = keysRef.current;
        if (keys.has("a") || keys.has("arrowleft")) mx -= 1;
        if (keys.has("d") || keys.has("arrowright")) mx += 1;
        if (keys.has("w") || keys.has("arrowup")) my -= 1;
        if (keys.has("s") || keys.has("arrowdown")) my += 1;
        if (mx === 0 && my === 0 && (joyRef.current.x !== 0 || joyRef.current.y !== 0)) {
          mx = joyRef.current.x; my = joyRef.current.y;
        }
        if (mx === 0 && my === 0 && moveTargetRef.current) {
          const dx = moveTargetRef.current.x - posRef.current.x;
          const dy = moveTargetRef.current.y - posRef.current.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 0.18) moveTargetRef.current = null;
          else { mx = dx / dist; my = dy / dist; }
        } else if (mx !== 0 || my !== 0) {
          moveTargetRef.current = null;
        }
        const len = Math.hypot(mx, my);
        movingRef.current = len > 0.08;
        if (movingRef.current) {
          mx /= Math.max(1, len); my /= Math.max(1, len);
          if (Math.abs(mx) > Math.abs(my)) dirRef.current = mx < 0 ? "left" : "right";
          else dirRef.current = my < 0 ? "up" : "down";
          const speed = 4.4;
          const solidAt = (x: number, y: number) => {
            const tx = Math.floor(x), ty = Math.floor(y);
            if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return true;
            const ch = map.tiles[ty]?.[tx] ?? "T";
            if (SOLID.has(ch)) return true;
            for (const npc of [...map.npcs, ...townTravelerNpcs(gs)]) {
              if (Math.hypot(x - (npc.x + 0.5), y - (npc.y + 0.5)) < 0.52) return true;
            }
            if (map.boss && !gs.bossDefeated && Math.hypot(x - (map.boss.x + 0.5), y - (map.boss.y + 0.5)) < 0.85) return true;
            if (map.alpha && !gs.alphaDefeated && Math.hypot(x - (map.alpha.x + 0.5), y - (map.alpha.y + 0.5)) < 0.8) return true;
            return false;
          };
          const r = 0.3;
          const tryMove = (nx: number, ny: number) => {
            const corners: [number, number][] = [[nx - r, ny - r * 0.4], [nx + r, ny - r * 0.4], [nx - r, ny + r * 0.55], [nx + r, ny + r * 0.55]];
            if (corners.every(([cx, cy]) => !solidAt(cx, cy))) { posRef.current = { x: nx, y: ny }; return true; }
            return false;
          };
          const ox = posRef.current.x, oy = posRef.current.y;
          if (!tryMove(ox + mx * speed * dt, oy + my * speed * dt)) {
            if (!tryMove(ox + mx * speed * dt, oy)) tryMove(ox, oy + my * speed * dt);
          }
          const moved = Math.hypot(posRef.current.x - ox, posRef.current.y - oy);
          if (moved > 0) {
            walkRef.current += dt * 11;
            gs.steps += moved;
            // trail for followers
            const trail = trailRef.current;
            if (!trail.length || Math.hypot(trail[0]!.x - posRef.current.x, trail[0]!.y - posRef.current.y) > 0.09) {
              trail.unshift({ ...posRef.current });
              if (trail.length > 220) trail.length = 220;
            }
            // petals
            for (const petal of map.petals) {
              if (!gs.petalsTaken.includes(petal.id) && Math.hypot(posRef.current.x - (petal.x + 0.5), posRef.current.y - (petal.y + 0.5)) < 0.62) {
                gs.petalsTaken.push(petal.id); gs.petals += 1;
                audio.sfx("quest");
                showToast(`Picked a moonpetal (${gs.petals} carried). Herbalist June wants 3.`);
                bump();
              }
            }
            // portals
            const ptx = Math.floor(posRef.current.x), pty = Math.floor(posRef.current.y);
            const portal = map.portals.find((p) => p.x === ptx && p.y === pty);
            if (portal) {
              gs.mapId = portal.toMap;
              posRef.current = { x: portal.toX + 0.5, y: portal.toY + 0.5 };
              camRef.current = { x: posRef.current.x, y: posRef.current.y - 1 };
              trailRef.current = [];
              moveTargetRef.current = null;
              encounterDistRef.current = 0;
              cooldownRef.current = performance.now() + 2500;
              if (portal.toMap === "shrine" && gs.questStage === 1) {
                gs.questStage = 2;
                showToast("Quest updated: The Ashen Warden awaits at the altar.");
                audio.sfx("quest");
              }
              const dest = MAPS[portal.toMap]!;
              setBanner(`${dest.name} — ${dest.subtitle}`);
              window.setTimeout(() => setBanner(""), 3200);
              audio.sfx("door");
              autosaveLocal(); bump();
            } else {
              // random encounters
              const tile = map.tiles[Math.floor(posRef.current.y)]?.[Math.floor(posRef.current.x)] ?? ".";
              const danger = map.ambient === "shrine" ? 1 : tile === "g" ? 1.6 : 0.45;
              if (map.encounterRate > 0 && performance.now() > cooldownRef.current) {
                encounterDistRef.current += moved * danger;
                if (encounterDistRef.current > 2.2 && Math.random() < map.encounterRate * moved * danger * 2.4) {
                  encounterDistRef.current = 0;
                  randomEncounter();
                }
              }
            }
          }
        }
        // nearest interactable
        const list = buildInteractables();
        let best: Interactable | null = null; let bestDist = 1.55;
        for (const item of list) {
          const d = Math.hypot(posRef.current.x - item.x, posRef.current.y - item.y);
          if (d < bestDist) { bestDist = d; best = item; }
        }
        interactRef.current = best;
        const pid = best ? best.id : "";
        if (pid !== promptIdRef.current) {
          promptIdRef.current = pid;
          setPrompt(best ? best.label : "");
        }
      }

      // camera follow
      camRef.current.x += (posRef.current.x - camRef.current.x) * Math.min(1, dt * 5);
      camRef.current.y += (posRef.current.y - 0.6 - camRef.current.y) * Math.min(1, dt * 5);
      drawWorld(ctx, W, H, map, camRef.current.x, camRef.current.y, t, quality, gs);
      drawParticles(ctx, parts, map.ambient);
      drawMinimap();
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- world rendering ----------
  function drawParticles(ctx: CanvasRenderingContext2D, parts: { x: number; y: number; r: number; hue: number }[], ambient: string) {
    for (const p of parts) {
      const glow = ambient === "shrine" ? "255,150,90" : ambient === "forest" ? "190,255,170" : "255,224,150";
      ctx.fillStyle = `rgba(${glow},${0.25 + p.hue * 0.5})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(${glow},0.10)`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawWorld(ctx: CanvasRenderingContext2D, W: number, H: number, map: MapDef, camX: number, camY: number, t: number, quality: number, gs: GameState | null) {
    const tile = clamp(Math.min(W / 13.5, H / 9.2), 34, 78);
    const originX = W / 2 - camX * tile;
    const originY = H / 2 - camY * tile;
    // backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    if (map.ambient === "town") { bgGrad.addColorStop(0, "#2c3a5e"); bgGrad.addColorStop(1, "#1d2a24"); }
    else if (map.ambient === "forest") { bgGrad.addColorStop(0, "#16281f"); bgGrad.addColorStop(1, "#0f1f18"); }
    else { bgGrad.addColorStop(0, "#191932"); bgGrad.addColorStop(1, "#12121f"); }
    ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, W, H);

    const x0 = Math.max(0, Math.floor((0 - originX) / tile) - 1);
    const x1 = Math.min(map.w - 1, Math.ceil((W - originX) / tile) + 1);
    const y0 = Math.max(0, Math.floor((0 - originY) / tile) - 2);
    const y1 = Math.min(map.h - 1, Math.ceil((H - originY) / tile) + 1);

    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const ch = map.tiles[ty]?.[tx] ?? ".";
        drawGround(ctx, ch, originX + tx * tile, originY + ty * tile, tile, tx, ty, map.ambient, t);
      }
    }
    // portal glows
    for (const p of map.portals) {
      const px = originX + (p.x + 0.5) * tile, py = originY + (p.y + 0.5) * tile;
      if (px < -tile || py < -tile || px > W + tile || py > H + tile) continue;
      const pulse = 0.55 + Math.sin(t * 3 + p.x) * 0.3;
      const grad = ctx.createRadialGradient(px, py, 1, px, py, tile * 0.95);
      grad.addColorStop(0, `rgba(160,210,255,${0.5 * pulse})`);
      grad.addColorStop(1, "rgba(160,210,255,0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(px, py, tile * 0.95, tile * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(230,245,255,0.95)";
      ctx.font = `700 ${Math.max(11, tile * 0.34)}px "Alegreya Sans", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("✦", px, py - tile * 0.55 + Math.sin(t * 2.4) * 3);
    }
    // petals
    if (gs) {
      for (const petal of map.petals) {
        if (gs.petalsTaken.includes(petal.id)) continue;
        const px = originX + (petal.x + 0.5) * tile, py = originY + (petal.y + 0.5) * tile;
        const pulse = 0.6 + Math.sin(t * 3.4 + petal.x) * 0.4;
        const grad = ctx.createRadialGradient(px, py, 1, px, py, tile * 0.8);
        grad.addColorStop(0, `rgba(220,200,255,${0.55 * pulse})`);
        grad.addColorStop(1, "rgba(220,200,255,0)");
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(px, py, tile * 0.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#e6dcff";
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + t * 0.6;
          ctx.beginPath();
          ctx.ellipse(px + Math.cos(a) * tile * 0.13, py + Math.sin(a) * tile * 0.1, tile * 0.11, tile * 0.07, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#ffd97a";
        ctx.beginPath(); ctx.arc(px, py, tile * 0.07, 0, Math.PI * 2); ctx.fill();
      }
    }

    // depth-sorted entities
    type Ent = { y: number; draw: () => void };
    const ents: Ent[] = [];
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const ch = map.tiles[ty]?.[tx] ?? ".";
        if (!"TR#DPLrx".includes(ch)) continue;
        const px = originX + tx * tile, py = originY + ty * tile;
        ents.push({ y: ty + (ch === "R" ? 0.2 : 1), draw: () => drawObject(ctx, ch, px, py, tile, tx, ty, map.ambient, t, quality) });
      }
    }
    const npcs = gs ? [...map.npcs, ...townTravelerNpcs(gs)] : map.npcs;
    for (const npc of npcs) {
      const px = originX + (npc.x + 0.5) * tile;
      const py = originY + (npc.y + 1) * tile;
      if (px < -tile * 2 || py < -tile * 2 || px > W + tile * 2 || py > H + tile * 2) continue;
      ents.push({
        y: npc.y + 1,
        draw: () => {
          drawShadow(ctx, px, py - tile * 0.04, tile * 0.72);
          const idle = Math.sin(t * 1.8 + npc.x * 2.1) * 0.6;
          drawCharacter(ctx, px, py, tile * 1.18, npc.palette, npc.hairStyle, "down", idle, false,
            npc.travelerId ? travelerById(npc.travelerId).weapon : undefined);
          if (npc.travelerId) {
            ctx.fillStyle = "#ffd97a";
            ctx.font = `700 ${Math.max(13, tile * 0.4)}px "Alegreya Sans", sans-serif`;
            ctx.textAlign = "center";
            ctx.fillText("!", px, py - tile * 1.42 + Math.sin(t * 3.2) * 3);
          }
        },
      });
    }
    if (gs) {
      for (const chest of map.chests) {
        const px = originX + (chest.x + 0.5) * tile;
        const py = originY + (chest.y + 0.62) * tile;
        const opened = gs.chestsOpened.includes(chest.id);
        ents.push({ y: chest.y + 0.9, draw: () => drawChest(ctx, px, py, tile * 0.95, opened, t) });
      }
      if (map.boss && !gs.bossDefeated) {
        const px = originX + (map.boss.x + 0.5) * tile;
        const py = originY + (map.boss.y + 1.1) * tile;
        ents.push({
          y: map.boss.y + 1.1,
          draw: () => {
            drawShadow(ctx, px, py, tile * 1.5);
            drawEnemy(ctx, px, py, tile * 2.5, "warden", ENEMIES.warden!.palette, t);
          },
        });
      }
      if (map.alpha && !gs.alphaDefeated) {
        const px = originX + (map.alpha.x + 0.5) * tile;
        const py = originY + (map.alpha.y + 1) * tile;
        ents.push({
          y: map.alpha.y + 1,
          draw: () => {
            drawShadow(ctx, px, py, tile * 1.3);
            drawEnemy(ctx, px, py, tile * 1.7, "wolf", ENEMIES.alphawolf!.palette, t);
          },
        });
      }
      // followers then leader
      const party = gs.partyIds;
      for (let i = party.length - 1; i >= 1; i--) {
        const id = party[i]!;
        const idx = Math.min(trailRef.current.length - 1, i * 14);
        const tp = trailRef.current[idx] ?? posRef.current;
        const px = originX + tp.x * tile;
        const py = originY + (tp.y + 0.42) * tile;
        const def = travelerById(id);
        ents.push({
          y: tp.y + 0.42 - i * 0.001,
          draw: () => {
            drawShadow(ctx, px, py - tile * 0.03, tile * 0.7);
            drawCharacter(ctx, px, py, tile * 1.18, def.palette, def.hairStyle, dirRef.current, walkRef.current - i * 1.4, movingRef.current, def.weapon);
          },
        });
      }
      const leader = travelerById(gs.leaderId);
      const px = originX + posRef.current.x * tile;
      const py = originY + (posRef.current.y + 0.42) * tile;
      ents.push({
        y: posRef.current.y + 0.42,
        draw: () => {
          // soft lantern light around leader
          const grad = ctx.createRadialGradient(px, py - tile * 0.6, 1, px, py - tile * 0.6, tile * 2.6);
          grad.addColorStop(0, "rgba(255,214,140,0.20)");
          grad.addColorStop(1, "rgba(255,214,140,0)");
          ctx.fillStyle = grad;
          ctx.beginPath(); ctx.arc(px, py - tile * 0.6, tile * 2.6, 0, Math.PI * 2); ctx.fill();
          drawShadow(ctx, px, py - tile * 0.03, tile * 0.74);
          drawCharacter(ctx, px, py, tile * 1.22, leader.palette, leader.hairStyle, dirRef.current, walkRef.current, movingRef.current, leader.weapon);
        },
      });
    }
    ents.sort((a, b) => a.y - b.y);
    for (const e of ents) e.draw();

    // interact marker
    if (gs && interactRef.current && overlayRef.current === null) {
      const it = interactRef.current;
      const px = originX + it.x * tile;
      const py = originY + (it.y - 0.9) * tile + Math.sin(t * 4) * 3;
      ctx.fillStyle = "rgba(20,26,51,0.9)";
      ctx.strokeStyle = "rgba(232,179,75,0.9)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.roundRect(px - 13, py - 13, 26, 26, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffd97a";
      ctx.font = "800 16px \"Alegreya Sans\", sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("E", px, py + 1);
      ctx.textBaseline = "alphabetic";
    }

    // ---- HD-2D lighting: vignette + tilt-shift + ambient tint ----
    const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.36, W / 2, H / 2, Math.max(W, H) * 0.78);
    vig.addColorStop(0, "rgba(8,10,28,0)");
    vig.addColorStop(1, map.ambient === "shrine" ? "rgba(6,6,20,0.62)" : "rgba(10,14,34,0.5)");
    ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
    const tiltTop = ctx.createLinearGradient(0, 0, 0, H * 0.16);
    tiltTop.addColorStop(0, "rgba(10,13,32,0.42)"); tiltTop.addColorStop(1, "rgba(10,13,32,0)");
    ctx.fillStyle = tiltTop; ctx.fillRect(0, 0, W, H * 0.16);
    const tiltBot = ctx.createLinearGradient(0, H, 0, H * 0.84);
    tiltBot.addColorStop(0, "rgba(10,13,32,0.4)"); tiltBot.addColorStop(1, "rgba(10,13,32,0)");
    ctx.fillStyle = tiltBot; ctx.fillRect(0, H * 0.84, W, H * 0.16);
    if (map.ambient === "town") {
      const warm = ctx.createLinearGradient(0, 0, 0, H);
      warm.addColorStop(0, "rgba(255,170,90,0.10)"); warm.addColorStop(1, "rgba(60,40,110,0.12)");
      ctx.fillStyle = warm; ctx.fillRect(0, 0, W, H);
    }
  }

  function battlePos(key: string, W: number, H: number): { x: number; y: number; h: number } {
    const b = battleRef.current!;
    const gs = gsRef.current!;
    const narrow = W < 640;
    if (key.startsWith("e:")) {
      const uid = Number(key.slice(2));
      const idx = Math.max(0, b.enemies.findIndex((e) => e.uid === uid));
      const slots: [number, number][] = narrow
        ? [[0.27, 0.42], [0.46, 0.33], [0.27, 0.58], [0.46, 0.5], [0.36, 0.46]]
        : [[0.18, 0.44], [0.36, 0.34], [0.18, 0.62], [0.36, 0.54], [0.27, 0.48]];
      const [fx, fy] = slots[idx % slots.length]!;
      const def = ENEMIES[b.enemies[idx]?.defId ?? "mossling"]!;
      const h = def.boss
        ? clamp(Math.min(H * 0.42, W * 0.52), 110, 320)
        : clamp(Math.min(H * 0.28, W * 0.4), 78, 215);
      return { x: W * fx, y: H * fy, h };
    }
    const id = key.slice(2);
    const idx = Math.max(0, gs.partyIds.indexOf(id));
    const slots: [number, number][] = narrow
      ? [[0.74, 0.38], [0.87, 0.47], [0.74, 0.57], [0.87, 0.65]]
      : [[0.76, 0.38], [0.87, 0.47], [0.76, 0.57], [0.87, 0.65]];
    const [fx, fy] = slots[idx % slots.length]!;
    return { x: W * fx, y: H * fy, h: clamp(Math.min(H * 0.27, W * 0.33), 76, 205) };
  }

  function drawBattle(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, quality: number) {
    const b = battleRef.current!;
    const gs = gsRef.current!;
    const amb = b.ambient;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    if (amb === "forest") { sky.addColorStop(0, "#132a1e"); sky.addColorStop(0.6, "#1d3a28"); sky.addColorStop(1, "#0e2016"); }
    else if (amb === "shrine") { sky.addColorStop(0, "#14142c"); sky.addColorStop(0.6, "#232344"); sky.addColorStop(1, "#10101f"); }
    else { sky.addColorStop(0, "#2a3560"); sky.addColorStop(0.55, "#4a4470"); sky.addColorStop(1, "#241f3d"); }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // moon / glow
    const moon = ctx.createRadialGradient(W * 0.72, H * 0.14, 2, W * 0.72, H * 0.14, H * 0.3);
    moon.addColorStop(0, amb === "shrine" ? "rgba(255,140,90,0.5)" : "rgba(255,240,200,0.55)");
    moon.addColorStop(1, "rgba(255,240,200,0)");
    ctx.fillStyle = moon; ctx.fillRect(0, 0, W, H * 0.6);
    ctx.fillStyle = amb === "shrine" ? "#ff9a6a" : "#fdf3d0";
    ctx.beginPath(); ctx.arc(W * 0.72, H * 0.14, Math.min(30, H * 0.045), 0, Math.PI * 2); ctx.fill();
    // silhouettes
    ctx.fillStyle = "rgba(10,12,28,0.55)";
    if (amb === "shrine") {
      for (let i = 0; i < 6; i++) {
        const px = (i / 5) * W;
        ctx.fillRect(px - 16, H * 0.08, 32, H * 0.52);
        ctx.fillRect(px - 24, H * 0.06, 48, 14);
      }
    } else if (amb === "forest") {
      for (let i = 0; i < 9; i++) {
        const px = (i / 8) * W + Math.sin(i * 7) * 14;
        const th = H * (0.34 + hash2(i, 3) * 0.2);
        ctx.beginPath();
        ctx.moveTo(px - 34, H * 0.62); ctx.lineTo(px, H * 0.62 - th); ctx.lineTo(px + 34, H * 0.62);
        ctx.closePath(); ctx.fill();
        ctx.fillRect(px - 4, H * 0.62 - 8, 8, 26);
      }
    } else {
      for (let i = 0; i < 7; i++) {
        const px = (i / 6) * W;
        const bh = H * (0.2 + hash2(i, 9) * 0.16);
        ctx.fillRect(px - 52, H * 0.62 - bh, 104, bh);
        ctx.beginPath();
        ctx.moveTo(px - 62, H * 0.62 - bh); ctx.lineTo(px, H * 0.62 - bh - 34); ctx.lineTo(px + 62, H * 0.62 - bh);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(255,205,110,0.85)";
        for (let wy = 0; wy < 2; wy++) for (let wx = 0; wx < 3; wx++) {
          if (hash2(i * 3 + wx, wy) > 0.45) ctx.fillRect(px - 36 + wx * 28, H * 0.62 - bh + 16 + wy * 30, 11, 14);
        }
        ctx.fillStyle = "rgba(10,12,28,0.55)";
      }
    }
    // ground
    const ground = ctx.createLinearGradient(0, H * 0.58, 0, H);
    if (amb === "forest") { ground.addColorStop(0, "#2c4f30"); ground.addColorStop(1, "#16281a"); }
    else if (amb === "shrine") { ground.addColorStop(0, "#3a3a5c"); ground.addColorStop(1, "#1c1c30"); }
    else { ground.addColorStop(0, "#45455e"); ground.addColorStop(1, "#242238"); }
    ctx.fillStyle = ground;
    ctx.beginPath(); ctx.ellipse(W / 2, H * 1.02, W * 0.72, H * 0.52, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = "rgba(255,240,200,0.14)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(W / 2, H * 1.02, W * 0.72, H * 0.52, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();

    const animProgress = b.animActor ? clamp((performance.now() - b.animStart) / 560, 0, 1) : 0;
    const lunge = Math.sin(animProgress * Math.PI);
    const offsetFor = (key: string) => {
      if (b.animActor !== key || !b.animTarget) return { x: 0, y: 0 };
      const from = battlePos(key, W, H);
      const to = battlePos(b.animTarget, W, H);
      return { x: (to.x - from.x) * 0.42 * lunge, y: (to.y - from.y) * 0.3 * lunge - Math.sin(animProgress * Math.PI) * 12 };
    };

    // enemies
    for (const e of b.enemies) {
      const pos = battlePos(`e:${e.uid}`, W, H);
      const off = offsetFor(`e:${e.uid}`);
      const def = ENEMIES[e.defId]!;
      drawShadow(ctx, pos.x, pos.y + 4, pos.h * 0.85);
      if (e.hp <= 0) {
        ctx.save(); ctx.globalAlpha = 0.25;
        drawEnemy(ctx, pos.x, pos.y + 6, pos.h, def.kind, def.palette, t, false, 0.5);
        ctx.restore();
        continue;
      }
      const shake = b.flashKey === `e:${e.uid}` ? Math.sin(performance.now() * 0.09) * 4 : 0;
      drawEnemy(ctx, pos.x + off.x + shake, pos.y + off.y, pos.h, def.kind, def.palette, t, b.flashKey === `e:${e.uid}`, 1, e.broken);
      // name + bars
      const bw = clamp(pos.h * 0.92, 84, 170);
      const bx = pos.x - bw / 2;
      const by = pos.y - pos.h - 30;
      ctx.font = `700 ${clamp(W * 0.016, 12, 16)}px "Alegreya Sans", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = e.broken ? "#ffd97a" : "#f3ead2";
      ctx.shadowColor = "rgba(0,0,0,0.8)"; ctx.shadowBlur = 4;
      ctx.fillText(e.broken ? `${def.name} — BREAK!` : def.name, pos.x, by);
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.beginPath(); ctx.roundRect(bx, by + 6, bw, 8, 4); ctx.fill();
      ctx.fillStyle = e.hp / e.maxHp < 0.3 ? "#e0655a" : "#6fd3a7";
      ctx.beginPath(); ctx.roundRect(bx, by + 6, bw * clamp(e.hp / e.maxHp, 0, 1), 8, 4); ctx.fill();
      // shield pips
      const pipR = 5.5;
      const totalW = e.maxShield * (pipR * 2 + 3);
      for (let i = 0; i < e.maxShield; i++) {
        const px = pos.x - totalW / 2 + i * (pipR * 2 + 3) + pipR;
        ctx.fillStyle = i < e.shield ? "#c4a8ff" : "rgba(120,110,160,0.35)";
        ctx.beginPath();
        ctx.moveTo(px, by + 18); ctx.lineTo(px + pipR, by + 23); ctx.lineTo(px, by + 30); ctx.lineTo(px - pipR, by + 23);
        ctx.closePath(); ctx.fill();
      }
      // weaknesses
      ctx.font = `${clamp(W * 0.015, 11, 15)}px sans-serif`;
      const weakText = e.discovered ? def.weak.map((w) => ELEMENT_ICON[w]).join(" ") : "? ? ?";
      ctx.fillStyle = "rgba(243,234,210,0.92)";
      ctx.shadowColor = "rgba(0,0,0,0.8)"; ctx.shadowBlur = 3;
      ctx.fillText(weakText, pos.x, by + 46);
      ctx.shadowBlur = 0;
      const statusText = Object.keys(e.status).join(" · ");
      if (statusText) {
        ctx.fillStyle = "#a8e6a0";
        ctx.font = `700 11px "Alegreya Sans", sans-serif`;
        ctx.fillText(statusText.toUpperCase(), pos.x, by + 60);
      }
    }
    // party
    for (const id of gs.partyIds) {
      const pos = battlePos(`p:${id}`, W, H);
      const off = offsetFor(`p:${id}`);
      const def = travelerById(id);
      const m = gs.members[id]!;
      drawShadow(ctx, pos.x, pos.y + 4, pos.h * 0.7);
      const shake = b.flashKey === `p:${id}` ? Math.sin(performance.now() * 0.09) * 4 : 0;
      if (m.hp <= 0) {
        ctx.save();
        ctx.translate(pos.x, pos.y - 6); ctx.rotate(-Math.PI / 2.25);
        drawCharacter(ctx, 0, 0, pos.h, def.palette, def.hairStyle, "down", 0, false, def.weapon, false, 0.55);
        ctx.restore();
      } else {
        drawCharacter(ctx, pos.x + off.x + shake, pos.y + off.y, pos.h, def.palette, def.hairStyle, "left",
          t * 2.2, b.animActor === `p:${id}`, def.weapon, b.flashKey === `p:${id}`);
      }
    }
    // floaters
    const now = performance.now();
    b.floaters = b.floaters.filter((f) => now - f.born < 1150);
    for (const f of b.floaters) {
      const pos = battlePos(f.key, W, H);
      const age = (now - f.born) / 1150;
      ctx.globalAlpha = 1 - age * age;
      ctx.font = `800 ${clamp(W * 0.026, 17, 30)}px "Alegreya Sans", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = f.color;
      ctx.shadowColor = "rgba(0,0,0,0.85)"; ctx.shadowBlur = 5;
      ctx.fillText(f.text, pos.x + Math.sin(f.id) * 14, pos.y - pos.h - 44 - age * 52);
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
    // vignette
    const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.8);
    vig.addColorStop(0, "rgba(8,10,28,0)");
    vig.addColorStop(1, "rgba(8,10,28,0.55)");
    ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
    void quality;
  }

  function drawMinimap() {
    const c = minimapRef.current; const gs = gsRef.current;
    if (!c || !gs) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    const map = MAPS[gs.mapId]!;
    const s = c.width / map.w;
    ctx.fillStyle = "rgba(14,18,40,0.92)";
    ctx.fillRect(0, 0, c.width, c.height);
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        const ch = map.tiles[y]?.[x] ?? ".";
        ctx.fillStyle =
          ch === "T" ? "#2e5529" : ch === "~" ? "#2e5a8a" : ch === "R" ? "#8a5240" :
          ch === "#" || ch === "D" ? "#c9b18c" : ch === "," || ch === "o" ? "#8a7a5a" :
          ch === "P" ? "#6e6e8c" : ch === "L" ? "#e0655a" : ch === "g" ? "#3a6336" :
          map.ambient === "shrine" ? "#3d3d55" : "#446f3e";
        ctx.fillRect(x * s, y * s, s + 0.5, s + 0.5);
      }
    }
    ctx.fillStyle = "#7db4ff";
    for (const p of map.portals) { ctx.beginPath(); ctx.arc((p.x + 0.5) * s, (p.y + 0.5) * s, 2.6, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#ffd97a";
    for (const chest of map.chests) {
      if (!gs.chestsOpened.includes(chest.id)) ctx.fillRect(chest.x * s - 1.5, chest.y * s - 1.5, 4, 4);
    }
    if (map.boss && !gs.bossDefeated) {
      ctx.fillStyle = "#ff5a3a";
      ctx.beginPath(); ctx.arc((map.boss.x + 0.5) * s, (map.boss.y + 0.5) * s, 3.4, 0, Math.PI * 2); ctx.fill();
    }
    const px = posRef.current.x * s, py = posRef.current.y * s;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#e8b34b"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // ---------- derived ----------
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const gs = gsRef.current;
  const battle = battleRef.current;
  const map = gs ? MAPS[gs.mapId]! : MAPS.town!;
  const quest = gs ? QUEST_STAGES[gs.questStage] ?? QUEST_STAGES[0]! : QUEST_STAGES[0]!;
  const saves = savesQuery.data?.saves ?? [];
  const selDef = travelerById(selected);

  const objectiveAngle = useMemo(() => {
    if (!gs) return 0;
    let tx = 21, ty = 0;
    if (gs.mapId === "town" && (gs.questStage === 0 || gs.questStage === 3)) { tx = 13.5; ty = 13.5; }
    else if (gs.mapId === "forest" && gs.questStage >= 3) { tx = 20.5; ty = 29; }
    else if (gs.mapId === "shrine" && gs.questStage === 2) { tx = 21.5; ty = 6.5; }
    else if (gs.mapId === "shrine" && gs.questStage >= 3) { tx = 20.5; ty = 29; }
    const dx = tx - posRef.current.x, dy = ty - posRef.current.y;
    return (Math.atan2(dx, -dy) * 180) / Math.PI;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gs, screen, overlay, prompt]);

  const onCanvasClick = (e: React.MouseEvent) => {
    startAudio();
    if (screen !== "game" || overlay !== null || !gs) return;
    const wrap = wrapRef.current; if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const tile = clamp(Math.min(rect.width / 13.5, rect.height / 9.2), 34, 78);
    const tx = camRef.current.x + (e.clientX - rect.left - rect.width / 2) / tile;
    const ty = camRef.current.y + (e.clientY - rect.top - rect.height / 2) / tile;
    // if clicked near interactable, interact instead
    const near = buildInteractables().find((i) => Math.hypot(i.x - tx, i.y - ty) < 1.1);
    if (near && Math.hypot(near.x - posRef.current.x, near.y - posRef.current.y) < 1.7) { near.run(); return; }
    moveTargetRef.current = { x: tx, y: ty };
  };

  const useItemField = (itemId: string, targetId: string) => {
    if (!gs) return;
    const item = itemById(itemId);
    if ((gs.inventory[itemId] ?? 0) <= 0) return;
    const m = gs.members[targetId]!; const st = memberStats(gs, targetId);
    if (item.kind === "heal" && (m.hp <= 0 || m.hp >= st.maxHp)) { showToast("That would have no effect."); return; }
    if (item.kind === "mp" && m.mp >= st.maxMp) { showToast("SP is already full."); return; }
    if (item.kind === "revive" && m.hp > 0) { showToast("They are not fallen."); return; }
    gs.inventory[itemId] = (gs.inventory[itemId] ?? 0) - 1;
    if (item.kind === "heal") m.hp = Math.min(st.maxHp, m.hp + item.power);
    if (item.kind === "mp") m.mp = Math.min(st.maxMp, m.mp + item.power);
    if (item.kind === "revive") m.hp = item.power;
    if (item.kind === "full") { m.hp = st.maxHp; m.mp = st.maxMp; }
    audio.sfx("heal");
    showToast(`${item.name} used on ${travelerById(targetId).name}.`);
    setItemTarget(null);
    bump();
  };

  const equipItem = (memberId: string, equipId: string | null, slot: "weapon" | "armor" | "accessory") => {
    if (!gs) return;
    if (equipId) {
      // unequip from anyone else wearing the same copy if copies are scarce
      const copies = gs.equipmentOwned.filter((id) => id === equipId).length;
      const wearers = gs.recruited.filter((id) => id !== memberId && gs.members[id]![slot] === equipId);
      if (wearers.length >= copies && wearers[0]) gs.members[wearers[0]]![slot] = null;
    }
    gs.members[memberId]![slot] = equipId;
    const st = memberStats(gs, memberId);
    const m = gs.members[memberId]!;
    m.hp = Math.min(m.hp, st.maxHp);
    audio.sfx("confirm");
    bump();
  };

  const renderSettings = () => (
    <div className="space-y-4">
      <div>
        <label htmlFor="quality" className="font-bold">Graphics quality</label>
        <div className="mt-1 flex gap-2" role="group" aria-label="Graphics quality">
          {["Performance", "Balanced", "Ultra"].map((label, i) => (
            <button key={label} type="button" aria-pressed={settings.quality === i}
              className={`btn btn-sm flex-1 ${settings.quality === i ? "btn-primary" : ""}`}
              onClick={() => setSettings({ ...settings, quality: i })}>{label}</button>
          ))}
        </div>
        <p className="mt-1 text-sm text-[var(--dim)]">Controls resolution, particles and lighting detail.</p>
      </div>
      <div>
        <label htmlFor="volume" className="font-bold">Music &amp; sound volume</label>
        <input id="volume" type="range" min={0} max={100} value={Math.round(settings.volume * 100)}
          className="w-full accent-[#e8b34b]"
          onChange={(e) => { startAudio(); setSettings({ ...settings, volume: Number(e.target.value) / 100 }); }} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-sm" aria-pressed={settings.muted}
          onClick={() => { startAudio(); setSettings({ ...settings, muted: !settings.muted }); }}>
          {settings.muted ? "🔇 Sound: Off" : "🔊 Sound: On"}
        </button>
        <button type="button" className="btn btn-sm" aria-pressed={settings.showTouch}
          onClick={() => setSettings({ ...settings, showTouch: !settings.showTouch })}>
          {settings.showTouch ? "🕹 Touch controls: Always" : "🕹 Touch controls: Auto"}
        </button>
      </div>
      <div>
        <label htmlFor="textspeed" className="font-bold">Dialogue text speed</label>
        <div className="mt-1 flex gap-2" role="group" aria-label="Dialogue text speed">
          {[["Slow", 0.6], ["Normal", 1], ["Fast", 2.2], ["Instant", 30]].map(([label, v]) => (
            <button key={label as string} type="button" aria-pressed={settings.textSpeed === v}
              className={`btn btn-sm flex-1 ${settings.textSpeed === v ? "btn-primary" : ""}`}
              onClick={() => setSettings({ ...settings, textSpeed: v as number })}>{label}</button>
          ))}
        </div>
      </div>
    </div>
  );

  const renderSaves = (mode: "save" | "load") => (
    <div className="space-y-2">
      {[1, 2, 3].map((slot) => {
        const entry = saves.find((s) => s.slot === slot);
        return (
          <div key={slot} className="panel-soft flex items-center gap-3 p-3">
            <div className="font-display text-xl text-[#e8b34b]">{slot}</div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-bold">{entry ? entry.label : "Empty slot"}</div>
              <div className="text-xs text-[var(--dim)]">
                {entry ? new Date(entry.updated_at).toLocaleString() : "No journey recorded here."}
              </div>
            </div>
            {mode === "save" ? (
              <button type="button" className="btn btn-sm btn-primary" disabled={!gs || saveMutation.isPending}
                onClick={() => saveToSlot(slot)}>{entry ? "Overwrite" : "Save"}</button>
            ) : (
              <button type="button" className="btn btn-sm btn-primary" disabled={!entry}
                onClick={() => void loadSlot(slot)}>Load</button>
            )}
            {entry && (
              <button type="button" className="btn btn-sm btn-danger" aria-label={`Delete save slot ${slot}`}
                onClick={() => deleteMutation.mutate(slot)}>Delete</button>
            )}
          </div>
        );
      })}
      {savesQuery.isPending && <p className="text-sm text-[var(--dim)]">Checking save slots…</p>}
      {saveMutation.isError && <p className="text-sm text-[#ff9a8a]">Save failed — please try again.</p>}
    </div>
  );

  const renderHelp = () => (
    <div className="space-y-3 text-[15px] leading-relaxed">
      <p><strong className="text-[#ffd97a]">Goal.</strong> Choose one of eight travelers, recruit companions in Emberfall, cross the Whisperwood and face the Ashen Warden in the Sunken Shrine.</p>
      <p><strong className="text-[#ffd97a]">Move.</strong> WASD / arrow keys, click or tap a destination, or use the touch joystick. Press <strong>E</strong> (or tap the prompt) to talk, open chests and read signs. <strong>Esc / M</strong> opens the menu.</p>
      <p><strong className="text-[#ffd97a]">Battle.</strong> Each round, command every party member. Strike enemy <em>weaknesses</em> (icons under their shield) to shatter their shield — a broken enemy skips its turn and takes 50% more damage. Spend <em>Boost Points</em> (BP, +1 each round) to add hits and power. Defending restores BP and halves damage.</p>
      <p><strong className="text-[#ffd97a]">Path actions.</strong> Your leader's path action works on townsfolk: Challenge, Steal, Purchase, Guide, Scrutinize, Provoke, Allure or Inquire — change leader in the Party menu to try them all.</p>
      <p><strong className="text-[#ffd97a]">Grow.</strong> Win battles for EXP and gold, buy gear at Bram's shop, rest at Rosa's inn, and save in three slots from the menu.</p>
    </div>
  );

  // ---------- JSX ----------
  return (
    <div ref={wrapRef} className="fixed inset-0 overflow-hidden bg-[#0d1126] text-[var(--text)] select-none">
      <canvas ref={canvasRef} className="absolute inset-0" onClick={onCanvasClick} aria-label="Octopat game world" />

      {/* toast + banner */}
      {toast && (
        <div role="status" className="panel anim-fade-up absolute left-1/2 top-[max(4.5rem,env(safe-area-inset-top))] z-40 w-[min(92vw,34rem)] -translate-x-1/2 px-4 py-2.5 text-center font-bold">
          {toast}
        </div>
      )}
      {banner && screen === "game" && (
        <div className="pointer-events-none absolute inset-x-0 top-[16%] z-30 text-center anim-fade-in">
          <div className="font-display text-3xl font-bold tracking-wide text-[#f3ead2] drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] sm:text-4xl">
            {banner.split(" — ")[0]}
          </div>
          <div className="mt-1 text-sm italic text-[#ffd97a] drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">{banner.split(" — ")[1] ?? ""}</div>
          <div className="gold-rule mx-auto mt-2 w-44" />
        </div>
      )}

      {/* ============ TITLE ============ */}
      {screen === "title" && (
        <main className="absolute inset-0 z-20 flex flex-col items-center justify-center overflow-y-auto px-4 py-8">
          <div className="anim-fade-up text-center">
            <div className="text-sm font-bold uppercase tracking-[0.45em] text-[#ffd97a]">Eight roads · One gathering storm</div>
            <h1 className="font-display title-shimmer mt-2 text-[clamp(3.2rem,13vw,7.5rem)] font-black leading-none tracking-[0.08em]">OCTOPAT</h1>
            <div className="gold-rule mx-auto mt-4 w-64" />
            <p className="mt-3 text-base italic text-[#e8dfc8] sm:text-lg">An HD-2D tale of the Lantern Vale</p>
          </div>
          <nav className="anim-fade-up mt-9 flex w-[min(88vw,20rem)] flex-col gap-2.5" aria-label="Title menu">
            <button type="button" className="btn btn-primary text-lg" onClick={() => { startAudio(); audio.sfx("confirm"); setScreen("select"); }}>
              ⚔ New Game
            </button>
            <button type="button" className="btn text-lg" disabled={saves.length === 0 && !hasLocalSave}
              onClick={() => void continueGame()}>
              ▶ Continue
            </button>
            <button type="button" className="btn" onClick={() => { startAudio(); setSaveMode("load"); setOverlay("saves"); }}>
              💾 Load Game
            </button>
            <div className="flex gap-2.5">
              <button type="button" className="btn flex-1" onClick={() => { startAudio(); setOverlay("help"); }}>How to Play</button>
              <button type="button" className="btn flex-1" onClick={() => { startAudio(); setOverlay("settings"); }}>Settings</button>
            </div>
          </nav>
          <p className="mt-8 text-center text-xs text-[#9aa3c7]">Keyboard, mouse &amp; touch supported · Progress saves to three slots</p>
        </main>
      )}

      {/* ============ CHARACTER SELECT ============ */}
      {screen === "select" && (
        <main className="absolute inset-0 z-20 overflow-y-auto px-3 py-5 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <div className="flex items-center justify-between gap-3">
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setScreen("title")}>← Title</button>
              <h2 className="font-display text-center text-2xl font-bold tracking-wide sm:text-4xl">Choose Your Traveler</h2>
              <span className="w-20" />
            </div>
            <p className="mt-1 text-center text-sm text-[#cfd6f2]">Eight roads cross in Emberfall. The others will be waiting in town — recruit up to four in your party.</p>
            <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_24rem]">
              <div className="grid grid-cols-4 gap-2 sm:gap-3" role="listbox" aria-label="Travelers">
                {TRAVELERS.map((t) => (
                  <button key={t.id} type="button" role="option" aria-selected={selected === t.id}
                    aria-label={`${t.name}, ${t.job}`}
                    onClick={() => { setSelected(t.id); audio.sfx("select"); }}
                    className={`panel-soft flex flex-col items-center gap-1 p-2 transition sm:p-3 ${selected === t.id ? "outline-2 outline-[#e8b34b] bg-[rgba(58,67,112,0.92)]" : "hover:border-[rgba(232,179,75,0.6)]"}`}>
                    <Portrait palette={t.palette} hairStyle={t.hairStyle} size={72} className="h-auto w-full max-w-[5.5rem]" />
                    <span className="font-display text-[13px] font-bold leading-tight sm:text-base">{t.name.split(" ")[0]}</span>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-[#ffd97a] sm:text-xs">{t.job}</span>
                    <span className="hidden text-[11px] text-[var(--dim)] sm:block">{ELEMENT_ICON[t.weapon]} {ELEMENT_LABEL[t.weapon]} · {ELEMENT_ICON[t.element]} {ELEMENT_LABEL[t.element]}</span>
                  </button>
                ))}
              </div>
              <section className="panel anim-fade-in p-4 sm:p-5" aria-live="polite" key={selDef.id}>
                <div className="flex items-start gap-4">
                  <Portrait palette={selDef.palette} hairStyle={selDef.hairStyle} size={104} className="shrink-0 border border-[rgba(232,179,75,0.5)]" />
                  <div className="min-w-0">
                    <h3 className="font-display text-2xl font-bold leading-tight">{selDef.name}</h3>
                    <div className="font-bold text-[#ffd97a]">{selDef.title} · {selDef.job}</div>
                    <div className="text-sm text-[var(--dim)]">From {selDef.home}</div>
                    <p className="mt-1 text-sm italic">“{selDef.quote}”</p>
                  </div>
                </div>
                <p className="mt-3 text-[15px] leading-relaxed">{selDef.story}</p>
                <div className="mt-3 grid grid-cols-2 gap-x-5 gap-y-1.5 text-sm">
                  {([["HP", selDef.base.hp, 140], ["SP", selDef.base.mp, 72], ["Attack", selDef.base.atk, 28], ["Defence", selDef.base.def, 24], ["Magic", selDef.base.mag, 30], ["Speed", selDef.base.spd, 28]] as const).map(([label, v, max]) => (
                    <div key={label} className="flex items-center gap-2">
                      <span className="w-16 font-bold">{label}</span>
                      <div className="flex-1"><Bar value={v} max={max} kind={label === "HP" ? "hp" : label === "SP" ? "mp" : "exp"} height={7} /></div>
                      <span className="w-8 text-right tabular-nums">{v}</span>
                    </div>
                  ))}
                </div>
                <div className="panel-soft mt-3 p-3 text-sm">
                  <strong className="text-[#ffd97a]">Path Action — {selDef.pathAction}.</strong> {selDef.pathDesc}
                  <div className="mt-1"><strong>Skills:</strong> {selDef.skills.map((s) => `${s.name} (Lv ${s.unlockLevel})`).join(" · ")}</div>
                </div>
                <div className="sticky bottom-0 -mx-1 mt-4 bg-[rgba(16,20,42,0.92)] px-1 pb-1 pt-2 backdrop-blur-sm">
                  <button type="button" className="btn btn-primary w-full text-lg"
                    onClick={() => beginJourney(selDef.id)}>
                    Begin {selDef.name.split(" ")[0]}'s Journey →
                  </button>
                </div>
              </section>
            </div>
          </div>
        </main>
      )}

      {/* ============ GAME HUD ============ */}
      {screen === "game" && gs && overlay !== "battle" && overlay !== "gameover" && (
        <>
          <div className="absolute left-2 top-[max(0.5rem,env(safe-area-inset-top))] z-20 flex max-w-[62vw] flex-col gap-1.5 sm:left-3">
            {gs.partyIds.map((id) => {
              const def = travelerById(id); const m = gs.members[id]!; const st = memberStats(gs, id);
              return (
                <button key={id} type="button" aria-label={`${def.name} status — open party menu`}
                  className="panel-soft flex items-center gap-2 px-2 py-1.5 text-left"
                  onClick={() => { setMenuTab("party"); setOverlay("menu"); }}>
                  <Portrait palette={def.palette} hairStyle={def.hairStyle} size={36} />
                  <span className="min-w-0">
                    <span className="flex items-baseline gap-1.5">
                      <span className="truncate text-sm font-extrabold">{def.name.split(" ")[0]}</span>
                      <span className="text-[11px] font-bold text-[#ffd97a]">Lv {m.level}</span>
                      {id === gs.leaderId && <span className="text-[11px]" title="Leader">👑</span>}
                    </span>
                    <span className="mt-0.5 block w-24 sm:w-32"><Bar value={m.hp} max={st.maxHp} kind="hp" height={7} /></span>
                    <span className="mt-1 block w-24 sm:w-32"><Bar value={m.mp} max={st.maxMp} kind="mp" height={5} /></span>
                  </span>
                  <span className="hidden text-xs tabular-nums text-[#cfd6f2] md:block">{m.hp}/{st.maxHp}</span>
                </button>
              );
            })}
          </div>

          <div className="absolute right-2 top-[max(0.5rem,env(safe-area-inset-top))] z-20 flex flex-col items-end gap-1.5 sm:right-3">
            <div className="flex gap-1.5">
              <span className="panel-soft px-2.5 py-1.5 text-sm font-extrabold text-[#ffd97a]" aria-label={`${gs.gold} gold`}>🪙 {gs.gold}</span>
              <span className="panel-soft flex items-center gap-1 px-2.5 py-1.5 text-sm font-bold" aria-label="Compass">
                <span style={{ transform: `rotate(${objectiveAngle}deg)`, display: "inline-block" }} className="text-[#ffd97a]">➤</span> N
              </span>
              <button type="button" className="btn btn-sm btn-ghost" aria-label={settings.muted ? "Unmute sound" : "Mute sound"}
                onClick={() => { startAudio(); setSettings({ ...settings, muted: !settings.muted }); }}>
                {settings.muted ? "🔇" : "🔊"}
              </button>
              <button type="button" className="btn btn-sm" onClick={() => { setMenuTab("party"); setOverlay("menu"); audio.sfx("select"); }}>
                ☰ Menu
              </button>
            </div>
            <div className="panel-soft hidden p-1 sm:block">
              <canvas ref={minimapRef} width={126} height={90} className="block rounded" aria-label={`Minimap of ${map.name}`} />
              <div className="px-1 pb-0.5 pt-1 text-center text-[11px] font-bold text-[#cfd6f2]">{map.name}</div>
            </div>
          </div>

          <div className="panel-soft absolute left-1/2 top-[max(0.5rem,env(safe-area-inset-top))] z-10 hidden w-[min(34vw,26rem)] -translate-x-1/2 px-3 py-1.5 text-center md:block">
            <div className="text-[11px] font-extrabold uppercase tracking-widest text-[#ffd97a]">{quest.title}</div>
            <div className="truncate text-[13px]">{quest.objective}</div>
          </div>

          {prompt && overlay === null && (
            <button type="button" onClick={doInteract}
              className="btn btn-primary anim-fade-up absolute bottom-[max(6.5rem,env(safe-area-inset-bottom))] left-1/2 z-20 -translate-x-1/2 whitespace-nowrap shadow-xl sm:bottom-24">
              {prompt} <span className="rounded bg-black/25 px-1.5 text-xs">E</span>
            </button>
          )}

          {/* touch controls */}
          {overlay === null && (
            <div className={`${settings.showTouch ? "flex" : "flex md:hidden"} absolute inset-x-0 bottom-0 z-20 items-end justify-between px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pointer-events-none`}>
              <div
                role="application" aria-label="Movement joystick"
                className="pointer-events-auto relative h-28 w-28 rounded-full border border-[rgba(232,179,75,0.5)] bg-[rgba(20,26,51,0.55)] backdrop-blur-sm touch-none"
                onPointerDown={(e) => { startAudio(); (e.target as HTMLElement).setPointerCapture(e.pointerId); }}
                onPointerMove={(e) => {
                  if (e.buttons === 0) return;
                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                  const dx = (e.clientX - rect.left - rect.width / 2) / (rect.width / 2);
                  const dy = (e.clientY - rect.top - rect.height / 2) / (rect.height / 2);
                  const len = Math.hypot(dx, dy) || 1;
                  const cl = Math.min(1, len);
                  joyRef.current = { x: (dx / len) * cl, y: (dy / len) * cl };
                  setJoyKnob({ x: (dx / len) * cl * 34, y: (dy / len) * cl * 34 });
                }}
                onPointerUp={() => { joyRef.current = { x: 0, y: 0 }; setJoyKnob({ x: 0, y: 0 }); }}
                onPointerCancel={() => { joyRef.current = { x: 0, y: 0 }; setJoyKnob({ x: 0, y: 0 }); }}
              >
                <div className="absolute left-1/2 top-1/2 h-12 w-12 rounded-full border border-[rgba(255,217,122,0.8)] bg-[rgba(58,67,112,0.9)] shadow-lg"
                  style={{ transform: `translate(calc(-50% + ${joyKnob.x}px), calc(-50% + ${joyKnob.y}px))` }} />
              </div>
              <button type="button" aria-label="Interact"
                className="btn btn-primary pointer-events-auto h-16 w-16 rounded-full text-xl"
                onClick={doInteract}>E</button>
            </div>
          )}
          <div className="pointer-events-none absolute bottom-2 left-1/2 z-10 hidden -translate-x-1/2 text-xs text-[#9aa3c7] md:block">
            WASD / click to move · E interact · Esc menu
          </div>
        </>
      )}

      {/* ============ DIALOGUE ============ */}
      {overlay === "dialogue" && dialogue && (
        <div className="absolute inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          <div className="panel anim-fade-up mx-auto max-w-3xl p-4" role="dialog" aria-label={`Conversation with ${dialogue.name}`}>
            <div className="flex gap-3">
              <Portrait palette={dialogue.palette} hairStyle={dialogue.hairStyle} size={72} className="shrink-0 border border-[rgba(232,179,75,0.5)]" />
              <div className="min-w-0 flex-1">
                <div className="font-display text-lg font-bold text-[#ffd97a]">{dialogue.name}</div>
                <p className="mt-1 min-h-[3.2rem] text-[17px] leading-relaxed">
                  {(dialogue.lines[dlgLine] ?? "").slice(0, dlgChars)}
                </p>
              </div>
            </div>
            {dlgLine >= dialogue.lines.length - 1 && dlgChars >= (dialogue.lines[dlgLine] ?? "").length && dialogue.choices.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {dialogue.choices.map((c) => (
                  <button key={c.label} type="button" className="btn btn-sm flex-1 basis-40" onClick={c.run}>{c.label}</button>
                ))}
              </div>
            ) : (
              <button type="button" className="btn btn-sm btn-primary mt-2 w-full sm:w-auto sm:float-right" onClick={advanceDialogue}>
                {dlgLine < dialogue.lines.length - 1 ? "Next ▸" : dialogue.choices.length ? "Choose ▸" : "Close"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* ============ BATTLE UI ============ */}
      {overlay === "battle" && gs && battle && (() => {
        const alive = gs.partyIds.filter((id) => (gs.members[id]?.hp ?? 0) > 0);
        const currentId = battle.phase === "command" ? alive[battle.commands.length] : undefined;
        const current = currentId ? travelerById(currentId) : null;
        const currentMember = currentId ? gs.members[currentId]! : null;
        const bp = currentId ? battle.bp[currentId] ?? 0 : 0;
        const turnOrder = [
          ...gs.partyIds.map((id) => ({ name: travelerById(id).name.split(" ")[0]!, spd: memberStats(gs, id).spd, foe: false })),
          ...battle.enemies.filter((e) => e.hp > 0).map((e) => ({ name: ENEMIES[e.defId]!.name, spd: e.spd, foe: true })),
        ].sort((a, b) => b.spd - a.spd);
        return (
          <div className="absolute inset-x-0 bottom-0 z-30 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4">
            <div className="mx-auto max-w-5xl">
              <div className="mb-1.5 flex items-center gap-1.5 overflow-x-auto pb-0.5" aria-label="Turn order">
                <span className="panel-soft shrink-0 px-2 py-1 text-xs font-extrabold text-[#ffd97a]">Round {battle.round}</span>
                {turnOrder.map((u, i) => (
                  <span key={`${u.name}-${i}`} className={`shrink-0 rounded-full border px-2 py-1 text-xs font-bold ${u.foe ? "border-[rgba(224,101,90,0.6)] bg-[rgba(80,30,30,0.75)]" : "border-[rgba(125,180,255,0.6)] bg-[rgba(30,45,90,0.75)]"}`}>
                    {u.name}
                  </span>
                ))}
              </div>
              <div className="panel p-3 sm:p-4">
                <div className="grid gap-3 md:grid-cols-[1fr_17rem]">
                  <div className="min-w-0">
                    {battle.phase === "victory" && battle.rewards ? (
                      <div className="anim-fade-up">
                        <h3 className="font-display text-2xl font-bold text-[#ffd97a]">Victory!</h3>
                        <p className="mt-1">Gained <strong>{battle.rewards.exp} EXP</strong> and <strong className="text-[#ffd97a]">{battle.rewards.gold} gold</strong>.
                          {battle.rewards.loot.length > 0 && <> Found: {battle.rewards.loot.map((l) => equipById(l)?.name ?? itemById(l).name).join(", ")}.</>}</p>
                        {battle.rewards.levelUps.map((l) => <p key={l} className="font-bold text-[#6fd3a7]">⬆ {l}</p>)}
                        <button type="button" className="btn btn-primary mt-3" onClick={closeBattle}>Continue →</button>
                      </div>
                    ) : battle.phase === "exec" ? (
                      <div>
                        <div className="font-display text-lg font-bold text-[#ffd97a]">Battle rages…</div>
                        <div className="mt-1 space-y-0.5 text-[15px]" aria-live="polite">
                          {battle.log.slice(-4).map((l, i) => <p key={`${l}-${i}`} className={i === battle.log.slice(-4).length - 1 ? "" : "text-[var(--dim)]"}>{l}</p>)}
                        </div>
                      </div>
                    ) : current && currentMember && currentId ? (
                      <div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <Portrait palette={current.palette} hairStyle={current.hairStyle} size={44} />
                          <div>
                            <div className="font-display text-lg font-bold leading-tight">{current.name}'s turn</div>
                            <div className="text-xs text-[var(--dim)]">{current.job} · Lv {currentMember.level} · HP {currentMember.hp} · SP {currentMember.mp}</div>
                          </div>
                          <div className="ml-auto flex items-center gap-1" aria-label={`${bp} boost points`}>
                            <span className="text-xs font-extrabold text-[#ffd97a]">BP</span>
                            {[0, 1, 2, 3, 4].map((i) => (
                              <span key={i} className={`inline-block h-3 w-3 rotate-45 border ${i < bp ? "border-[#ffe1a1] bg-[#e8b34b]" : "border-[#5a628a] bg-transparent"}`} />
                            ))}
                          </div>
                        </div>

                        {battleUi.mode === "main" && (
                          <div className="mt-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold">Boost:</span>
                              {[0, 1, 2, 3].map((n) => (
                                <button key={n} type="button" aria-pressed={battleUi.boost === n} disabled={n > bp}
                                  className={`btn btn-sm ${battleUi.boost === n ? "btn-primary" : ""}`}
                                  onClick={() => setBattleUi({ ...battleUi, boost: n })}>
                                  {n === 0 ? "None" : `×${n + 1}`}
                                </button>
                              ))}
                              <span className="text-xs text-[var(--dim)]">Boost adds hits &amp; power</span>
                            </div>
                            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                              <button type="button" className="btn" onClick={() => setBattleUi({ mode: "target", boost: battleUi.boost, pending: { memberId: currentId, kind: "attack", boost: battleUi.boost } })}>⚔ Attack</button>
                              <button type="button" className="btn" onClick={() => setBattleUi({ ...battleUi, mode: "skills" })}>✦ Skills</button>
                              <button type="button" className="btn" onClick={() => setBattleUi({ ...battleUi, mode: "items" })}>🎒 Items</button>
                              <button type="button" className="btn" onClick={() => confirmCommand({ memberId: currentId, kind: "defend", boost: 0 })}>🛡 Defend</button>
                              <button type="button" className="btn" onClick={() => confirmCommand({ memberId: currentId, kind: "flee", boost: 0 })}>💨 Flee</button>
                              <button type="button" className="btn" onClick={autoBattle}>🤖 Auto</button>
                            </div>
                          </div>
                        )}

                        {battleUi.mode === "skills" && (
                          <div className="mt-2.5 space-y-1.5">
                            {current.skills.map((skill: Skill) => {
                              const locked = currentMember.level < skill.unlockLevel;
                              const noMp = skill.id !== "felix2" && currentMember.mp < skill.mp;
                              return (
                                <button key={skill.id} type="button" disabled={locked || noMp}
                                  className="btn w-full justify-between text-left"
                                  onClick={() => {
                                    const base: BCommand = { memberId: currentId, kind: "skill", skillId: skill.id, boost: battleUi.boost };
                                    if (skill.target === "all" || skill.target === "party" || skill.target === "self") confirmCommand(base);
                                    else setBattleUi({ mode: "target", boost: battleUi.boost, pending: base });
                                  }}>
                                  <span>{ELEMENT_ICON[skill.type]} <strong>{skill.name}</strong> <span className="hidden text-sm font-normal text-[#cfd6f2] sm:inline">— {skill.desc}</span></span>
                                  <span className="shrink-0 text-sm text-[#7db4ff]">{locked ? `Lv ${skill.unlockLevel}` : skill.id === "felix2" ? "100g" : `${skill.mp} SP`}</span>
                                </button>
                              );
                            })}
                            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setBattleUi({ ...battleUi, mode: "main" })}>← Back</button>
                          </div>
                        )}

                        {battleUi.mode === "items" && (
                          <div className="mt-2.5 space-y-1.5">
                            {ITEMS.filter((i) => (gs.inventory[i.id] ?? 0) > 0).map((item) => (
                              <button key={item.id} type="button" className="btn w-full justify-between text-left"
                                onClick={() => {
                                  const base: BCommand = { memberId: currentId, kind: "item", itemId: item.id, boost: battleUi.boost };
                                  if (item.kind === "bomb" || item.kind === "flee") confirmCommand(base);
                                  else setBattleUi({ mode: "target", boost: battleUi.boost, pending: base });
                                }}>
                                <span>{item.icon} <strong>{item.name}</strong> <span className="hidden text-sm font-normal text-[#cfd6f2] sm:inline">— {item.desc}</span></span>
                                <span className="shrink-0">×{gs.inventory[item.id]}</span>
                              </button>
                            ))}
                            {ITEMS.every((i) => (gs.inventory[i.id] ?? 0) <= 0) && <p className="text-[var(--dim)]">Your bag is empty. Bram's shop in Emberfall can fix that.</p>}
                            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setBattleUi({ ...battleUi, mode: "main" })}>← Back</button>
                          </div>
                        )}

                        {battleUi.mode === "target" && battleUi.pending && (() => {
                          const pending = battleUi.pending;
                          const skill = pending.skillId ? current.skills.find((s) => s.id === pending.skillId) : null;
                          const item = pending.itemId ? itemById(pending.itemId) : null;
                          const targetAlly = (skill && (skill.target === "ally")) || (item && item.kind !== "bomb" && item.kind !== "flee");
                          return (
                            <div className="mt-2.5">
                              <div className="mb-1.5 font-bold">Choose a target{skill ? ` for ${skill.name}` : item ? ` for ${item.name}` : ""}:</div>
                              <div className="flex flex-wrap gap-2">
                                {targetAlly
                                  ? gs.partyIds.map((id) => {
                                      const m = gs.members[id]!; const st = memberStats(gs, id);
                                      const isRevive = skill?.kind === "revive" || item?.kind === "revive";
                                      return (
                                        <button key={id} type="button" className="btn" disabled={isRevive ? m.hp > 0 : m.hp <= 0}
                                          onClick={() => confirmCommand({ ...pending, targetMember: id })}>
                                          {travelerById(id).name.split(" ")[0]} · {m.hp}/{st.maxHp} HP
                                        </button>
                                      );
                                    })
                                  : battle.enemies.filter((e) => e.hp > 0).map((e) => {
                                      const def = ENEMIES[e.defId]!;
                                      return (
                                        <button key={e.uid} type="button" className="btn"
                                          onClick={() => confirmCommand({ ...pending, targetUid: e.uid })}>
                                          {def.name} · {e.hp} HP {e.broken ? "· BREAK!" : `· 🛡${e.shield}`}
                                          {e.discovered && <span>{def.weak.map((w) => ELEMENT_ICON[w]).join("")}</span>}
                                        </button>
                                      );
                                    })}
                                <button type="button" className="btn btn-ghost" onClick={() => setBattleUi({ ...battleUi, mode: "main", pending: null })}>← Back</button>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    ) : (
                      <p className="text-[var(--dim)]">…</p>
                    )}
                  </div>
                  <aside className="hidden border-l border-[rgba(154,163,199,0.25)] pl-3 md:block" aria-label="Battle log">
                    <div className="text-xs font-extrabold uppercase tracking-widest text-[#ffd97a]">Battle Log</div>
                    <div className="mt-1 space-y-1 text-sm" aria-live="polite">
                      {battle.log.slice(-6).map((l, i, arr) => (
                        <p key={`${l}-${i}`} className={i === arr.length - 1 ? "" : "text-[var(--dim)]"}>{l}</p>
                      ))}
                    </div>
                    <div className="mt-2 space-y-1">
                      {gs.partyIds.map((id) => {
                        const m = gs.members[id]!; const st = memberStats(gs, id);
                        return (
                          <div key={id} className="text-xs">
                            <span className="font-bold">{travelerById(id).name.split(" ")[0]}</span>
                            <span className="text-[var(--dim)]"> {m.hp}/{st.maxHp} HP · {m.mp} SP · BP {battle.bp[id] ?? 0}</span>
                            <Bar value={m.hp} max={st.maxHp} kind="hp" height={5} />
                          </div>
                        );
                      })}
                    </div>
                  </aside>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ============ MENU ============ */}
      {overlay === "menu" && gs && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[rgba(8,10,28,0.62)] p-2 sm:p-4">
          <div className="panel anim-fade-up flex max-h-[94dvh] w-[min(96vw,58rem)] flex-col p-3 sm:p-5" role="dialog" aria-label="Game menu">
            <div className="flex flex-wrap items-center gap-2">
              <div className="mr-auto">
                <div className="font-display text-xl font-bold">{map.name}</div>
                <div className="text-xs text-[var(--dim)]">🪙 {gs.gold} gold · ⏱ {Math.floor(gs.playSeconds / 60)}m {gs.playSeconds % 60}s · ⚔ {gs.battlesWon} victories</div>
              </div>
              {(["party", "items", "equip", "quests", "save", "settings"] as const).map((tab) => (
                <button key={tab} type="button" aria-pressed={menuTab === tab}
                  className={`btn btn-sm capitalize ${menuTab === tab ? "btn-primary" : ""}`}
                  onClick={() => { setMenuTab(tab); audio.sfx("select"); }}>
                  {tab === "save" ? "Save / Load" : tab}
                </button>
              ))}
              <button type="button" className="btn btn-sm btn-ghost" aria-label="Close menu" onClick={() => setOverlay(null)}>✕</button>
            </div>
            <div className="gold-rule my-3" />
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto pr-1">
              {menuTab === "party" && (
                <div className="space-y-2">
                  <p className="text-sm text-[var(--dim)]">Party of up to four. The leader's path action is used on townsfolk. Recruit the other travelers in Emberfall.</p>
                  {TRAVELERS.map((t) => {
                    const recruited = gs.recruited.includes(t.id);
                    const m = gs.members[t.id]!; const st = memberStats(gs, t.id);
                    const inParty = gs.partyIds.includes(t.id);
                    return (
                      <div key={t.id} className={`panel-soft flex flex-wrap items-center gap-3 p-3 ${recruited ? "" : "opacity-55"}`}>
                        <Portrait palette={t.palette} hairStyle={t.hairStyle} size={56} />
                        <div className="min-w-44 flex-1">
                          <div className="font-display font-bold">{t.name} <span className="text-sm text-[#ffd97a]">{t.job}</span>
                            {gs.leaderId === t.id && <span title="Leader"> 👑</span>}</div>
                          {recruited ? (
                            <>
                              <div className="text-xs text-[var(--dim)]">Lv {m.level} · EXP {m.exp}/{expNeed(m.level)} · ATK {st.atk} · DEF {st.def} · MAG {st.mag} · SPD {st.spd}</div>
                              <div className="mt-1 flex items-center gap-2 text-xs"><span className="w-16">HP {m.hp}/{st.maxHp}</span><div className="w-28"><Bar value={m.hp} max={st.maxHp} kind="hp" height={6} /></div>
                              <span className="w-14">SP {m.mp}/{st.maxMp}</span><div className="w-20"><Bar value={m.mp} max={st.maxMp} kind="mp" height={6} /></div></div>
                              <div className="mt-1 text-xs text-[#cfd6f2]">{t.skills.filter((s) => m.level >= s.unlockLevel).map((s) => s.name).join(" · ") || "—"}
                                <span className="text-[var(--dim)]"> · Path: {t.pathAction}</span></div>
                            </>
                          ) : (
                            <div className="text-sm text-[var(--dim)]">Waiting in Emberfall — talk to them to recruit.</div>
                          )}
                        </div>
                        {recruited && (
                          <div className="flex gap-1.5">
                            <button type="button" className="btn btn-sm" disabled={!inParty && gs.partyIds.length >= 4 || (inParty && gs.partyIds.length <= 1)}
                              onClick={() => {
                                if (inParty) {
                                  gs.partyIds = gs.partyIds.filter((id) => id !== t.id);
                                  if (gs.leaderId === t.id) gs.leaderId = gs.partyIds[0]!;
                                } else gs.partyIds.push(t.id);
                                audio.sfx("confirm"); bump();
                              }}>
                              {inParty ? "To reserve" : "Add to party"}
                            </button>
                            <button type="button" className="btn btn-sm" disabled={gs.leaderId === t.id}
                              onClick={() => {
                                if (!gs.partyIds.includes(t.id)) {
                                  if (gs.partyIds.length >= 4) gs.partyIds[gs.partyIds.length - 1] = t.id;
                                  else gs.partyIds.push(t.id);
                                }
                                gs.leaderId = t.id;
                                showToast(`${t.name} now leads. Path action: ${t.pathAction}.`);
                                audio.sfx("confirm"); bump();
                              }}>
                              Make leader
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {menuTab === "items" && (
                <div className="space-y-2">
                  {ITEMS.filter((i) => (gs.inventory[i.id] ?? 0) > 0).map((item) => (
                    <div key={item.id} className="panel-soft p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xl" aria-hidden="true">{item.icon}</span>
                        <div className="min-w-40 flex-1">
                          <div className="font-bold">{item.name} <span className="text-[#ffd97a]">×{gs.inventory[item.id]}</span></div>
                          <div className="text-sm text-[var(--dim)]">{item.desc}</div>
                        </div>
                        {["heal", "mp", "revive", "full"].includes(item.kind) && (
                          <button type="button" className="btn btn-sm" aria-expanded={itemTarget === item.id}
                            onClick={() => setItemTarget(itemTarget === item.id ? null : item.id)}>Use</button>
                        )}
                      </div>
                      {itemTarget === item.id && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {gs.partyIds.map((id) => (
                            <button key={id} type="button" className="btn btn-sm" onClick={() => useItemField(item.id, id)}>
                              {travelerById(id).name.split(" ")[0]} ({gs.members[id]!.hp} HP)
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  {ITEMS.every((i) => (gs.inventory[i.id] ?? 0) <= 0) && (
                    <p className="text-[var(--dim)]">Your bag is empty. Visit Bram's shop in Emberfall.</p>
                  )}
                  <p className="text-sm text-[var(--dim)]">Equipment owned: {gs.equipmentOwned.length} pieces — manage them in the Equip tab.</p>
                </div>
              )}

              {menuTab === "equip" && (() => {
                const memberId = equipMember && gs.recruited.includes(equipMember) ? equipMember : gs.leaderId;
                const def = travelerById(memberId); const m = gs.members[memberId]!; const st = memberStats(gs, memberId);
                return (
                  <div>
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Choose member">
                      {gs.recruited.map((id) => (
                        <button key={id} type="button" aria-pressed={memberId === id}
                          className={`btn btn-sm ${memberId === id ? "btn-primary" : ""}`}
                          onClick={() => setEquipMember(id)}>
                          {travelerById(id).name.split(" ")[0]}
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-sm text-[var(--dim)]">
                      {def.name} · {def.job} · ATK {st.atk} · DEF {st.def} · MAG {st.mag} · SPD {st.spd} · HP {st.maxHp}
                    </p>
                    {(["weapon", "armor", "accessory"] as const).map((slot) => {
                      const current = equipById(m[slot]);
                      const options = [...new Set(gs.equipmentOwned)]
                        .map((id) => equipById(id))
                        .filter((e) => e && e.slot === slot && (slot !== "weapon" || e.weaponType === def.weapon));
                      return (
                        <div key={slot} className="panel-soft mt-2 p-3">
                          <div className="font-bold capitalize">{slot}: <span className="text-[#ffd97a]">{current ? current.name : "— none —"}</span>
                            {current && <span className="text-sm font-normal text-[var(--dim)]"> ({[current.atk && `ATK+${current.atk}`, current.def && `DEF+${current.def}`, current.mag && `MAG+${current.mag}`, current.spd && `SPD+${current.spd}`, current.hp && `HP+${current.hp}`].filter(Boolean).join(" ")})</span>}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {options.map((e) => e && (
                              <button key={e.id} type="button" aria-pressed={m[slot] === e.id}
                                className={`btn btn-sm ${m[slot] === e.id ? "btn-primary" : ""}`}
                                title={e.desc}
                                onClick={() => equipItem(memberId, e.id, slot)}>
                                {e.icon} {e.name}
                              </button>
                            ))}
                            {current && (
                              <button type="button" className="btn btn-sm btn-ghost" onClick={() => equipItem(memberId, null, slot)}>Unequip</button>
                            )}
                            {options.length === 0 && <span className="text-sm text-[var(--dim)]">Nothing owned for this slot yet — check Bram's shop.</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {menuTab === "quests" && (
                <div className="space-y-2">
                  <div className="panel-soft p-4">
                    <div className="text-xs font-extrabold uppercase tracking-widest text-[#ffd97a]">Main Quest</div>
                    <h3 className="font-display mt-1 text-xl font-bold">{quest.title}</h3>
                    <p className="mt-1">{quest.objective}</p>
                    <div className="mt-3 space-y-1 text-sm">
                      {QUEST_STAGES.slice(0, 4).map((q, i) => (
                        <div key={q.title} className={i < gs.questStage ? "text-[var(--dim)] line-through" : i === gs.questStage ? "font-bold text-[#ffd97a]" : "text-[var(--dim)]"}>
                          {i < gs.questStage ? "✓" : i === gs.questStage ? "➤" : "○"} {q.title}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="panel-soft p-4">
                    <div className="text-xs font-extrabold uppercase tracking-widest text-[#a8e6a0]">Side Quests</div>
                    <p className="mt-2">{gs.petalQuestDone ? "✓" : "○"} <strong>Moonpetals for June</strong> — {gs.petalQuestDone ? "complete. The elixir is yours." : `collect 3 moonpetals in the Whisperwood (${gs.petals}/3 carried) and bring them to Herbalist June in Emberfall.`}</p>
                    <p className="mt-1">{gs.alphaDefeated ? "✓" : "○"} <strong>The Mad Alpha</strong> — {gs.alphaDefeated ? "the alpha wolf was driven off; the wood is calm." : "confront the Alpha Thornwolf in the northern Whisperwood clearing."}</p>
                    <p className="mt-1">○ <strong>Eight Roads</strong> — recruited {gs.recruited.length}/8 travelers.</p>
                  </div>
                </div>
              )}

              {menuTab === "save" && (
                <div>
                  <div className="mb-3 flex gap-2" role="group" aria-label="Save or load">
                    <button type="button" aria-pressed={saveMode === "save"} className={`btn btn-sm ${saveMode === "save" ? "btn-primary" : ""}`} onClick={() => setSaveMode("save")}>Save</button>
                    <button type="button" aria-pressed={saveMode === "load"} className={`btn btn-sm ${saveMode === "load" ? "btn-primary" : ""}`} onClick={() => setSaveMode("load")}>Load</button>
                  </div>
                  {renderSaves(saveMode)}
                </div>
              )}

              {menuTab === "settings" && (
                <div>
                  {renderSettings()}
                  <div className="gold-rule my-4" />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn" onClick={() => setOverlay("help")}>How to Play</button>
                    <button type="button" className="btn btn-danger" onClick={() => { autosaveLocal(); setOverlay(null); setScreen("title"); }}>
                      Save &amp; Return to Title
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============ SHOP ============ */}
      {overlay === "shop" && gs && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[rgba(8,10,28,0.62)] p-2 sm:p-4">
          <div className="panel anim-fade-up flex max-h-[94dvh] w-[min(96vw,52rem)] flex-col p-3 sm:p-5" role="dialog" aria-label="Bram's general store">
            <div className="flex flex-wrap items-center gap-2">
              <div className="mr-auto">
                <div className="font-display text-xl font-bold">Bram's General Store</div>
                <div className="text-sm text-[#ffd97a]">🪙 {gs.gold} gold</div>
              </div>
              <button type="button" aria-pressed={shopTab === "buy"} className={`btn btn-sm ${shopTab === "buy" ? "btn-primary" : ""}`} onClick={() => setShopTab("buy")}>Buy</button>
              <button type="button" aria-pressed={shopTab === "sell"} className={`btn btn-sm ${shopTab === "sell" ? "btn-primary" : ""}`} onClick={() => setShopTab("sell")}>Sell</button>
              <button type="button" className="btn btn-sm btn-ghost" aria-label="Leave shop" onClick={() => setOverlay(null)}>✕ Leave</button>
            </div>
            <div className="gold-rule my-3" />
            <div className="scroll-thin min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
              {shopTab === "buy" && SHOP_STOCK.map((id) => {
                const item = ITEMS.find((i) => i.id === id);
                const equip = equipById(id);
                const name = item?.name ?? equip?.name ?? id;
                const icon = item?.icon ?? equip?.icon ?? "•";
                const price = item?.price ?? equip?.price ?? 0;
                const desc = item?.desc ?? equip?.desc ?? "";
                const owned = item ? gs.inventory[id] ?? 0 : gs.equipmentOwned.filter((x) => x === id).length;
                return (
                  <div key={id} className="panel-soft flex items-center gap-3 p-2.5">
                    <span className="text-xl" aria-hidden="true">{icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold">{name} {owned > 0 && <span className="text-sm text-[#a8e6a0]">· owned ×{owned}</span>}</div>
                      <div className="truncate text-sm text-[var(--dim)]">{desc}
                        {equip && <> ({[equip.atk && `ATK+${equip.atk}`, equip.def && `DEF+${equip.def}`, equip.mag && `MAG+${equip.mag}`, equip.spd && `SPD+${equip.spd}`, equip.hp && `HP+${equip.hp}`].filter(Boolean).join(" ")})</>}
                      </div>
                    </div>
                    <button type="button" className="btn btn-sm" disabled={gs.gold < price}
                      aria-label={`Buy ${name} for ${price} gold`}
                      onClick={() => {
                        gs.gold -= price;
                        giveReward(gs, id);
                        audio.sfx("coin");
                        showToast(`Bought ${name}.`);
                        bump();
                      }}>
                      🪙 {price}
                    </button>
                  </div>
                );
              })}
              {shopTab === "sell" && (
                <>
                  {ITEMS.filter((i) => (gs.inventory[i.id] ?? 0) > 0).map((item) => (
                    <div key={item.id} className="panel-soft flex items-center gap-3 p-2.5">
                      <span className="text-xl" aria-hidden="true">{item.icon}</span>
                      <div className="flex-1 font-bold">{item.name} <span className="text-[#ffd97a]">×{gs.inventory[item.id]}</span></div>
                      <button type="button" className="btn btn-sm" aria-label={`Sell ${item.name}`}
                        onClick={() => {
                          gs.inventory[item.id] = (gs.inventory[item.id] ?? 0) - 1;
                          gs.gold += Math.floor(item.price / 2);
                          audio.sfx("coin"); bump();
                        }}>
                        Sell 🪙 {Math.floor(item.price / 2)}
                      </button>
                    </div>
                  ))}
                  {[...new Set(gs.equipmentOwned)].map((id) => {
                    const equip = equipById(id); if (!equip) return null;
                    const copies = gs.equipmentOwned.filter((x) => x === id).length;
                    const worn = gs.recruited.filter((rid) => [gs.members[rid]!.weapon, gs.members[rid]!.armor, gs.members[rid]!.accessory].includes(id)).length;
                    return (
                      <div key={id} className="panel-soft flex items-center gap-3 p-2.5">
                        <span className="text-xl" aria-hidden="true">{equip.icon}</span>
                        <div className="flex-1 font-bold">{equip.name} <span className="text-[#ffd97a]">×{copies}</span>
                          {worn > 0 && <span className="text-sm text-[var(--dim)]"> ({worn} equipped)</span>}</div>
                        <button type="button" className="btn btn-sm" disabled={copies <= worn} aria-label={`Sell ${equip.name}`}
                          onClick={() => {
                            const idx = gs.equipmentOwned.indexOf(id);
                            if (idx >= 0) gs.equipmentOwned.splice(idx, 1);
                            gs.gold += Math.floor(equip.price / 2);
                            audio.sfx("coin"); bump();
                          }}>
                          Sell 🪙 {Math.floor(equip.price / 2)}
                        </button>
                      </div>
                    );
                  })}
                  {ITEMS.every((i) => (gs.inventory[i.id] ?? 0) <= 0) && gs.equipmentOwned.length === 0 && (
                    <p className="text-[var(--dim)]">Nothing to sell.</p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============ INN ============ */}
      {overlay === "inn" && gs && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[rgba(8,10,28,0.62)] p-3">
          <div className="panel anim-fade-up w-[min(94vw,26rem)] p-5 text-center" role="dialog" aria-label="Lantern and Lark Inn">
            <div className="text-4xl" aria-hidden="true">🏮</div>
            <h3 className="font-display mt-1 text-2xl font-bold">The Lantern &amp; Lark</h3>
            <p className="mt-2 text-[15px]">Rosa's beds are soft and the soup is hot. Resting restores the whole party's HP and SP.</p>
            <p className="mt-1 font-bold text-[#ffd97a]">80 gold · You have {gs.gold}</p>
            <div className="mt-4 flex flex-col gap-2">
              <button type="button" className="btn btn-primary" disabled={gs.gold < 80}
                onClick={() => {
                  gs.gold -= 80;
                  healPartyFull(gs);
                  audio.sfx("heal");
                  showToast("The party rests well. HP and SP fully restored.");
                  autosaveLocal();
                  setOverlay(null); bump();
                }}>
                Rest for the night
              </button>
              <button type="button" className="btn" onClick={() => { setMenuTab("save"); setSaveMode("save"); setOverlay("menu"); }}>
                Record journey (Save)
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setOverlay(null)}>Leave</button>
            </div>
          </div>
        </div>
      )}

      {/* ============ HELP / SETTINGS / SAVES (title) ============ */}
      {(overlay === "help" || overlay === "settings" || overlay === "saves") && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[rgba(8,10,28,0.62)] p-3">
          <div className="panel anim-fade-up max-h-[92dvh] w-[min(94vw,34rem)] overflow-y-auto p-5" role="dialog"
            aria-label={overlay === "help" ? "How to play" : overlay === "settings" ? "Settings" : "Load game"}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold">
                {overlay === "help" ? "How to Play" : overlay === "settings" ? "Settings" : "Load Game"}
              </h3>
              <button type="button" className="btn btn-sm btn-ghost" aria-label="Close" onClick={() => setOverlay(null)}>✕</button>
            </div>
            {overlay === "help" && renderHelp()}
            {overlay === "settings" && renderSettings()}
            {overlay === "saves" && renderSaves(saveMode)}
          </div>
        </div>
      )}

      {/* ============ GAME OVER ============ */}
      {overlay === "gameover" && gs && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[rgba(20,6,10,0.72)] p-3">
          <div className="panel anim-fade-up w-[min(94vw,27rem)] p-6 text-center" role="dialog" aria-label="Game over">
            <div className="text-5xl" aria-hidden="true">🕯</div>
            <h3 className="font-display mt-2 text-3xl font-black tracking-wide text-[#ff9a8a]">The Lanterns Dim…</h3>
            <p className="mt-2">Your party has fallen, but Emberfall's lanterns still burn for you. Rosa's innkeeper dragged you home — for a modest fee.</p>
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" className="btn btn-primary"
                onClick={() => {
                  const fee = Math.floor(gs.gold * 0.1);
                  gs.gold -= fee;
                  healPartyFull(gs);
                  gs.mapId = "town";
                  posRef.current = { x: 7.5, y: 11.5 };
                  camRef.current = { x: 7.5, y: 10.5 };
                  trailRef.current = [];
                  battleRef.current = null;
                  cooldownRef.current = performance.now() + 4000;
                  setOverlay(null);
                  showToast(fee > 0 ? `You wake at the inn. Rosa charged ${fee} gold for the rescue.` : "You wake at the inn, patched up and penniless but alive.");
                  autosaveLocal(); bump();
                }}>
                Wake at the inn (−10% gold)
              </button>
              <button type="button" className="btn" onClick={() => { battleRef.current = null; setSaveMode("load"); setOverlay("saves"); }}>
                Load a saved journey
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => { battleRef.current = null; setOverlay(null); setScreen("title"); }}>
                Return to title
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============ ENDING ============ */}
      {overlay === "ending" && gs && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[rgba(8,10,28,0.66)] p-3">
          <div className="panel anim-fade-up w-[min(94vw,30rem)] p-6 text-center" role="dialog" aria-label="Chapter complete">
            <div className="text-5xl anim-floaty" aria-hidden="true">🔔</div>
            <h3 className="font-display title-shimmer mt-2 text-3xl font-black">The Bell Rings Clear</h3>
            <p className="mt-3 leading-relaxed">
              The Ashen Warden is ash once more, the Whisperwood whispers of gentler things,
              and Emberfall's lanterns burn a little brighter. Eight roads brought you here —
              where they lead next is your story to write.
            </p>
            <div className="panel-soft mx-auto mt-4 grid max-w-xs grid-cols-2 gap-2 p-3 text-sm">
              <div><div className="font-display text-xl font-bold text-[#ffd97a]">{gs.battlesWon}</div>battles won</div>
              <div><div className="font-display text-xl font-bold text-[#ffd97a]">{gs.recruited.length}/8</div>travelers</div>
              <div><div className="font-display text-xl font-bold text-[#ffd97a]">Lv {gs.members[gs.leaderId]?.level}</div>leader level</div>
              <div><div className="font-display text-xl font-bold text-[#ffd97a]">{Math.floor(gs.playSeconds / 60)}m</div>journey time</div>
            </div>
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" className="btn btn-primary" onClick={() => { setOverlay(null); showToast("Free roam: explore, duel townsfolk, and grow stronger."); }}>
                Continue exploring →
              </button>
              <button type="button" className="btn" onClick={() => { setMenuTab("save"); setSaveMode("save"); setOverlay("menu"); }}>
                Save your journey
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
