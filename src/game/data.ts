// Octopat — original HD-2D JRPG content. All names, places and story are original.

export type ElementType =
  | "sword" | "spear" | "dagger" | "bow" | "axe" | "staff"
  | "fire" | "ice" | "lightning" | "wind" | "light" | "dark";

export const ELEMENT_LABEL: Record<ElementType, string> = {
  sword: "Sword", spear: "Spear", dagger: "Dagger", bow: "Bow", axe: "Axe", staff: "Staff",
  fire: "Fire", ice: "Ice", lightning: "Lightning", wind: "Wind", light: "Light", dark: "Dark",
};
export const ELEMENT_ICON: Record<ElementType, string> = {
  sword: "⚔", spear: "🔱", dagger: "🗡", bow: "🏹", axe: "🪓", staff: "✦",
  fire: "🔥", ice: "❄", lightning: "⚡", wind: "🍃", light: "☀", dark: "🌙",
};

export interface Skill {
  id: string; name: string; mp: number; type: ElementType;
  kind: "damage" | "heal" | "revive" | "buff" | "debuff";
  power: number; hits: number;
  target: "one" | "all" | "ally" | "party" | "self";
  status?: "poison" | "burn" | "stun" | "atkUp" | "defUp" | "atkDown" | "defDown" | "spdUp";
  statusChance?: number;
  unlockLevel: number; desc: string;
}

export interface Palette { hair: string; skin: string; outfit: string; accent: string; cape: string; }
export interface Stats { hp: number; mp: number; atk: number; def: number; mag: number; spd: number; }

export interface TravelerDef {
  id: string; name: string; title: string; job: string;
  pathAction: string; pathDesc: string;
  weapon: ElementType; element: ElementType; home: string;
  quote: string; story: string;
  palette: Palette; hairStyle: number;
  base: Stats; growth: Stats; skills: Skill[];
}

const sk = (s: Skill): Skill => s;

export const TRAVELERS: TravelerDef[] = [
  {
    id: "kael", name: "Kael Thornblade", title: "The Oathbound Knight", job: "Knight",
    pathAction: "Challenge", pathDesc: "Duel townsfolk for honour and rewards.",
    weapon: "sword", element: "light", home: "Emberfall",
    quote: "A blade is only as honest as the hand that holds it.",
    story: "A former royal guard who left the capital after refusing an unjust order. Kael now walks the borderlands, shielding villages that the crown forgot — and searching for the commander who betrayed his company.",
    palette: { hair: "#3a2c22", skin: "#e8b58c", outfit: "#33507e", accent: "#e8b34b", cape: "#7e2f2f" },
    hairStyle: 0,
    base: { hp: 128, mp: 34, atk: 21, def: 18, mag: 11, spd: 13 },
    growth: { hp: 15, mp: 4, atk: 3, def: 3, mag: 1, spd: 1 },
    skills: [
      sk({ id: "kael1", name: "Radiant Slash", mp: 6, type: "light", kind: "damage", power: 1.5, hits: 1, target: "one", unlockLevel: 1, desc: "A sword strike wreathed in dawn-light." }),
      sk({ id: "kael2", name: "Shield Oath", mp: 8, type: "light", kind: "buff", power: 0, hits: 0, target: "party", status: "defUp", unlockLevel: 3, desc: "Raise the whole party's defence for 3 turns." }),
      sk({ id: "kael3", name: "Twin Fang", mp: 10, type: "sword", kind: "damage", power: 0.85, hits: 2, target: "one", unlockLevel: 5, desc: "Two swift sword strikes on one foe." }),
      sk({ id: "kael4", name: "Dawnfall", mp: 20, type: "light", kind: "damage", power: 1.7, hits: 1, target: "all", unlockLevel: 8, desc: "Call down spears of light on all foes." }),
    ],
  },
  {
    id: "mira", name: "Mira Solace", title: "The Lantern Cleric", job: "Cleric",
    pathAction: "Guide", pathDesc: "Guide townsfolk; they share gifts and lore.",
    weapon: "staff", element: "light", home: "Emberfall Chapel",
    quote: "Even the smallest lantern can argue with the dark.",
    story: "Mira tends the hilltop chapel of Emberfall, ringing its bell at dusk so travellers can find the road home. When the bell cracked on a windless night, she took it as an omen — and set out to learn what is coming.",
    palette: { hair: "#e8dcc0", skin: "#f2c9a4", outfit: "#e8e2d2", accent: "#c9a227", cape: "#5a7e5a" },
    hairStyle: 1,
    base: { hp: 102, mp: 58, atk: 12, def: 14, mag: 22, spd: 14 },
    growth: { hp: 11, mp: 7, atk: 1, def: 2, mag: 3, spd: 1 },
    skills: [
      sk({ id: "mira1", name: "Mend", mp: 7, type: "light", kind: "heal", power: 2.2, hits: 0, target: "ally", unlockLevel: 1, desc: "Restore a large amount of HP to one ally." }),
      sk({ id: "mira2", name: "Holy Ray", mp: 8, type: "light", kind: "damage", power: 1.55, hits: 1, target: "one", unlockLevel: 1, desc: "A beam of consecrated light." }),
      sk({ id: "mira3", name: "Choir of Dawn", mp: 16, type: "light", kind: "heal", power: 1.5, hits: 0, target: "party", unlockLevel: 5, desc: "Restore HP to the whole party." }),
      sk({ id: "mira4", name: "Second Bell", mp: 24, type: "light", kind: "revive", power: 0.5, hits: 0, target: "ally", unlockLevel: 8, desc: "Revive a fallen ally with half HP." }),
    ],
  },
  {
    id: "ren", name: "Ren Ashford", title: "The Smiling Shadow", job: "Thief",
    pathAction: "Steal", pathDesc: "Lift items and coin from townsfolk.",
    weapon: "dagger", element: "dark", home: "Port Sable",
    quote: "I only steal from people who can afford the lesson.",
    story: "Ren grew up picking pockets in the docks of Port Sable and graduated to picking the locks of corrupt tax-vaults. A bounty on his head — and a map tattooed on a dead man's arm — has led him inland to Emberfall.",
    palette: { hair: "#20242e", skin: "#d99e73", outfit: "#3d3a52", accent: "#b04a5a", cape: "#23202e" },
    hairStyle: 2,
    base: { hp: 108, mp: 40, atk: 20, def: 13, mag: 14, spd: 24 },
    growth: { hp: 12, mp: 5, atk: 3, def: 2, mag: 2, spd: 3 },
    skills: [
      sk({ id: "ren1", name: "Shadowbite", mp: 6, type: "dark", kind: "damage", power: 1.45, hits: 1, target: "one", status: "poison", statusChance: 0.45, unlockLevel: 1, desc: "Dark dagger strike; may poison." }),
      sk({ id: "ren2", name: "Pilfer", mp: 4, type: "dagger", kind: "damage", power: 1.0, hits: 1, target: "one", unlockLevel: 3, desc: "Strike and snatch gold from the foe." }),
      sk({ id: "ren3", name: "Thousand Cuts", mp: 12, type: "dagger", kind: "damage", power: 0.55, hits: 4, target: "one", unlockLevel: 5, desc: "Four rapid dagger strikes." }),
      sk({ id: "ren4", name: "Nightfall Waltz", mp: 20, type: "dark", kind: "damage", power: 1.6, hits: 1, target: "all", unlockLevel: 8, desc: "A whirling dance of shadow blades." }),
    ],
  },
  {
    id: "sera", name: "Sera Windmere", title: "The Falcon Huntress", job: "Hunter",
    pathAction: "Provoke", pathDesc: "Set your falcon on townsfolk to spar.",
    weapon: "bow", element: "wind", home: "Whisperwood",
    quote: "The forest whispers. Most people just talk over it.",
    story: "Sera patrols the Whisperwood with her falcon, Gale, guiding caravans and culling the beasts that stray too close to the road. Lately the beasts have been fleeing something deeper in the trees — and Sera means to see it.",
    palette: { hair: "#8a4a2a", skin: "#c98a5e", outfit: "#4a6b3a", accent: "#e0c084", cape: "#33502a" },
    hairStyle: 3,
    base: { hp: 112, mp: 42, atk: 21, def: 14, mag: 13, spd: 20 },
    growth: { hp: 12, mp: 5, atk: 3, def: 2, mag: 2, spd: 2 },
    skills: [
      sk({ id: "sera1", name: "Gale Arrow", mp: 6, type: "wind", kind: "damage", power: 1.5, hits: 1, target: "one", unlockLevel: 1, desc: "An arrow carried by a cutting wind." }),
      sk({ id: "sera2", name: "Arrow Rain", mp: 11, type: "bow", kind: "damage", power: 1.05, hits: 1, target: "all", unlockLevel: 3, desc: "Loose a volley over all foes." }),
      sk({ id: "sera3", name: "Pinning Shot", mp: 9, type: "bow", kind: "damage", power: 1.25, hits: 1, target: "one", status: "stun", statusChance: 0.5, unlockLevel: 5, desc: "A shot that may stun the target." }),
      sk({ id: "sera4", name: "Storm of Feathers", mp: 20, type: "wind", kind: "damage", power: 0.8, hits: 3, target: "one", unlockLevel: 8, desc: "Three wind-wrapped arrows in a blink." }),
    ],
  },
  {
    id: "odette", name: "Odette Vale", title: "The Storm Scholar", job: "Scholar",
    pathAction: "Scrutinize", pathDesc: "Uncover townsfolk secrets and weaknesses.",
    weapon: "staff", element: "fire", home: "The Glass Academy",
    quote: "Every mystery is just a fact wearing a costume.",
    story: "Expelled from the Glass Academy for proving her dean's life work wrong — in public, with diagrams — Odette now chases the strange weather gathering over the Sunken Shrine, notebook in hand and no patience for superstition.",
    palette: { hair: "#5a3a7e", skin: "#f0c8a8", outfit: "#4a3566", accent: "#7db4ff", cape: "#2e2145" },
    hairStyle: 4,
    base: { hp: 96, mp: 66, atk: 11, def: 12, mag: 25, spd: 15 },
    growth: { hp: 10, mp: 8, atk: 1, def: 2, mag: 4, spd: 1 },
    skills: [
      sk({ id: "odette1", name: "Ember Lance", mp: 7, type: "fire", kind: "damage", power: 1.6, hits: 1, target: "one", status: "burn", statusChance: 0.4, unlockLevel: 1, desc: "A spear of fire; may burn." }),
      sk({ id: "odette2", name: "Frost Shard", mp: 7, type: "ice", kind: "damage", power: 1.55, hits: 1, target: "one", unlockLevel: 1, desc: "A razor of living ice." }),
      sk({ id: "odette3", name: "Chain Lightning", mp: 14, type: "lightning", kind: "damage", power: 1.25, hits: 1, target: "all", unlockLevel: 5, desc: "Lightning that leaps between all foes." }),
      sk({ id: "odette4", name: "Meteor Thesis", mp: 26, type: "fire", kind: "damage", power: 2.1, hits: 1, target: "all", status: "burn", statusChance: 0.5, unlockLevel: 8, desc: "Her final argument, delivered from orbit." }),
    ],
  },
  {
    id: "felix", name: "Felix Marrow", title: "The Golden Merchant", job: "Merchant",
    pathAction: "Purchase", pathDesc: "Buy rare goods directly from townsfolk.",
    weapon: "spear", element: "wind", home: "The Gilded Road",
    quote: "Everything has a price. Friendship is just bulk discount.",
    story: "Felix turned a single handcart into a caravan empire, then lost it all to a partner's forgery. With one spear, one ledger and an unshakeable smile, he is rebuilding his fortune one honest deal at a time.",
    palette: { hair: "#c9973f", skin: "#e0aa7c", outfit: "#7e5a2a", accent: "#ffd97a", cape: "#5a3f1e" },
    hairStyle: 5,
    base: { hp: 118, mp: 44, atk: 19, def: 16, mag: 15, spd: 16 },
    growth: { hp: 13, mp: 5, atk: 3, def: 2, mag: 2, spd: 2 },
    skills: [
      sk({ id: "felix1", name: "Spear Thrust", mp: 5, type: "spear", kind: "damage", power: 1.5, hits: 1, target: "one", unlockLevel: 1, desc: "A merchant's honest, direct thrust." }),
      sk({ id: "felix2", name: "Coin Toss", mp: 0, type: "wind", kind: "damage", power: 1.8, hits: 1, target: "one", unlockLevel: 3, desc: "Spend 100 gold for heavy damage." }),
      sk({ id: "felix3", name: "Windfall", mp: 12, type: "wind", kind: "damage", power: 1.2, hits: 1, target: "all", unlockLevel: 5, desc: "A gale that scatters foes and loose change." }),
      sk({ id: "felix4", name: "Golden Lance", mp: 20, type: "spear", kind: "damage", power: 1.0, hits: 3, target: "one", unlockLevel: 8, desc: "Three gilded spear strikes." }),
    ],
  },
  {
    id: "lila", name: "Lila Nocturne", title: "The Moonlit Dancer", job: "Dancer",
    pathAction: "Allure", pathDesc: "Charm townsfolk into sharing gifts.",
    weapon: "dagger", element: "dark", home: "Velvet Row",
    quote: "Watch closely. The trick is that there is no trick.",
    story: "The star of Velvet Row's midnight theatre, Lila dances stories no one remembers writing. When a stranger in the front row wept at a dance she had never rehearsed, she followed him out of the city — and into the dark.",
    palette: { hair: "#2a2a3a", skin: "#f2c4a0", outfit: "#7e2f52", accent: "#f2b8d0", cape: "#4a1e33" },
    hairStyle: 6,
    base: { hp: 104, mp: 52, atk: 17, def: 13, mag: 19, spd: 22 },
    growth: { hp: 11, mp: 6, atk: 2, def: 2, mag: 3, spd: 3 },
    skills: [
      sk({ id: "lila1", name: "Moonpetal Fan", mp: 6, type: "wind", kind: "damage", power: 1.45, hits: 1, target: "one", unlockLevel: 1, desc: "A fan-dance that cuts like silk over steel." }),
      sk({ id: "lila2", name: "War Dance", mp: 9, type: "dark", kind: "buff", power: 0, hits: 0, target: "party", status: "atkUp", unlockLevel: 3, desc: "Raise the party's attack for 3 turns." }),
      sk({ id: "lila3", name: "Veil of Night", mp: 11, type: "dark", kind: "damage", power: 1.2, hits: 1, target: "all", status: "atkDown", statusChance: 0.6, unlockLevel: 5, desc: "Darkness that saps enemy attack." }),
      sk({ id: "lila4", name: "Finale: Eclipse", mp: 22, type: "dark", kind: "damage", power: 1.9, hits: 1, target: "all", unlockLevel: 8, desc: "The dance that ends the show — and the fight." }),
    ],
  },
  {
    id: "tomas", name: "Tomas Reed", title: "The Wandering Apothecary", job: "Apothecary",
    pathAction: "Inquire", pathDesc: "Ask after ailments; learn remedies and lore.",
    weapon: "axe", element: "ice", home: "The Reedmarsh",
    quote: "Every poison keeps its antidote close. Usually.",
    story: "Tomas carries a pack of herbs, a woodcutter's axe and a list of everyone he could not save. He walks village to village offering cures for coin or kindness, hunting the fever that took his sister before it takes anyone else.",
    palette: { hair: "#6b4a2f", skin: "#d9a06b", outfit: "#5a6b4a", accent: "#a8c686", cape: "#3f4d33" },
    hairStyle: 7,
    base: { hp: 122, mp: 46, atk: 19, def: 16, mag: 16, spd: 14 },
    growth: { hp: 14, mp: 5, atk: 3, def: 2, mag: 2, spd: 1 },
    skills: [
      sk({ id: "tomas1", name: "Frostbite Axe", mp: 6, type: "ice", kind: "damage", power: 1.5, hits: 1, target: "one", unlockLevel: 1, desc: "An axe swing trailing rime." }),
      sk({ id: "tomas2", name: "Herbal Poultice", mp: 8, type: "ice", kind: "heal", power: 1.9, hits: 0, target: "ally", unlockLevel: 1, desc: "A cool poultice that restores HP." }),
      sk({ id: "tomas3", name: "Venom Draught", mp: 10, type: "axe", kind: "damage", power: 1.2, hits: 1, target: "one", status: "poison", statusChance: 0.8, unlockLevel: 5, desc: "A poisoned axe-head; almost always poisons." }),
      sk({ id: "tomas4", name: "Panacea Mist", mp: 18, type: "ice", kind: "heal", power: 1.3, hits: 0, target: "party", unlockLevel: 8, desc: "A healing mist for the whole party." }),
    ],
  },
];

export const travelerById = (id: string): TravelerDef =>
  TRAVELERS.find((t) => t.id === id) ?? TRAVELERS[0]!;

// ---------- Items & equipment ----------
export interface ItemDef {
  id: string; name: string; icon: string; price: number; desc: string;
  kind: "heal" | "mp" | "revive" | "cure" | "bomb" | "flee" | "full";
  power: number;
}
export const ITEMS: ItemDef[] = [
  { id: "potion", name: "Healing Grape", icon: "🍇", price: 50, desc: "Restore 120 HP to one ally.", kind: "heal", power: 120 },
  { id: "hipotion", name: "Healing Bunch", icon: "🍇", price: 180, desc: "Restore 350 HP to one ally.", kind: "heal", power: 350 },
  { id: "plum", name: "Inspiriting Plum", icon: "🫐", price: 90, desc: "Restore 45 SP to one ally.", kind: "mp", power: 45 },
  { id: "leaf", name: "Olive of Life", icon: "🫒", price: 400, desc: "Revive a fallen ally with 150 HP.", kind: "revive", power: 150 },
  { id: "antidote", name: "Herb of Grace", icon: "🌿", price: 40, desc: "Cure poison and burn on one ally.", kind: "cure", power: 0 },
  { id: "bomb", name: "Fire Soulstone", icon: "🔥", price: 150, desc: "Deal 160 fire damage to all foes.", kind: "bomb", power: 160 },
  { id: "smoke", name: "Smoke Bomb", icon: "💨", price: 80, desc: "Escape from battle without fail.", kind: "flee", power: 0 },
  { id: "elixir", name: "Elixir", icon: "🧪", price: 900, desc: "Fully restore HP and SP of one ally.", kind: "full", power: 0 },
];
export const itemById = (id: string): ItemDef => ITEMS.find((i) => i.id === id) ?? ITEMS[0]!;

export interface EquipDef {
  id: string; name: string; icon: string; slot: "weapon" | "armor" | "accessory";
  weaponType?: ElementType; price: number; atk: number; def: number; mag: number; spd: number; hp: number;
  desc: string;
}
const eq = (e: Partial<EquipDef> & Pick<EquipDef, "id" | "name" | "slot" | "price" | "desc">): EquipDef => ({
  icon: e.slot === "weapon" ? "⚔" : e.slot === "armor" ? "🛡" : "💍",
  atk: 0, def: 0, mag: 0, spd: 0, hp: 0, ...e,
});
export const EQUIPMENT: EquipDef[] = [
  eq({ id: "w_sword1", name: "Iron Sword", slot: "weapon", weaponType: "sword", price: 300, atk: 14, desc: "A dependable knight's blade." }),
  eq({ id: "w_sword2", name: "Dawnforged Blade", slot: "weapon", weaponType: "sword", price: 1400, atk: 34, mag: 10, desc: "Forged at first light; hums near darkness." }),
  eq({ id: "w_spear1", name: "Ash Spear", slot: "weapon", weaponType: "spear", price: 300, atk: 15, desc: "Long reach, honest price." }),
  eq({ id: "w_spear2", name: "Gilded Partisan", slot: "weapon", weaponType: "spear", price: 1400, atk: 35, spd: 4, desc: "Felix swears it appreciates in value." }),
  eq({ id: "w_dagger1", name: "Stiletto", slot: "weapon", weaponType: "dagger", price: 280, atk: 13, spd: 5, desc: "Thin, quick, and very quiet." }),
  eq({ id: "w_dagger2", name: "Moonfang", slot: "weapon", weaponType: "dagger", price: 1350, atk: 31, spd: 8, desc: "Its edge never quite catches the light." }),
  eq({ id: "w_bow1", name: "Yew Longbow", slot: "weapon", weaponType: "bow", price: 300, atk: 15, desc: "Cut from a single Whisperwood yew." }),
  eq({ id: "w_bow2", name: "Falconwing Bow", slot: "weapon", weaponType: "bow", price: 1400, atk: 34, spd: 5, desc: "Sera's falcon approves of this one." }),
  eq({ id: "w_axe1", name: "Woodcutter's Axe", slot: "weapon", weaponType: "axe", price: 300, atk: 16, desc: "Fells trees and arguments alike." }),
  eq({ id: "w_axe2", name: "Rimecleaver", slot: "weapon", weaponType: "axe", price: 1400, atk: 36, def: 4, desc: "Cold to the touch, even in summer." }),
  eq({ id: "w_staff1", name: "Oak Staff", slot: "weapon", weaponType: "staff", price: 280, atk: 6, mag: 15, desc: "Channels magic like a riverbed." }),
  eq({ id: "w_staff2", name: "Stormglass Rod", slot: "weapon", weaponType: "staff", price: 1400, atk: 10, mag: 36, desc: "Lightning sleeps inside the glass." }),
  eq({ id: "a_cloth", name: "Traveler's Garb", slot: "armor", price: 250, def: 10, hp: 20, desc: "Sturdy cloth for long roads." }),
  eq({ id: "a_leather", name: "Hunter's Leathers", slot: "armor", price: 650, def: 18, spd: 3, hp: 35, desc: "Supple, quiet, and warm." }),
  eq({ id: "a_plate", name: "Emberfall Plate", slot: "armor", price: 1500, def: 30, hp: 60, desc: "Smith-forged plate with a lantern crest." }),
  eq({ id: "a_robe", name: "Scholar's Robe", slot: "armor", price: 900, def: 16, mag: 12, hp: 30, desc: "Pockets for days. And one for emergencies." }),
  eq({ id: "x_boots", name: "Windstep Boots", slot: "accessory", price: 500, spd: 10, desc: "You feel lighter just holding them." }),
  eq({ id: "x_amulet", name: "Lantern Amulet", slot: "accessory", price: 700, mag: 10, hp: 40, desc: "A tiny flame that never goes out." }),
  eq({ id: "x_ring", name: "Ring of Vigour", slot: "accessory", price: 700, atk: 8, hp: 50, desc: "Warm as a held hand." }),
  eq({ id: "x_charm", name: "Ward Charm", slot: "accessory", price: 600, def: 10, hp: 40, desc: "Carved with a very old, very rude word for evil." }),
];
export const equipById = (id: string | null): EquipDef | null =>
  id ? EQUIPMENT.find((e) => e.id === id) ?? null : null;

export const SHOP_STOCK: string[] = [
  "potion", "hipotion", "plum", "leaf", "antidote", "bomb", "smoke",
  "w_sword1", "w_spear1", "w_dagger1", "w_bow1", "w_axe1", "w_staff1",
  "a_cloth", "a_leather", "a_robe", "x_boots", "x_amulet", "x_ring", "x_charm",
  "w_sword2", "w_spear2", "w_dagger2", "w_bow2", "w_axe2", "w_staff2", "a_plate", "elixir",
];

// ---------- Enemies ----------
export interface EnemyDef {
  id: string; name: string; kind: string;
  hp: number; atk: number; def: number; mag: number; spd: number;
  exp: number; gold: number; shield: number;
  weak: ElementType[]; element: ElementType;
  palette: Palette; loot?: string; lootChance: number;
  skillName: string; boss?: boolean;
}
const ep = (hair: string, outfit: string, accent: string): Palette =>
  ({ hair, skin: "#d9c8a8", outfit, accent, cape: outfit });

export const ENEMIES: Record<string, EnemyDef> = {
  mossling: { id: "mossling", name: "Mossling", kind: "slime", hp: 68, atk: 15, def: 8, mag: 10, spd: 9, exp: 22, gold: 26, shield: 2, weak: ["sword", "fire", "bow"], element: "wind", palette: ep("#4a7e3a", "#5f9e4a", "#c8e6a0"), loot: "potion", lootChance: 0.3, skillName: "Spore Puff" },
  emberfox: { id: "emberfox", name: "Emberfox", kind: "fox", hp: 84, atk: 19, def: 10, mag: 16, spd: 19, exp: 34, gold: 42, shield: 3, weak: ["ice", "spear", "dagger"], element: "fire", palette: ep("#c9552a", "#e07a3a", "#ffd9a0"), loot: "bomb", lootChance: 0.25, skillName: "Cinder Bite" },
  cavebat: { id: "cavebat", name: "Gloom Bat", kind: "bat", hp: 56, atk: 16, def: 7, mag: 12, spd: 23, exp: 26, gold: 30, shield: 2, weak: ["bow", "lightning", "wind"], element: "dark", palette: ep("#3a3452", "#4a4470", "#b04a5a"), loot: "plum", lootChance: 0.25, skillName: "Screech" },
  wolf: { id: "wolf", name: "Thornwolf", kind: "wolf", hp: 110, atk: 22, def: 12, mag: 8, spd: 18, exp: 44, gold: 38, shield: 3, weak: ["fire", "axe", "light"], element: "wind", palette: ep("#5a5a66", "#6e6e7c", "#d9d9e2"), loot: "potion", lootChance: 0.35, skillName: "Savage Rend" },
  skeleton: { id: "skeleton", name: "Shrine Skeleton", kind: "skeleton", hp: 124, atk: 24, def: 14, mag: 14, spd: 12, exp: 58, gold: 66, shield: 4, weak: ["staff", "light", "axe"], element: "dark", palette: ep("#d9d2bc", "#8a8272", "#3a3452"), loot: "leaf", lootChance: 0.2, skillName: "Grave Chill" },
  cultist: { id: "cultist", name: "Ash Cultist", kind: "cultist", hp: 118, atk: 18, def: 12, mag: 26, spd: 15, exp: 66, gold: 88, shield: 4, weak: ["sword", "light", "dagger"], element: "fire", palette: ep("#4a2a2a", "#652723", "#e8b34b"), loot: "plum", lootChance: 0.4, skillName: "Ashen Hex" },
  golem: { id: "golem", name: "Rune Golem", kind: "golem", hp: 210, atk: 27, def: 22, mag: 18, spd: 7, exp: 92, gold: 120, shield: 6, weak: ["lightning", "ice", "staff"], element: "lightning", palette: ep("#6e7c8a", "#55626e", "#7db4ff"), loot: "hipotion", lootChance: 0.45, skillName: "Seismic Slam" },
  alphawolf: { id: "alphawolf", name: "Alpha Thornwolf", kind: "wolf", hp: 340, atk: 30, def: 16, mag: 12, spd: 21, exp: 220, gold: 260, shield: 5, weak: ["fire", "light", "bow"], element: "wind", palette: ep("#3a3a44", "#4c4c58", "#e0655a"), loot: "x_boots", lootChance: 1, skillName: "Moonfang Howl", boss: true },
  warden: { id: "warden", name: "The Ashen Warden", kind: "warden", hp: 780, atk: 34, def: 20, mag: 30, spd: 16, exp: 900, gold: 1500, shield: 8, weak: ["light", "ice", "sword", "staff"], element: "dark", palette: ep("#2a2a33", "#3d3d4a", "#e0655a"), loot: "elixir", lootChance: 1, skillName: "Pyre of Ages", boss: true },
};

// ---------- Maps ----------
export interface NpcDef {
  id: string; name: string; x: number; y: number; palette: Palette; hairStyle: number;
  lines: string[]; role?: "elder" | "shop" | "inn" | "quest" | "hermit" | "traveler";
  travelerId?: string;
  pathItem?: string; pathGold?: number; pathText?: string; duelEnemy?: string;
}
export interface Portal { x: number; y: number; toMap: string; toX: number; toY: number; label: string; }
export interface Chest { id: string; x: number; y: number; item?: string; equip?: string; gold?: number; }
export interface MapDef {
  id: string; name: string; subtitle: string; ambient: "town" | "forest" | "shrine";
  w: number; h: number; tiles: string[][];
  npcs: NpcDef[]; portals: Portal[]; chests: Chest[];
  encounterRate: number; enemyPool: string[];
  signs: { x: number; y: number; text: string }[];
  petals: { id: string; x: number; y: number }[];
  boss?: { x: number; y: number };
  alpha?: { x: number; y: number };
}

function grid(w: number, h: number, fill: string): string[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => fill));
}
function rect(g: string[][], x: number, y: number, w: number, h: number, ch: string) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    if (g[j] && g[j]![i] !== undefined) g[j]![i] = ch;
  }
}
function building(g: string[][], x: number, y: number, w: number, h: number, doorX: number) {
  rect(g, x, y, w, Math.max(2, h - 2), "R");
  rect(g, x, y + Math.max(2, h - 2), w, 2, "#");
  g[y + h - 1]![doorX] = "D";
}
function scatter(g: string[][], ch: string, count: number, seed: number, avoid: string[]) {
  let s = seed;
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  let placed = 0; let guard = 0;
  while (placed < count && guard++ < count * 40) {
    const x = 1 + Math.floor(rnd() * (g[0]!.length - 2));
    const y = 1 + Math.floor(rnd() * (g.length - 2));
    const cur = g[y]![x]!;
    if (!avoid.includes(cur)) { g[y]![x] = ch; placed++; }
  }
}
function border(g: string[][], ch: string) {
  const h = g.length, w = g[0]!.length;
  for (let x = 0; x < w; x++) { g[0]![x] = ch; g[h - 1]![x] = ch; }
  for (let y = 0; y < h; y++) { g[y]![0] = ch; g[y]![w - 1] = ch; }
}

const npcPal = (hair: string, outfit: string, accent: string): Palette =>
  ({ hair, skin: "#e8b58c", outfit, accent, cape: outfit });

function buildTown(): MapDef {
  const w = 42, h = 30;
  const g = grid(w, h, ".");
  border(g, "T");
  rect(g, 19, 1, 4, h - 2, ",");            // main road N-S
  rect(g, 2, 14, w - 4, 3, ",");            // east-west road
  rect(g, 16, 12, 10, 7, "o");              // plaza
  rect(g, 20, 14, 2, 3, "~");               // fountain
  building(g, 4, 3, 8, 6, 7);               // inn NW
  building(g, 29, 3, 9, 6, 33);             // shop NE
  building(g, 4, 20, 8, 6, 7);              // elder house SW
  building(g, 30, 20, 8, 6, 33);            // house SE
  building(g, 12, 4, 5, 5, 14);
  building(g, 25, 21, 4, 5, 26);
  rect(g, 34, 11, 5, 3, "~");               // pond
  scatter(g, "T", 46, 12345, [",", "o", "R", "#", "D", "~"]);
  scatter(g, "f", 60, 777, [",", "o", "R", "#", "D", "~", "T"]);
  scatter(g, "x", 14, 999, [",", "o", "R", "#", "D", "~", "T", "f"]);
  rect(g, 19, 0, 4, 2, ",");                // north gate
  g[0]![20] = ","; g[0]![21] = ",";
  const npcs: NpcDef[] = [
    { id: "elder", name: "Elder Maren", x: 13, y: 13, palette: npcPal("#d9d9d9", "#5a4a7e", "#e8b34b"), hairStyle: 1, role: "elder",
      lines: ["Ah, a traveller with purpose in their step. Emberfall has need of you.",
        "The old Sunken Shrine beyond the Whisperwood has begun to breathe ash. Beasts flee the trees, and our chapel bell cracked on a windless night.",
        "Gather companions here in town, then take the north road through the Whisperwood. Whatever wakes in that shrine — put it back to sleep."],
      pathText: "Maren's eyes twinkle. \"You remind me of myself at your age. Take this — and come back alive.\"", pathItem: "hipotion" },
    { id: "innkeep", name: "Innkeeper Rosa", x: 7, y: 10, palette: npcPal("#7e3a2a", "#a85a3a", "#f2d9a0"), hairStyle: 1, role: "inn",
      lines: ["Welcome to the Lantern & Lark, love! Beds are soft, soup is hot, and nobody asks questions."],
      pathText: "Rosa slips you a plum from the kitchen. \"For the road, sweetheart.\"", pathItem: "plum" },
    { id: "shopkeep", name: "Shopkeeper Bram", x: 33, y: 10, palette: npcPal("#4a3a2a", "#3a5a6b", "#e8b34b"), hairStyle: 0, role: "shop",
      lines: ["Finest goods on the border road! Weapons, armour, grapes of unusual potency — take a look."],
      pathText: "Bram winks. \"Between us? The Dawnforged Blade is worth every coin.\"", pathGold: 60 },
    { id: "child", name: "Pip", x: 24, y: 16, palette: npcPal("#c9552a", "#4a7e5a", "#ffd97a"), hairStyle: 2,
      lines: ["I saw a fox with fire on its tail in the Whisperwood! Mum says I imagined it. I did NOT.",
        "If you beat up the big wolf, I'll give you my whole marble collection. Deal?"],
      pathText: "Pip empties a pocket of marbles and one very shiny coin.", pathGold: 45 },
    { id: "guard", name: "Guard Fenwick", x: 20, y: 4, palette: npcPal("#2a2a2a", "#55626e", "#c9a227"), hairStyle: 0,
      lines: ["North road leads to the Whisperwood, then the Sunken Shrine. Watch the tall grass — things nest in it.",
        "Break an enemy's shield by striking its weaknesses, then unload with Boost while it's down. That's the border way."],
      pathText: "Fenwick nods slowly. \"You've got the look. Fine — a spar, then.\"", duelEnemy: "wolf" },
    { id: "herbalist", name: "Herbalist June", x: 10, y: 17, palette: npcPal("#3a5a3a", "#6b8a5a", "#f2e6b8"), hairStyle: 3, role: "quest",
      lines: ["Moonpetals bloom in the Whisperwood, glowing faintly even by day. Bring me three and I'll brew you something wonderful.",
        "They grow near the old stones, west and east of the path. Mind the wolves."],
      pathText: "June presses a poultice into your hand. \"For the scratches you'll pretend don't hurt.\"", pathItem: "potion" },
    { id: "bard", name: "Wandering Bard Theo", x: 17, y: 18, palette: npcPal("#8a6b3a", "#7e2f52", "#ffd97a"), hairStyle: 5,
      lines: ["♪ Eight roads, eight hearts, one gathering storm… ♪",
        "I'm composing the ballad of whoever saves this town. No pressure. Rhyming 'Emberfall' is harder than you'd think."],
      pathText: "Theo strums a chord. \"That one's free. The next verse costs.\"", pathGold: 80 },
    { id: "smith", name: "Smith Anka", x: 28, y: 17, palette: npcPal("#1e1e24", "#6b3a2a", "#e07a3a"), hairStyle: 6,
      lines: ["Steel remembers every hand that held it. Treat your weapon well and it'll return the favour.",
        "The golems in the shrine? Lightning cracks their runes. Remember that."],
      pathText: "Anka tosses you a soulstone. \"Test batch. Don't stand close.\"", pathItem: "bomb" },
  ];
  return {
    id: "town", name: "Emberfall", subtitle: "The Lantern Town", ambient: "town", w, h, tiles: g,
    npcs,
    portals: [{ x: 20, y: 0, toMap: "forest", toX: 20, toY: 27, label: "Whisperwood" },
              { x: 21, y: 0, toMap: "forest", toX: 21, toY: 27, label: "Whisperwood" }],
    chests: [
      { id: "town1", x: 3, y: 12, gold: 220 },
      { id: "town2", x: 38, y: 18, item: "plum" },
      { id: "town3", x: 15, y: 26, equip: "x_charm" },
    ],
    encounterRate: 0, enemyPool: [],
    signs: [
      { x: 18, y: 6, text: "North: Whisperwood & the Sunken Shrine. South: Emberfall plaza. Mind the tall grass." },
      { x: 18, y: 13, text: "Emberfall — pop. 312, one (1) cracked bell, zero (0) patience for ash cults." },
    ],
    petals: [],
  };
}

function buildForest(): MapDef {
  const w = 42, h = 30;
  const g = grid(w, h, ".");
  border(g, "T");
  rect(g, 19, 0, 4, h, ",");
  rect(g, 6, 8, 30, 2, ",");
  rect(g, 6, 20, 30, 2, ",");
  rect(g, 6, 8, 2, 14, ",");
  rect(g, 34, 8, 2, 14, ",");
  rect(g, 10, 3, 6, 4, "g"); rect(g, 27, 4, 6, 4, "g");
  rect(g, 11, 23, 7, 4, "g"); rect(g, 26, 23, 7, 4, "g");
  rect(g, 12, 12, 5, 5, "g"); rect(g, 26, 12, 5, 5, "g");
  rect(g, 3, 14, 4, 3, "~");
  scatter(g, "T", 150, 4242, [",", "g", "~"]);
  scatter(g, "f", 40, 31337, [",", "g", "~", "T"]);
  scatter(g, "r", 18, 5150, [",", "g", "~", "T", "f"]);
  g[0]![20] = ","; g[0]![21] = ","; g[h - 1]![20] = ","; g[h - 1]![21] = ",";
  const npcs: NpcDef[] = [
    { id: "hermit", name: "Hermit Old Tam", x: 21, y: 15, palette: npcPal("#b8b0a0", "#5a5148", "#a8c686"), hairStyle: 7, role: "hermit",
      lines: ["Hm. Another hero. Sit. The trees say the shrine-warden stirs, and the alpha wolf runs mad with fear.",
        "Rest by my fire, child. The wood provides — mostly."],
      pathText: "Old Tam shares his stew and a story about a very rude golem.", pathItem: "hipotion" },
  ];
  return {
    id: "forest", name: "Whisperwood", subtitle: "Where the trees lean in", ambient: "forest", w, h, tiles: g,
    npcs,
    portals: [
      { x: 20, y: 29, toMap: "town", toX: 20, toY: 2, label: "Emberfall" },
      { x: 21, y: 29, toMap: "town", toX: 21, toY: 2, label: "Emberfall" },
      { x: 20, y: 0, toMap: "shrine", toX: 20, toY: 26, label: "Sunken Shrine" },
      { x: 21, y: 0, toMap: "shrine", toX: 21, toY: 26, label: "Sunken Shrine" },
    ],
    chests: [
      { id: "forest1", x: 4, y: 4, equip: "a_leather" },
      { id: "forest2", x: 37, y: 25, gold: 480 },
      { id: "forest3", x: 8, y: 26, item: "leaf" },
    ],
    encounterRate: 0.16, enemyPool: ["mossling", "emberfox", "wolf", "cavebat"],
    signs: [{ x: 18, y: 26, text: "Whisperwood. Tall grass hides beasts. North: Sunken Shrine. South: Emberfall." }],
    petals: [
      { id: "petal1", x: 7, y: 7 }, { id: "petal2", x: 35, y: 7 }, { id: "petal3", x: 7, y: 22 },
      { id: "petal4", x: 35, y: 22 }, { id: "petal5", x: 14, y: 11 },
    ],
    alpha: { x: 21, y: 5 },
  };
}

function buildShrine(): MapDef {
  const w = 42, h = 30;
  const g = grid(w, h, "S");
  border(g, "P");
  rect(g, 18, 0, 6, h, "o");
  rect(g, 4, 6, 34, 3, "o");
  rect(g, 4, 20, 34, 3, "o");
  for (const [x, y] of [[8, 4], [13, 4], [28, 4], [33, 4], [8, 12], [13, 12], [28, 12], [33, 12], [8, 24], [33, 24]] as const) {
    g[y]![x] = "P"; g[y + 1]![x] = "P";
  }
  rect(g, 18, 2, 6, 3, "L");       // altar crystals
  rect(g, 5, 14, 4, 4, "~");
  rect(g, 33, 14, 4, 4, "~");
  scatter(g, "r", 22, 60606, ["o", "P", "L", "~"]);
  scatter(g, "L", 12, 70707, ["o", "P", "~", "r"]);
  g[h - 1]![20] = "o"; g[h - 1]![21] = "o";
  return {
    id: "shrine", name: "Sunken Shrine", subtitle: "The ash breathes here", ambient: "shrine", w, h, tiles: g,
    npcs: [],
    portals: [
      { x: 20, y: 29, toMap: "forest", toX: 20, toY: 2, label: "Whisperwood" },
      { x: 21, y: 29, toMap: "forest", toX: 21, toY: 2, label: "Whisperwood" },
    ],
    chests: [
      { id: "shrine1", x: 4, y: 3, equip: "a_robe" },
      { id: "shrine2", x: 37, y: 3, gold: 900 },
      { id: "shrine3", x: 37, y: 26, item: "elixir" },
      { id: "shrine4", x: 4, y: 26, equip: "x_amulet" },
    ],
    encounterRate: 0.15, enemyPool: ["skeleton", "cultist", "golem", "cavebat"],
    signs: [{ x: 17, y: 25, text: "Here sleeps the Ashen Warden, bound by eight lanterns. Do not wake him. (Someone has scratched: 'too late.')" }],
    petals: [],
    boss: { x: 21, y: 6 },
  };
}

export const MAPS: Record<string, MapDef> = {
  town: buildTown(), forest: buildForest(), shrine: buildShrine(),
};

export const SOLID = new Set(["T", "#", "R", "~", "r", "P", "x", "L"]);

export const QUEST_STAGES = [
  { title: "The Cracked Bell", objective: "Speak with Elder Maren in Emberfall plaza." },
  { title: "Through the Whisperwood", objective: "Take the north road through the Whisperwood to the Sunken Shrine. Recruit companions in town first!" },
  { title: "The Ashen Warden", objective: "Confront the Ashen Warden at the shrine altar." },
  { title: "Homecoming", objective: "Return to Elder Maren in Emberfall." },
  { title: "Eight Roads", objective: "Emberfall is safe. The road is yours — explore, duel, and grow stronger." },
];

export const TRAVELER_SPOTS: Record<string, { x: number; y: number; line: string }> = {
  kael: { x: 16, y: 15, line: "You walk like someone carrying a purpose. Let me carry half of it — my sword is yours." },
  mira: { x: 25, y: 13, line: "The bell cracked, and the road called. I think we are meant to walk it together." },
  ren: { x: 27, y: 19, line: "Nice coin purse. Relax — if I wanted it, we'd not be talking. Fancy some company instead?" },
  sera: { x: 21, y: 8, line: "Gale spotted you from the gate. The wood is restless; you'll want a huntress at your back." },
  odette: { x: 11, y: 13, line: "Ash fall, cracked bells, fleeing beasts — a pattern! Let me join and take notes. Closely." },
  felix: { x: 30, y: 14, line: "A venture into the shrine? Risky, uninsured, potentially legendary. I'm in." },
  lila: { x: 14, y: 19, line: "Every great story needs a dancer, darling. Shall we give the darkness a show?" },
  tomas: { x: 24, y: 21, line: "Where there's trouble, there's someone bleeding. I'd rather be there before it happens." },
};
