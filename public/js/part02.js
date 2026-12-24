(function () {
"use strict";
if (window.__LH_VIEW !== "3d") return;

/* Indice sezioni: costanti/dati mondo · salvataggio+slot+checksum · indici celle · audio/ambiente ·
   quest/pet/obiettivi/capitoli · piazzamento/costruzione · target e interazioni · renderer software 3D ·
   HUD/pannelli (zaino, quest, stile) · mercato · input · loop principale e avvio init(). */
/* Little Haven 3D — prima persona (e terza persona). Singolo file JS.
   Condivide il salvataggio "little-haven-save-v2" con la versione 2D: stessi giardini,
   stessi pet, stesse forme e cosmetici. */
const SAVE_KEY = "little-haven-save-v2";
const BACKUP_KEY = "little-haven-save-v2-backup";
const TEMP_KEY = "little-haven-save-v2-temp";
const SAVE_SCHEMA_VERSION = 2;
const SAVE_MIGRATIONS = {
  1: (raw) => {
    const migrated = { ...raw };
    migrated.schemaVersion = 2;
    migrated.resources = migrated.resources && typeof migrated.resources === "object" ? migrated.resources : {};
    if (typeof migrated.petals === "number") migrated.resources.petals = migrated.petals;
    return migrated;
  }
};
function migrateSaveData(raw) {
  if (!raw || typeof raw !== "object") return raw;
  let migrated = { ...raw };
  let current = Number.isFinite(migrated.schemaVersion) ? migrated.schemaVersion : (migrated.version === 2 ? 2 : 1);
  while (current < SAVE_SCHEMA_VERSION && SAVE_MIGRATIONS[current]) {
    migrated = SAVE_MIGRATIONS[current](migrated);
    current = Number.isFinite(migrated.schemaVersion) ? migrated.schemaVersion : current + 1;
  }
  migrated.schemaVersion = SAVE_SCHEMA_VERSION;
  return migrated;
}
// 3 slot di salvataggio: lo slot attivo viene specchiato sulla chiave canonica (condivisa con la 2D)
const SLOT_PREFIX = "little-haven-save-v2-slot";
const SLOTS_META_KEY = "little-haven-slots-meta";
function slotKey(n) { return SLOT_PREFIX + n; }
let activeSlot = 1;
function readSlotsMeta() {
  const m = tryParse(storage.get(SLOTS_META_KEY));
  if (m && [1, 2, 3].includes(m.active)) { activeSlot = m.active; return m; }
  return null;
}
function writeSlotsMeta() {
  try { storage.set(SLOTS_META_KEY, JSON.stringify({ active: activeSlot, updatedAt: Date.now() })); } catch (e) { /* */ }
}
const GRID_W = 48, GRID_H = 36, TS = 2; // casella = 2 unità mondo (mappa espansa)
const PLANT_GROWTH_MS = 120000, WATERING_BONUS_MS = 45000, DAY_SECONDS = 180, AUTOSAVE_SECONDS = 45; // bonus annaffiatura 45s (bilanciamento §5)
const UI_TOAST_MS = 2500, UI_NOTICE_MS = 5000, SAVE_COOLDOWN_MS = 2500, BACKUP_ROTATE_MS = 60000;
const FOG_NORMAL = { start: 30, end: 72 }, FOG_MIST = { start: 14, end: 38 };
const STR = {
  saveSuccess: "Salvataggio completato",
  saveFailed: "Salvataggio non riuscito",
  exportSave: "Esporta salvataggio",
  reload: "Ricarica",
  loading: "Little Haven · Caricamento del rifugio…"
};
const FLOWER_NAMES = { daisy: "Margherita", bluebell: "Campanula blu", rose: "Rosa", common: "Fiore comune", lily: "Giglio", sunflower: "Girasole", tulip: "Tulipano", orchid: "Orchidea", lotus: "Loto", wheat: "Grano", carrot: "Carota", pumpkin: "Zucca" };
const FLOWER_COLORS = { daisy: "#fff1a8", bluebell: "#b5c8ff", rose: "#ffaaa6", common: "#f3c7c0", lily: "#f2a8e8", sunflower: "#f7d654", tulip: "#ff8a6a", orchid: "#d9a0e8", lotus: "#f4a7c3", wheat: "#e8c35a", carrot: "#ff8a4a", pumpkin: "#ff9a3a" };
const WILD_FLOWERS = [
  { id: "daisy", x: 8, y: 10, desc: "Bianca e solare, cresce vicino alle aiuole." },
  { id: "bluebell", x: 21, y: 18, desc: "Campanelle blu che suonano piano col vento." },
  { id: "rose", x: 14, y: 22, desc: "Rosa gentile, profuma di mattina." },
  { id: "lily", x: 29, y: 12, desc: "Elegante giglio bianco, brilla al tramonto." },
  { id: "sunflower", x: 39, y: 20, desc: "Girasole che segue il sole tutto il giorno." },
  { id: "tulip", x: 12, y: 28, desc: "Tulipano vivace, annuncia la primavera." },
  { id: "orchid", x: 41, y: 24, desc: "Orchidea rara, profumo delicato e misterioso." }
];
const SEED_TYPES = [
  { id: "common", label: "Semina comune" }, { id: "daisy", label: "Margherita" },
  { id: "bluebell", label: "Campanula blu" }, { id: "rose", label: "Rosa" },
  { id: "lily", label: "Giglio" }, { id: "sunflower", label: "Girasole" },
  { id: "tulip", label: "Tulipano" }, { id: "orchid", label: "Orchidea" }, { id: "lotus", label: "Loto" },
  { id: "wheat", label: "Grano 🌾" }, { id: "carrot", label: "Carota 🥕" }, { id: "pumpkin", label: "Zucca 🎃" }
];
const CROP_TYPES = ["wheat", "carrot", "pumpkin"];
const DECO_DEFS = {
  bench: { label: "Panchina", size: { x: 1, y: 1 }, color: "#b9865d", recipe: { wood: 10 } },
  lantern: { label: "Lanterna", size: { x: 1, y: 1 }, color: "#efd29b", recipe: { wood: 6, fireflies: 5 } },
  fountain: { label: "Fontana", size: { x: 2, y: 1 }, color: "#85bcc1", recipe: { stone: 15, wood: 5 } },
  arch: { label: "Arco fiorito", size: { x: 1, y: 1 }, color: "#d9a0a8", recipe: { wood: 8, petals: 15 } },
  planter: { label: "Fioriera", size: { x: 1, y: 1 }, color: "#a97c50", recipe: { wood: 8, stone: 4 } },
  fence: { label: "Recinzione", size: { x: 1, y: 1 }, color: "#8a6240", recipe: { wood: 4 } },
  well: { label: "Pozzo", size: { x: 1, y: 1 }, color: "#7a7a7a", recipe: { stone: 15, wood: 5 } },
  gazebo: { label: "Gazebo", size: { x: 2, y: 2 }, color: "#c9b896", recipe: { wood: 20, petals: 10, stone: 10 } },
  swing: { label: "Altalena", size: { x: 1, y: 1 }, color: "#b9865d", recipe: { wood: 12, stone: 4 } },
  birdhouse: { label: "Casetta uccelli", size: { x: 1, y: 1 }, color: "#d9a06a", recipe: { wood: 6, petals: 5 } },
  lampost: { label: "Lampione", size: { x: 1, y: 1 }, color: "#9a8a7a", recipe: { wood: 4, fireflies: 3, stone: 2 } },
  bed: { label: "Letto", size: { x: 1, y: 2 }, color: "#c97a72", recipe: { wood: 12, petals: 4 } },
  mirror: { label: "Specchio", size: { x: 1, y: 1 }, color: "#bcd8e2", recipe: { wood: 6, copper: 2 } },
  bookshelf: { label: "Libreria", size: { x: 1, y: 1 }, color: "#8a6240", recipe: { wood: 10 } },
  wardrobe: { label: "Armadio", size: { x: 1, y: 1 }, color: "#a97c50", recipe: { wood: 14 } },
  table: { label: "Tavolo", size: { x: 1, y: 1 }, color: "#b9865d", recipe: { wood: 8 } },
  rug: { label: "Tappeto", size: { x: 2, y: 2 }, color: "#b35a5e", recipe: { petals: 6 } },
  fireplace: { label: "Camino", size: { x: 1, y: 1 }, color: "#9a8a7a", recipe: { stone: 10, wood: 4 } },
  oven: { label: "Forno", size: { x: 1, y: 1 }, color: "#8f8f8f", recipe: { stone: 10, iron: 2 } },
  vase: { label: "Vaso", size: { x: 1, y: 1 }, color: "#c47a5a", recipe: { stone: 3 } },
  totem: { label: "Totem", size: { x: 1, y: 1 }, color: "#5a4030", recipe: { darkwood: 10, stone: 5 } },
  crystalDeco: { label: "Cristallo decorativo", size: { x: 1, y: 1 }, color: "#9adcf0", recipe: { crystal: 3, stone: 4 } }
};
// Blocchi da costruzione (stile Minecraft): si impilano per costruire la propria casa da zero.
// Le trasformazioni nello zaino convertono le risorse grezze: legno -> tronchi/assi, pietra -> pietra/mattoni.
const BLOCK_DEFS = {
  log: { label: "Tronco", icon: "🪵", recipe: { wood: 1 }, yield: 1 },
  plank: { label: "Assi di legno", icon: "🟫", recipe: { wood: 1 }, yield: 4 },
  stone: { label: "Pietra", icon: "🪨", recipe: { stone: 1 }, yield: 1 },
  brick: { label: "Mattoni di pietra", icon: "🧱", recipe: { stone: 2 }, yield: 1 },
  darkplank: { label: "Assi scure", icon: "🟫", recipe: { darkwood: 1 }, yield: 4 },
  paleplank: { label: "Assi pallide", icon: "⬜", recipe: { palewood: 1 }, yield: 4 },
  glass: { label: "Vetro", icon: "🟦", recipe: { crystal: 1 }, yield: 2 },
  window: { label: "Finestra con telaio", icon: "🪟", recipe: { wood: 1, crystal: 1 }, yield: 1 },
  door: { label: "Porta di legno", icon: "🚪", recipe: { wood: 2 }, yield: 1 },
  plankStairs: { label: "Scale di assi", icon: "🪜", recipe: { wood: 1 }, yield: 2 },
  darkStairs: { label: "Scale scure", icon: "🪜", recipe: { darkwood: 1 }, yield: 2 },
  paleStairs: { label: "Scale pallide", icon: "🪜", recipe: { palewood: 1 }, yield: 2 },
  stoneStairs: { label: "Scale di pietra", icon: "🪜", recipe: { stone: 1 }, yield: 2 },
  brickStairs: { label: "Scale di mattoni", icon: "🪜", recipe: { stone: 2 }, yield: 2 },
  plankSlab: { label: "Mezzo blocco di assi", icon: "▭", recipe: { wood: 1 }, yield: 4 },
  darkSlab: { label: "Mezzo blocco scuro", icon: "▭", recipe: { darkwood: 1 }, yield: 4 },
  paleSlab: { label: "Mezzo blocco pallido", icon: "▭", recipe: { palewood: 1 }, yield: 4 },
  stoneSlab: { label: "Mezzo blocco di pietra", icon: "▭", recipe: { stone: 1 }, yield: 2 },
  plankRoof: { label: "Tetto di assi", icon: "🏠", recipe: { wood: 2 }, yield: 1 },
  darkRoof: { label: "Tetto scuro", icon: "🏠", recipe: { darkwood: 2 }, yield: 1 },
  paleRoof: { label: "Tetto pallido", icon: "🏠", recipe: { palewood: 2 }, yield: 1 },
  brickRoof: { label: "Tetto di mattoni", icon: "🏠", recipe: { stone: 3 }, yield: 1 },
  stoneRoof: { label: "Tetto di pietra", icon: "🏠", recipe: { stone: 2 }, yield: 1 },
  chimney: { label: "Camino", icon: "🏭", recipe: { stone: 2 }, yield: 1 },
  grassBlock: { label: "Blocco d'erba", icon: "🟩", recipe: { wood: 1, petals: 1 }, yield: 1 },
  flowerBlock: { label: "Blocco fiorito", icon: "🌸", recipe: { petals: 3 }, yield: 1 },
  crystalBlock: { label: "Blocco di cristallo", icon: "💎", recipe: { crystal: 2 }, yield: 1 }
};
const BLOCK_H = 1.7; // altezza in unità mondo di un blocco impilato
const DECO_ICONS = { bench: "🪑", lantern: "🏮", fountain: "⛲", arch: "🌸", planter: "🪴", fence: "🚧", well: "💧", gazebo: "⛺", swing: "🎠", birdhouse: "🐦", lampost: "💡", bed: "🛏️", mirror: "🪞", bookshelf: "📚", wardrobe: "🗄️", table: "🍽️", rug: "🟥", fireplace: "🔥", oven: "🍞", vase: "🏺", totem: "🗿", crystalDeco: "💎" };
const TOOL_ICONS = { axe: "🪓", shears: "✂️", pickaxe: "⛏️", hoe: "🔧", backpack: "🎒", hammer: "🔨", questbook: "📖" };
const TOOL_NAMES = { axe: "Ascia", shears: "Cesoie", pickaxe: "Piccone", hoe: "Zappa", backpack: "Zaino", hammer: "Martello", questbook: "Libro quest" };
const RES_ICONS = { wood: "🪵", petals: "🌸", stone: "🪨", fireflies: "✨", copper: "🟤", iron: "⚙️", gold: "💰", darkwood: "🌰", palewood: "🥥", crystal: "💎", sapling: "🌱", wheat: "🌾", carrot: "🥕", pumpkin: "🎃", flour: "🍚", egg: "🥚", milk: "🥛", bread: "🍞", cake: "🍰", cheese: "🧀", stew: "🍲", fish: "🐟" };
const RES_NAMES = { wood: "Legno", petals: "Petali", stone: "Pietra", fireflies: "Lucciole", copper: "Rame", iron: "Ferro", gold: "Oro", darkwood: "Legno scuro", palewood: "Legno pallido", crystal: "Cristallo", sapling: "Alberello", wheat: "Grano", carrot: "Carota", pumpkin: "Zucca", flour: "Farina", egg: "Uovo", milk: "Latte", bread: "Pane", cake: "Torta", cheese: "Formaggio", stew: "Zuppa", fish: "Pesce" };
// Definizioni unificate (icona+nome) derivate dalle mappe storiche, per ridurre i dizionari paralleli.
for (const [id, icon] of Object.entries(DECO_ICONS)) if (DECO_DEFS[id]) DECO_DEFS[id].icon = icon;
const RES_DEFS = Object.fromEntries(Object.keys(RES_NAMES).map((k) => [k, { name: RES_NAMES[k], icon: RES_ICONS[k] || "" }]));
const AVATAR_STYLES = {
  warm: { label: "Caldo", hair: "#70483d", shirt: "#c87962", skin: "#f0d3ad" },
  mint: { label: "Menta", hair: "#4f5f54", shirt: "#79a99a", skin: "#f1d7b8" },
  violet: { label: "Viola", hair: "#584d70", shirt: "#9c82b5", skin: "#edceb2" }
};
const SEASONS = ["primavera", "estate", "autunno", "inverno"];
const WEATHERS = ["sole", "pioggia", "temporale", "neve", "nebbia", "vento", "arcobaleno", "automatico"];
const WEATHER_LABELS = { sole: "Sole", pioggia: "Pioggia", temporale: "Temporale", neve: "Neve", nebbia: "Nebbia", vento: "Vento", arcobaleno: "Arcobaleno", automatico: "Automatico" };
const SEASON_LABELS = { primavera: "Primavera", estate: "Estate", autunno: "Autunno", inverno: "Inverno" };
const PET_DEFS = [
  { id: "mochi", name: "Mochi", species: "rabbit", rarity: "Comune", coat: "#f3e8d0", coatLight: "#faf3e2", longEars: true, ability: { name: "Fiuto dolce", desc: "Segnala con scintille il fiore selvatico o il fiore maturo più vicino (14s)", cd: 20 } },
  { id: "clover", name: "Clover", species: "rabbit", rarity: "Comune", coat: "#c58c69", coatLight: "#d8a37e", longEars: false, ability: { name: "Scatto leggero", desc: "Cammini più veloce con Clover vicino; abilità: scatto ×1.3 per 3s", cd: 20 } },
  { id: "bruma", name: "Bruma", species: "fox", rarity: "Raro", coat: "#d98a4a", coatLight: "#f2c391", longEars: false, ability: { name: "Pioggia gentile", desc: "Annaffiature raddoppiate; abilità: aiuta tutte le piante a crescere", cd: 60 } },
  { id: "nimo", name: "Nimo", species: "cat", rarity: "Raro", coat: "#9aa3ab", coatLight: "#c3cbd2", longEars: false, ability: { name: "Fusa calmanti", desc: "Dorme tranquillo; abilità: +1 legame ♥ a tutti i compagni che possiedi", cd: 90 } },
  { id: "luna", name: "Luna", species: "cat", rarity: "Epico", coat: "#e8e4da", coatLight: "#f7f3ea", longEars: false, ability: { name: "Chiaro di luna", desc: "Segnala la roccia/cristallo più vicino con un faro di luce (14s)", cd: 45 } },
  { id: "favilla", name: "Favilla", species: "fox", rarity: "Epico", coat: "#c65a3a", coatLight: "#eda06a", longEars: false, ability: { name: "Braci gentili", desc: "Fa fiorire subito la pianta in crescita più vicina", cd: 60 } },
  { id: "onda", name: "Onda", species: "rabbit", rarity: "Leggendario", coat: "#7fc4bd", coatLight: "#bfe8e2", longEars: true, ability: { name: "Marea di petali", desc: "Raccoglie per te tutti i fiori piantati maturi in questa zona", cd: 60 } },
  { id: "stellina", name: "Stellina", species: "cat", rarity: "Leggendario", coat: "#e8c35a", coatLight: "#f7e3a0", longEars: false, ability: { name: "Pioggia di stelle", desc: "Fa fiorire subito tutte le piante di questa zona e dona +1♥ a tutti i compagni", cd: 120 } }
];
const PET_UNLOCKS = {
  mochi: "Quest pet: scopri 2 fiori selvatici",
  clover: "Quest pet: raccogli 6 fiori piantati",
  bruma: "Quest pet: sblocca il Boschetto",
  nimo: "Quest pet: legame totale ♥ 8",
  luna: "Quest pet: cattura 10 lucciole",
  favilla: "Quest pet: pianta 10 fiori",
  onda: "Quest pet: completa la missione Laguna",
  stellina: "Quest pet: migliora uno strumento al Liv.2"
};
const SIDE_QUESTS = [
  { id: "q_mochi", title: "🐰 Un nuovo amico: Mochi", desc: "Scopri 2 fiori selvatici.", check: () => state.discovered.length >= 2 },
  { id: "q_clover", title: "🐇 Un nuovo amico: Clover", desc: "Raccogli 6 fiori piantati.", check: () => state.stats.harvested >= 6 },
  { id: "q_bruma", title: "🦊 Un nuovo amico: Bruma", desc: "Completa la missione del Boschetto.", check: () => !!state.quests.groveDone },
  { id: "q_nimo", title: "🐱 Un nuovo amico: Nimo", desc: "Raggiungi legame totale ♥ 8 con i tuoi compagni.", check: () => totalBonds() >= 8 },
  { id: "q_luna", title: "🌙 Un nuovo amico: Luna", desc: "Cattura 10 lucciole.", check: () => (state.stats.firefliesGathered || 0) >= 10 },
  { id: "q_favilla", title: "🦊 Un nuovo amico: Favilla", desc: "Pianta 10 fiori.", check: () => state.stats.planted >= 10 },
  { id: "q_onda", title: "🐰 Un nuovo amico: Onda", desc: "Completa la missione della Laguna.", check: () => !!state.quests.lagoonDone },
  { id: "q_stellina", title: "⭐ Un nuovo amico: Stellina", desc: "Migliora uno strumento al Liv.2.", check: () => Object.values(state.toolLevel).some((v) => v >= 2) },
  { id: "q_slot2", title: "🧺 Zaino più grande", desc: "Raccogli 30 fiori selvatici (a mano o con le cesoie).", check: () => (state.stats.wildHarvested || 0) >= 30 },
  { id: "q_slot3", title: "🎒 Zaino da esploratrice", desc: "Raccogli 20 legni scuri.", check: () => (state.stats.darkwoodGathered || 0) >= 20 },
  { id: "q_slot4", title: "🚀 Zaino arcobaleno", desc: "Raccogli 30 minerali (pietra, rame, ferro, oro o cristallo).", check: () => (state.stats.mineralsGathered || 0) >= 30 },
  { id: "q_upg_axe", title: "🪓 Ascia più affilata", desc: "Ora puoi migliorare l'ascia al Liv.2 (zaino → Strumenti). Requisito: Boschetto sbloccato.", check: () => !!state.unlockedGrove },
  { id: "q_upg_pick", title: "⛏️ Piccone più affilato", desc: "Ora puoi migliorare il piccone al Liv.2 (zaino → Strumenti). Requisito: Boschetto sbloccato.", check: () => !!state.unlockedGrove },
  { id: "q_upg_hoe", title: "🔨 Zappa più efficiente", desc: "Ora puoi migliorare la zappa al Liv.2 (zaino → Strumenti). Requisito: raccogli 5 fiori selvatici.", check: () => (state.stats.wildHarvested || 0) >= 5 },
  { id: "q_upg_shears", title: "✂️ Cesoie più affilate", desc: "Ora puoi migliorare le cesoie al Liv.2 (zaino → Strumenti). Requisito: raccogli 5 fiori selvatici.", check: () => (state.stats.wildHarvested || 0) >= 5 },
  { id: "q_cos_scarf", title: "🧣 Sciarpine per i compagni", desc: "Ottieni il tuo primo compagno: poi crea una sciarpina per pet nello zaino → Cosmetici.", check: () => (state.ownedPets || []).length >= 1 },
  { id: "q_cos_glitter", title: "✨ Accessori scintillanti", desc: "Completa la missione del Boschetto: poi crea un accessorio glitter nello zaino → Cosmetici.", check: () => !!(state.quests && state.quests.groveDone) }
];
const TOOL_UPG_DEFS = {
  axe: { quest: "q_upg_axe", cost: { wood: 8, stone: 4 } },
  pickaxe: { quest: "q_upg_pick", cost: { stone: 8, copper: 3 } },
  hoe: { quest: "q_upg_hoe", cost: { wood: 5, stone: 3 } },
  shears: { quest: "q_upg_shears", cost: { iron: 2, wood: 3 } }
};
const COSMETIC_CRAFT_DEFS = {
  honey: { quest: "q_cos_scarf", cost: { petals: 5, fireflies: 2 }, kind: "scarf" },
  berry: { quest: "q_cos_scarf", cost: { petals: 5, fireflies: 3 }, kind: "scarf" },
  mint: { quest: "q_cos_scarf", cost: { petals: 5, crystal: 1 }, kind: "scarf" },
  crown: { quest: "q_cos_glitter", cost: { gold: 2, crystal: 2 }, kind: "glitter" },
  star: { quest: "q_cos_glitter", cost: { gold: 1, crystal: 1 }, kind: "glitter" }
};
function totalBonds() { return PET_DEFS.reduce((s2, d) => s2 + ((state.bonds && state.bonds[d.id]) || 0), 0); }
function ensureQuestState3D() {
  if (!state.quests || typeof state.quests !== "object") state.quests = { grove: 0, lagoon: 0, farm: 0, groveDone: false, lagoonDone: false, farmDone: false };
  if (typeof state.quests.farm !== "number") state.quests.farm = 0;
  if (typeof state.quests.farmDone !== "boolean") state.quests.farmDone = false;
  if (state.quests.groveDone && !state.unlockedFarm) state.unlockedFarm = true;
  if (!Array.isArray(state.sideDone)) state.sideDone = [];
  if (!Array.isArray(state.craftCosmetics)) state.craftCosmetics = [];
  if (!Array.isArray(state.ownedPets)) state.ownedPets = [];
  if (!state.bonds || typeof state.bonds !== "object") state.bonds = {};
}
function grantPet3D(id) {
  ensureQuestState3D();
  if (!state.ownedPets.includes(id)) state.ownedPets.push(id);
  if (!state.activePets.includes(id)) state.activePets.push(id);
  state.activePets = state.activePets.filter((p) => state.ownedPets.includes(p)).slice(0, Math.max(1, state.petSlots || 1));
}
const FORMS = {
  human: { label: "Umano", desc: "Il tuo aspetto di sempre" },
  rabbit: { label: "Coniglio", desc: "Saltelli allegri, passo elastico" },
  fox: { label: "Volpe", desc: "Zampetta veloce e curiosa" },
  cat: { label: "Gatto", desc: "Movimenti felpati e tranquilli" }
};
const FORM_SPEED = { human: 1, rabbit: 1.08, fox: 1.18, cat: 1.04 };
const FUR_OPTIONS = {
  rabbit: [
    { id: "cream", label: "Crema", main: "#f3e8d0", light: "#faf3e2" },
    { id: "cocoa", label: "Cacao", main: "#c58c69", light: "#d8a37e" },
    { id: "grey", label: "Grigio", main: "#b9bec4", light: "#d3d8dd" },
    { id: "rose", label: "Rosa", main: "#eec9c4", light: "#f9e3de" }
  ],
  fox: [
    { id: "classic", label: "Classica", main: "#d98a4a", light: "#f6e3cb" },
    { id: "dark", label: "Fulva scura", main: "#9a6238", light: "#d9b48c" },
    { id: "silver", label: "Argento", main: "#c9cdd2", light: "#eef1f3" }
  ],
  cat: [
    { id: "grey", label: "Grigia", main: "#9aa3ab", light: "#c3cbd2" },
    { id: "night", label: "Notte", main: "#55565e", light: "#8b8d96" },
    { id: "ginger", label: "Zenzero", main: "#d99a58", light: "#f2c98e" },
    { id: "cream", label: "Panna", main: "#efe3cd", light: "#faf4e6" }
  ]
};
const OUTFITS = {
  meadow: { label: "Prato", shirt: "#91b884", pants: "#7a5f4a", shoes: "#5d4634" },
  rose: { label: "Rosa", shirt: "#d98f85", pants: "#e8ddc4", shoes: "#9a6a58" },
  sky: { label: "Cielo", shirt: "#7fa8c9", pants: "#5d6f92", shoes: "#4a4a58" },
  berry: { label: "Bacca", shirt: "#9c82b5", pants: "#6e5570", shoes: "#54404f" },
  honey: { label: "Miele", shirt: "#e0b264", pants: "#8a6b4a", shoes: "#6e5138" }
};
const HATS = { none: "Nessuno", flowers: "Corona di fiori", cap: "Berretto", sun: "Paglia", ears: "Orecchiette", hood: "Cappuccio", bow: "Fiocchetto", beret: "Basco", crown: "Corona", witch: "Strega" };
const ACCESSORIES = { none: "Nessuno", scarf: "Sciarpa", backpack: "Zaino", glasses: "Occhiali", bell: "Campanello" };
const PET_SCARVES = { none: "Nessuna", red: "Rosso", sky: "Cielo", honey: "Miele", berry: "Bacca", mint: "Menta" };
const PET_SCARF_COLORS = { red: "#c95f6a", sky: "#7fa8c9", honey: "#e0b264", berry: "#9c82b5", mint: "#91b884" };
// --- Opzioni editor del personaggio (pixel): sorgente unica = motore LHChar ---
const SKINS = LHChar.OPT.skins;
const HAIR_STYLES = LHChar.OPT.hairStyles, HAIR_PRESETS = LHChar.PRESETS.hair, EYE_PRESETS = LHChar.PRESETS.eye;
const EYE_STYLES = LHChar.OPT.eyeStyles, EYESHADOWS = LHChar.OPT.eyeshadows, BLUSHES = LHChar.OPT.blushes, LIPSTICKS = LHChar.OPT.lipsticks;
const GLASSES_STYLES = LHChar.OPT.glasses, OUTFIT_STYLES = LHChar.OPT.outfitStyles, BOTTOM_TYPES = LHChar.OPT.bottomTypes;
const CLOTH_PRESETS = LHChar.PRESETS.cloth, SHOE_PRESETS = LHChar.PRESETS.shoes, HAT_PRESETS = LHChar.PRESETS.hat;
const EARRING_STYLES = LHChar.OPT.earrings;
const PET_ACCESSORIES = { none: "Nessuno", scarf: "Sciarpa", bow: "Fiocco", bell: "Campanello" };
const NOSE_STYLES = LHChar.OPT.noses, MOUTH_STYLES = LHChar.OPT.mouths, EYEBROW_STYLES = LHChar.OPT.eyebrows, EAR_STYLES = LHChar.OPT.ears;
const HEADPHONE_STYLES = LHChar.OPT.headphones, NECKLACE_STYLES = LHChar.OPT.necklaces, MASK_STYLES = LHChar.OPT.masks;
const CAPE_STYLES = LHChar.OPT.capes, WINGS_STYLES = LHChar.OPT.wings;
const ACCESSORY_COLOR_PRESETS = LHChar.PRESETS.accessory, MOUTH_COLOR_PRESETS = LHChar.PRESETS.mouth, NECKLACE_COLOR_PRESETS = LHChar.PRESETS.necklace;
const CAPE_COLOR_PRESETS = LHChar.PRESETS.cape, WING_COLOR_PRESETS = LHChar.PRESETS.wing;
// --- Mappa espansa 48x36 ---
const TREES_HAVEN = [
  [3,4],[6,3],[10,3],[24,4],[26,7],[4,12],[3,18],[8,20],[24,19],[26,16],
  [12,5],[15,4],[20,6],[30,6],[35,4],[40,6],[43,3],[45,5],[18,12],[23,15],
  [28,18],[32,14],[38,17],[42,12],[5,24],[10,26],[15,28],[20,25],[25,22],[30,24]
];
const TREES_GROVE = [
  [2,7],[7,3],[10,5],[13,3],[17,4],[22,3],[25,6],[5,14],[8,17],[12,19],[18,18],[23,16],[25,13],
  [30,5],[33,4],[36,6],[39,4],[42,7],[30,15],[33,18],[37,16],[39,14],[42,17],
  [6,22],[10,25],[14,28],[18,26],[22,23],[26,21],[30,24],[34,27],[38,22],[42,25]
];
const BUSHES = [
  [5,6],[7,5],[11,5],[14,4],[22,9],[23,12],[6,15],[8,17],[20,19],
  [30,7],[32,6],[35,8],[38,7],[40,9],[33,13],[36,16],[40,14],[43,12],
  [7,25],[9,27],[13,29],[18,27],[23,24],[29,22],[32,26],[36,28],[40,26],[43,24]
];
const PATH_CELLS = [
  [24,34],[24,33],[24,32],[24,31],[24,30],[24,29],[24,28],[24,27],[24,26],[24,25],
  [25,25],[26,25],[27,25],[28,25],[29,25],[30,25],[31,25],[32,25],[33,25],[34,25],
  [34,24],[34,23],[34,22],[34,21],[34,20],[34,19],[34,18],[34,17],[34,16],[34,15],
  [34,14],[34,13],[34,12],[34,11],[34,10],[34,9],[34,8],[34,7],[34,6],[34,5],
  [33,5],[32,5],[31,5],[30,5],[29,5],[28,5],[27,5],[26,5],[25,5],[24,5]
];
const BED_CELLS = [
  [8,12],[9,12],[10,12],[8,13],[9,13],[10,13],
  [16,18],[17,18],[18,18],[16,19],[17,19],[18,19],
  [20,14],[21,14],[22,14],[20,15],[21,15],[22,15],
  [30,12],[31,12],[32,12],[30,13],[31,13],[32,13]
];
const MUSHROOMS = [
  [6,9],[14,10],[19,12],[9,15],[32,9],[35,11],[38,13],[33,16]
];
const PORTAL_HAVEN = { x: 40, y: 30 };
const GROTTO_ENTRANCE = { x: 4, y: 4 };
const POND_CELLS = [
  [35,18],[34,18],[36,18],[35,17],[35,19],[34,17],[36,19]
];
// Montagne attorno alla mappa (border) - coordinate (x,y,altezza,tipo)
const MOUNTAINS = [
  // Nord
  [0,0,3,"peak"],[1,0,2,"slope"],[2,0,2,"slope"],[3,0,1,"foothill"],[4,0,1,"foothill"],
  [5,0,2,"slope"],[6,0,2,"slope"],[7,0,1,"foothill"],[8,0,1,"foothill"],[9,0,2,"slope"],
  [10,0,3,"peak"],[11,0,2,"slope"],[12,0,2,"slope"],[13,0,1,"foothill"],[14,0,1,"foothill"],
  [15,0,2,"slope"],[16,0,3,"peak"],[17,0,2,"slope"],[18,0,2,"slope"],[19,0,1,"foothill"],
  [20,0,1,"foothill"],[21,0,2,"slope"],[22,0,3,"peak"],[23,0,2,"slope"],[24,0,2,"slope"],
  [25,0,1,"foothill"],[26,0,1,"foothill"],[27,0,2,"slope"],[28,0,3,"peak"],[29,0,2,"slope"],
  [30,0,2,"slope"],[31,0,1,"foothill"],[32,0,1,"foothill"],[33,0,2,"slope"],[34,0,3,"peak"],
  [35,0,2,"slope"],[36,0,2,"slope"],[37,0,1,"foothill"],[38,0,1,"foothill"],[39,0,2,"slope"],
  [40,0,3,"peak"],[41,0,2,"slope"],[42,0,2,"slope"],[43,0,1,"foothill"],[44,0,1,"foothill"],
  [45,0,2,"slope"],[46,0,2,"slope"],[47,0,3,"peak"],
  // Sud
  [0,35,3,"peak"],[1,35,2,"slope"],[2,35,2,"slope"],[3,35,1,"foothill"],[4,35,1,"foothill"],
  [5,35,2,"slope"],[6,35,2,"slope"],[7,35,1,"foothill"],[8,35,1,"foothill"],[9,35,2,"slope"],
  [10,35,3,"peak"],[11,35,2,"slope"],[12,35,2,"slope"],[13,35,1,"foothill"],[14,35,1,"foothill"],
  [15,35,2,"slope"],[16,35,3,"peak"],[17,35,2,"slope"],[18,35,2,"slope"],[19,35,1,"foothill"],
  [20,35,1,"foothill"],[21,35,2,"slope"],[22,35,3,"peak"],[23,35,2,"slope"],[24,35,2,"slope"],
  [25,35,1,"foothill"],[26,35,1,"foothill"],[27,35,2,"slope"],[28,35,3,"peak"],[29,35,2,"slope"],
  [30,35,2,"slope"],[31,35,1,"foothill"],[32,35,1,"foothill"],[33,35,2,"slope"],[34,35,3,"peak"],
  [35,35,2,"slope"],[36,35,2,"slope"],[37,35,1,"foothill"],[38,35,1,"foothill"],[39,35,2,"slope"],
  [40,35,3,"peak"],[41,35,2,"slope"],[42,35,2,"slope"],[43,35,1,"foothill"],[44,35,1,"foothill"],
  [45,35,2,"slope"],[46,35,2,"slope"],[47,35,3,"peak"],
  // Ovest
  [0,1,2,"slope"],[0,2,2,"slope"],[0,3,1,"foothill"],[0,4,1,"foothill"],[0,5,2,"slope"],
  [0,6,3,"peak"],[0,7,2,"slope"],[0,8,2,"slope"],[0,9,1,"foothill"],[0,10,1,"foothill"],
  [0,11,2,"slope"],[0,12,3,"peak"],[0,13,2,"slope"],[0,14,2,"slope"],[0,15,1,"foothill"],
  [0,16,1,"foothill"],[0,17,2,"slope"],[0,18,3,"peak"],[0,19,2,"slope"],[0,20,2,"slope"],
  [0,21,1,"foothill"],[0,22,1,"foothill"],[0,23,2,"slope"],[0,24,3,"peak"],[0,25,2,"slope"],
  [0,26,2,"slope"],[0,27,1,"foothill"],[0,28,1,"foothill"],[0,29,2,"slope"],[0,30,3,"peak"],
  [0,31,2,"slope"],[0,32,2,"slope"],[0,33,1,"foothill"],[0,34,1,"foothill"],
  // Est
  [47,1,2,"slope"],[47,2,2,"slope"],[47,3,1,"foothill"],[47,4,1,"foothill"],[47,5,2,"slope"],
  [47,6,3,"peak"],[47,7,2,"slope"],[47,8,2,"slope"],[47,9,1,"foothill"],[47,10,1,"foothill"],
  [47,11,2,"slope"],[47,12,3,"peak"],[47,13,2,"slope"],[47,14,2,"slope"],[47,15,1,"foothill"],
  [47,16,1,"foothill"],[47,17,2,"slope"],[47,18,3,"peak"],[47,19,2,"slope"],[47,20,2,"slope"],
  [47,21,1,"foothill"],[47,22,1,"foothill"],[47,23,2,"slope"],[47,24,3,"peak"],[47,25,2,"slope"],
  [47,26,2,"slope"],[47,27,1,"foothill"],[47,28,1,"foothill"],[47,29,2,"slope"],[47,30,3,"peak"],
  [47,31,2,"slope"],[47,32,2,"slope"],[47,33,1,"foothill"],[47,34,1,"foothill"],
  // Angoli extra
  [1,1,2,"slope"],[1,34,2,"slope"],[46,1,2,"slope"],[46,34,2,"slope"],
  [2,2,1,"foothill"],[2,33,1,"foothill"],[45,2,1,"foothill"],[45,33,1,"foothill"]
];
const ROCK_NODES = [
  { x: 12, y: 8, type: "stone", yield: 3 }, { x: 18, y: 10, type: "copper", yield: 2 },
  { x: 22, y: 6, type: "stone", yield: 4 }, { x: 28, y: 12, type: "iron", yield: 2 },
  { x: 32, y: 8, type: "stone", yield: 3 }, { x: 36, y: 14, type: "copper", yield: 2 },
  { x: 40, y: 10, type: "stone", yield: 4 }, { x: 42, y: 6, type: "gold", yield: 1 },
  { x: 10, y: 20, type: "stone", yield: 3 }, { x: 15, y: 24, type: "copper", yield: 2 },
  { x: 20, y: 28, type: "iron", yield: 2 }, { x: 25, y: 30, type: "stone", yield: 4 },
  { x: 30, y: 22, type: "copper", yield: 2 }, { x: 35, y: 26, type: "gold", yield: 1 },
  { x: 38, y: 20, type: "stone", yield: 3 }, { x: 42, y: 24, type: "iron", yield: 2 }
];
const TREE_NODES = [
  { x: 8, y: 8, wood: 4 }, { x: 14, y: 12, wood: 3 }, { x: 20, y: 10, wood: 4 },
  { x: 26, y: 14, wood: 3 }, { x: 32, y: 10, wood: 4 }, { x: 38, y: 12, wood: 3 },
  { x: 10, y: 18, wood: 3 }, { x: 16, y: 22, wood: 4 }, { x: 22, y: 18, wood: 3 },
  { x: 28, y: 22, wood: 4 }, { x: 33, y: 18, wood: 3 }, { x: 40, y: 22, wood: 4 }
];
const FIREFLY_SPAWNS = [
  { x: 15, y: 15 }, { x: 23, y: 18 }, { x: 28, y: 14 }, { x: 35, y: 20 },
  { x: 18, y: 24 }, { x: 25, y: 26 }, { x: 31, y: 24 }, { x: 37, y: 28 }
];
// Risorse esclusive del Boschetto
const GROVE_TREE_NODES = [
  { x: 6, y: 6, wood: 5 }, { x: 12, y: 8, wood: 4 }, { x: 18, y: 10, wood: 5 },
  { x: 24, y: 12, wood: 4 }, { x: 30, y: 14, wood: 5 }, { x: 36, y: 16, wood: 4 },
  { x: 8, y: 18, wood: 4 }, { x: 14, y: 22, wood: 5 }, { x: 20, y: 26, wood: 4 },
  { x: 26, y: 28, wood: 5 }, { x: 32, y: 30, wood: 4 }, { x: 38, y: 26, wood: 5 }
];
const GROVE_ROCK_NODES = [
  { x: 10, y: 10, type: "copper", yield: 3 }, { x: 16, y: 14, type: "iron", yield: 3 },
  { x: 22, y: 8, type: "copper", yield: 3 }, { x: 28, y: 16, type: "gold", yield: 2 },
  { x: 34, y: 12, type: "iron", yield: 3 }, { x: 40, y: 18, type: "copper", yield: 3 },
  { x: 12, y: 20, type: "gold", yield: 2 }, { x: 18, y: 24, type: "iron", yield: 3 },
  { x: 24, y: 28, type: "copper", yield: 3 }, { x: 30, y: 26, type: "gold", yield: 2 },
  { x: 36, y: 30, type: "iron", yield: 3 }, { x: 42, y: 22, type: "copper", yield: 3 },
  { x: 28, y: 20, type: "crystal", yield: 2 }, { x: 38, y: 32, type: "crystal", yield: 1 }
];
const GROVE_FIREFLY_SPAWNS = [
  { x: 8, y: 8 }, { x: 14, y: 12 }, { x: 20, y: 16 }, { x: 26, y: 20 },
  { x: 32, y: 24 }, { x: 38, y: 28 }, { x: 12, y: 22 }, { x: 18, y: 28 }
];
// Fiori selvatici esclusivi del Boschetto
const GROVE_WILD_FLOWERS = [
  { id: "lily", x: 10, y: 8, desc: "Giglio selvatico, brilla nella penombra." },
  { id: "orchid", x: 20, y: 14, desc: "Orchidea rara del boschetto." },
  { id: "bluebell", x: 30, y: 10, desc: "Campanule che suonano nel vento gentile." }
];
// --- Terza zona: Laguna (sbloccata completando la catena Laguna nel Boschetto) ---
const LAGOON_PORTAL = { x: 40, y: 30 };
const LAGOON_SPAWN = { x: 4, y: 4 };
const GROVE_RETURN = { x: 38, y: 28 };
const FARM_PORTAL = { x: 4, y: 32 };
const FARM_SPAWN = { x: 6, y: 6 };
const FARM_RETURN = { x: 7, y: 6 };
const HAVEN_FARM_RETURN = { x: 6, y: 32 };
const LAGOON_TREES = [
  [2,7],[7,3],[10,5],[13,3],[17,4],[22,3],[25,6],[5,14],[8,17],[12,19],[18,18],[23,16],[25,13],
  [30,5],[33,4],[36,6],[39,4],[42,7],[30,15],[33,18],[37,16],[39,14],[42,17],
  [6,22],[10,25],[14,28],[18,26],[22,23],[26,21],[30,24],[34,27],[38,22],[42,25]
];
const LAGOON_TREE_NODES = [
  { x: 6, y: 6, wood: 5 }, { x: 12, y: 8, wood: 4 }, { x: 18, y: 10, wood: 5 },
  { x: 24, y: 12, wood: 4 }, { x: 30, y: 14, wood: 5 }, { x: 36, y: 16, wood: 4 },
  { x: 8, y: 18, wood: 4 }, { x: 14, y: 22, wood: 5 }, { x: 20, y: 26, wood: 4 },
  { x: 26, y: 28, wood: 5 }, { x: 32, y: 30, wood: 4 }, { x: 38, y: 26, wood: 5 }
];
const LAGOON_ROCK_NODES = [
  { x: 10, y: 10, type: "crystal", yield: 2 }, { x: 16, y: 14, type: "crystal", yield: 2 },
  { x: 28, y: 16, type: "crystal", yield: 2 }, { x: 40, y: 18, type: "crystal", yield: 2 },
  { x: 18, y: 24, type: "crystal", yield: 2 }, { x: 36, y: 30, type: "crystal", yield: 2 },
  { x: 22, y: 8, type: "stone", yield: 4 }, { x: 34, y: 12, type: "copper", yield: 3 },
  { x: 12, y: 20, type: "iron", yield: 3 }, { x: 30, y: 26, type: "gold", yield: 2 }
];
const LAGOON_FIREFLY_SPAWNS = [
  { x: 8, y: 8 }, { x: 15, y: 12 }, { x: 20, y: 16 }, { x: 26, y: 20 },
  { x: 32, y: 24 }, { x: 39, y: 28 }, { x: 12, y: 22 }, { x: 18, y: 28 }
];
const LAGOON_WILD_FLOWERS = [
  { id: "lotus", x: 14, y: 12, desc: "Loto rosa che galleggia sull'acqua calma." },
  { id: "lily", x: 24, y: 18, desc: "Giglio pallido delle rive." },
  { id: "bluebell", x: 34, y: 22, desc: "Campanula azzurra vicino alla laguna." },
  { id: "tulip", x: 20, y: 28, desc: "Tulipano chiaro tra le canne." }
];
const LAGOON_BUSHES = BUSHES;
// Snapshot iniziali dei nodi statici: servono per ripristinare alberi/rocce/lucciole dopo taglio/raccolta quando si azzera il salvataggio nella stessa sessione
const STATIC_NODES_SNAPSHOT = JSON.parse(JSON.stringify({
  TREE_NODES, GROVE_TREE_NODES, LAGOON_TREE_NODES, ROCK_NODES, GROVE_ROCK_NODES, LAGOON_ROCK_NODES, FIREFLY_SPAWNS, GROVE_FIREFLY_SPAWNS, LAGOON_FIREFLY_SPAWNS
}));
function restoreStaticNodes() {
  const pairs = [[TREE_NODES, "TREE_NODES"], [GROVE_TREE_NODES, "GROVE_TREE_NODES"], [LAGOON_TREE_NODES, "LAGOON_TREE_NODES"], [ROCK_NODES, "ROCK_NODES"], [GROVE_ROCK_NODES, "GROVE_ROCK_NODES"], [LAGOON_ROCK_NODES, "LAGOON_ROCK_NODES"], [FIREFLY_SPAWNS, "FIREFLY_SPAWNS"], [GROVE_FIREFLY_SPAWNS, "GROVE_FIREFLY_SPAWNS"], [LAGOON_FIREFLY_SPAWNS, "LAGOON_FIREFLY_SPAWNS"]];
  for (const [arr, key] of pairs) arr.splice(0, arr.length, ...JSON.parse(JSON.stringify(STATIC_NODES_SNAPSHOT[key])));
}
const GROUND_PALETTES = {
  haven: {
    primavera: ["#6a9162", "#7aa368", "#5e8656", "#84ad70"],
    estate: ["#5f8f52", "#6fa45e", "#54824a", "#7cb169"],
    autunno: ["#a8a05c", "#b5ac62", "#978c4e", "#bcb371"],
    inverno: ["#c9d4ce", "#d5ddd6", "#bcc9c1", "#e0e7e1"]
  },
  grove: {
    primavera: ["#3a5a3a", "#4a6a4a", "#2d4a2d", "#5a7a5a"],
    estate: ["#2d5a2d", "#3d6a3d", "#1f4a1f", "#4a8a4a"],
    autunno: ["#6a5a2a", "#7a6a3a", "#5a4a1a", "#8a7a4a"],
    inverno: ["#4a4a5a", "#5a5a6a", "#3a3a4a", "#6a6a7a"]
  },
  lagoon: {
    primavera: ["#5a8a7a", "#6a9a8a", "#4a7a6a", "#7ab09a"],
    estate: ["#4a8a7a", "#5a9a8a", "#3a7a6a", "#6ab09a"],
    autunno: ["#8a8a5a", "#9a9a6a", "#7a7a4a", "#aaaa7a"],
    inverno: ["#8aa8b0", "#9ab8c0", "#7a98a0", "#aac8d0"]
  },
  farm: {
    primavera: ["#7d9a5e", "#8caa6b", "#6f8c54", "#9ab878"],
    estate: ["#86a05c", "#97ad68", "#798f52", "#a5ba76"],
    autunno: ["#a68c58", "#b89a60", "#977c4e", "#c9aa6d"],
    inverno: ["#c2cdb4", "#d0dbc2", "#b4c2a8", "#dde6d0"]
  }
};
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
function shade(hex, f) {
  if (!hex || hex[0] !== "#") return hex;
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  r = clamp(Math.round(r * f), 0, 255); g = clamp(Math.round(g * f), 0, 255); b = clamp(Math.round(b * f), 0, 255);
  return "rgb(" + r + "," + g + "," + b + ")";
}
function hash01(x, y) {
  let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
function vibrate(ms) { try { if (navigator.vibrate && state.vibration) navigator.vibrate(ms); } catch (e) { /* niente */ } }
function syncPetals() { if (state && state.resources) state.resources.petals = state.petals || 0; }
function addPetals(n) { state.petals = Math.max(0, (state.petals || 0) + (n || 0)); syncPetals(); }
function spendPetals(n) { if ((state.petals || 0) < n) return false; addPetals(-n); return true; }

// ---------- DOM ----------
const CSS_TEXT = `
*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;background:#10201c;font-family:ui-rounded,system-ui,"Segoe UI",sans-serif;color:#f4efe2}
html,body,body *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
#c3d{position:fixed;inset:0;width:100%;height:100%;display:block;touch-action:none}
.hud{position:fixed;top:calc(8px + env(safe-area-inset-top));left:calc(10px + env(safe-area-inset-left));right:calc(10px + env(safe-area-inset-right));display:flex;gap:6px;flex-wrap:wrap;pointer-events:none;z-index:5}
.chip{background:rgba(16,34,28,.72);border:1px solid rgba(255,255,255,.16);border-radius:999px;padding:5px 12px;font-size:13px;backdrop-filter:blur(4px)}
@media (max-height:520px){.chip{padding:2px 8px;font-size:11px}.hud{gap:4px;top:calc(4px + env(safe-area-inset-top))}.crosshair{transform:translate(-50%,-50%) scale(.8)}}
.touch-ui .hotbar-slot{width:60px;height:60px}
#compass{position:fixed;top:calc(44px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);width:220px;height:22px;overflow:hidden;background:rgba(16,34,28,.72);border:1px solid rgba(255,255,255,.16);border-radius:999px;z-index:5;pointer-events:none;font-size:11px;color:#f4efe2}
#compassTrack{position:absolute;top:3px;left:110px;white-space:nowrap;will-change:transform}
#compassTrack span{display:inline-block;width:94px;text-align:center;margin:0;font-weight:800}
#compassTrack .qmark{color:#ffd75e}
#debugOverlay{position:fixed;left:calc(8px + env(safe-area-inset-left));bottom:calc(110px + env(safe-area-inset-bottom));z-index:30;background:rgba(8,18,15,.92);border:1px solid rgba(255,255,255,.3);border-radius:8px;padding:8px 10px;font-size:12px;color:#bfe8c9;display:none;white-space:pre}
#debugOverlay.show{display:block}
#btnFull{position:fixed;top:calc(8px + env(safe-area-inset-top));right:calc(62px + env(safe-area-inset-right));z-index:6;width:44px;height:44px;border-radius:10px;background:rgba(23,51,42,.9);border:2px solid rgba(255,255,255,.25);font-size:19px;color:#f4efe2;cursor:pointer}
#btnExportQuick{position:fixed;top:calc(60px + env(safe-area-inset-top));right:calc(10px + env(safe-area-inset-right));z-index:6;width:44px;height:44px;border-radius:10px;background:rgba(23,51,42,.9);border:2px solid rgba(255,255,255,.25);font-size:19px;color:#f4efe2;cursor:pointer}
#btnAbility{position:fixed;right:calc(14px + env(safe-area-inset-right));bottom:calc(228px + env(safe-area-inset-bottom));z-index:6;width:64px;height:64px;border-radius:50%;background:rgba(23,51,42,.92);border:2px solid rgba(255,255,255,.35);font-size:19px;color:#f4efe2;cursor:pointer;display:none}
body.touch-ui #btnAbility{display:block}
#btnAbility.active{background:#e0b264;color:#241d10;border-color:#fff}
#btnAbility:disabled{opacity:.45;cursor:default}
#btnInteract{position:fixed;right:calc(14px + env(safe-area-inset-right));bottom:calc(152px + env(safe-area-inset-bottom));z-index:6;width:64px;height:64px;border-radius:50%;background:rgba(23,51,42,.92);border:2px solid rgba(255,255,255,.35);font-size:26px;color:#f4efe2;cursor:pointer;display:none}
body.touch-ui #btnInteract{display:block}
#btnInteract:active{transform:scale(.94)}
#btnHelp{position:fixed;top:calc(60px + env(safe-area-inset-top));right:calc(114px + env(safe-area-inset-right));z-index:6;width:44px;height:44px;border-radius:10px;background:rgba(23,51,42,.9);border:2px solid rgba(255,255,255,.25);font-size:20px;font-weight:800;color:#f4efe2;cursor:pointer}
button.hotbar-slot{font-family:inherit;color:inherit}
.hotbar-slot .lab{font-size:9px;line-height:1.1;font-weight:700;color:#cfe0cb;margin-top:1px;pointer-events:none}
:focus-visible{outline:3px solid #ffd75e;outline-offset:2px}
@media (pointer:coarse){.inv-act{min-height:44px;padding:10px 14px}.panel button{min-height:44px}.craft-btn{min-height:48px}.chip{font-size:14px;padding:8px 14px}}
#tutorialHint{position:fixed;left:50%;top:calc(74px + env(safe-area-inset-top));transform:translateX(-50%);background:rgba(38,32,12,.92);border:2px solid rgba(242,223,162,.75);border-radius:12px;padding:7px 14px;font-size:14px;font-weight:700;z-index:6;pointer-events:none;display:none;max-width:92vw;text-align:center}
.crosshair{position:fixed;left:50%;top:50%;width:22px;height:22px;transform:translate(-50%,-50%);pointer-events:none;z-index:5;opacity:.9}
.crosshair:before,.crosshair:after{content:"";position:absolute;background:rgba(255,250,235,.9);box-shadow:0 0 3px rgba(0,0,0,.7)}
.crosshair:before{left:50%;top:0;width:2px;height:100%;transform:translateX(-50%)}
.crosshair:after{top:50%;left:0;height:2px;width:100%;transform:translateY(-50%)}
.crosshair i{position:absolute;inset:6px;border:1.5px solid rgba(23,51,41,.95);border-radius:50%;background:rgba(255,250,235,.98);box-shadow:0 0 0 1.5px rgba(255,250,235,.85),0 0 6px rgba(0,0,0,.8)}
.crosshair.lh-focus{transform:translate(-50%,-50%) scale(1.18)}
.crosshair.lh-focus i{background:#ff6b5e;border-color:#fff;box-shadow:0 0 0 2px rgba(255,107,94,.9),0 0 10px rgba(255,107,94,.9)}
body.lh-locked .crosshair{opacity:1;z-index:9}
body.lh-locked .crosshair i{background:#ffd75e;border-color:#173329;box-shadow:0 0 0 2px rgba(255,250,235,.95),0 0 10px rgba(0,0,0,.9)}
.prompt{position:fixed;left:50%;bottom:130px;transform:translateX(-50%);background:rgba(10,26,20,.92);border:2px solid rgba(242,223,162,.65);border-radius:12px;padding:9px 18px;font-size:15px;font-weight:700;z-index:5;pointer-events:none;text-align:center;max-width:88vw}
.prompt b{color:#f2dfa2}
/* Hotbar */
.hotbar{position:fixed;left:0;right:0;bottom:0;display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 8px calc(6px + env(safe-area-inset-bottom));z-index:6;pointer-events:none}
.hotbar-slots{display:flex;gap:4px;pointer-events:auto;justify-content:center;max-width:100vw;overflow-x:auto;scrollbar-width:none}
.hotbar-slots::-webkit-scrollbar{display:none}
.hotbar-slot{flex:none;width:52px;height:52px;border-radius:8px;background:rgba(23,51,42,.9);border:2px solid rgba(255,255,255,.15);display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;cursor:pointer;transition:transform .1s}
.hotbar-slot:active{transform:scale(.95)}
.hotbar-slot.sel{border-color:#c2a15c;background:rgba(194,161,92,.3);box-shadow:0 0 8px rgba(194,161,92,.4)}
.hotbar-slot .icon{font-size:22px;line-height:1}
.hotbar-slot .count{position:absolute;right:2px;bottom:2px;font-size:10px;font-weight:700;color:#f2dfa2;background:rgba(0,0,0,.7);padding:0 4px;border-radius:4px}
.hotbar-slot .key{position:absolute;left:2px;top:2px;font-size:9px;font-weight:700;color:rgba(255,255,255,.6)}
.placebar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(10px + env(safe-area-inset-bottom));display:none;align-items:center;gap:8px;background:rgba(16,34,28,.94);border:2px solid rgba(255,255,255,.25);border-radius:12px;padding:8px 12px;z-index:6;max-width:96vw}
.placebar.show{display:flex}
.placebar span{font-size:13px;color:#f2dfa2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.placebar button{background:rgba(23,51,42,.95);border:2px solid rgba(255,255,255,.25);border-radius:8px;color:#f4efe2;font-size:13px;padding:8px 12px;cursor:pointer;flex:none}
.placebar button:active{transform:scale(.95)}
/* Picker costruzione: finestra scorribile a destra (posseduti prima, poi catalogo completo). La hotbar resta in basso. */
.build-picker{position:fixed;right:calc(8px + env(safe-area-inset-right));top:calc(60px + env(safe-area-inset-top));bottom:calc(98px + env(safe-area-inset-bottom));width:min(250px,78vw);z-index:8;display:none;flex-direction:column;background:rgba(14,30,25,.96);border:2px solid rgba(255,255,255,.25);border-radius:14px;overflow:hidden}
.build-picker.open{display:flex}
.build-picker-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 10px 8px;border-bottom:1px solid rgba(255,255,255,.15);flex:none}
.build-picker-head b{color:#f2dfa2;font-size:14px}
.build-exit{background:#7a3b46;border:1px solid rgba(255,255,255,.35);color:#fff;border-radius:8px;padding:7px 10px;font-size:12px;font-weight:700;cursor:pointer;flex:none}
.build-exit:active{transform:scale(.95)}
.build-picker-list{overflow-y:auto;flex:1;padding:8px;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.build-sec{font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#b9cfc0;margin:8px 2px 5px}
.build-sec:first-child{margin-top:2px}
.build-item{display:flex;align-items:center;gap:8px;width:100%;text-align:left;background:rgba(23,51,42,.9);border:1px solid rgba(255,255,255,.15);border-radius:9px;color:#f4efe2;padding:7px 8px;margin-bottom:6px;cursor:pointer;font-family:inherit}
.build-item .ic{font-size:20px;flex:none;width:26px;text-align:center}
.build-item .tx{flex:1;min-width:0}
.build-item .tx b{display:block;font-size:12px}
.build-item .tx small{display:block;font-size:10px;color:#b9cfc0;line-height:1.3}
.build-item .st{font-size:12px;font-weight:800;color:#f2dfa2;flex:none}
.build-item.none{opacity:.55}
.build-item:active{transform:scale(.98)}
.build-empty{font-size:12px;color:#cfe0cb;padding:2px 4px 6px;line-height:1.45}
#btnSettings{position:fixed;top:calc(8px + env(safe-area-inset-top));right:calc(10px + env(safe-area-inset-right));z-index:6;width:44px;height:44px;border-radius:10px;background:rgba(23,51,42,.9);border:2px solid rgba(255,255,255,.25);font-size:21px;color:#f4efe2;cursor:pointer}
#btnSettings:active{transform:scale(.95)}
.inv-actions{display:flex;gap:4px;flex-wrap:wrap;justify-content:center}
.inv-act{background:rgba(23,51,42,.9);border:1px solid rgba(255,255,255,.25);border-radius:6px;color:#f4efe2;font-size:12px;padding:5px 9px;cursor:pointer}
.inv-act:disabled{opacity:.35;cursor:not-allowed}
.inv-act:active{transform:scale(.95)}
/* Inventario */
.inv-panel{padding:16px !important}
.inv-section{margin-bottom:16px}
.inv-section h3{margin:0 0 8px;font-size:14px;color:#f2dfa2;border-bottom:1px solid rgba(255,255,255,.1);padding-bottom:4px}
.inv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(70px,1fr));gap:6px}
.inv-item{background:rgba(23,51,42,.8);border:1px solid rgba(255,255,255,.1);border-radius:8px;padding:8px;display:flex;flex-direction:column;align-items:center;gap:4px}
.inv-item .icon{font-size:24px}
.inv-item .name{font-size:12px;text-align:center;color:#eef5e6}
.inv-item .qty{font-size:13px;font-weight:700;color:#f2dfa2}
.craft-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}
.craft-btn{background:rgba(23,51,42,.8);border:1px solid rgba(255,255,255,.1);border-radius:8px;padding:10px;cursor:pointer;text-align:left;color:#f4efe2;transition:background .2s}
.craft-btn:hover{background:rgba(194,161,92,.2);border-color:#c2a15c}
.craft-btn:disabled{opacity:.4;cursor:not-allowed}
.craft-btn .name{font-weight:700;font-size:13px}
.craft-btn .cost{font-size:11px;color:#b9cfc0;margin-top:4px}
.craft-btn .can{color:#91b884;font-size:12px;margin-top:4px}
.craft-btn .cannot{color:#c95f6a;font-size:12px;margin-top:4px}
.toast{position:fixed;left:50%;bottom:calc(74px + env(safe-area-inset-bottom));transform:translateX(-50%);background:rgba(20,40,33,.92);border:1px solid rgba(255,255,255,.22);border-radius:14px;padding:10px 18px;font-size:14px;z-index:9;max-width:90vw;text-align:center;opacity:0;transition:opacity .25s;pointer-events:none}
.toast.show{opacity:1}
.panel{position:fixed;inset:auto 0 0 0;max-height:72dvh;overflow:auto;background:rgba(14,30,25,.96);border-top:2px solid rgba(255,255,255,.2);border-radius:18px 18px 0 0;padding:14px calc(16px + env(safe-area-inset-right)) calc(16px + env(safe-area-inset-bottom)) calc(16px + env(safe-area-inset-left));z-index:12;display:none}
.panel.open{display:block}
.panel h2{margin:2px 0 8px;font-size:19px}
.panel .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:8px;margin:6px 0 12px}
.panel button.sel{background:#c2a15c;color:#241d10;border-color:#e8cf9a}
.panel button:disabled{opacity:.45;cursor:default}
.panel .sec{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#b9cfc0;margin:12px 0 2px}
.panel p{font-size:13px;color:#d8e2d4}
.panel .sw{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:6px;vertical-align:-1px;border:1px solid rgba(0,0,0,.35)}
.overlay{position:fixed;inset:0;background:rgba(8,18,15,.72);display:none;align-items:center;justify-content:center;z-index:20;padding:16px}
.overlay.open{display:flex}
.card{background:#173329;border:1px solid rgba(255,255,255,.25);border-radius:18px;padding:20px 22px;max-width:520px;width:100%;max-height:88dvh;overflow:auto}
.card h1{margin:0 0 6px;font-size:24px}
.card p,.card li{font-size:14px;color:#dce8da}
.card ul{padding-left:18px}
.card .big{display:block;width:100%;margin-top:14px;background:#c2a15c;color:#241d10;font-size:16px;padding:12px}
.card .ghost{background:transparent}
#joy{position:fixed;left:calc(18px + env(safe-area-inset-left));bottom:calc(120px + env(safe-area-inset-bottom));width:118px;height:118px;border-radius:50%;border:2px solid rgba(255,255,255,.35);background:rgba(16,34,28,.35);z-index:7;display:none;touch-action:none}
#joyKnob{position:absolute;left:50%;top:50%;width:48px;height:48px;border-radius:50%;background:rgba(244,239,226,.75);transform:translate(-50%,-50%)}
.touch-ui #joy{display:block}
#lookHint{position:fixed;right:calc(14px + env(safe-area-inset-right));bottom:calc(120px + env(safe-area-inset-bottom));z-index:4;font-size:12px;color:rgba(244,239,226,.75);background:rgba(16,34,28,.5);border-radius:999px;padding:4px 10px;display:none}
.touch-ui #lookHint{display:block}
`;
document.head.appendChild(document.createElement("style")).textContent = CSS_TEXT;
  // ---------- Orientation lock (mobile landscape only) ----------
  const ORIENT_CSS = `
  #orientLock{position:fixed;inset:0;background:#0d1f18;color:#f4efe2;display:none;align-items:center;justify-content:center;z-index:100;font-family:ui-rounded,system-ui,"Segoe UI",sans-serif;text-align:center;padding:24px}
  #orientLock svg{width:80px;height:80px;margin-bottom:16px;opacity:.8}
  #orientLock h2{margin:0 0 8px;font-size:22px}
  #orientLock p{margin:0;font-size:16px;color:#b9cfc0}
  @media (orientation: portrait) and (max-width: 1024px) {
    #orientLock{display:flex}
    #c3d,.hud,.crosshair,.prompt,.toast,.bar,.panel,#joy,#lookHint,.overlay,.hotbar,.placebar,.build-picker,#btnSettings{display:none!important}
  }
  `;
  document.head.appendChild(document.createElement("style")).textContent = ORIENT_CSS;
  (document.getElementById("lh3dRoot") || document.body).innerHTML =
  '<div id="orientLock" role="alert">' +
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="currentColor"><path d="M12 8h40v6H12zM8 18h48v4H8zM8 26h48v4H8zM12 40h40v6H12zM8 50h48v4H8z"/></svg>' +
    '<h2>Ruota il dispositivo</h2>' +
    '<p>Little Haven 3D si gioca in orizzontale. Gira il telefono per continuare.</p>' +
  '</div>' +
  '<canvas id="c3d" role="img" aria-label="Vista di gioco 3D del rifugio: giardini, oggetti, animali e compagni. Usa WASD per camminare e E per interagire; il prompt testuale indica l’azione disponibile.">Il mondo di gioco è disegnato su canvas: attiva l’audio o usa la versione 2D per le descrizioni complete.</canvas>' +
  '<div class="hud" id="hud"></div>' +
  '<div class="crosshair"><i></i></div>' +
  '<div class="prompt" id="prompt" style="display:none" role="status" aria-live="polite"></div>' +
  '<div class="toast" id="toast" role="status" aria-live="polite"></div>' +
  '<div id="joy"><div id="joyKnob"></div></div>' +
  '<div id="lookHint">Trascina a destra per guardare</div>' +
  // Hotbar 6 slot (strumenti + zaino + martello) e barra di piazzamento
  '<button type="button" id="btnSettings" aria-label="Impostazioni e salvataggi">⚙️</button>' +
  '<button type="button" id="btnAbility" aria-label="Abilità del compagno attivo">✦</button>' +
  '<button type="button" id="btnInteract" aria-label="Interagisci (equivalente al tasto E)">✋</button>' +
  '<div id="compass" aria-hidden="true"><div id="compassTrack"><span>N</span><span>E</span><span>S</span><span>O</span><span>N</span><span>E</span><span>S</span><span>O</span><span>N</span></div></div>' +
  '<div id="tutorialHint"></div>' +
  '<div id="debugOverlay"></div>' +
  '<div class="overlay" id="confirmOverlay" style="z-index:40"><div class="card" role="alertdialog" aria-modal="true" aria-labelledby="confirmTitle"><h2 id="confirmTitle">Confermi?</h2><p id="confirmMsg"></p><div style="display:flex;gap:8px;justify-content:center;margin-top:10px"><button type="button" id="confirmYes" class="big">Sì, confermo</button><button type="button" id="confirmNo" class="big ghost">Annulla</button></div></div></div>' +
  '<div class="hotbar" id="hotbar">' +
    '<div class="hotbar-slots" id="hotbarSlots"></div>' +
  '</div>' +
  '<div class="placebar" id="placeBar"><span id="placeHint"></span><button type="button" id="btnRotatePl">⟳ Ruota [R]</button><button type="button" id="btnCancelPl">✖ Annulla [Esc]</button></div>' +
  '<div class="build-picker" id="buildPicker"><div class="build-picker-head"><b>🔨 Costruisci</b><button type="button" class="build-exit" id="btnExitBuild">✕ Esci [Esc]</button></div><div class="build-picker-list" id="buildPickerList"></div></div>' +
  // Pannello inventario/crafting
    '<div class="panel" id="invPanel"></div>' +
    '<div class="panel" id="questPanel"></div>' +
  '<div class="panel" id="stylePanel"></div>' +
  '<div class="overlay" id="helpOverlay"><div class="card">' +
    '<h1>Little Haven <span style="font-size:14px;color:#b9cfc0">— 3D</span></h1>' +
    '<p>Esplora in prima persona il tuo rifugio: il salvataggio è condiviso con la versione 2D. Coltiva, decora, raccogli risorse, crafta oggetti e passeggia con i tuoi compagni (con abilità speciali; slot attivi fino a 4 con quest secondarie).</p>' +
    '<ul>' +
    '<li><b>WASD / frecce</b>: cammina · <b>Mouse</b>: guarda (clic per bloccare puntatore, trascina senza blocco)</li>' +
    '<li><b>E</b>: interagisci (pianta, annaffia, raccogli, taglia alberi/rocce, portale, accarezza, vaso) · <b>Shift+E</b>: recupera decorazione · <b>F</b>: abilità del compagno</li>' +
    '<li><b>1-7</b>: slot hotbar (5 = 🎒 zaino/inventario, 6 = 🔨 costruisci, 7 = 📖 libro quest) · <b>I</b>: inventario · <b>R</b>: ruota decorazione</li>' +
    '<li><b>V</b>: prima / terza persona · <b>C</b>: stile (solo da armadio in casa) · <b>Shift</b>: corri · <b>⚙️</b>: impostazioni e salvataggi</li>' +
    '<li><b>Costruire (slot 6 🔨)</b>: scegli un oggetto dal pannello a destra (prima i posseduti), poi clicca/tocca il terreno per piazzarlo; <b>R</b> ruota, <b>Esc</b> annulla, <b>✕ Esci</b> chiude. Decorazioni e blocchi 🧱 si creano/trasformano nello zaino 🎒 (slot 5) e sono demolibili con ⛏️. <b>Ctrl+Z</b> annulla l’ultima costruzione.</li>' +
    '<li>Su telefono: joystick a sinistra, trascina a destra per guardare, pulsante ✋ a destra per interagire, hotbar in basso.</li>' +
    '</ul>' +
    '<p>Strumenti: <b>Ascia</b> taglia alberi → legno · <b>Cesoie</b> raccolgono fiori · <b>Piccone</b> rompe rocce → pietra/rame/ferro/oro · <b>Zappa</b> zappa terra per piantare.</p>' +
    '<p>Le abilità: <b>Mochi</b> fiuta il fiore/pianta più vicina · <b>Clover</b> scatto 3s · <b>Bruma</b> annaffia tutte (×2) · <b>Nimo</b> +1 legame a tutti · <b>Luna</b> segnala roccia/cristallo · <b>Favilla</b> fa fiorire la pianta più vicina · <b>Onda</b> raccoglie tutti i fiori maturi della zona · <b>Stellina</b> fa fiorire tutte le piante della zona e +1♥ a tutti. Descrizioni complete e quest per sbloccarli: <b>Libro quest 📖 (slot 7)</b>.</p>' +
    '<button class="big" type="button" id="btnPlay">Gioca</button>' +
    '<button class="big ghost" type="button" id="btnCloseHelp">Chiudi aiuto</button>' +
    '<p style="text-align:center;margin-top:10px"><button type="button" id="btnView2DHelp" style="color:#f2dfa2;background:none;border:none;cursor:pointer;font:inherit;text-decoration:underline">Preferisci la vista 2D? Passa alla vista classica →</button></p>' +
  '</div></div>';
const canvas = $("c3d");
let ctx = canvas.getContext("2d"); // let: render() lo scambia col contesto del buffer a bassa risoluzione
// ---------- Stato (stesso schema v2 della versione 2D) ----------
const storage = window.__LH_SHARED_STORAGE;
function inGrid(c) { return c && Number.isFinite(c.x) && Number.isFinite(c.y) && c.x >= 0 && c.x < GRID_W && c.y >= 0 && c.y < GRID_H; }
function decoCellsFor(type, cell, rot) {
  const def = DECO_DEFS[type];
  if (!def) return [];
  const size = (rot % 2 === 1) ? { x: def.size.y, y: def.size.x } : def.size;
  const out = [];
  for (let dy = 0; dy < size.y; dy++) for (let dx = 0; dx < size.x; dx++) out.push({ x: cell.x + dx, y: cell.y + dy });
  return out;
}
function defaultState() {
  return {
    version: 2, schemaVersion: 2, playerCell: { x: 12, y: 13 }, area: "haven", inHouse: false,
    petals: 0, seeds: 3, discovered: [], plants: [], decorations: [],
    nextPlantId: 1, nextDecoId: 1,
    bonds: { mochi: 0, clover: 0, bruma: 0, nimo: 0, luna: 0, favilla: 0, onda: 0, stellina: 0 }, petXP: { mochi: 0, clover: 0, bruma: 0, nimo: 0, luna: 0, favilla: 0, onda: 0, stellina: 0 }, petLevel: { mochi: 1, clover: 1, bruma: 1, nimo: 1, luna: 1, favilla: 1, onda: 1, stellina: 1 }, ownedPets: [], petSlots: 1, sideDone: [], craftCosmetics: [], activePets: [],
    cosmetics: Object.assign({ form: "human", outfit: "meadow", fur: "cream", petScarf: "none", petAccessory: "none" }, LHChar.DEFAULTS),
    unlockedGrove: false, visitedGrove: false, unlockedZone3: false, visitedLagoon: false, unlockedFarm: false, visitedFarm: false,
    quests: { grove: 0, lagoon: 0, farm: 0, groveDone: false, lagoonDone: false, farmDone: false },
    season: "primavera", weather: "sole", weatherAuto: false, weatherActual: "sole", weatherElapsed: 0,
    timeOfDay: 0.35, avatar: "warm", music: 70, effects: 80, vibration: true,
    reducedMotion: !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches),
    zoom: 1,
    sens: 1, invertY: false, fov: 68, gfx: "alta", textScale: 1, petMode: "follow", dailyDate: "", dailyBase: null, dailyDone: [], achv: [], chapters: [], checksum: null,
    stats: { harvested: 0, watered: 0, planted: 0, steps: 0, petted: 0, placed: 0, blocksPlaced: 0, woodGathered: 0, darkwoodGathered: 0, palewoodGathered: 0, crystalGathered: 0, firefliesGathered: 0, placedGrove: 0, tilled: 0, wildHarvested: 0, mineralsGathered: 0, eggsGathered: 0, milkGathered: 0, cropsHarvested: 0, cooked: 0, flourMade: 0, farmPlaced: 0, fishCaught: 0, fedAnimals: 0, soldItems: 0 }, savedAt: null,
    // --- Nuovo: inventario, risorse, strumenti, hotbar, crafting ---
    resources: { wood: 0, petals: 0, fireflies: 0, stone: 0, copper: 0, iron: 0, gold: 0, darkwood: 0, palewood: 0, crystal: 0, sapling: 0, wheat: 0, carrot: 0, pumpkin: 0, flour: 0, egg: 0, milk: 0, bread: 0, cake: 0, cheese: 0, stew: 0, fish: 0 },
    tools: { axe: true, shears: true, pickaxe: true, hoe: true }, // posseduti
    toolLevel: { axe: 1, shears: 1, pickaxe: 1, hoe: 1 }, // livello strumento
    hotbar: ["axe", "shears", "pickaxe", "hoe", "backpack", "hammer", "questbook"], // 4 strumenti + zaino + martello + libro quest
    hotbarSel: 0, emptyHand: false, // indice selezionato (0..6); emptyHand=true = mano vuota (ripremendo lo slot tenuto)
    decoStock: Object.fromEntries(Object.keys(DECO_DEFS).map((k) => [k, 0])), // decorazioni craftate in magazzino
    blocks: [], // blocchi costruiti dal giocatore: {x, y, z: livello, type, area}
    farmAnimals: [], // animali della Fattoria: {uid, kind: chicken|cow, x, y, readyAt}
    nextFarmAnimalId: 1,
    blockStock: Object.fromEntries(Object.keys(BLOCK_DEFS).map((k) => [k, 0])), // blocchi nel magazzino
    tilledSoil: [], // celle zappate: [{x,y,wet:bool,expires:timestamp}]
    wildFlowersCollected: [], // chiavi "area:id:x,y" dei fiori selvatici raccolti a mano o senza ricrescita
    wildRegrow: [], // fiori tagliati con cesoie che ricrescono: [{area,id,x,y,respawnAt}]
    pendingSpawns: [], // respawn programmati di rocce/lucciole: [{kind:"rock"|"firefly", area, respawnAt}] (timestamp salvati, niente setTimeout)
    removedRocks: [], // chiavi "area:x,y" delle rocce rotte: persistono al reload (niente farm infinito ricaricando)
    removedFireflies: [], // chiavi "area:x,y" delle lucciole catturate: persistono al reload
    petBondCd: {}, // timestamp ultimo +legame per pet (cooldown carezze/abilità legame anti-farm)
    petalsUnified: true, // wallet petali unificato su state.petals (resources.petals è solo specchio)
    foodBuff: null, // buff cibo persistente: {until, speed, yieldBonus} (null = attivo in R finché non scade)
    cutTrees: [], // chiavi "area:x,y" degli alberi statici tagliati (NON ricrescono nello stesso punto)
    plantedTrees: [], // alberelli ripiantati dal giocatore: [{x,y,area}]
    craftingRecipes: {
      bench: { wood: 10 },
      arch: { wood: 8, petals: 15 },
      lantern: { wood: 6, fireflies: 5 },
      planter: { wood: 8, stone: 4 },
      fence: { wood: 4 },
      well: { stone: 15, wood: 5 },
      gazebo: { wood: 20, petals: 10, stone: 10 },
      swing: { wood: 12, stone: 4 },
      birdhouse: { wood: 6, petals: 5 },
      lampost: { wood: 4, fireflies: 3, stone: 2 }
    }
  };
}
function intOr(v, fb, min) {
  const n = (typeof v === "number" && Number.isFinite(v)) ? Math.floor(v) : fb;
  return Math.max(min || 0, n);
}

// ---- X1 · Reinserimento degli elementi conservati dalla 2D in `offgrid` ----
// La 2D conserva in `offgrid` gli elementi fuori dalla sua griglia (25×19). Qui li rimettiamo nelle liste
// normali PRIMA della validazione (che resta quella di sempre) e togliamo il campo: nessuna duplicazione.
const OG_KINDS = ["plants", "decorations", "blocks", "farmAnimals", "tilledSoil", "wildRegrow", "plantedTrees"];
function ogArea3(o) { return (o && (o.area === "lagoon" || o.area === "grove" || o.area === "farm")) ? o.area : "haven"; }
function ogKey3(kind, o) {
  const base = ogArea3(o) + ":" + (o.x | 0) + "," + (o.y | 0);
  if (kind === "blocks") return base + "," + (o.z | 0);
  if (kind === "decorations") return base + ":" + o.type;
  if (kind === "wildRegrow") return base + ":" + o.id;
  return base;
}
function mergeOffgrid(r) {
  const og = r && r.offgrid;
  if (!og || typeof og !== "object") return { r: r, had: false };
  const m = Object.assign({}, r);
  delete m.offgrid;
  for (const kind of OG_KINDS) {
    if (!Array.isArray(og[kind]) || !og[kind].length) continue;
    const base = Array.isArray(m[kind]) ? m[kind].slice() : [];
    const seen = new Set(base.filter((o) => o && typeof o === "object").map((o) => ogKey3(kind, o)));
    for (const o of og[kind]) {
      if (!o || typeof o !== "object" || !Number.isFinite(o.x) || !Number.isFinite(o.y)) continue;
      const k = ogKey3(kind, o);
      if (seen.has(k)) continue;
      seen.add(k); base.push(o);
    }
    m[kind] = base;
  }
  const po = og.player, pc = m.playerCell;
  if (po && pc && Number.isFinite(po.x) && Number.isFinite(po.y) && (pc.x | 0) === po.sx && (pc.y | 0) === po.sy && (m.area || "haven") === po.area) m.playerCell = { x: po.x | 0, y: po.y | 0 };
  return { r: m, had: true };
}
function sanitizeState(input) {
  const s = defaultState();
  const _mg = mergeOffgrid(migrateSaveData(input && typeof input === "object" ? input : {}));
  const r = _mg.r;
  s.schemaVersion = SAVE_SCHEMA_VERSION;
  s.schemaVersion = SAVE_SCHEMA_VERSION;
  if (inGrid(r.playerCell)) s.playerCell = { x: r.playerCell.x | 0, y: r.playerCell.y | 0 };
  s.petals = intOr(r.petals, 0); s.seeds = intOr(r.seeds, 3);
  s.unlockedGrove = !!r.unlockedGrove; s.visitedGrove = !!r.visitedGrove;
  s.unlockedZone3 = !!r.unlockedZone3; s.visitedLagoon = !!r.visitedLagoon;
  s.unlockedFarm = !!r.unlockedFarm; s.visitedFarm = !!r.visitedFarm;
  if (!s.unlockedZone3 && s.unlockedGrove && r.quests && r.quests.lagoonDone) s.unlockedZone3 = true;
  if (r.quests && typeof r.quests === "object") {
    s.quests.grove = clamp(intOr(r.quests.grove, 0), 0, 5);
    s.quests.lagoon = clamp(intOr(r.quests.lagoon, 0), 0, 4);
    s.quests.groveDone = !!r.quests.groveDone || s.unlockedGrove && !!r.unlockedGrove && s.quests.grove >= 5;
    s.quests.lagoonDone = !!r.quests.lagoonDone;
    s.quests.farm = clamp(intOr(r.quests.farm, 0), 0, 5);
    s.quests.farmDone = !!r.quests.farmDone;
    if (s.quests.farmDone) { s.unlockedFarm = true; s.quests.farm = 5; }
    if (s.quests.groveDone) { s.unlockedGrove = true; s.quests.grove = 5; }
    if (s.quests.lagoonDone) { s.unlockedZone3 = true; s.unlockedGrove = true; s.quests.lagoon = 4; }
  }
  if (s.unlockedZone3) { s.unlockedGrove = true; if (!s.quests.lagoonDone) { /* keep progress */ } }
  if (s.quests.groveDone) s.unlockedFarm = true;
  // Compatibilità vecchi salvataggi: sblocco Boschetto già ottenuto senza catena quest
  if (s.unlockedGrove && !s.quests.groveDone && r.quests == null) { s.quests.groveDone = true; s.quests.grove = 5; }
  s.area = (r.area === "farm" && s.unlockedFarm) ? "farm" : ((r.area === "lagoon" && s.unlockedZone3) ? "lagoon" : ((r.area === "grove" && s.unlockedGrove) ? "grove" : "haven"));
  s.inHouse = false;
  if (Array.isArray(r.discovered)) {
    const allWild = [...WILD_FLOWERS, ...GROVE_WILD_FLOWERS, ...LAGOON_WILD_FLOWERS];
    for (const id of r.discovered) if (allWild.some((f) => f.id === id) && !s.discovered.includes(id)) s.discovered.push(id);
  }
  if (Array.isArray(r.plants)) {
    const used = new Set();
    for (const p of r.plants) {
      if (s.plants.length >= 400) break;
      if (s.plants.length >= 400) break;
      if (!p || !inGrid(p)) continue;
      const pa = p.area === "grove" ? "grove" : (p.area === "lagoon" ? "lagoon" : (p.area === "farm" ? "farm" : "haven"));
      const px = p.x | 0, py = p.y | 0;
      const k = pa + ":" + px + "," + py;
      if (used.has(k)) continue;
      used.add(k);
      s.plants.push({
        uid: intOr(p.uid, s.nextPlantId, 1), x: p.x | 0, y: p.y | 0,
        type: FLOWER_COLORS[p.type] ? p.type : "common",
        plantedAt: (typeof p.plantedAt === "number" && Number.isFinite(p.plantedAt)) ? Math.min(Date.now(), p.plantedAt) : Date.now(),
        bonusMs: intOr(p.bonusMs, 0), ...(p.ripe ? { ripe: true } : {}), watered: !!p.watered,
        area: p.area === "grove" ? "grove" : (p.area === "lagoon" ? "lagoon" : (p.area === "farm" ? "farm" : "haven"))
      });
    }
  }
  if (Array.isArray(r.decorations)) {
    const occupied = new Set();
    for (const d of r.decorations) {
      if (s.decorations.length >= 400) break;
      if (!d || !DECO_DEFS[d.type] || !inGrid(d)) continue;
      const rot = intOr(d.rot, 0) % 4;
      const cells = decoCellsFor(d.type, d, rot);
      const dArea = ogArea3(d); // occupazione PER AREA (prima era globale: oggetti di aree diverse sulla stessa cella venivano scartati)
      if (cells.some((c) => !inGrid(c) || occupied.has(dArea + ":" + c.x + "," + c.y))) continue;
      cells.forEach((c) => occupied.add(dArea + ":" + c.x + "," + c.y));
      const dec = { uid: intOr(d.uid, s.nextDecoId, 1), type: d.type, x: d.x | 0, y: d.y | 0, rot, area: d.area === "grove" ? "grove" : (d.area === "lagoon" ? "lagoon" : (d.area === "farm" ? "farm" : "haven")) };
      if (d.type === "vase" && FLOWER_COLORS[d.flower]) dec.flower = d.flower;
      s.decorations.push(dec);
    }
  }
  if (Array.isArray(r.farmAnimals)) {
    const usedA = new Set();
    for (const a of r.farmAnimals) {
      if (!a) continue;
      // Gemello 2D: se l'animale porta le coordinate originali (ox/oy) si ripristinano quelle
      const sc = (Number.isFinite(a.ox) && Number.isFinite(a.oy)) ? { x: a.ox, y: a.oy } : { x: a.x, y: a.y };
      if (!inGrid(sc) || (a.kind !== "chicken" && a.kind !== "cow")) continue;
      const ka = a.kind + ":" + sc.x + "," + sc.y;
      if (usedA.has(ka)) continue;
      usedA.add(ka);
      s.farmAnimals.push({ uid: intOr(a.uid, s.nextFarmAnimalId, 1), kind: a.kind, x: clamp(sc.x | 0, 2, GRID_W - 7), y: clamp(sc.y | 0, 2, GRID_H - 3), readyAt: (typeof a.readyAt === "number" && Number.isFinite(a.readyAt)) ? a.readyAt : 0, fedAt: (typeof a.fedAt === "number" && Number.isFinite(a.fedAt)) ? a.fedAt : 0 }); // clamp: niente animali fuori portata ai bordi (vecchie galline a x=42/44)
    }
    s.nextFarmAnimalId = Math.max(intOr(r.nextFarmAnimalId, 1, 1), 1 + s.farmAnimals.reduce((m, a) => Math.max(m, a.uid), 0));
  }
  s.nextPlantId = Math.max(intOr(r.nextPlantId, 1, 1), 1 + s.plants.reduce((m, p) => Math.max(m, p.uid), 0));
  s.nextDecoId = Math.max(intOr(r.nextDecoId, 1, 1), 1 + s.decorations.reduce((m, d) => Math.max(m, d.uid), 0));
  if (Array.isArray(r.blocks)) {
    const used = new Set();
    for (const b of r.blocks) {
      if (s.blocks.length >= 5000) break;
      if (!b || !BLOCK_DEFS[b.type] || !inGrid(b)) continue;
      const lvl = intOr(b.z, 0);
      if (lvl > 12) continue;
      const k = b.x + "," + b.y + "," + lvl + "," + (b.area === "grove" ? "grove" : (b.area === "lagoon" ? "lagoon" : (b.area === "farm" ? "farm" : "haven")));
      if (used.has(k)) continue;
      used.add(k);
      s.blocks.push({ x: b.x | 0, y: b.y | 0, z: lvl, type: b.type, area: b.area === "grove" ? "grove" : (b.area === "lagoon" ? "lagoon" : (b.area === "farm" ? "farm" : "haven")) });
    }
  }
  if (r.blockStock && typeof r.blockStock === "object") {
    for (const k of Object.keys(BLOCK_DEFS)) s.blockStock[k] = Math.max(0, intOr(r.blockStock[k], 0));
  }
  if (r.bonds && typeof r.bonds === "object") for (const def of PET_DEFS) s.bonds[def.id] = intOr(r.bonds[def.id], 0);
  if (r.petXP && typeof r.petXP === "object") for (const def of PET_DEFS) s.petXP[def.id] = intOr(r.petXP[def.id], 0);
  else for (const def of PET_DEFS) s.petXP[def.id] = Math.max(s.petXP[def.id] || 0, (s.bonds[def.id] || 0) * 10);
  if (r.petLevel && typeof r.petLevel === "object") for (const def of PET_DEFS) s.petLevel[def.id] = clamp(intOr(r.petLevel[def.id], 1), 1, 10);
  else for (const def of PET_DEFS) s.petLevel[def.id] = 1;
  if (Array.isArray(r.ownedPets)) s.ownedPets = [...new Set(r.ownedPets.filter((id) => PET_DEFS.some((p) => p.id === id)))];
  s.petSlots = clamp(intOr(r.petSlots, 1, 1), 1, 4);
  if (Array.isArray(r.sideDone)) s.sideDone = [...new Set(r.sideDone.filter((id) => SIDE_QUESTS.some((q) => q.id === id)))];
  if (Array.isArray(r.craftCosmetics)) s.craftCosmetics = [...new Set(r.craftCosmetics.filter((id) => COSMETIC_CRAFT_DEFS[id]))];
  if (s.sideDone.includes("q_slot2")) s.petSlots = Math.max(s.petSlots, 2);
  if (s.sideDone.includes("q_slot3")) s.petSlots = Math.max(s.petSlots, 3);
  if (s.sideDone.includes("q_slot4")) s.petSlots = Math.max(s.petSlots, 4);
  const progressed = s.discovered.length > 0 || s.stats.harvested > 0 || s.unlockedGrove || Object.values(s.bonds).some((v) => v > 0);
  if (!Array.isArray(r.ownedPets) && progressed) s.ownedPets = ["mochi", "clover"];
  if (Array.isArray(r.activePets)) {
    const valid = r.activePets.filter((id) => PET_DEFS.some((p) => p.id === id) && s.ownedPets.includes(id));
    s.activePets = [...new Set(valid)].slice(0, s.petSlots);
  } else s.activePets = s.ownedPets.slice(0, Math.min(2, s.petSlots));
  if (r.cosmetics && typeof r.cosmetics === "object") {
    const c = r.cosmetics;
    const hexOk = (v) => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
    if (FORMS[c.form]) s.cosmetics.form = c.form;
    if (OUTFITS[c.outfit]) s.cosmetics.outfit = c.outfit;
    if (HATS[c.hat]) s.cosmetics.hat = c.hat;
    if (ACCESSORIES[c.accessory]) s.cosmetics.accessory = c.accessory;
    if (PET_SCARVES[c.petScarf]) s.cosmetics.petScarf = c.petScarf;
    if (typeof c.fur === "string" && c.fur) s.cosmetics.fur = c.fur;
    // Editor pixel: validazione unica nel motore LHChar (stessa per 3D e 2D)
    Object.assign(s.cosmetics, LHChar.sanitize(c, s.cosmetics));
    if (PET_ACCESSORIES[c.petAccessory]) s.cosmetics.petAccessory = c.petAccessory;
    // Migrazione dai vecchi salvataggi: outfit 2D -> colori; avatar -> pelle/capelli
    if (!OUTFIT_STYLES[c.outfitStyle] && OUTFITS[c.outfit]) {
      s.cosmetics.topColor = OUTFITS[c.outfit].shirt;
      s.cosmetics.bottomColor = OUTFITS[c.outfit].pants;
      s.cosmetics.shoesColor = OUTFITS[c.outfit].shoes;
    }
    if (!SKINS.some((t) => t.id === c.skin)) {
      const av0 = ({ warm: "warm", mint: "mint", violet: "violet", sage: "mint", rose: "warm" })[r.avatar] || "warm";
      s.cosmetics.skin = av0 === "mint" ? "tone3" : (av0 === "violet" ? "tone1" : "tone2");
      if (!hexOk(c.hairColor)) s.cosmetics.hairColor = AVATAR_STYLES[av0].hair;
    }
  }
  // --- Nuovi campi: risorse, strumenti, hotbar, terra zappata, fiori raccolti ---
  if (r.resources && typeof r.resources === "object") {
    for (const k of Object.keys(s.resources)) if (typeof r.resources[k] === "number") s.resources[k] = clamp(Math.max(0, intOr(r.resources[k], 0)), 0, 1000000);
  }
  if (r.tools && typeof r.tools === "object") for (const k of Object.keys(s.tools)) s.tools[k] = !!r.tools[k];
  if (r.toolLevel && typeof r.toolLevel === "object") for (const k of Object.keys(s.toolLevel)) s.toolLevel[k] = Math.max(1, intOr(r.toolLevel[k], 1));
  // Hotbar canonica: 4 strumenti + slot 5 zaino + slot 6 martello + slot 7 libro quest (ignora vecchi salvataggi con deco in hotbar)
  s.hotbar = ["axe", "shears", "pickaxe", "hoe", "backpack", "hammer", "questbook"];
  s.hotbarSel = clamp(intOr(r.hotbarSel, 0), 0, 6);
  if (s.hotbarSel >= 4) s.hotbarSel = 0; // zaino/martello/libro non restano "in mano" dopo reload (niente build-mode fantasma)
  s.emptyHand = !!r.emptyHand;
  if (r.decoStock && typeof r.decoStock === "object") {
    for (const k of Object.keys(DECO_DEFS)) s.decoStock[k] = Math.max(0, intOr(r.decoStock[k], 0));
  }
  if (Array.isArray(r.tilledSoil)) {
    for (const t of r.tilledSoil) if (inGrid(t)) s.tilledSoil.push({ x: t.x | 0, y: t.y | 0, wet: !!t.wet, expires: typeof t.expires === "number" && Number.isFinite(t.expires) ? t.expires : null, area: (t.area === "grove" || t.area === "lagoon" || t.area === "farm" || t.area === "haven") ? t.area : "haven" });
  }
  if (Array.isArray(r.wildFlowersCollected)) {
    const allWild = [...WILD_FLOWERS.map((f) => ({ ...f, area: "haven" })), ...GROVE_WILD_FLOWERS.map((f) => ({ ...f, area: "grove" })), ...LAGOON_WILD_FLOWERS.map((f) => ({ ...f, area: "lagoon" }))];
    for (const id of r.wildFlowersCollected) {
      if (typeof id !== "string") continue;
      if (id.includes(":")) { if (!s.wildFlowersCollected.includes(id)) s.wildFlowersCollected.push(id); continue; }
      // Vecchio formato (solo id): espandi a tutte le posizioni con quell'id = raccolta permanente a mano
      for (const f of allWild) if (f.id === id) { const k = f.area + ":" + f.id + ":" + f.x + "," + f.y; if (!s.wildFlowersCollected.includes(k)) s.wildFlowersCollected.push(k); }
    }
  }
  if (Array.isArray(r.wildRegrow)) {
    for (const w of r.wildRegrow) {
      if (!w || !inGrid(w) || !FLOWER_COLORS[w.id]) continue;
      const area = w.area === "grove" ? "grove" : (w.area === "lagoon" ? "lagoon" : (w.area === "farm" ? "farm" : "haven"));
      const respawnAt = (typeof w.respawnAt === "number" && Number.isFinite(w.respawnAt)) ? w.respawnAt : Date.now();
      if (respawnAt > Date.now()) s.wildRegrow.push({ area, id: w.id, x: w.x | 0, y: w.y | 0, respawnAt });
    }
  }
  if (Array.isArray(r.pendingSpawns)) {
    for (const p of r.pendingSpawns) {
      if (!p || (p.kind !== "rock" && p.kind !== "firefly")) continue;
      if (typeof p.respawnAt !== "number" || !Number.isFinite(p.respawnAt)) continue;
      const area = p.area === "grove" ? "grove" : (p.area === "lagoon" ? "lagoon" : (p.area === "farm" ? "farm" : "haven"));
      s.pendingSpawns.push({ kind: p.kind, area, respawnAt: p.respawnAt });
      if (s.pendingSpawns.length >= 32) break;
    }
  }
  for (const field of ["removedRocks", "removedFireflies"]) {
    if (Array.isArray(r[field])) {
      for (const k of r[field]) {
        if (typeof k === "string" && /^(haven|grove|lagoon|farm):\d+,\d+$/.test(k) && !s[field].includes(k)) s[field].push(k);
        if (s[field].length >= 300) break;
      }
    }
  }
  if (r.petBondCd && typeof r.petBondCd === "object") {
    for (const def of PET_DEFS) if (typeof r.petBondCd[def.id] === "number" && Number.isFinite(r.petBondCd[def.id])) s.petBondCd[def.id] = r.petBondCd[def.id];
  }
  if (r.foodBuff && typeof r.foodBuff === "object" && typeof r.foodBuff.until === "number" && r.foodBuff.until > Date.now()) {
    s.foodBuff = { until: r.foodBuff.until, speed: clamp(typeof r.foodBuff.speed === "number" ? r.foodBuff.speed : 1.15, 1, 1.4) };
  }
  // Wallet petali unificato: migrazione una tantum dai vecchi doppi contatori (state.petals + resources.petals)
  if (!r.petalsUnified) s.petals = (s.petals || 0) + intOr(r.resources && r.resources.petals, 0);
  s.petalsUnified = true;
  s.resources.petals = s.petals;
  // Ricette: sempre quelle del codice corrente (chiavi deco con recipe valida), mai quelle salvate nel salvataggio
  s.craftingRecipes = {};
  for (const [k, def] of Object.entries(DECO_DEFS)) if (def.recipe) s.craftingRecipes[k] = { ...def.recipe };
  if (Array.isArray(r.cutTrees)) {
    for (const k of r.cutTrees) {
      if (typeof k === "string" && /^(haven|grove|lagoon|farm):\d+,\d+$/.test(k)) { if (!s.cutTrees.includes(k)) s.cutTrees.push(k); }
      else if (k && typeof k === "object" && inGrid(k)) { const kk = (k.area === "grove" || k.area === "lagoon" || k.area === "farm" ? k.area : "haven") + ":" + (k.x | 0) + "," + (k.y | 0); if (!s.cutTrees.includes(kk)) s.cutTrees.push(kk); }
    }
  }
  if (Array.isArray(r.plantedTrees)) {
    const seenT = new Set();
    for (const t of r.plantedTrees) {
      if (!t || !inGrid(t)) continue;
      const area = t.area === "grove" ? "grove" : (t.area === "lagoon" ? "lagoon" : (t.area === "farm" ? "farm" : "haven"));
      const k = area + ":" + (t.x | 0) + "," + (t.y | 0);
      if (seenT.has(k)) continue;
      seenT.add(k);
      s.plantedTrees.push({ x: t.x | 0, y: t.y | 0, area });
    }
  }
  if (SEASONS.includes(r.season)) s.season = r.season;
  s.weatherAuto = r.weatherAuto === true || r.weather === "automatico";
  const actual = (WEATHERS.includes(r.weatherActual) && r.weatherActual !== "automatico") ? r.weatherActual
    : ((WEATHERS.includes(r.weather) && r.weather !== "automatico") ? r.weather : "sole");
  s.weatherActual = actual;
  s.weather = s.weatherAuto ? "automatico" : actual;
  s.weatherElapsed = clamp(typeof r.weatherElapsed === "number" && Number.isFinite(r.weatherElapsed) ? r.weatherElapsed : 0, 0, 90);
  if (typeof r.timeOfDay === "number" && Number.isFinite(r.timeOfDay)) s.timeOfDay = ((r.timeOfDay % 1) + 1) % 1;
  const avatarMap = { warm: "warm", mint: "mint", violet: "violet", sage: "mint", rose: "warm" };
  s.avatar = avatarMap[r.avatar] || "warm";
  s.music = clamp(intOr(r.music, 70), 0, 100); s.effects = clamp(intOr(r.effects, 80), 0, 100);
  s.vibration = r.vibration !== false;
  s.reducedMotion = typeof r.reducedMotion === "boolean" ? r.reducedMotion : !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  s.zoom = (typeof r.zoom === "number" && Number.isFinite(r.zoom)) ? clamp(r.zoom, 0.6, 1.8) : 1;
  s.sens = (typeof r.sens === "number" && Number.isFinite(r.sens)) ? clamp(r.sens, 0.4, 2) : 1;
  s.invertY = !!r.invertY;
  s.fov = (typeof r.fov === "number" && Number.isFinite(r.fov)) ? clamp(r.fov, 50, 90) : 68;
  s.gfx = ["alta", "media", "bassa"].includes(r.gfx) ? r.gfx : "alta";
  s.textScale = (typeof r.textScale === "number" && Number.isFinite(r.textScale)) ? clamp(r.textScale, 0.85, 1.3) : 1;
  s.petMode = ["follow", "stay", "search"].includes(r.petMode) ? r.petMode : "follow";
  s.dailyDate = typeof r.dailyDate === "string" ? r.dailyDate : "";
  s.dailyBase = (r.dailyBase && typeof r.dailyBase === "object") ? r.dailyBase : null;
  if (Array.isArray(r.dailyDone)) s.dailyDone = r.dailyDone.filter((x) => typeof x === "string");
  if (Array.isArray(r.achv)) s.achv = r.achv.filter((x) => typeof x === "string");
  if (Array.isArray(r.chapters)) s.chapters = r.chapters.filter((x) => typeof x === "string");
  s.checksum = typeof r.checksum === "string" ? r.checksum : null;
  if (r.stats && typeof r.stats === "object") for (const k of Object.keys(s.stats)) s.stats[k] = intOr(r.stats[k], 0);
  Object.defineProperty(s, "_checksumOk", { value: !s.checksum || _mg.had || s.checksum === computeSaveChecksum(s), enumerable: false, configurable: true });
  return s;
}
function tryParse(raw) {
  try { const o = JSON.parse(raw); return (o && typeof o === "object") ? o : null; } catch (e) { return null; }
}
function loadState() {
  const meta = readSlotsMeta();
  if (meta) {
    const raw = storage.get(slotKey(activeSlot));
    const parsed = tryParse(raw);
    const canonRaw = storage.get(SAVE_KEY);
    const canonParsed = tryParse(canonRaw);
    if (parsed || canonParsed) {
      // Vince il più recente (savedAt): se la 2D ha salvato dopo, il suo stato aggiorna lo slot
      if (parsed && canonParsed && canonRaw !== raw) {
        if ((canonParsed.savedAt || 0) > (parsed.savedAt || 0)) {
          storage.set(slotKey(activeSlot), canonRaw);
          return sanitizeState(canonParsed);
        }
        storage.set(SAVE_KEY, raw);
        return sanitizeState(parsed);
      }
      if (parsed) {
        if (canonRaw !== raw) storage.set(SAVE_KEY, raw);
        return sanitizeState(parsed);
      }
      storage.set(slotKey(activeSlot), canonRaw);
      return sanitizeState(canonParsed);
    }
    // Uno slot attivo corrotto o vuoto deve poter recuperare il backup prima di azzerare.
    const bakRaw = storage.get(BACKUP_KEY);
    const bak = tryParse(bakRaw);
    if (bak) {
      storage.set(slotKey(activeSlot), bakRaw);
      storage.set(SAVE_KEY, bakRaw);
      return sanitizeState(bak);
    }
    storage.remove(SAVE_KEY); storage.remove(TEMP_KEY);
    return defaultState();
  }
  const main = tryParse(storage.get(SAVE_KEY));
  if (main) {
    // Migrazione legacy: il salvataggio esistente diventa lo slot 1
    activeSlot = 1;
    storage.set(slotKey(1), storage.get(SAVE_KEY));
    writeSlotsMeta();
    return sanitizeState(main);
  }
  const bak = tryParse(storage.get(BACKUP_KEY));
  if (bak) {
    activeSlot = 1;
    storage.set(slotKey(1), storage.get(BACKUP_KEY));
    writeSlotsMeta();
    return sanitizeState(bak);
  }
  activeSlot = 1; writeSlotsMeta();
  return defaultState();
}
let state = loadState();
let dirty = false, saveTimer = 0, hudTimer = 0;
let suppressSaveUntilReload = false; // durante switchSlot/deleteSlot: visibilitychange/autosave non devono risalvare lo stato vecchio dopo il reload
function markDirty() { dirty = true; }
let lastBackupAt = 0, lastQuotaToastAt = 0, lastSaveAt = 0; // backup ruotato al massimo ogni 60s: altrimenti ogni autosave sovrascriveva l'unica copia valida
function notifySaveFailure(e) {
  R.lastSaveLabel = "⚠️ Salvataggio non riuscito";
  const now = Date.now();
  if (now - lastQuotaToastAt < 30000) return;
  lastQuotaToastAt = now;
  const quota = e && (e.name === "QuotaExceededError" || e.code === 22 || e.code === 1014);
  showToast(quota
    ? "⚠️ Spazio esaurito: impossibile salvare. Libera spazio o esporta il salvataggio."
    : "Errore salvataggio: il progresso NON è stato salvato su disco.", 5000);
}
function stableStringify(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return "[" + v.map(stableStringify).join(",") + "]";
  const parts = [];
  for (const k of Object.keys(v).sort()) {
    if (v[k] === undefined) continue;
    parts.push(JSON.stringify(k) + ":" + stableStringify(v[k]));
  }
  return "{" + parts.join(",") + "}";
}
function computeSaveChecksum(st) {
  const c = { ...st };
  delete c.checksum; delete c.savedAt;
  const str = stableStringify(c);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}
function saveGame(force) {
  if (suppressSaveUntilReload) return;
  syncPetals(); // wallet canonico state.petals -> specchio resources.petals prima di qualsiasi scrittura
  if (!dirty && !force) return;
  try {
    state.savedAt = Date.now();
    state.checksum = computeSaveChecksum(sanitizeState(state)); // canonico: stesso hash al ricaricamento (stato sanificato)
    const payload = JSON.stringify(state);
    const current = storage.get(SAVE_KEY);
    if (!force && current === payload && storage.get(slotKey(activeSlot)) === payload) { dirty = false; return; }
    const now0 = Date.now();
    if (!force && now0 - lastSaveAt < 2500) return;
    const now = now0;
    if (current && current !== payload && now - lastBackupAt >= 60000 && tryParse(current)) {
      storage.set(BACKUP_KEY, current);
      lastBackupAt = now;
    }
    storage.set(TEMP_KEY, payload);
    if (storage.get(TEMP_KEY) === payload) {
      storage.set(SAVE_KEY, payload);
      storage.remove(TEMP_KEY);
    } else {
      storage.set(SAVE_KEY, payload);
    }
    storage.set(slotKey(activeSlot), payload);
    writeSlotsMeta();
    R.lastSaveLabel = storage.persistent ? ("💾 Salvato " + new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })) : "⚠️ Solo in memoria (chiudi = perdi tutto)";
    if (storage.failed || storage.get(SAVE_KEY) !== payload) { notifySaveFailure(storage.error); return; }
    if (!force) lastSaveAt = now0;
    dirty = false;
  } catch (e) {
    console.error("Save failed:", e);
    notifySaveFailure(e);
  }
}

// Pagehide: salva anche se l'utente chiude la scheda
window.addEventListener("pagehide", () => { saveGame(true); });
// Storage listener: sync tra schede aperte (con conferma se il salvataggio remoto è più recente)
window.addEventListener("storage", (e) => {
  if (e.key === SAVE_KEY && e.newValue) {
    const parsed = tryParse(e.newValue);
    if (parsed && parsed.savedAt && (!state.savedAt || parsed.savedAt > state.savedAt)) {
      if (R._syncPromptOpen) return;
      R._syncPromptOpen = true;
      const when = new Date(parsed.savedAt).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
      confirmCustom("Un'altra scheda ha salvato una versione più recente (" + when + "). Sincronizzare questa scheda? Il progresso locale non ancora salvato andrà perso.").then((yes) => {
        R._syncPromptOpen = false;
        if (!yes) { showToast("Sincronizzazione annullata: continui con la tua partita in questa scheda."); return; }
        state = sanitizeState(parsed);
        restoreStaticNodes(); applyRemovedNodes(); // riallinea rocce/lucciole allo stato remoto
        if (state.foodBuff && state.foodBuff.until > Date.now()) { R.foodBuffUntil = state.foodBuff.until; R.foodSpeed = state.foodBuff.speed || 1.15; } else { R.foodBuffUntil = 0; }
        // Riallinea anche il runtime (posizione/camera/pet/stato piazzamento), non solo i dati
        R.fishing = null;
        if (R.placeMode) exitPlacement(false);
        R.buildMode = false; R.buildUndo = []; R.buildRedo = [];
        const sc = cellToWorld(state.playerCell.x, state.playerCell.y);
        R.pos.x = sc.x; R.pos.z = sc.z;
        resetFollowers(R.pos);
        closeInvPanel(); closeStylePanel(); closeQuestPanel();
        refreshBar();
        showToast("Salvataggio sincronizzato da un'altra scheda.", 3000);
      });
    }
  }
});
// ---------- Slot di salvataggio (3) e reset ----------
function listSlots() {
  const out = [];
  for (let n = 1; n <= 3; n++) {
    const parsed = tryParse(storage.get(slotKey(n)));
    if (parsed) {
      const st = sanitizeState(parsed);
      out.push({
        n, exists: true, active: n === activeSlot, savedAt: parsed.savedAt || null,
        petals: st.petals, harvested: st.stats.harvested, placed: st.decorations.length, area: st.area
      });
    } else {
      out.push({ n, exists: false, active: n === activeSlot, savedAt: null });
    }
  }
  return out;
}
function syncCanonToSlot(n) {
  const raw = storage.get(slotKey(n));
  if (raw && tryParse(raw)) {
    storage.set(SAVE_KEY, raw);
  } else {
    storage.remove(SAVE_KEY); storage.remove(BACKUP_KEY); storage.remove(TEMP_KEY);
  }
}
function switchSlot(n, fresh) {
  saveGame(true);
  if (fresh) {
    // Nuovo salvataggio: elimina OGNI traccia del salvataggio sostituito (slot, canonica, backup, temp),
    // così al riavvio loadState parte da defaultState(): Rifugio/spawn iniziale, consumabili a 0, nessuna decorazione, missioni azzerate.
    storage.remove(slotKey(n));
    storage.remove(SAVE_KEY); storage.remove(BACKUP_KEY); storage.remove(TEMP_KEY);
  }
  activeSlot = n; writeSlotsMeta();
  if (!fresh) syncCanonToSlot(n);
  suppressSaveUntilReload = true; // resta attivo finche la pagina non si ricarica (vedi pageshow)
  location.reload();
}
function deleteSlot(n) {
  const wasActive = (n === activeSlot);
  storage.remove(slotKey(n));
  if (wasActive) {
    const next = listSlots().find((s) => s.exists && s.n !== n);
    activeSlot = next ? next.n : 1;
    writeSlotsMeta();
    syncCanonToSlot(activeSlot);
  }
  suppressSaveUntilReload = true; // resta attivo finche la pagina non si ricarica (vedi pageshow)
  location.reload();
}
function resetCurrentSave() {
  restoreStaticNodes();
  storage.remove(slotKey(activeSlot));
  storage.remove(SAVE_KEY); storage.remove(BACKUP_KEY); storage.remove(TEMP_KEY);
  state = defaultState();
  dirty = false;
  if (R.placeMode) exitPlacement(false);
  R.buildMode = false;
  R.petTrail = []; R.petPosById = {}; R.beacon = null; R.particles = []; R.target = null;
  R.yaw = Math.PI; R.pitch = -0.03; R.view = "fp";
  const start = cellToWorld(state.playerCell.x, state.playerCell.y);
  R.pos.x = start.x; R.pos.z = start.z;
  resetFollowers(R.pos);
  saveGame(true);
  refreshBar(); updateHud();
  if ($("stylePanel").classList.contains("open")) renderStylePanel();
  showToast("Salvataggio azzerato: nuova partita dallo slot " + activeSlot + ".");
}
// Esporta/Importa salvataggio JSON (stesso formato della 2D: stato completo, sanificato all'import).
function serializeSave3D() { return JSON.stringify(state, null, 2); }
function parseImportSave3D(raw) {
  let data = null;
  try { data = typeof raw === "string" ? JSON.parse(raw) : raw; } catch (e) { return null; }
  if (data && typeof data === "object" && data.state && typeof data.state === "object") data = data.state;
  if (!data || typeof data !== "object") return null;
  if (!data.playerCell && !data.version && !data.resources && !data.petals && data.petals === undefined) return null;
  return sanitizeState(data);
}
function applyImportSave3D(clean) {
  if (!clean) return false;
  if (typeof clean !== "object") return false;
  const currentRaw = storage.get(SAVE_KEY);
  if (currentRaw && tryParse(currentRaw)) storage.set(BACKUP_KEY, currentRaw);
  const payload = JSON.stringify(clean);
  const okA = storage.set(SAVE_KEY, payload);
  const okB = storage.set(slotKey(activeSlot), payload);
  if (!okA || !okB || storage.failed) {
    // Non sostituire lo stato in memoria finche i dati non sono stati scritti.
    showToast("Importazione non salvata: la memoria locale non ha scritto il nuovo stato. La partita corrente resta invariata.");
    return false;
  }
  suppressSaveUntilReload = true;
  state = clean;
  restoreStaticNodes();
  storage.remove(TEMP_KEY);
  writeSlotsMeta();
  location.reload();
  return true;
}
function furFor(form, furId) {
  const list = FUR_OPTIONS[form] || FUR_OPTIONS.rabbit;
  return list.find((f) => f.id === furId) || list[0];
}
function ownedPetIds() {
  ensureQuestState3D();
  return state.ownedPets.filter((id) => PET_DEFS.some((p) => p.id === id));
}
function petDef(id) { return PET_DEFS.find((p) => p.id === id) || PET_DEFS[0]; }
function activePetIds() {
  const owned = ownedPetIds();
  const list = (state.activePets || []).filter((id) => owned.includes(id));
  return [...new Set(list)].slice(0, Math.max(1, state.petSlots || 1));
}

// ---------- Runtime ----------
const R = {
  yaw: Math.PI, pitch: -0.04, view: "fp", tpDist: 7,
  pos: { x: 0, z: 0 }, walkPhase: 0, moving: false, stepsAcc: 0,
  keys: {}, joy: { x: 0, y: 0, active: false, id: -1 },
  keyBinds: { up: "KeyW", down: "KeyS", left: "KeyA", right: "KeyD" },
  petTrail: [], petPosById: {}, abilityCd: {}, speedBurstUntil: 0, beacon: null,
  seedType: "common", decoType: "bench", decoRot: 0,
  time: 0, elapsed: 0, target: null, interactCd: {}, toastTimer: null,
  buildMode: false, lastTool: 0, placeMode: null, placeCell: null, placeValid: false,
  mouse: { x: 240, y: 135 }, // coordinate render (480x270): convertite dai clientX/Y in setMouseFromClient
  camPos: { x: 0, y: 2, z: 0 }, particles: [], floaters: [], stamina: 1, exhausted: false, _readyPinged: new Set(), _rainWaterAt: 0, _ambTimer: 0, _dailyTimer: 0, lastInteractCell: null
};
function cellToWorld(cx, cy) { return { x: (cx + 0.5) * TS, z: (cy + 0.5) * TS }; }
function worldToCell(wx, wz) { return { x: Math.floor(wx / TS), y: Math.floor(wz / TS) }; }
function inBoundsCell(c) { return c.x >= 0 && c.x < GRID_W && c.y >= 0 && c.y < GRID_H; }
const _cellKey = (x, y) => x + "," + y;
const TREE_SETS = { haven: new Set(TREES_HAVEN.map((t) => _cellKey(t[0], t[1]))), grove: new Set(TREES_GROVE.map((t) => _cellKey(t[0], t[1]))), lagoon: new Set(LAGOON_TREES.map((t) => _cellKey(t[0], t[1]))) };
const BUSH_SET = new Set(BUSHES.map((t) => _cellKey(t[0], t[1])));
const BED_SET = new Set(BED_CELLS.map((t) => _cellKey(t[0], t[1])));
const PATH_SET = new Set(PATH_CELLS.map((t) => _cellKey(t[0], t[1])));
const POND_SET = new Set(POND_CELLS.map((t) => _cellKey(t[0], t[1])));
const NONSOLID_DECOS = new Set(["rug"]); // decorazioni piatte calpestabili: il tappeto non blocca il passaggio
function isBedCell(c) { return BED_SET.has(_cellKey(c.x, c.y)); }
function isPathCell(c) { return PATH_SET.has(_cellKey(c.x, c.y)); }
function isPondCell(c) { return (state.area === "haven" || state.area === "lagoon") && POND_SET.has(_cellKey(c.x, c.y)); }
function cellTakenByPlaced(cell, ignorePlanted) {
  if (blockAtCellLevel(cell, 0) || decoAtCell(cell) || plantAtCell(cell)) return true;
  if (!ignorePlanted && plantedTreeAt(cell)) return true;
  if ((state.tilledSoil || []).some((t) => t.x === cell.x && t.y === cell.y && (!t.area || t.area === state.area))) return true;
  return false;
}
function treesNow() { return state.area === "lagoon" ? LAGOON_TREES : (state.area === "grove" ? TREES_GROVE : TREES_HAVEN); }
function wildFlowersNow() { return state.area === "lagoon" ? LAGOON_WILD_FLOWERS : (state.area === "grove" ? GROVE_WILD_FLOWERS : WILD_FLOWERS); }
function treeNodesNow() { return state.area === "lagoon" ? LAGOON_TREE_NODES : (state.area === "grove" ? GROVE_TREE_NODES : TREE_NODES); }
function rockNodesNow() { return state.area === "lagoon" ? LAGOON_ROCK_NODES : (state.area === "grove" ? GROVE_ROCK_NODES : ROCK_NODES); }
function fireflySpawnsNow() { return state.area === "lagoon" ? LAGOON_FIREFLY_SPAWNS : (state.area === "grove" ? GROVE_FIREFLY_SPAWNS : FIREFLY_SPAWNS); }
function treeResourceForArea(area) { return area === "lagoon" ? "palewood" : (area === "grove" ? "darkwood" : "wood"); }
function currentHeld() { return state.emptyHand ? "" : (state.hotbar[state.hotbarSel] || ""); }
function heldTool() { const h = currentHeld(); return ["axe", "shears", "pickaxe", "hoe", "hammer"].includes(h) ? h : ""; }
function treeKey(area, x, y) { return area + ":" + x + "," + y; }
// Indice per cella (Map "area|x,y"): ricostruito solo quando cambiano riferimenti/lunghezze degli array di stato,
// così findCenterSpriteTarget (49 celle/frame) e isSolidCell non rifanno ricerche lineari .find/.some a ogni chiamata.
let _cellIndex = null, _cellIndexFp = "";
const _arrIds = new WeakMap(); let _arrSeq = 0;
function _arrId(a) {
  if (!a || typeof a !== "object") return 0;
  let id = _arrIds.get(a);
  if (!id) { id = ++_arrSeq; _arrIds.set(a, id); }
  return id;
}
function _arrFp(a) { // fingerprint: identità array + lunghezza + identità primo/centrale/ultimo elemento (rileva splice/push/pop)
  if (!a || !a.length) return _arrId(a) + ":0";
  return _arrId(a) + ":" + a.length + ":" + _arrId(a[0]) + "," + _arrId(a[a.length >> 1]) + "," + _arrId(a[a.length - 1]);
}
function getCellIndex() {
  const srcs = [state.plants, state.decorations, state.blocks, state.tilledSoil, state.plantedTrees, state.farmAnimals, state.cutTrees,
    TREE_NODES, GROVE_TREE_NODES, LAGOON_TREE_NODES, ROCK_NODES, GROVE_ROCK_NODES, LAGOON_ROCK_NODES];
  const fp = srcs.map(_arrFp).join("|") + "|" + (state.cutTrees ? state.cutTrees.length : 0);
  if (_cellIndex && fp === _cellIndexFp) return _cellIndex;
  const idx = { plants: new Map(), decos: new Map(), blocks: new Map(), blockLvl: new Map(), plantedTrees: new Map(), farmAnimals: new Map(), cutTrees: new Set(state.cutTrees || []), treeNodes: new Map(), rockNodes: new Map() };
  for (const p of state.plants || []) idx.plants.set((p.area || "haven") + "|" + _cellKey(p.x, p.y), p);
  for (const d of state.decorations || []) {
    for (const c of decoCellsFor(d.type, d, d.rot)) idx.decos.set((d.area || "haven") + "|" + _cellKey(c.x, c.y), d);
  }
  for (const b of state.blocks || []) {
    const k = (b.area || "haven") + "|" + _cellKey(b.x, b.y);
    if (!idx.blocks.has(k)) idx.blocks.set(k, []);
    idx.blocks.get(k).push(b);
    idx.blockLvl.set(k + "|" + b.z, b);
  }
  for (const t of state.plantedTrees || []) idx.plantedTrees.set((t.area || "haven") + "|" + _cellKey(t.x, t.y), t);
  for (const a of state.farmAnimals || []) idx.farmAnimals.set(_cellKey(a.x, a.y), a);
  for (const [arr, area] of [[TREE_NODES, "haven"], [GROVE_TREE_NODES, "grove"], [LAGOON_TREE_NODES, "lagoon"]])
    for (const n of arr) idx.treeNodes.set(area + "|" + _cellKey(n.x, n.y), n);
  for (const [arr, area] of [[ROCK_NODES, "haven"], [GROVE_ROCK_NODES, "grove"], [LAGOON_ROCK_NODES, "lagoon"]])
    for (const n of arr) idx.rockNodes.set(area + "|" + _cellKey(n.x, n.y), n);
  _cellIndex = idx; _cellIndexFp = fp;
  return idx;
}
function treeNodeAt(cell, area) { const n = getCellIndex().treeNodes.get((area || state.area) + "|" + _cellKey(cell.x, cell.y)) || null; if (n && (!area || area === state.area) && cellTakenByPlaced(cell, true)) return null; return n; }
function rockNodeAt(cell, area) { const n = getCellIndex().rockNodes.get((area || state.area) + "|" + _cellKey(cell.x, cell.y)) || null; if (n && (!area || area === state.area) && cellTakenByPlaced(cell)) return null; return n; }
function isCutTree(area, x, y) { return getCellIndex().cutTrees.has(treeKey(area, x, y)); }
function plantedTreeAt(cell) { return getCellIndex().plantedTrees.get((state.area || "haven") + "|" + _cellKey(cell.x, cell.y)) || null; }
function wildKey(area, f) { return area + ":" + f.id + ":" + f.x + "," + f.y; }
let _wildRegrowAt = 0;
function refreshWildRegrowth() {
  if (!state.wildRegrow || !state.wildRegrow.length) return;
  const now = Date.now();
  if (now - _wildRegrowAt < 250) return; // chiamata per ogni fiore selvatico: un controllo ogni 250ms basta
  _wildRegrowAt = now;
  const before = state.wildRegrow.length;
  state.wildRegrow = state.wildRegrow.filter((w) => w.respawnAt > now);
  if (state.wildRegrow.length !== before) { markDirty(); }
}
function wildFlowerGone(f) {
  const key = wildKey(state.area, f);
  if ((state.wildFlowersCollected || []).includes(key)) return true;
  if ((state.wildRegrow || []).some((w) => w.area === state.area && w.id === f.id && w.x === f.x && w.y === f.y)) return true;
  const cell = { x: f.x, y: f.y };
  if (cellTakenByPlaced(cell)) return true;
  if (treeNodesNow().some((n) => n.x === f.x && n.y === f.y && !isCutTree(state.area, f.x, f.y))) return true;
  if (rockNodesNow().some((n) => n.x === f.x && n.y === f.y)) return true;
  if (fireflySpawnsNow().some((n) => n.x === f.x && n.y === f.y)) return true;
  return false;
}
const ROCK_SPAWN_CAP = { haven: 16, grove: 14, lagoon: 10 };
const FIREFLY_SPAWN_CAP = { haven: 8, grove: 8, lagoon: 8 };
function nearCriticalCell(cell) {
  const near = (x, y) => Math.max(Math.abs(cell.x - x), Math.abs(cell.y - y)) <= 2;
  for (const p of PATH_CELLS) if (near(p[0], p[1])) return true;
  if (state.area === "haven" && near(PORTAL_HAVEN.x, PORTAL_HAVEN.y)) return true;
  if (state.area === "haven" && near(FARM_PORTAL.x, FARM_PORTAL.y)) return true;
  if (state.area === "grove" && (near(GROTTO_ENTRANCE.x, GROTTO_ENTRANCE.y) || near(LAGOON_PORTAL.x, LAGOON_PORTAL.y))) return true;
  if (state.area === "lagoon" && (near(LAGOON_SPAWN.x, LAGOON_SPAWN.y) || near(GROVE_RETURN.x, GROVE_RETURN.y))) return true;
  if (state.area === "farm" && (near(FARM_SPAWN.x, FARM_SPAWN.y) || near(FARM_RETURN.x, FARM_RETURN.y))) return true;
  return false;
}
function blockedGridNow() {
  const W = GRID_W, H = GRID_H;
  const grid = new Uint8Array(W * H);
  const mark = (x, y) => { if (x >= 0 && x < W && y >= 0 && y < H) grid[y * W + x] = 1; };
  for (const t of treesNow()) mark(t[0], t[1]);
  for (const t of treeNodesNow()) if (!isCutTree(state.area, t.x, t.y)) mark(t.x, t.y);
  for (const r of rockNodesNow()) mark(r.x, r.y);
  for (const b of BUSHES) mark(b[0], b[1]);
  if (state.area === "haven" || state.area === "lagoon") for (const p of POND_CELLS) mark(p[0], p[1]);
  for (const t of (state.plantedTrees || [])) if (t.area === state.area) mark(t.x, t.y);
  for (const d of state.decorations) if (d.area === state.area && !NONSOLID_DECOS.has(d.type)) for (const c of decoCellsFor(d.type, d, d.rot)) mark(c.x, c.y);
  for (const p of state.plants) if ((p.area || "haven") === state.area) mark(p.x, p.y);
  for (const b of state.blocks) if (b.area === state.area && (b.z || 0) === 0 && !NONSOLID_BLOCKS.has(b.type)) mark(b.x, b.y);
  if (state.area === "farm") for (const a of (state.farmAnimals || [])) mark(a.x, a.y);
  return grid;
}
function pathsReachable(extraBlocked) {
  const start = state.area === "farm" ? FARM_SPAWN : (state.area === "lagoon" ? LAGOON_SPAWN : (state.area === "grove" ? GROTTO_ENTRANCE : { x: 12, y: 13 }));
  const W = GRID_W, H = GRID_H;
  const blocked = blockedGridNow();
  if (extraBlocked && extraBlocked.x >= 0 && extraBlocked.x < W && extraBlocked.y >= 0 && extraBlocked.y < H) blocked[extraBlocked.y * W + extraBlocked.x] = 1;
  const seen = new Uint8Array(W * H);
  const queue = new Int32Array(W * H);
  let qh = 0, qt = 0;
  const blockedAt = (x, y) => blocked[y * W + x] === 1;
  const seedCell = inBoundsCell(start) && !blockedAt(start.x, start.y) ? start : findFreeCellNear(start);
  if (inBoundsCell(seedCell) && !blockedAt(seedCell.x, seedCell.y)) { seen[seedCell.y * W + seedCell.x] = 1; queue[qt++] = seedCell.y * W + seedCell.x; }
  while (qh < qt) {
    const cur = queue[qh++];
    const cx = cur % W, cy = (cur / W) | 0;
    if (cx > 0 && !seen[cur - 1] && !blockedAt(cx - 1, cy)) { seen[cur - 1] = 1; queue[qt++] = cur - 1; }
    if (cx < W - 1 && !seen[cur + 1] && !blockedAt(cx + 1, cy)) { seen[cur + 1] = 1; queue[qt++] = cur + 1; }
    if (cy > 0 && !seen[cur - W] && !blockedAt(cx, cy - 1)) { seen[cur - W] = 1; queue[qt++] = cur - W; }
    if (cy < H - 1 && !seen[cur + W] && !blockedAt(cx, cy + 1)) { seen[cur + W] = 1; queue[qt++] = cur + W; }
  }
  const reached = (x, y) => seen[y * W + x] === 1;
  for (const p of PATH_CELLS) { if (!blocked[p[1] * W + p[0]] && !reached(p[0], p[1])) return false; }
  if (state.area === "haven" && !reached(PORTAL_HAVEN.x, PORTAL_HAVEN.y)) return false;
  if (state.area === "grove" && (!reached(GROTTO_ENTRANCE.x, GROTTO_ENTRANCE.y) || !reached(LAGOON_PORTAL.x, LAGOON_PORTAL.y))) return false;
  if (state.area === "lagoon" && (!reached(LAGOON_SPAWN.x, LAGOON_SPAWN.y) || !reached(GROVE_RETURN.x, GROVE_RETURN.y))) return false;
  if (state.area === "farm" && (!reached(FARM_SPAWN.x, FARM_SPAWN.y) || !reached(FARM_RETURN.x, FARM_RETURN.y))) return false;
  return true;
}
function randomFreeCellForSpawn(area, kind) {
  if (kind === "rock" && rockNodesForArea(area).length >= (ROCK_SPAWN_CAP[area] || 10)) return null;
  if (kind === "firefly" && fireflyNodesForArea(area).length >= (FIREFLY_SPAWN_CAP[area] || 8)) return null;
  const savedArea = state.area;
  try {
    state.area = area;
    for (let tries = 0; tries < 120; tries++) {
      const c = { x: 2 + Math.floor(Math.random() * (GRID_W - 4)), y: 2 + Math.floor(Math.random() * (GRID_H - 4)) };
      if (isBedCell(c) || isPathCell(c) || isPondCell(c) || isTreeCell(c) || isBushCell(c)) continue;
      if (plantedTreeAt(c) || decoAtCell(c) || plantAtCell(c) || wildAtCell(c)) continue;
      if ((state.tilledSoil || []).some((t) => t.x === c.x && t.y === c.y && (!t.area || t.area === area))) continue;
      if (area === savedArea) { const pc2 = worldToCell(R.pos.x, R.pos.z); if (Math.max(Math.abs(pc2.x - c.x), Math.abs(pc2.y - c.y)) <= 1) continue; }
      if (blockAtCellLevel(c, 0)) continue;
      if (treeNodesNow().some((n) => n.x === c.x && n.y === c.y) && !isCutTree(area, c.x, c.y)) continue;
      if (rockNodesNow().some((n) => n.x === c.x && n.y === c.y)) continue;
      if (fireflySpawnsNow().some((n) => n.x === c.x && n.y === c.y)) continue;
      if ((state.area === "haven") && c.x === PORTAL_HAVEN.x && c.y === PORTAL_HAVEN.y) continue;
      if ((state.area === "grove") && (c.x === GROTTO_ENTRANCE.x && c.y === GROTTO_ENTRANCE.y || c.x === LAGOON_PORTAL.x && c.y === LAGOON_PORTAL.y)) continue;
      if ((state.area === "lagoon") && (c.x === LAGOON_SPAWN.x && c.y === LAGOON_SPAWN.y || c.x === GROVE_RETURN.x && c.y === GROVE_RETURN.y)) continue;
      if ((state.area === "haven") && c.x === FARM_PORTAL.x && c.y === FARM_PORTAL.y) continue;
      if ((state.area === "farm") && (c.x === FARM_SPAWN.x && c.y === FARM_SPAWN.y || c.x === FARM_RETURN.x && c.y === FARM_RETURN.y)) continue;
      if (area === "farm" && (state.farmAnimals || []).some((a) => a.x === c.x && a.y === c.y)) continue;
      if (nearCriticalCell(c) && !pathsReachable(c)) continue;
      return c;
    }
  } finally { state.area = savedArea; }
  return null;
}
function randomRockTypeForArea(area) {
  const r = Math.random();
  if ((area === "grove" || area === "lagoon") && r < 0.08) return { type: "crystal", yield: 2 };
  if (area === "lagoon" && r < 0.22) return { type: "crystal", yield: 2 };
  if (r < 0.42) return { type: "stone", yield: 3 };
  if (r < 0.67) return { type: "copper", yield: 2 };
  if (r < 0.87) return { type: "iron", yield: 2 };
  return { type: "gold", yield: 1 };
}
function rockNodesForArea(area) { return area === "lagoon" ? LAGOON_ROCK_NODES : (area === "grove" ? GROVE_ROCK_NODES : ROCK_NODES); }
function fireflyNodesForArea(area) { return area === "lagoon" ? LAGOON_FIREFLY_SPAWNS : (area === "grove" ? GROVE_FIREFLY_SPAWNS : FIREFLY_SPAWNS); }
// Respawn rocce/lucciole su timestamp salvati (niente setTimeout): sopravvivono a cambio zona, reload e chiusura pagina.
function recordRemovedNode(kind, area, x, y) {
  const arr = kind === "rock" ? state.removedRocks : state.removedFireflies;
  if (!Array.isArray(arr)) { if (kind === "rock") state.removedRocks = []; else state.removedFireflies = []; }
  const key = (area || state.area) + ":" + x + "," + y;
  const list = kind === "rock" ? state.removedRocks : state.removedFireflies;
  if (!list.includes(key)) list.push(key);
}
function applyRemovedNodes() { // al caricamento: toglie dagli array statici rocce/lucciole già raccolte (persistenza vera, niente resurrect)
  const rr = new Set(state.removedRocks || []), rf = new Set(state.removedFireflies || []);
  if (!rr.size && !rf.size) return;
  const pairsR = [[ROCK_NODES, "haven"], [GROVE_ROCK_NODES, "grove"], [LAGOON_ROCK_NODES, "lagoon"]];
  for (const [arr, area] of pairsR) for (let i = arr.length - 1; i >= 0; i--) if (rr.has(area + ":" + arr[i].x + "," + arr[i].y)) arr.splice(i, 1);
  const pairsF = [[FIREFLY_SPAWNS, "haven"], [GROVE_FIREFLY_SPAWNS, "grove"], [LAGOON_FIREFLY_SPAWNS, "lagoon"]];
  for (const [arr, area] of pairsF) for (let i = arr.length - 1; i >= 0; i--) if (rf.has(area + ":" + arr[i].x + "," + arr[i].y)) arr.splice(i, 1);
}
function schedulePendingSpawn(kind, area, delayMs) {
  if (!Array.isArray(state.pendingSpawns)) state.pendingSpawns = [];
  state.pendingSpawns.push({ kind, area: area || state.area, respawnAt: Date.now() + (delayMs || 0) });
}
function processPendingSpawns() {
  if (!Array.isArray(state.pendingSpawns) || !state.pendingSpawns.length) return;
  const now = Date.now();
  let changed = false;
  state.pendingSpawns = state.pendingSpawns.filter((p) => {
    if (!p || typeof p.respawnAt !== "number" || p.respawnAt > now) return !!(p && typeof p.respawnAt === "number");
    const arr = p.kind === "rock" ? rockNodesForArea(p.area) : fireflyNodesForArea(p.area);
    const cap = p.kind === "rock" ? (ROCK_SPAWN_CAP[p.area] || 10) : (FIREFLY_SPAWN_CAP[p.area] || 8);
    if (arr.length >= cap) { changed = true; return false; }
    const cell = randomFreeCellForSpawn(p.area, p.kind);
    if (!cell) { p.respawnAt = now + 15000; return true; }
    if (p.kind === "rock") { const rt = randomRockTypeForArea(p.area); arr.push({ x: cell.x, y: cell.y, type: rt.type, yield: rt.yield }); }
    else arr.push({ x: cell.x, y: cell.y });
    changed = true;
    return false;
  });
  if (changed) { markDirty(); saveGame(false); }
}
function isTreeCell(c) { const s = TREE_SETS[state.area] || TREE_SETS.haven; return s.has(_cellKey(c.x, c.y)); }
function isBushCell(c) { return BUSH_SET.has(_cellKey(c.x, c.y)); }
function plantAtCell(cell) { if (!cell) return null; return getCellIndex().plants.get((state.area || "haven") + "|" + _cellKey(cell.x, cell.y)) || null; }
function decoAtCell(cell) {
  if (!cell) return null;
  return getCellIndex().decos.get((state.area || "haven") + "|" + _cellKey(cell.x, cell.y)) || null;
}
function blocksAtCell(cell) {
  return getCellIndex().blocks.get((state.area || "haven") + "|" + _cellKey(cell.x, cell.y)) || [];
}
function blockAtCellLevel(cell, lvl) {
  return getCellIndex().blockLvl.get((state.area || "haven") + "|" + _cellKey(cell.x, cell.y) + "|" + lvl) || null;
}
function blockStackHeight(cell) {
  const bs = blocksAtCell(cell);
  return bs.length ? Math.max(...bs.map((b) => b.z)) + 1 : 0;
}
function blockPlacementValid(cell) {
  if (!inBoundsCell(cell) || state.inHouse) return false;
  if (blockStackHeight(cell) === 0) {
    if (isBedCell(cell) || isPondCell(cell) || isTreeCell(cell) || isBushCell(cell)) return false;
    if ((wildAtCell(cell) && !wildFlowerGone(wildAtCell(cell))) || decoAtCell(cell) || plantAtCell(cell) || plantedTreeAt(cell) || tilledAt(cell)) return false; // niente blocchi su fiori non raccolti né su terra zappata (semina nascosta)
    if ((treeNodeAt(cell) && !isCutTree(state.area, cell.x, cell.y)) || rockNodeAt(cell)) return false;
    if (fireflySpawnsNow().some((f) => f.x === cell.x && f.y === cell.y)) return false;
    if (state.area === "haven" && cell.x === 12 && cell.y === 13) return false;
    if (state.area === "haven" && cell.x === PORTAL_HAVEN.x && cell.y === PORTAL_HAVEN.y) return false;
    if (state.area === "grove" && cell.x === GROTTO_ENTRANCE.x && cell.y === GROTTO_ENTRANCE.y) return false;
    if (state.area === "grove" && cell.x === LAGOON_PORTAL.x && cell.y === LAGOON_PORTAL.y) return false;
    if (state.area === "lagoon" && cell.x === LAGOON_SPAWN.x && cell.y === LAGOON_SPAWN.y) return false;
    if (state.area === "lagoon" && cell.x === GROVE_RETURN.x && cell.y === GROVE_RETURN.y) return false;
    if (state.area === "haven" && cell.x === FARM_PORTAL.x && cell.y === FARM_PORTAL.y) return false;
    if (state.area === "farm" && ((cell.x === FARM_SPAWN.x && cell.y === FARM_SPAWN.y) || (cell.x === FARM_RETURN.x && cell.y === FARM_RETURN.y) || farmAnimalAt(cell))) return false;
    if (nearCriticalCell(cell) && !pathsReachable(cell)) return false; // non chiudere strade/portali/spawn con un blocco
  }
  return blockStackHeight(cell) < 13;
}
// ---------- Undo/redo costruzioni (Ctrl+Z / Ctrl+Shift+Z, snapshot dello stato di costruzione) ----------
function buildSnapshot() {
  return JSON.parse(JSON.stringify({
    blocks: state.blocks || [], decorations: state.decorations || [], plantedTrees: state.plantedTrees || [],
    decoStock: state.decoStock || {}, blockStock: state.blockStock || {},
    nextDecoId: state.nextDecoId || 1, sapling: (state.resources && state.resources.sapling) || 0
  }));
}
function pushBuildUndo() {
  if (!R.buildUndo) R.buildUndo = [];
  if (!R.buildRedo) R.buildRedo = [];
  R.buildUndo.push(buildSnapshot());
  if (R.buildUndo.length > 50) R.buildUndo.shift();
  R.buildRedo = [];
}
function applyBuildSnapshot(snap) {
  const c = JSON.parse(JSON.stringify(snap));
  state.blocks = c.blocks; state.decorations = c.decorations; state.plantedTrees = c.plantedTrees;
  state.decoStock = c.decoStock; state.blockStock = c.blockStock; state.nextDecoId = c.nextDecoId;
  if (state.resources) state.resources.sapling = c.sapling || 0;
  markDirty(); saveGame(false); updateHud(); renderHotbar();
  if (R.buildMode) renderBuildPicker();
}
function undoBuild() {
  if (!R.buildUndo || !R.buildUndo.length) { showToast("Niente da annullare: piazza o rimuovi prima qualcosa (Ctrl+Z annulla l'ultima costruzione)."); return; }
  if (!R.buildRedo) R.buildRedo = [];
  R.buildRedo.push(buildSnapshot());
  applyBuildSnapshot(R.buildUndo.pop());
  showToast("↩️ Costruzione annullata. Ctrl+Shift+Z per rifarla.");
}
function redoBuild() {
  if (!R.buildRedo || !R.buildRedo.length) { showToast("Niente da riproporre: Ctrl+Z annulla una costruzione prima di poterla rifare."); return; }
  if (!R.buildUndo) R.buildUndo = [];
  R.buildUndo.push(buildSnapshot());
  applyBuildSnapshot(R.buildRedo.pop());
  showToast("↪️ Costruzione riproposta.");
}
function removeAreaBuild() {
  const area = state.area;
  const removedBlocks = (state.blocks || []).filter((b) => (b.area || "haven") === area);
  const removedDecos = (state.decorations || []).filter((d) => (d.area || "haven") === area);
  if (!removedBlocks.length && !removedDecos.length) { showToast("Nessun blocco o decorazione da rimuovere in quest'area."); return; }
  pushBuildUndo();
  for (const b of removedBlocks) state.blockStock[b.type] = (state.blockStock[b.type] || 0) + 1;
  for (const d of removedDecos) state.decoStock[d.type] = (state.decoStock[d.type] || 0) + 1;
  state.blocks = (state.blocks || []).filter((b) => (b.area || "haven") !== area);
  state.decorations = (state.decorations || []).filter((d) => (d.area || "haven") !== area);
  showToast("🧹 Rimossi " + removedBlocks.length + " blocchi e " + removedDecos.length + " decorazioni da quest'area (tornano in magazzino). Ctrl+Z per annullare.");
  playSfx3D("harvest");
  markDirty(); saveGame(false); updateHud(); renderHotbar(); renderBuildPicker();
}
function placeBlockAt(cell, type, skipUndo) {
  if (!blockPlacementValid(cell)) { showToast("Qui non puoi piazzare un blocco."); return false; }
  if (!skipUndo) pushBuildUndo();
  const lvl = blockStackHeight(cell);
  state.blocks.push({ x: cell.x, y: cell.y, z: lvl, type, area: state.area });
  state.stats.blocksPlaced = (state.stats.blocksPlaced || 0) + 1;
  const w = cellToWorld(cell.x, cell.y);
  spawnParticles(w.x, w.z, BLOCK_H * (lvl + 0.5), 8, "#e8d9b0", "spark");
  markDirty(); saveGame(false); updateHud();
  return true;
}
function removeTopBlock(cell) {
  const bs = blocksAtCell(cell);
  if (!bs.length) return null;
  const top = bs.reduce((a, b) => (b.z > a.z ? b : a), bs[0]);
  state.blocks = state.blocks.filter((b) => b !== top);
  state.blockStock[top.type] = (state.blockStock[top.type] || 0) + 1;
  const w = cellToWorld(cell.x, cell.y);
  spawnParticles(w.x, w.z, BLOCK_H * top.z + 0.8, 10, "#cbb693", "spark");
  markDirty(); saveGame(false); updateHud();
  return top;
}
function wildAtCell(cell) {
  const wildFlowers = wildFlowersNow();
  return wildFlowers.find((f) => f.x === cell.x && f.y === cell.y) || null;
}
function isSolidCell(c) {
  if (!inBoundsCell(c)) return true;
  if (state.inHouse) return false;
  if (isTreeCell(c) || isBushCell(c) || isPondCell(c)) return true;
  const tn = treeNodeAt(c);
  if (tn && !isCutTree(state.area, c.x, c.y)) return true;
  if (rockNodeAt(c)) return true;
  if (plantedTreeAt(c)) return true;
  if (state.area === "farm" && farmAnimalAt(c)) return true;
  const decoHere = decoAtCell(c);
  if (decoHere && !NONSOLID_DECOS.has(decoHere.type)) return true;
  const bb0 = state.blocks ? blockAtCellLevel(c, 0) : null;
  if (bb0 && !NONSOLID_BLOCKS.has(bb0.type)) return true;
  return false;
}
const ROOM = { w: 12, d: 9, door: { x: 6, z: 8.2 }, bed: { x: 2.2, z: 2.0 }, shelf: { x: 10.2, z: 1.8 }, rug: { x: 6, z: 5 }, mirror: { x: 5.2, z: 0.7 }, wardrobe: { x: 1.5, z: 6.5 } };
function solidAtWorld(wx, wz, rad, ignoreCell) {
  if (state.inHouse) {
    if (wx < rad || wz < rad || wx > ROOM.w - rad || wz > ROOM.d - rad) return true;
    const boxes = [
      { x: 0.7, z: 0.9, w: 3.0, d: 1.6 },
      { x: 9.3, z: 0.8, w: 1.9, d: 1.2 },
      { x: 4.4, z: 0.2, w: 1.6, d: 0.9 }
    ];
    for (const b of boxes) {
      if (wx > b.x - rad && wx < b.x + b.w + rad && wz > b.z - rad && wz < b.z + b.d + rad) return true;
    }
    return false;
  }
  const r = rad == null ? 0.38 : rad;
  const cells = [
    { x: Math.floor((wx - r) / TS), y: Math.floor((wz - r) / TS) },
    { x: Math.floor((wx + r) / TS), y: Math.floor((wz - r) / TS) },
    { x: Math.floor((wx - r) / TS), y: Math.floor((wz + r) / TS) },
    { x: Math.floor((wx + r) / TS), y: Math.floor((wz + r) / TS) }
  ];
  return cells.some((c) => isSolidCell(c) && !(ignoreCell && c.x === ignoreCell.x && c.y === ignoreCell.y));
}
function findFreeCellNear(cell) {
  if (!cell || !inBoundsCell(cell)) return { x: 12, y: 13 };
  if (!isSolidCell(cell)) return { x: cell.x, y: cell.y };
  for (let r = 1; r <= 4; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const c = { x: cell.x + dx, y: cell.y + dy };
      if (inBoundsCell(c) && !isSolidCell(c)) return c;
    }
  }
  return { x: cell.x, y: cell.y };
}
function showToast(msg, ms) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  if (R.toastTimer) clearTimeout(R.toastTimer);
  R.toastTimer = setTimeout(() => t.classList.remove("show"), ms || 3200);
}
// SFX leggeri WebAudio (nessun file esterno): contesto creato solo dopo un gesto utente, volume da state.effects.
const Audio3D = { ctx: null, gain: null };
function ensureAudio3D() {
  if (Audio3D.ctx) { if (Audio3D.ctx.state === "suspended") Audio3D.ctx.resume().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    const ac = new AC();
    Audio3D.ctx = ac;
    Audio3D.gain = ac.createGain();
    Audio3D.gain.gain.value = (state.effects || 0) / 100 * 0.9;
    Audio3D.gain.connect(ac.destination);
    Audio3D.musicGain = ac.createGain();
    Audio3D.musicGain.gain.value = (state.music || 0) / 100 * 0.9;
    Audio3D.musicGain.connect(ac.destination);
    startAmbienceNoise();
  } catch (e) { Audio3D.ctx = null; }
}
function tone3D(freq, dur, opts) {
  const ac = Audio3D.ctx;
  if (!ac || !Audio3D.gain) return;
  const o = opts || {};
  const start = ac.currentTime + (o.delay || 0);
  const osc = ac.createOscillator();
  osc.type = o.type || "sine";
  osc.frequency.setValueAtTime(freq, start);
  if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slideTo), start + dur);
  const g = ac.createGain();
  const vol = o.vol == null ? 0.14 : o.vol;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), start + Math.min(0.03, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g); g.connect(o.dest || Audio3D.gain);
  osc.start(start); osc.stop(start + dur + 0.05);
}
function playSfx3D(name) {
  if (!Audio3D.ctx || !state || state.effects <= 0 || document.hidden) return;
  switch (name) {
    case "click": tone3D(660, 0.07, { type: "triangle", vol: 0.1 }); break;
    case "step": tone3D(150 + Math.random() * 50, 0.045, { vol: 0.03 }); break;
    case "plant": tone3D(420, 0.16, { vol: 0.15, slideTo: 640 }); tone3D(840, 0.12, { vol: 0.08, delay: 0.08 }); break;
    case "dig": tone3D(240, 0.13, { type: "triangle", vol: 0.16, slideTo: 140 }); tone3D(330, 0.1, { type: "triangle", vol: 0.1, delay: 0.07 }); break;
    case "harvest": tone3D(523.25, 0.16, { vol: 0.12 }); tone3D(659.25, 0.16, { vol: 0.12, delay: 0.08 }); tone3D(783.99, 0.22, { vol: 0.12, delay: 0.16 }); break;
    case "flower": [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone3D(f, 0.2, { vol: 0.1, delay: i * 0.07 })); break;
    case "error": tone3D(215, 0.14, { type: "triangle", vol: 0.08 }); break;
    case "unlock": [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone3D(f, 0.34, { vol: 0.12, delay: i * 0.11 })); tone3D(261.63, 1.1, { vol: 0.05, delay: 0.05 }); break;
    case "travel": tone3D(392, 0.32, { vol: 0.1, slideTo: 587.33 }); break;
    case "save": tone3D(783.99, 0.09, { vol: 0.08 }); tone3D(1046.5, 0.14, { vol: 0.08, delay: 0.08 }); break;
  }
}
function playStepSurface() { // passi diversi per superficie (§6): erba / sentiero / legno / pietra / acqua
  if (!Audio3D.ctx || !state || state.effects <= 0 || document.hidden) return;
  const c = worldToCell(R.pos.x, R.pos.z);
  if (state.inHouse) { tone3D(190 + Math.random() * 40, 0.06, { type: "triangle", vol: 0.05 }); return; } // legno interno
  if (isPondCell(c)) { tone3D(520, 0.14, { vol: 0.05, slideTo: 210 }); return; } // acqua (dovrebbe essere raro: l'acqua è solida)
  const blk = blockAtCellLevel(c, 0);
  if (blk && !NONSOLID_BLOCKS.has(blk.type)) {
    const stoneLike = ["stone", "brick", "brickStairs", "stoneStairs", "stoneSlab", "stoneRoof", "brickRoof"].includes(blk.type);
    tone3D(stoneLike ? 160 : 250, 0.05, { type: "triangle", vol: 0.05 });
    return;
  }
  if (isPathCell(c)) tone3D(210 + Math.random() * 30, 0.05, { type: "triangle", vol: 0.045 });
  else tone3D(130 + Math.random() * 50, 0.045, { vol: 0.03 });
}
function startAmbienceNoise() { // rumore continuo filtrato: vento/pioggia secondo il meteo (§6)
  const ac = Audio3D.ctx;
  if (!ac || Audio3D.ambGain) return;
  try {
    const len = ac.sampleRate * 2;
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const ch = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; ch[i] = last * 3.2; }
    const src = ac.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filt = ac.createBiquadFilter();
    filt.type = "lowpass"; filt.frequency.value = 420;
    Audio3D.ambGain = ac.createGain();
    Audio3D.ambGain.gain.value = 0.01;
    src.connect(filt); filt.connect(Audio3D.ambGain); Audio3D.ambGain.connect(Audio3D.gain);
    src.start();
  } catch (e) { /* */ }
}
const PENTA_SCALES = {
  haven: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
  grove: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0],
  lagoon: [293.66, 329.63, 392.0, 440.0, 523.25, 587.33],
  farm: [246.94, 277.18, 311.13, 369.99, 415.3, 493.88]
};
let _ambAcc2 = 0, _noteIdx = 2, _nextNoteAt = 0;
function updateAmbienceTick(dt) {
  _ambAcc2 += dt;
  if (_ambAcc2 < 0.5) return;
  _ambAcc2 = 0;
  const ac = Audio3D.ctx;
  if (!ac || document.hidden) return;
  if (Audio3D.musicGain) Audio3D.musicGain.gain.setTargetAtTime((state.music || 0) / 100 * 0.9, ac.currentTime, 0.2);
  if (Audio3D.gain) Audio3D.gain.gain.setTargetAtTime((state.effects || 0) / 100 * 0.9, ac.currentTime, 0.2);
  const w = effectiveWeather();
  const ambVol = state.inHouse ? 0.008 : (w === "temporale" ? 0.14 : w === "vento" ? 0.11 : w === "pioggia" ? 0.09 : w === "neve" ? 0.025 : 0.014);
  if (Audio3D.ambGain) Audio3D.ambGain.gain.setTargetAtTime(ambVol, ac.currentTime, 0.6);
  const now = performance.now();
  if (state.music > 0 && now >= _nextNoteAt) {
    _nextNoteAt = now + 1400 + Math.random() * 1600;
    const scale = PENTA_SCALES[state.area] || PENTA_SCALES.haven;
    _noteIdx = clamp(_noteIdx + (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.25 ? 2 : 1), 0, scale.length - 1);
    const nightDim = daylight() < 0.4 ? 0.55 : 1;
    tone3D(scale[_noteIdx], 1.1, { type: "triangle", vol: 0.055 * nightDim, dest: Audio3D.musicGain });
    if (Math.random() < 0.22) tone3D(scale[Math.max(0, _noteIdx - 2)] * 0.5, 1.6, { type: "sine", vol: 0.04 * nightDim, dest: Audio3D.musicGain, delay: 0.05 });
  }
  // uccelli di giorno / grilli di notte (§6 ambiente)
  if (state.effects > 0 && !state.inHouse) {
    const dl = daylight();
    if (dl > 0.6 && Math.random() < 0.07) {
      const f0 = 2300 + Math.random() * 900;
      for (let i = 0; i < 3; i++) tone3D(f0 + i * 180, 0.09, { vol: 0.018, delay: i * 0.11, slideTo: f0 * 1.18 });
    } else if (dl < 0.4 && Math.random() < 0.14) {
      for (let i = 0; i < 4; i++) tone3D(4200, 0.05, { vol: 0.012, delay: i * 0.08 });
    }
  }
}
let _wxCacheKey = "", _wxCacheVal = "sole";
function effectiveWeather() { // memo per frame: chiamata a ogni sprite in drawSprite
  const k = (state.weatherAuto ? "A" : "M") + "|" + state.weather + "|" + state.weatherActual;
  if (k !== _wxCacheKey) { _wxCacheKey = k; _wxCacheVal = state.weatherAuto ? (state.weatherActual || "sole") : state.weather; }
  return _wxCacheVal;
}
function periodName() {
  const t = state.timeOfDay;
  if (t < 0.22) return "Notte";
  if (t < 0.34) return "Alba";
  if (t < 0.72) return "Giorno";
  if (t < 0.84) return "Tramonto";
  return "Notte";
}
let _dlCacheKey = null, _dlCacheVal = 1;
function daylight() {
  const t = state.timeOfDay;
  if (t === _dlCacheKey) return _dlCacheVal;
  let v;
  if (t < 0.2) v = 0.22;
  else if (t < 0.3) v = lerp(0.22, 1, (t - 0.2) / 0.1);
  else if (t < 0.72) v = 1;
  else if (t < 0.84) v = lerp(1, 0.22, (t - 0.72) / 0.12);
  else v = 0.22;
  _dlCacheKey = t; _dlCacheVal = v;
  return v;
}
function plantGrowth(p, now) { return window.LH_growth(p, now, PLANT_GROWTH_MS, CROP_TYPES, state.season); }
let _readyToastAt = 0;
function updateReadyPingTick() { // avviso "pronto" una volta per pianta che matura (§5)
  const now = Date.now();
  if (now - (R._readyCheckAt || 0) < 1000) return;
  R._readyCheckAt = now;
  let pinged = false;
  for (const p of state.plants) {
    if ((p.area || "haven") !== state.area) continue;
    if (p.uid == null || R._readyPinged.has(p.uid)) continue;
    if (plantGrowth(p, now) >= 1) {
      R._readyPinged.add(p.uid);
      const w = cellToWorld(p.x, p.y);
      spawnParticles(w.x, w.z, 1.2, 6, "#f2dfa2", "spark");
      pinged = true;
    }
  }
  if (pinged && now - _readyToastAt > 10000) { _readyToastAt = now; showToast("❀ Una pianta è pronta da raccogliere nella tua aiuola!"); }
}
function updateRainWaterTick() { // la pioggia annaffia le piante non annaffiate della zona (§5)
  const w = effectiveWeather();
  if (w !== "pioggia" && w !== "temporale") return;
  const now = Date.now();
  if (now - (R._rainWaterAt || 0) < 12000) return;
  R._rainWaterAt = now;
  let n = 0;
  for (const p of state.plants) {
    if ((p.area || "haven") !== state.area || p.watered || plantGrowth(p, now) >= 1) continue;
    p.watered = true;
    p.bonusMs = (p.bonusMs || 0) + WATERING_BONUS_MS;
    state.stats.watered = (state.stats.watered || 0) + 1;
    n++;
  }
  let wetSoil = 0;
  for (const t of state.tilledSoil || []) {
    if ((!t.area || t.area === state.area) && !t.wet) { t.wet = true; wetSoil++; }
  }
  if (wetSoil > 0) markDirty();
  if (n > 0) { showToast("🌧️ La pioggia annaffia " + n + (n === 1 ? " pianta" : " piante") + " qui intorno!"); markDirty(); }
}
const GROVE_QUEST_STEPS = [
  { id: "g_petals", label: "Raccogli 5 petali", target: 5, cur: () => state.petals },
  { id: "g_flowers", label: "Scopri 5 fiori selvatici", target: 5, cur: () => state.discovered.length },
  { id: "g_plant", label: "Pianta 4 fiori", target: 4, cur: () => state.stats.planted || 0 },
  { id: "g_deco", label: "Piazza 3 decorazioni con il martello", target: 3, cur: () => state.stats.placed || 0 },
  { id: "g_wood", label: "Taglia 15 legno con l'ascia", target: 15, cur: () => state.stats.woodGathered || 0 }
];
const LAGOON_QUEST_STEPS = [
  { id: "l_dark", label: "Raccogli 15 legno scuro nel Boschetto", target: 15, cur: () => state.stats.darkwoodGathered || 0 },
  { id: "l_firefly", label: "Cattura 8 lucciole", target: 8, cur: () => state.stats.firefliesGathered || 0 },
  { id: "l_crystal", label: "Trova 4 cristalli con il piccone", target: 4, cur: () => state.stats.crystalGathered || 0 },
  { id: "l_place", label: "Piazza 6 decorazioni nel Boschetto", target: 6, cur: () => state.stats.placedGrove || 0 }
];
const FARM_QUEST_STEPS = [
  { id: "f_egg", label: "Raccogli 3 uova dalle galline", target: 3, cur: () => state.stats.eggsGathered || 0 },
  { id: "f_milk", label: "Mungi 3 volte le mucche", target: 3, cur: () => state.stats.milkGathered || 0 },
  { id: "f_crop", label: "Raccogli 5 colture (grano, carote, zucche)", target: 5, cur: () => state.stats.cropsHarvested || 0 },
  { id: "f_flour", label: "Macina 2 farine al forno", target: 2, cur: () => state.stats.flourMade || 0 },
  { id: "f_cook", label: "Cuoci 3 pietanze al forno", target: 3, cur: () => state.stats.cooked || 0 }
];
function questSteps(chain) { return chain === "farm" ? FARM_QUEST_STEPS : (chain === "lagoon" ? LAGOON_QUEST_STEPS : GROVE_QUEST_STEPS); }
function currentQuest(chain) {
  if (!state.quests) state.quests = { grove: 0, lagoon: 0, farm: 0, groveDone: false, lagoonDone: false, farmDone: false };
  const doneKey = chain === "lagoon" ? "lagoonDone" : (chain === "farm" ? "farmDone" : "groveDone");
  if (state.quests[doneKey]) return null;
  const steps = questSteps(chain);
  const idx = clamp(state.quests[chain] || 0, 0, steps.length - 1);
  const s = steps[idx];
  return { chain, idx, id: s.id, label: s.label, cur: Math.min(s.target, s.cur()), target: s.target };
}
function advanceQuests(silent) {
  if (!state.quests) state.quests = { grove: 0, lagoon: 0, farm: 0, groveDone: false, lagoonDone: false, farmDone: false };
  let changed = false;
  for (const chain of ["grove", "lagoon", "farm"]) {
    if (chain === "lagoon" && !state.quests.groveDone) continue;
    if (chain === "farm" && !state.unlockedFarm) continue;
    const doneKey = chain === "lagoon" ? "lagoonDone" : (chain === "farm" ? "farmDone" : "groveDone");
    if (state.quests[doneKey]) continue;
    const steps = questSteps(chain);
    while (!state.quests[doneKey]) {
      const idx = state.quests[chain] || 0;
      if (idx >= steps.length) break;
      const s = steps[idx];
      if (s.cur() < s.target) break;
      state.quests[chain] = idx + 1;
      changed = true;
      playSfx3D("unlock");
      if (!silent) showToast("✦ Missione completata: " + s.label + "!", 3600);
      if (state.quests[chain] >= steps.length) {
        state.quests[doneKey] = true; state.quests[chain] = steps.length;
        if (chain === "grove") {
          state.unlockedGrove = true; state.unlockedFarm = true;
          if (!silent) showToast("Il Boschetto è stato sbloccato! Vai al portale a sud-est del Rifugio. Si apre anche la Fattoria, a sud-ovest 🐄.", 5000);
        } else if (chain === "farm") {
          state.unlockedFarm = true;
          addPetals(10);
          if (!silent) showToast("La Fattoria è tua! Hai completato tutte le missioni agricole: +10 petali 🌸.", 5000);
        } else {
          state.unlockedZone3 = true; state.unlockedGrove = true;
          if (!silent) showToast("La Laguna è stata sbloccata! Nel Boschetto, a sud-est, troverai il nuovo portale.", 5000);
        }
      } else if (!silent) {
        const nxt = currentQuest(chain);
        if (nxt) showToast("Nuova missione: " + nxt.label + " (" + nxt.cur + "/" + nxt.target + ")", 4000);
      }
    }
  }
  ensureQuestState3D();
  for (const q of SIDE_QUESTS) {
    if (state.sideDone.includes(q.id)) continue;
    let ok = false;
    try { ok = !!q.check(); } catch (e) { ok = false; }
    if (!ok) continue;
    // Requisiti dichiarati nelle descrizioni degli upgrade: non completare finché il requisito non è vero
    if ((q.id === "q_upg_axe" || q.id === "q_upg_pick") && !state.unlockedGrove) continue;
    if ((q.id === "q_upg_hoe" || q.id === "q_upg_shears") && (state.stats.wildHarvested || 0) < 5) continue;
    state.sideDone.push(q.id);
    changed = true;
    if (!silent) showToast("✦ Quest completata: " + q.title, 4000);
    if (q.id.startsWith("q_") && PET_DEFS.some((p) => p.id === q.id.slice(2))) {
      const pid = q.id.slice(2);
      grantPet3D(pid);
      if (!silent) showToast("🐾 " + petDef(pid).name + " si unisce a te! Abilità: " + petDef(pid).ability.name + " — " + petDef(pid).ability.desc, 6000);
    } else if (q.id === "q_slot2") { state.petSlots = Math.max(state.petSlots || 1, 2); if (!silent) showToast("🧺 Ora puoi portare 2 compagni attivi!", 4000); }
    else if (q.id === "q_slot3") { state.petSlots = Math.max(state.petSlots || 1, 3); if (!silent) showToast("🎒 Ora puoi portare 3 compagni attivi!", 4000); }
    else if (q.id === "q_slot4") { state.petSlots = Math.max(state.petSlots || 1, 4); if (!silent) showToast("🚀 Ora puoi portare 4 compagni attivi!", 4000); }
    else if (!silent) showToast("🔓 Sbloccato: " + q.title + " — ora disponibile nello zaino / Libro quest.", 4500);
  }
  state.activePets = (state.activePets || []).filter((id) => state.ownedPets.includes(id)).slice(0, Math.max(1, state.petSlots || 1));
  if (changed) { markDirty(); saveGame(false); updateHud(); }
  return changed;
}
function evaluateProgression() { advanceQuests(false); }
function syncPlayerCell() {
  if (!state.inHouse) {
    const c = worldToCell(R.pos.x, R.pos.z);
    if (inBoundsCell(c)) state.playerCell = { x: c.x, y: c.y };
  }
}
function resetFollowers(pos) {
  R.petTrail = [];
  R.petPosById = {};
  for (const id of activePetIds()) {
    let px = pos.x - 1.2, pz = pos.z + 1.0;
    if (!state.inHouse && solidAtWorld(px, pz, 0.3)) {
      const free = findFreeCellNear(worldToCell(px, pz));
      const w = cellToWorld(free.x, free.y); px = w.x; pz = w.z;
    }
    R.petPosById[id] = { x: px, z: pz, y: 0 };
  }
}
function playerSpeedFactor() {
  let f = FORM_SPEED[state.cosmetics.form] || 1;
  if (activePetIds().includes("clover")) f *= 1.15;
  if (R.speedBurstUntil > Date.now()) f *= 1.3;
  if (R.foodBuffUntil && R.foodBuffUntil > Date.now()) f *= (R.foodSpeed || 1.15); // buff da cibo (§5)
  return f;
}
function foodBuffActive() { return !!(R.foodBuffUntil && R.foodBuffUntil > Date.now()); }
// ---------- Azioni ----------
function spawnParticles(wx, wz, wy, count, color, kind) {
  let n = Math.round((count || 0) * (GFX_MAP[state.gfx] ? GFX_MAP[state.gfx].fx : 1));
  if (state.reducedMotion) n = Math.round(n * 0.3); // reducedMotion esteso a particelle (§7)
  if (n <= 0) return;
  if (R.particles.length > 400) R.particles.splice(0, R.particles.length - 400);
  for (let i = 0; i < n; i++) {
    R.particles.push({
      x: wx + (Math.random() - 0.5) * 1.2, y: wy + Math.random() * 0.4, z: wz + (Math.random() - 0.5) * 1.2,
      vx: (Math.random() - 0.5) * 0.8, vy: 1 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 0.8,
      life: 0, ttl: 0.9 + Math.random() * 0.5, color, kind: kind || "spark", size: 0.09 + Math.random() * 0.08
    });
  }
}
function seedAllowed(id) { return id === "common" || CROP_TYPES.includes(id) || state.discovered.includes(id); }
function consumeSeed(type) {
  if (CROP_TYPES.includes(type)) {
    if ((state.resources[type] || 0) <= 0) { showToast("Ti serve " + RES_NAMES[type] + " come seme per piantarlo 🌱 (raccoglilo alla Fattoria)."); return false; }
    state.resources[type]--; return true;
  }
  if (state.seeds <= 0) { showToast("Non hai semi: raccogli un fiore maturo per ottenerne uno."); return false; }
  state.seeds--; return true;
}
const COOK_RECIPES = [
  { id: "flour", label: "Farina", cost: { wheat: 2 }, out: "flour" },
  { id: "bread", label: "Pane", cost: { flour: 2 }, out: "bread" },
  { id: "cheese", label: "Formaggio", cost: { milk: 2 }, out: "cheese" },
  { id: "cake", label: "Torta", cost: { flour: 2, egg: 1, milk: 1 }, out: "cake" },
  { id: "stew", label: "Zuppa", cost: { carrot: 1, pumpkin: 1 }, out: "stew" }
];
const FOOD_TYPES = ["bread", "cake", "cheese", "stew"];
function cookRecipe3D(id) {
  const r = COOK_RECIPES.find((x) => x.id === id);
  if (!r) return false;
  if (!Object.entries(r.cost).every(([res, q]) => (state.resources[res] || 0) >= q)) { showToast("Per " + r.label + " servono: " + Object.entries(r.cost).map(([res, q]) => (RES_ICONS[res] || "") + " " + q + " " + RES_NAMES[res]).join(" · ") + "."); return false; }
  for (const [res, q] of Object.entries(r.cost)) state.resources[res] -= q;
  state.resources[r.out] = (state.resources[r.out] || 0) + 1;
  state.stats.cooked = (state.stats.cooked || 0) + 1;
  if (r.out === "flour") state.stats.flourMade = (state.stats.flourMade || 0) + 1;
  spawnParticles(R.pos.x, R.pos.z, 1.2, 10, "#ffb066", "spark");
  showToast("🍞 Hai cucinato: +1 " + RES_NAMES[r.out] + "! Mangialo dallo zaino 🎒.");
  markDirty(); saveGame(false); updateHud(); advanceQuests(false);
  return true;
}
function cookAtOven() {
  const start = clamp(R.cookIdx || 0, 0, COOK_RECIPES.length - 1);
  for (let k = 0; k < COOK_RECIPES.length; k++) {
    const r = COOK_RECIPES[(start + k) % COOK_RECIPES.length];
    if (Object.entries(r.cost).every(([res, q]) => (state.resources[res] || 0) >= q)) {
      R.cookIdx = (start + k + 1) % COOK_RECIPES.length;
      return cookRecipe3D(r.id);
    }
  }
  showToast("Nel forno: Farina (2 Grano) · Pane (2 Farina) · Formaggio (2 Latte) · Torta (2 Farina + Uovo + Latte) · Zuppa (Carota + Zucca).");
  return false;
}
function eatFood3D(k) {
  if ((state.resources[k] || 0) <= 0) return false;
  state.resources[k]--;
  const table = { bread: { sec: 120, speed: 1.15, cdMul: 0.85 }, cheese: { sec: 180, speed: 1.1, cdMul: 0.85 }, cake: { sec: 180, speed: 1.25, cdMul: 0.6, bond: true }, stew: { sec: 240, speed: 1.2, cdMul: 0.75, stamina: true } };
  const fx = table[k] || table.bread;
  const until = Date.now() + fx.sec * 1000;
  R.foodBuffUntil = until;
  R.foodSpeed = fx.speed;
  state.foodBuff = { until, speed: fx.speed }; // persistente al reload
  for (const pid of Object.keys(R.abilityCd)) R.abilityCd[pid] = Math.max(0, (R.abilityCd[pid] || 0) * fx.cdMul);
  if (fx.stamina) { R.stamina = 1; R.exhausted = false; }
  let bondNote = "";
  if (fx.bond) {
    let granted = 0;
    for (const pid of activePetIds()) granted += bondGain(pid, 1);
    if (granted) bondNote = " I tuoi compagni attivi si sentono coccolati: +1 legame ♥ ciascuno!";
  }
  spawnParticles(R.pos.x, R.pos.z, 1.1, 10, "#f2a8c8", "heart");
  spawnFloater(R.pos.x, R.pos.z, 1.8, "😋 " + (fx.sec >= 180 ? "Sazia a lungo!" : "Energia!"), "#f2a8c8");
  showToast("😋 Mangi " + RES_NAMES[k].toLowerCase() + ": velocità ×" + fx.speed + ", +1 resa colture e abilità più pronte per " + fx.sec + "s!" + bondNote);
  markDirty(); saveGame(false); updateHud();
  return true;
}
function plantSeedAt(cell) {
  if (plantAtCell(cell)) { showToast("Questa aiuola è già occupata."); return false; }
  if (isSolidCell(cell) || wildFlowersNow().some((f) => f.x === cell.x && f.y === cell.y) || treeNodesNow().some((t) => t.x === cell.x && t.y === cell.y) || decoAtCell(cell) || blockAtCellLevel(cell, 0) || rockNodeAt(cell, state.area)) { showToast("Qui non puoi piantare: scegli un punto libero."); return false; }
  const type = seedAllowed(R.seedType) ? R.seedType : "common";
  if (!consumeSeed(type)) return false;
  state.plants.push({ uid: state.nextPlantId++, x: cell.x, y: cell.y, type, plantedAt: Date.now(), bonusMs: 0, watered: false, area: state.area });
  state.stats.planted++;
  const w = cellToWorld(cell.x, cell.y);
  spawnParticles(w.x, w.z, 0.4, 10, "#a8d18a", "spark");
  vibrate(16);
  showToast("Hai piantato un seme: crescerà da solo in circa 2 minuti.");
  playSfx3D("plant");
  markDirty(); saveGame(false); updateHud(); advanceQuests(false);
  return true;
}
function harvestPlant(p) {
  p.plantedAt = Date.now(); p.bonusMs = 0; p.watered = false; delete p.ripe;
  const w = cellToWorld(p.x, p.y);
  if (CROP_TYPES.includes(p.type)) {
    const amt = getToolYield("hoe") + (foodBuffActive() ? 1 : 0); // buff cibo: +1 resa (§5)
    state.resources[p.type] = (state.resources[p.type] || 0) + amt;
    state.seeds++; state.stats.harvested++; state.stats.cropsHarvested = (state.stats.cropsHarvested || 0) + 1;
    spawnParticles(w.x, w.z, 1.0, 12, FLOWER_COLORS[p.type] || "#a8d18a", "spark");
    spawnFloater(w.x, w.z, 1.5, "+" + amt + " " + RES_NAMES[p.type] + " 🌾", "#f2dfa2");
    showToast("Raccolto! +" + amt + " " + RES_NAMES[p.type] + " 🌾 e +1 seme. La pianta ricrescerà.");
    markDirty(); saveGame(false); updateHud(); evaluateProgression();
    return;
  }
  const petalAmt = foodBuffActive() ? 2 : 1;
  addPetals(petalAmt); state.seeds++; state.stats.harvested++;
  spawnParticles(w.x, w.z, 1.0, 12, FLOWER_COLORS[p.type] || "#f3c7c0", "spark");
  spawnFloater(w.x, w.z, 1.5, "+" + petalAmt + " ❀ Petal" + (petalAmt > 1 ? "i" : "o"), "#f3c7c0");
  showToast("Fiore raccolto! +" + petalAmt + " petal" + (petalAmt > 1 ? "i" : "o") + " e +1 seme. La pianta rifiorirà con calma.");
  markDirty(); saveGame(false); updateHud(); evaluateProgression();
}
function waterPlant(p) {
  if (p.watered) { showToast("Sta crescendo serenamente; non ha bisogno di altre cure."); return; }
  p.watered = true;
  const bonus = activePetIds().includes("bruma") ? WATERING_BONUS_MS * 2 : WATERING_BONUS_MS;
  p.bonusMs = (p.bonusMs || 0) + bonus;
  state.stats.watered++;
  const w = cellToWorld(p.x, p.y);
  spawnParticles(w.x, w.z, 1.4, 14, "#8fc3d9", "drop");
  showToast(activePetIds().includes("bruma") ? "Bruma porta altra acqua: cresce molto prima!" : "Un po' d'acqua la aiuta a crescere prima.");
  markDirty(); saveGame(false);
}
function collectFlower(f) {
  harvestWildFlower(f);
}
const BOND_CD_MS = 45000;
function bondGain(pid, amt) { // +legame con cooldown per-pet (45s): carezze/Nimo/Stellina/torta non sono farmabili in spam
  if (!state.bonds || typeof state.bonds !== "object") state.bonds = {};
  if (!state.petBondCd || typeof state.petBondCd !== "object") state.petBondCd = {};
  const now = Date.now();
  const last = state.petBondCd[pid] || 0;
  if (now - last < BOND_CD_MS) return 0;
  state.petBondCd[pid] = now;
  state.bonds[pid] = (state.bonds[pid] || 0) + (amt || 1);
  if (!state.petXP || typeof state.petXP !== "object") state.petXP = {};
  if (!state.petLevel || typeof state.petLevel !== "object") state.petLevel = {};
  state.petXP[pid] = (state.petXP[pid] || 0) + (amt || 1) * 5;
  while ((state.petLevel[pid] || 1) < 10 && state.petXP[pid] >= xpToNextLevel(state.petLevel[pid] || 1)) {
    state.petXP[pid] -= xpToNextLevel(state.petLevel[pid] || 1);
    state.petLevel[pid] = (state.petLevel[pid] || 1) + 1;
  }
  return amt || 1;
}
function xpToNextLevel(lvl) {
  const curve = [10, 25, 50, 80, 120, 170, 230, 300, 380, 470];
  return curve[Math.max(0, (lvl || 1) - 1)] || 470;
}
function bondCdLeft(pid) {
  const last = (state.petBondCd && state.petBondCd[pid]) || 0;
  return Math.max(0, Math.ceil((BOND_CD_MS - (Date.now() - last)) / 1000));
}
function petThePet(petId) {
  const def = petDef(petId);
  const gained = bondGain(def.id, 1);
  const pp = R.petPosById[petId] || R.pos;
  if (!gained) {
    spawnParticles(pp.x, pp.z, 0.9, 4, "#e58aa0", "heart");
    showToast(def.name + " fa le fusa ma ha bisogno di una pausa: riprova tra " + bondCdLeft(def.id) + "s (il legame non sale in spam).");
    return;
  }
  state.stats.petted++;
  spawnParticles(pp.x, pp.z, 0.9, 8, "#e58aa0", "heart");
  vibrate(14);
  showToast(def.name + " è felice di stare con te. Legame: " + state.bonds[def.id] + " ♥");
  if (state.bonds[def.id] % 5 === 0) { // ricompensa legame a soglie di 5 (§5 pet)
    addPetals(5);
    spawnFloater(pp.x, pp.z, 1.8, "+5 ❀ Legame!", "#f2a8c8");
    showToast("💞 Legame con " + def.name + " a " + state.bonds[def.id] + " ♥: +5 petali!");
  }
  markDirty(); saveGame(false); updateHud();
}
function changeArea(area, cell) {
  state.area = area;
  state.inHouse = false;
  if (area === "farm") ensureFarmAnimals3D();
  if (cell) { const fc = findFreeCellNear(cell); const w = cellToWorld(fc.x, fc.y); R.pos.x = w.x; R.pos.z = w.z; }
  resetFollowers(R.pos);
  R.beacon = null;
  syncPlayerCell();
  markDirty(); saveGame(false); updateHud();
}
function portalInteract() {
  if (state.unlockedGrove) {
    changeArea("grove", GROTTO_ENTRANCE);
    state.visitedGrove = true;
    showToast("Benvenuto nel Boschetto: un angolo più selvatico e tranquillo.");
  } else {
    const q = currentQuest("grove");
    showToast("Portale chiuso. Missione Boschetto: " + (q ? q.label + " (" + q.cur + "/" + q.target + ")" : "completata") + ".", 4800);
  }
}
function grottoInteract() {
  changeArea("haven", { x: 22, y: 16 });
  showToast("Di nuovo nel Rifugio, a casa.");
}
function lagoonPortalInteract() {
  if (state.unlockedZone3) {
    changeArea("lagoon", LAGOON_SPAWN);
    state.visitedLagoon = true;
    showToast("Benvenuto nella Laguna: acque calme, legno pallido e cristalli.");
  } else {
    const q = currentQuest("lagoon");
    showToast("Portale della Laguna chiuso. Missione Laguna: " + (q ? q.label + " (" + q.cur + "/" + q.target + ")" : "completa il Boschetto prima") + ".", 4800);
  }
}
function lagoonReturnInteract() {
  changeArea("grove", GROVE_RETURN);
  showToast("Di nuovo nel Boschetto.");
}
function farmPortalInteract() {
  if (state.unlockedFarm) {
    changeArea("farm", FARM_SPAWN);
    state.visitedFarm = true;
    showToast("Benvenuto alla Fattoria 🐄: galline, mucche e campi da zappare!");
  } else {
    const q = currentQuest("grove");
    showToast("Portale della Fattoria chiuso. Completa la missione del Boschetto: " + (q ? q.label + " (" + q.cur + "/" + q.target + ")" : "") + ".", 4800);
  }
}
function farmReturnInteract() {
  changeArea("haven", HAVEN_FARM_RETURN);
  showToast("Di nuovo nel Rifugio.");
}
function ensureFarmAnimals3D() {
  if (!Array.isArray(state.farmAnimals)) state.farmAnimals = [];
  if (state.farmAnimals.length) return;
  const taken = new Set(state.farmAnimals.map((a) => a.x + "," + a.y));
  const blocked = blockedGridNow();
  function freeCellNear(cx, cy) {
    for (let r = 0; r < 8; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx, y = cy + dy, k = x + "," + y;
      if (x < 1 || y < 1 || x >= GRID_W - 1 || y >= GRID_H - 1) continue;
      if (blocked[y * GRID_W + x] || taken.has(k)) continue;
      if ((x === FARM_SPAWN.x && y === FARM_SPAWN.y) || (x === FARM_RETURN.x && y === FARM_RETURN.y)) continue;
      if ((state.plants || []).some((p) => (p.area || "haven") === "farm" && p.x === x && p.y === y)) continue;
      taken.add(k);
      return { x, y };
    }
    return null;
  }
  const plan = [["chicken", 36, 27], ["chicken", 38, 29], ["chicken", 40, 27], ["chicken", 41, 30], ["cow", 34, 32], ["cow", 37, 33]]; // entro x<=41: sempre raggiungibili (niente più galline a 42/44 oltre il bordo utile)
  for (const [kind, cx, cy] of plan) {
    const c = freeCellNear(cx, cy);
    if (c) state.farmAnimals.push({ uid: state.nextFarmAnimalId++, kind, x: c.x, y: c.y, readyAt: 0, fedAt: 0 });
  }
  markDirty(); saveGame(false);
}
function farmAnimalAt(cell) {
  if (state.area !== "farm") return null;
  return getCellIndex().farmAnimals.get(_cellKey(cell.x, cell.y)) || null;
}
function collectFarmAnimal(a) {
  const now = Date.now();
  const waitS = a.kind === "chicken" ? 60 : 90;
  if (a.readyAt && now < a.readyAt) {
    const s = Math.ceil((a.readyAt - now) / 1000);
    showToast(a.kind === "chicken" ? "La gallina non ha ancora deposto 🥚: aspetta " + s + "s." : "La mucca si sta riposando 🐄: aspetta " + s + "s per il latte.");
    return;
  }
  if (a.kind === "chicken") {
    state.resources.egg = (state.resources.egg || 0) + 1;
    state.stats.eggsGathered = (state.stats.eggsGathered || 0) + 1;
    showToast("🥚 Hai raccolto un Uovo! La gallina deporrà il prossimo tra 60 secondi.");
  } else {
    state.resources.milk = (state.resources.milk || 0) + 1;
    state.stats.milkGathered = (state.stats.milkGathered || 0) + 1;
    showToast("🥛 Hai munto la mucca: +1 Latte! La prossima tra 90 secondi.");
  }
  a.readyAt = now + waitS * 1000;
  const w = cellToWorld(a.x, a.y);
  spawnParticles(w.x, w.z, 1.2, 10, a.kind === "chicken" ? "#ffffff" : "#f2d8b0", "heart");
  markDirty(); saveGame(false); updateHud(); advanceQuests(false);
}
function placementValid3D(type, cell, rot) {
  if (!inBoundsCell(cell)) return false;
  if (isBedCell(cell) || isPondCell(cell) || isTreeCell(cell) || isBushCell(cell)) return false;
  if (plantedTreeAt(cell) || tilledAt(cell)) return false;
  if (wildAtCell(cell) && !wildFlowerGone(wildAtCell(cell))) return false;
  if (blockAtCellLevel(cell, 0)) return false;
  if (state.area === "haven" && cell.x === PORTAL_HAVEN.x && cell.y === PORTAL_HAVEN.y) return false;
  if (state.area === "grove" && ((cell.x === GROTTO_ENTRANCE.x && cell.y === GROTTO_ENTRANCE.y) || (cell.x === LAGOON_PORTAL.x && cell.y === LAGOON_PORTAL.y))) return false;
  if (state.area === "lagoon" && ((cell.x === LAGOON_SPAWN.x && cell.y === LAGOON_SPAWN.y) || (cell.x === GROVE_RETURN.x && cell.y === GROVE_RETURN.y))) return false;
  if (state.area === "haven" && cell.x === FARM_PORTAL.x && cell.y === FARM_PORTAL.y) return false;
  if (state.area === "farm" && ((cell.x === FARM_SPAWN.x && cell.y === FARM_SPAWN.y) || (cell.x === FARM_RETURN.x && cell.y === FARM_RETURN.y) || farmAnimalAt(cell))) return false;
  const cells = decoCellsFor(type, cell, rot);
  if (cells.some((c) => !inBoundsCell(c))) return false;
  for (const c of cells) {
    if (isBedCell(c) || isPondCell(c) || isTreeCell(c) || isBushCell(c) || plantedTreeAt(c) || tilledAt(c) || decoAtCell(c) || plantAtCell(c) || blockAtCellLevel(c, 0) || (treeNodeAt(c) && !isCutTree(state.area, c.x, c.y)) || rockNodeAt(c) || (wildAtCell(c) && !wildFlowerGone(wildAtCell(c))) || fireflySpawnsNow().some((f) => f.x === c.x && f.y === c.y)) return false;
  }
  if (nearCriticalCell(cell) && !pathsReachable(cell)) return false; // decorazioni multi-cella non devono isolare strade/portali/spawn
  return true;
}
function saplingPlacementValid(cell) {
  if (!cell || !inBoundsCell(cell) || state.inHouse) return false;
  if (isPathCell(cell)) return false;
  if (isBedCell(cell) || isPondCell(cell) || isTreeCell(cell) || isBushCell(cell)) return false;
  if (plantedTreeAt(cell) || decoAtCell(cell) || plantAtCell(cell) || tilledAt(cell) || blockAtCellLevel(cell, 0) || rockNodeAt(cell) || fireflySpawnsNow().some((f) => f.x === cell.x && f.y === cell.y)) return false;
  if (wildAtCell(cell) && !wildFlowerGone(wildAtCell(cell))) return false;
  if (treeNodesNow().some((n) => n.x === cell.x && n.y === cell.y) && !isCutTree(state.area, cell.x, cell.y)) return false;
  if (state.area === "haven" && cell.x === PORTAL_HAVEN.x && cell.y === PORTAL_HAVEN.y) return false;
  if (state.area === "grove" && ((cell.x === GROTTO_ENTRANCE.x && cell.y === GROTTO_ENTRANCE.y) || (cell.x === LAGOON_PORTAL.x && cell.y === LAGOON_PORTAL.y))) return false;
  if (state.area === "lagoon" && ((cell.x === LAGOON_SPAWN.x && cell.y === LAGOON_SPAWN.y) || (cell.x === GROVE_RETURN.x && cell.y === GROVE_RETURN.y))) return false;
  if (state.area === "haven" && cell.x === FARM_PORTAL.x && cell.y === FARM_PORTAL.y) return false;
  if (state.area === "farm" && ((cell.x === FARM_SPAWN.x && cell.y === FARM_SPAWN.y) || (cell.x === FARM_RETURN.x && cell.y === FARM_RETURN.y) || farmAnimalAt(cell))) return false;
  if (nearCriticalCell(cell) && !pathsReachable(cell)) return false;
  return true;
}
function plantSaplingAt(cell) {
  if ((state.resources.sapling || 0) <= 0) { showToast("Non hai alberelli: taglia un albero per ottenerne da 0 a 3."); return false; }
  if (!saplingPlacementValid(cell)) { showToast("Qui non puoi piantare un alberello: serve terra libera."); return false; }
  state.resources.sapling--;
  if (!state.plantedTrees) state.plantedTrees = [];
  state.plantedTrees.push({ x: cell.x, y: cell.y, area: state.area });
  const w = cellToWorld(cell.x, cell.y);
  spawnParticles(w.x, w.z, 0.6, 10, "#8fbf7c", "spark");
  showToast("🌱 Alberello piantato! Crescerà qui, dove lo hai voluto tu.");
  markDirty(); saveGame(false); updateHud();
  return true;
}
function placeDecoAt(cell, type, skipUndo) {
  const t = type || R.decoType;
  if (state.inHouse) { showToast("In casa non si posano decorazioni da giardino."); return false; }
  if (!placementValid3D(t, cell, R.decoRot)) {
    showToast("Qui non c'è spazio libero per una decorazione."); return false;
  }
  if (!skipUndo) pushBuildUndo();
  const d = { uid: state.nextDecoId++, type: t, x: cell.x, y: cell.y, rot: R.decoRot, area: state.area };
  state.decorations.push(d);
  state.stats.placed++;
  if (state.area === "grove") state.stats.placedGrove = (state.stats.placedGrove || 0) + 1;
  const w = cellToWorld(cell.x, cell.y);
  spawnParticles(w.x, w.z, 0.8, 10, "#f2dfa2", "spark");
  showToast(DECO_DEFS[t].label + " posizionata. Premi E su una decorazione per recuperarla nello zaino.");
  markDirty(); saveGame(false); updateHud(); evaluateProgression();
  return true;
}
function retrieveDeco(d) {
  state.decorations = state.decorations.filter((x) => x.uid !== d.uid);
  state.decoStock[d.type] = (state.decoStock[d.type] || 0) + 1;
  showToast(DECO_DEFS[d.type].label + " recuperata e messa nello zaino.");
  markDirty(); saveGame(false); updateHud();
}
// ---------- Modalità piazzamento (mouse/touch) ----------
function screenRayCell(sx, sy) { // sx,sy in coordinate render 480x270 (vedi setMouseFromClient)
  if (state.inHouse) return null;
  const a = (sx - RENDER_W / 2) / focal, b = (RENDER_H / 2 - sy) / focal;
  const dx = CAM.fwd.x + CAM.right.x * a + CAM.up.x * b;
  const dy = CAM.fwd.y + CAM.right.y * a + CAM.up.y * b;
  const dz = CAM.fwd.z + CAM.right.z * a + CAM.up.z * b;
  if (dy > -0.015) return null;
  const t = -CAM.pos.y / dy;
  if (!(t > 0.3) || t > 60) return null;
  return worldToCell(CAM.pos.x + dx * t, CAM.pos.z + dz * t);
}
function updatePlaceHint() {
  const hint = $("placeHint");
  if (!hint || !R.placeMode) return;
  const pm = R.placeMode;
  if (pm.kind === "block") {
    const stock = state.blockStock[pm.type] || 0;
    hint.textContent = BLOCK_DEFS[pm.type].icon + " " + BLOCK_DEFS[pm.type].label + " ×" + stock + (R.placeValid ? " — clicca/E per impilare" : " — qui non si può costruire");
  } else if (pm.kind === "remove") {
    hint.textContent = "⛏️ Demolisci" + (R.placeValid ? " — clicca per rimuovere" : " — nessun blocco/deco qui");
  } else if (pm.kind === "sapling") {
    hint.textContent = "🌱 Alberello ×" + (state.resources.sapling || 0) + (R.placeValid ? " — clicca/E per piantare dove vuoi" : " — qui non si può piantare");
  } else {
    const stock = state.decoStock[pm.type] || 0;
    hint.textContent = DECO_ICONS[pm.type] + " " + DECO_DEFS[pm.type].label + " ×" + stock + (R.placeValid ? " — clicca/E per piazzare" : " — posizione non valida");
  }
}
function updatePlaceTarget() {
  if (!R.placeMode) return;
  let cell = null;
  if (document.pointerLockElement === canvas) cell = screenRayCell(RENDER_W / 2, RENDER_H / 2);
  else cell = screenRayCell(R.mouse.x, R.mouse.y);
  if (!cell) { const f = fwd2(); cell = worldToCell(R.pos.x + f.x * 3.5, R.pos.z + f.z * 3.5); }
  R.placeCell = (cell && inBoundsCell(cell)) ? cell : null;
  const pm = R.placeMode;
  if (pm.kind === "block") {
    R.placeValid = !!(R.placeCell && blockPlacementValid(R.placeCell));
    R.target = R.placeCell ? { kind: "place", cell: R.placeCell, label: (R.placeValid ? "Piazza " + BLOCK_DEFS[pm.type].label + " (livello " + blockStackHeight(R.placeCell) + ")" : "Qui non si può piazzare un blocco") + " · clicca/E impila · Esc annulla" } : null;
  } else if (pm.kind === "remove") {
    const hasBlock = !!(R.placeCell && blockStackHeight(R.placeCell) > 0);
    const deco = R.placeCell ? decoAtCell(R.placeCell) : null;
    R.placeValid = !!(hasBlock || deco);
    R.target = R.placeCell ? { kind: "remove", cell: R.placeCell, label: hasBlock ? "Demolisci il blocco in cima [clicca/E]" : deco ? "Recupera " + DECO_DEFS[deco.type].label + " [clicca/E]" : "Niente da demolire qui · Esc esce" } : null;
  } else if (pm.kind === "sapling") {
    R.placeValid = !!(R.placeCell && saplingPlacementValid(R.placeCell));
    R.target = R.placeCell ? { kind: "place", cell: R.placeCell, label: (R.placeValid ? "Pianta alberello qui" : "Qui non si può piantare un alberello") + " · clicca/E pianta · Esc annulla" } : null;
  } else {
    R.placeValid = !!(R.placeCell && placementValid3D(pm.type, R.placeCell, R.decoRot));
    const label = DECO_DEFS[pm.type].label;
    R.target = R.placeCell ? { kind: "place", cell: R.placeCell, label: (R.placeValid ? "Piazza " + label + " (" + (R.decoRot % 2 ? DECO_DEFS[pm.type].size.y + "×" + DECO_DEFS[pm.type].size.x : DECO_DEFS[pm.type].size.x + "×" + DECO_DEFS[pm.type].size.y) + " caselle)" : "Qui non si può piazzare") + " · R ruota · Esc annulla" } : null;
  }
  updatePlaceHint();
}
function enterPlacement(type, kind) {
  kind = kind || "deco";
  if (state.inHouse) { showToast("In casa non si posano decorazioni da giardino."); return false; }
  if (kind === "deco" && (state.decoStock[type] || 0) <= 0) { showToast("Nessuna in magazzino: craftala dallo zaino 🎒 (slot 5)."); return false; }
  if (kind === "block" && (state.blockStock[type] || 0) <= 0) { showToast("Nessun blocco " + BLOCK_DEFS[type].label + " in magazzino: trasformalo dallo zaino 🎒."); return false; }
  if (kind === "sapling" && (state.resources.sapling || 0) <= 0) { showToast("Non hai alberelli: taglia un albero per ottenerne da 0 a 3."); return false; }
  closeInvPanel();
  // Niente più hotbar nascosta: resta visibile in basso; si nasconde solo il picker laterale
  R.placeMode = { kind, type: (kind === "remove" || kind === "sapling") ? null : type };
  R.placeCell = null; R.placeValid = false;
  const pb = $("placeBar"); if (pb) pb.classList.add("show");
  renderHotbar(); // renderBuildPicker nasconde il picker mentre R.placeMode è attivo
  updatePlaceTarget();
  return true;
}
function exitPlacement(done) {
  if (!R.placeMode) return;
  R.placeMode = null; R.placeCell = null; R.placeValid = false;
  const pb = $("placeBar"); if (pb) pb.classList.remove("show");
  // Se avevi aperto il martello, torni al picker di costruzione; altrimenti riprendi l'ultimo strumento
  if (!R.buildMode) state.hotbarSel = R.lastTool || 0;
  renderHotbar();
  if (done) updateHud();
}
function cancelPlacement() { exitPlacement(false); showToast("Piazzamento annullato."); }
function tryPlaceAt(cell) {
  if (!R.placeMode) return false;
  const pm = R.placeMode;
  if (pm.kind === "remove") {
    if (!cell || !inBoundsCell(cell)) { showToast("Punta un blocco o una decorazione."); return false; }
    if (blockStackHeight(cell) > 0) {
      pushBuildUndo();
      const top = removeTopBlock(cell);
      if (top) { showToast(BLOCK_DEFS[top.type].label + " recuperato nel magazzino (×" + state.blockStock[top.type] + ")."); vibrate(16); }
      updatePlaceTarget();
      return !!top;
    }
    const deco = decoAtCell(cell);
    if (deco) { pushBuildUndo(); retrieveDeco(deco); updatePlaceTarget(); return true; }
    showToast("Qui non c'è nulla da demolire."); vibrate(20);
    return false;
  }
  if (!cell || !inBoundsCell(cell)) { showToast("Punta il terreno per piazzare."); return false; }
  if (pm.kind === "block") {
    if ((state.blockStock[pm.type] || 0) <= 0) { showToast("Magazzino blocchi vuoto per questo tipo."); cancelPlacement(); return false; }
    if (!blockPlacementValid(cell)) { showToast("Qui non puoi costruire: serve spazio libero (o impila su un blocco esistente)."); vibrate(20); return false; }
    pushBuildUndo();
    state.blockStock[pm.type]--;
    const ok = placeBlockAt(cell, pm.type, true);
    if (ok) { showToast(BLOCK_DEFS[pm.type].label + " piazzato (livello " + (blockStackHeight(cell) - 1) + "). Clicca ancora per impilare, Esc per finire."); updatePlaceTarget(); }
    else state.blockStock[pm.type]++;
    return ok;
  }
  if (pm.kind === "sapling") {
    if ((state.resources.sapling || 0) <= 0) { showToast("Alberelli finiti."); cancelPlacement(); return false; }
    if (!saplingPlacementValid(cell)) { showToast("Qui non puoi piantare: serve terra libera."); vibrate(20); return false; }
    pushBuildUndo();
    const okS = plantSaplingAt(cell);
    if (okS) {
      if ((state.resources.sapling || 0) > 0) updatePlaceTarget();
      else exitPlacement(true);
    }
    return okS;
  }
  const type = pm.type;
  if ((state.decoStock[type] || 0) <= 0) { showToast("Magazzino vuoto per questo oggetto."); cancelPlacement(); return false; }
  if (!placementValid3D(type, cell, R.decoRot)) { showToast("Qui non c'è spazio libero per una decorazione."); vibrate(20); return false; }
  pushBuildUndo();
  state.decoStock[type]--;
  const ok = placeDecoAt(cell, type, true);
  if (ok) exitPlacement(true);
  else state.decoStock[type]++;
  return ok;
}
function cycleDeco() {
  const keys = Object.keys(DECO_DEFS);
  R.decoType = keys[(keys.indexOf(R.decoType) + 1) % keys.length];
  showToast("Decorazione: " + DECO_DEFS[R.decoType].label + " (B per posarla, R per ruotarla)");
  refreshBar();
}
function cycleSeed() {
  const avail = SEED_TYPES.filter((t) => t.id === "common" || state.discovered.includes(t.id));
  const idx = avail.findIndex((t) => t.id === R.seedType);
  R.seedType = avail[(idx + 1) % avail.length].id;
  showToast("Seme: " + FLOWER_NAMES[R.seedType]);
  refreshBar();
}
// ---------- Abilità dei compagni ----------
function abilityReadyId() {
  return activePetIds().find((id) => !R.abilityCd[id] || R.abilityCd[id] <= 0) || "";
}
function compassHint(wx, wz) {
  const dx = wx - R.pos.x, dz = wz - R.pos.z;
  const parts = [];
  if (dz <= -6) parts.push("a nord"); else if (dz >= 6) parts.push("a sud");
  if (dx >= 6) parts.push("a est"); else if (dx <= -6) parts.push("a ovest");
  return parts.length ? parts.join("") : "qui vicino";
}
function useAbility(preferredId) {
  const active = activePetIds();
  if (!active.length) { showToast("Nessun compagno attivo: ottieni un pet con le quest nel Libro quest 📖 (slot 7), poi attivalo nel pannello Stile."); return false; }
  let id = "";
  if (preferredId && active.includes(preferredId) && (!R.abilityCd[preferredId] || R.abilityCd[preferredId] <= 0)) id = preferredId;
  else id = abilityReadyId();
  if (!id) {
    const soonest = Math.min(...active.map((a) => Math.ceil(R.abilityCd[a] || 0)));
    showToast("Nessuna abilità pronta: riprova tra " + soonest + " secondi.");
    return false;
  }
  const def = petDef(id);
  let _spent = false;
  const spendCd = () => { _spent = true; R.abilityCd[id] = def.ability.cd; }; // cooldown SOLO se l'abilità fa qualcosa (niente sprechi a vuoto)
  const areaName = { haven: "nel Rifugio", grove: "nel Boschetto", lagoon: "nella Laguna", farm: "nella Fattoria" }[state.area] || "qui";
  if (id === "mochi") {
    let best = null, bestD = Infinity;
    const pc = worldToCell(R.pos.x, R.pos.z);
    for (const f of wildFlowersNow()) { // solo fiori di QUESTA area: la bussola deve puntare dove sei
      if (state.discovered.includes(f.id) || wildFlowerGone(f)) continue;
      const d = Math.abs(f.x - pc.x) + Math.abs(f.y - pc.y);
      if (d < bestD) { bestD = d; const w = cellToWorld(f.x, f.y); best = { x: w.x, z: w.z, label: FLOWER_NAMES[f.id] }; }
    }
    if (!best) {
      for (const p of state.plants) {
        if (((p.area || "haven")) !== state.area || CROP_TYPES.includes(p.type)) continue;
        if (plantGrowth(p) < 1) continue;
        const d = Math.abs(p.x - pc.x) + Math.abs(p.y - pc.y);
        if (d < bestD) { bestD = d; const w = cellToWorld(p.x, p.y); best = { x: w.x, z: w.z, label: "un fiore maturo piantato" }; }
      }
    }
    if (best) {
      spendCd();
      R.beacon = { x: best.x, z: best.z, area: state.area, until: Date.now() + 14000 };
      spawnParticles(best.x, best.z, 1.2, 16, "#f2dfa2", "spark");
      const pp = R.petPosById.mochi || R.pos;
      spawnParticles(pp.x, pp.z, 0.9, 6, "#e58aa0", "heart");
      showToast("Mochi fiuta " + best.label + " " + compassHint(best.x, best.z) + " " + areaName + ". Segui il fascio di luce!");
    } else {
      showToast("Mochi annusa in giro: nessun fiore nascosto o maturo da segnalare " + areaName + ".");
    }
  } else if (id === "clover") {
    spendCd();
    R.speedBurstUntil = Date.now() + 3000;
    spawnParticles(R.pos.x, R.pos.z, 0.8, 8, "#d8a37e", "spark");
    showToast("Scatto di Clover: per 3 secondi corri più veloce!");
  } else if (id === "bruma") {
    let count = 0;
    for (const p of state.plants) {
      if (((p.area || "haven")) !== state.area || p.watered || plantGrowth(p) >= 1) continue;
      p.watered = true;
      p.bonusMs = (p.bonusMs || 0) + 15000;
      state.stats.watered++;
      count++;
      const w = cellToWorld(p.x, p.y);
      spawnParticles(w.x, w.z, 1.4, 6, "#8fc3d9", "drop");
    }
    if (count) spendCd();
    showToast(count ? "Bruma invita una pioggerella gentile: " + count + (count === 1 ? " pianta aiutata." : " piante aiutate.") : "Bruma chiama la pioggia, ma tutte le piante qui sono già a posto (nessun cooldown sprecato).");
    markDirty(); saveGame(false);
  } else if (id === "nimo") {
    let granted = 0;
    for (const pid of ownedPetIds()) {
      if (bondGain(pid, 1)) { granted++; const pp = R.petPosById[pid]; if (pp) spawnParticles(pp.x, pp.z, 0.9, 6, "#e58aa0", "heart"); }
    }
    if (granted) { spendCd(); spawnParticles(R.pos.x, R.pos.z, 1.0, 8, "#c3cbd2", "spark"); }
    showToast(granted ? "Le fusa di Nimo riscaldano tutti: +1 legame ♥ a " + granted + (granted === 1 ? " compagno" : " compagni") + " (gli altri si riposano ancora)." : "Le fusa di Nimo non danno legame ora: tutti i compagni sono in pausa coccole (riprova più tardi, nessun cooldown sprecato).");
    markDirty(); saveGame(false); updateHud();
  } else if (id === "luna") {
    const pc = worldToCell(R.pos.x, R.pos.z);
    let best = null, bestD = Infinity;
    for (const n of rockNodesNow()) {
      const d = Math.abs(n.x - pc.x) + Math.abs(n.y - pc.y);
      if (d < bestD) { bestD = d; const w = cellToWorld(n.x, n.y); best = { x: w.x, z: w.z, label: n.type === "crystal" ? "un cristallo" : "una roccia" }; }
    }
    if (best) {
      spendCd();
      R.beacon = { x: best.x, z: best.z, area: state.area, until: Date.now() + 14000 };
      spawnParticles(best.x, best.z, 1.2, 18, "#9adcf0", "spark");
      showToast("Luna segnala " + best.label + " " + compassHint(best.x, best.z) + ". Segui il fascio di luce!");
    } else showToast("Luna guarda in giro: nessuna roccia o cristallo da segnalare qui.");
  } else if (id === "favilla") {
    const pc = worldToCell(R.pos.x, R.pos.z);
    let best = null, bestD = Infinity;
    for (const p of state.plants) {
      if (((p.area || "haven")) !== state.area) continue;
      if (plantGrowth(p) >= 1) continue;
      const d = Math.abs(p.x - pc.x) + Math.abs(p.y - pc.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best) {
      spendCd();
      best.bonusMs = (best.bonusMs || 0) + Math.max(0, PLANT_GROWTH_MS - (Date.now() - best.plantedAt + (best.bonusMs || 0)));
      const w = cellToWorld(best.x, best.y);
      spawnParticles(w.x, w.z, 1.0, 14, "#eda06a", "spark");
      showToast("Favilla fa fiorire subito il fiore più vicino!");
      markDirty(); saveGame(false);
    } else showToast("Favilla guarda in giro: nessuna pianta in crescita qui vicino.");
  } else if (id === "onda") {
    const ripe = state.plants.filter((p) => ((p.area || "haven")) === state.area && !CROP_TYPES.includes(p.type) && plantGrowth(p) >= 1); // solo fiori: le colture della Fattoria si raccolgono a mano
    if (!ripe.length) { showToast("Onda guarda in giro: nessun fiore piantato maturo in questa zona (nessun cooldown sprecato)."); }
    else {
      spendCd();
      const nowO = Date.now();
      for (const p of ripe) { // come la raccolta manuale: la pianta resta e ricresce, non viene rimossa
        p.plantedAt = nowO; p.bonusMs = 0; p.watered = false; delete p.ripe;
        if (!state.discovered.includes(p.type)) state.discovered.push(p.type);
        const w = cellToWorld(p.x, p.y); spawnParticles(w.x, w.z, 0.8, 8, "#f2dfa2", "spark");
      }
      const petalAmt = ripe.length * (foodBuffActive() ? 2 : 1);
      addPetals(petalAmt);
      state.seeds += ripe.length; state.stats.harvested += ripe.length;
      showToast("Onda raccoglie per te " + ripe.length + (ripe.length === 1 ? " fiore maturo" : " fiori maturi") + " " + areaName + ": +" + petalAmt + " petali ❀ e +1 seme ciascuno. Rifioriranno!");
      markDirty(); saveGame(false); updateHud(); advanceQuests(false);
    }
  } else if (id === "stellina") {
    let count = 0;
    for (const p of state.plants) {
      if (((p.area || "haven")) !== state.area) continue;
      if (plantGrowth(p) >= 1) continue;
      p.bonusMs = (p.bonusMs || 0) + Math.max(0, PLANT_GROWTH_MS - (Date.now() - p.plantedAt + (p.bonusMs || 0)));
      count++;
      const w = cellToWorld(p.x, p.y);
      spawnParticles(w.x, w.z, 1.0, 8, "#f7e3a0", "spark");
    }
    let grantedB = 0;
    for (const pid of ownedPetIds()) grantedB += bondGain(pid, 1);
    if (count || grantedB) spendCd();
    else showToast("Stellina guarda in giro: nessuna pianta in crescita qui e nessun legame da dare ora (nessun cooldown sprecato).");
    spawnParticles(R.pos.x, R.pos.z, 1.2, 16, "#f7e3a0", "spark");
    if (count || grantedB) showToast("Pioggia di stelle: " + count + (count === 1 ? " pianta fiorita subito" : " piante fiorite subito") + (grantedB ? " e +1 legame ♥ a " + grantedB + " companion" + (grantedB === 1 ? "" : "i") : "") + "!");
    markDirty(); saveGame(false); updateHud();
  }
  advanceQuests(false);
  refreshBar();
  return _spent;
}
// ---------- Particelle ----------
// Gate temporale per gli effetti emessi dentro le funzioni di disegno: il vecchio `Math.random() < p` per frame
// rendeva la frequenza dipendente dagli FPS (a 144Hz 2.4× più particelle che a 60Hz). Qui l'emissione è una
// cadenza in eventi/secondo, indipendente dagli FPS (e condivisa tra istanze: tetto totale più prevedibile).
const _fxLast = {};
function fxGate(key, perSec) {
  const now = performance.now();
  const interval = 1000 / Math.max(0.05, perSec || 1);
  if (now - (_fxLast[key] || 0) >= interval) { _fxLast[key] = now; return true; }
  return false;
}
function updateParticles(dt) {
  for (const p of R.particles) {
    p.life += dt;
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (p.kind === "drop") { p.y -= 2.2 * dt; }
    else { p.y += p.vy * dt; p.vy -= 0.6 * dt; }
  }
  R.particles = R.particles.filter((p) => p.life < p.ttl && p.y > -0.2);
}
let _ambAcc = 0;
function updateAmbientTick(dt) { // particelle ambientali stagionali intorno al giocatore (§4 stagioni)
  _ambAcc += dt;
  if (_ambAcc < 0.45) return;
  _ambAcc = 0;
  if (state.inHouse || state.reducedMotion) return;
  const wx = R.pos.x + (Math.random() - 0.5) * 12, wz = R.pos.z + (Math.random() - 0.5) * 12;
  if (state.season === "primavera") spawnParticles(wx, wz, 2.2, 1, "#f4b8c8", "drop");
  else if (state.season === "estate") { if (Math.random() < 0.5) spawnParticles(wx, wz, 1.2, 1, "#fdf6a0", "spark"); }
  else if (state.season === "autunno") spawnParticles(wx, wz, 2.0, 1, "#e08a3a", "drop");
  else if (state.season === "inverno" && effectiveWeather() !== "neve") spawnParticles(wx, wz, 2.4, 1, "#ffffff", "drop");
}
// ---------- Movimento e compagni ----------
function fwd2() { return { x: Math.sin(R.yaw), z: Math.cos(R.yaw) }; }
function right2() { return { x: -Math.cos(R.yaw), z: Math.sin(R.yaw) }; }
function setKeyBind(action, code) {
  if (!R.keyBinds || !["up","down","left","right"].includes(action) || !/^Key[A-Z]$/.test(code || "")) return false;
  R.keyBinds[action] = code;
  try { localStorage.setItem("little-haven-keybinds", JSON.stringify(R.keyBinds)); } catch (e) {}
  return true;
}
function updateMovement(dt) {
  let ix = 0, iz = 0;
  const k = R.keys;
  const binds = R.keyBinds || {};
  if (k[binds.up || "KeyW"] || k["ArrowUp"]) iz += 1;
  if (k[binds.down || "KeyS"] || k["ArrowDown"]) iz -= 1;
  if (k[binds.right || "KeyD"] || k["ArrowRight"]) ix += 1;
  if (k[binds.left || "KeyA"] || k["ArrowLeft"]) ix -= 1;
  if (R.joy.active) {
    ix += clamp(R.joy.x, -1, 1);
    iz += clamp(-R.joy.y, -1, 1);
  }
  const len = Math.hypot(ix, iz);
  R.moving = len > 0.05;
  if (!R.moving) { // stamina: rigenera da fermo/da passeggiata (§5)
    R.stamina = clamp((R.stamina == null ? 1 : R.stamina) + dt * 0.28, 0, 1);
    if (R.exhausted && R.stamina >= 0.35) R.exhausted = false;
    return;
  }
  ix /= Math.max(1, len); iz /= Math.max(1, len);
  const f = fwd2(), r = right2();
  const dx = (f.x * iz + r.x * ix);
  const dz = (f.z * iz + r.z * ix);
  let speed = 5.6 * playerSpeedFactor();
  const wantSprint = (k["ShiftLeft"] || k["ShiftRight"]) && !R.exhausted;
  if (wantSprint) {
    speed *= 1.45;
    R.stamina = clamp((R.stamina == null ? 1 : R.stamina) - dt * 0.22, 0, 1);
    if (R.stamina <= 0.001) { R.exhausted = true; showToast("⚡ Sei senza fiato: hai bisogno di un attimo (o di uno snack 😋)."); }
  } else {
    R.stamina = clamp((R.stamina == null ? 1 : R.stamina) + dt * 0.1, 0, 1);
    if (R.exhausted && R.stamina >= 0.35) R.exhausted = false;
  }
  R.moveDir = { x: dx, z: dz };
  const mx = dx * speed * dt, mz = dz * speed * dt;
  const myCell = worldToCell(R.pos.x, R.pos.z);
  const nx = R.pos.x + mx;
  if (!solidAtWorld(nx, R.pos.z, null, myCell)) R.pos.x = nx;
  const nz = R.pos.z + mz;
  if (!solidAtWorld(R.pos.x, nz, null, myCell)) R.pos.z = nz;
  const PR = 0.6; // raggio giocatore: le celle di bordo (x=47, orchidea a x=42) restano raggiungibili senza uscire dalla mappa 48x36
  R.pos.x = clamp(R.pos.x, PR, GRID_W * TS - PR); R.pos.z = clamp(R.pos.z, PR, GRID_H * TS - PR);
  R.walkPhase += dt * speed * 1.6;
  const stepBeat = Math.floor(R.walkPhase / 1.5);
  if (stepBeat !== R._stepBeat) {
    R._stepBeat = stepBeat;
    playStepSurface();
    if (!state.reducedMotion) spawnParticles(R.pos.x, R.pos.z, 0.12, 1, "rgba(210,190,150,.8)", "spark"); // polvere ai passi (§4)
  }
  R.stepsAcc += Math.hypot(mx, mz);
  if (R.stepsAcc > TS) { R.stepsAcc = 0; state.stats.steps++; }
  // Trail campionato per DISTANZA (non per frame): un punto ogni ~0.35 unità mondo, così a 30/60/144 fps la spaziatura è identica
  const head = R.petTrail[0];
  if (!head || Math.hypot(R.pos.x - head.x, R.pos.z - head.z) >= 0.35) {
    R.petTrail.unshift({ x: R.pos.x, z: R.pos.z });
    if (R.petTrail.length > 220) R.petTrail.length = 220;
  }
}
function bestNearPet(pp) {
  const c = worldToCell(pp.x, pp.z);
  const p = plantAtCell(c);
  if (p && plantGrowth(p) >= 1) return true;
  const wf = wildAtCell(c);
  return !!(wf && !wildFlowerGone(wf));
}
function updatePets(dt) {
  const active = activePetIds();
  for (const id of Object.keys(R.petPosById)) {
    if (!active.includes(id)) delete R.petPosById[id];
  }
  active.forEach((id, idx) => {
    if (!R.petPosById[id]) R.petPosById[id] = { x: R.pos.x - 1.2, z: R.pos.z + 1.0, y: 0 };
    const pp = R.petPosById[id];
    let tx = R.pos.x, tz = R.pos.z;
    const followDist = 2.5 + idx * 2.0;
    if (R.petTrail.length > 0) {
      // Sample trail by distance traveled, not frame index
      let accum = 0;
      for (let i = 1; i < R.petTrail.length; i++) {
        const dx = R.petTrail[i].x - R.petTrail[i - 1].x;
        const dz = R.petTrail[i].z - R.petTrail[i - 1].z;
        accum += Math.hypot(dx, dz);
        if (accum >= followDist) { tx = R.petTrail[i].x; tz = R.petTrail[i].z; break; }
      }
    } else {
      const a = R.yaw + Math.PI + (idx === 0 ? -0.6 : 0.6);
      tx = R.pos.x + Math.sin(a) * followDist; tz = R.pos.z + Math.cos(a) * followDist;
    }
    if (state.petMode === "stay") { // comando resta (§5 pet): niente movimento, solo respiro idle
      pp.y = state.reducedMotion ? 0 : Math.sin(R.time * 2 + idx * 1.7) * 0.04;
    } else {
    if (state.petMode === "search") { // comando cerca: va dal fiore/pianta matura più vicina
      let bestS = null, bestD = 14;
      const considerS = (x, y) => { const w2 = cellToWorld(x, y); const dd = Math.hypot(w2.x - pp.x, w2.z - pp.z); if (dd < bestD) { bestD = dd; bestS = w2; } };
      for (const p of state.plants) if ((p.area || "haven") === state.area && plantGrowth(p) >= 1) considerS(p.x, p.y);
      for (const f of wildFlowersNow()) if (!wildFlowerGone(f)) considerS(f.x, f.y);
      if (bestS) { tx = bestS.x; tz = bestS.z; }
    }
    const dx = tx - pp.x, dz = tz - pp.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.25) {
      const sp = d > 7 ? 11 : 6.5;
      const step = Math.min(d, sp * dt * (R.moving ? 1.25 : 0.7));
      pp.x += (dx / d) * step;
      pp.z += (dz / d) * step;
      pp.y = state.reducedMotion ? 0 : Math.abs(Math.sin(R.time * 7 + idx * 2)) * 0.12;
    } else {
      pp.y = state.reducedMotion ? 0 : Math.sin(R.time * 2 + idx * 1.7) * 0.04; // respiro idle (§4 animazioni)
      if (state.petMode === "search" && bestNearPet(pp)) spawnParticles(pp.x, pp.z, 1.0, 2, "#f2dfa2", "spark");
    }
    // Find free cell near if stuck in solid
    if (solidAtWorld(pp.x, pp.z, 0.3)) {
      const free = findFreeCellNear(worldToCell(pp.x, pp.z));
      const w = cellToWorld(free.x, free.y);
      pp.x = w.x; pp.z = w.z;
    }
    } // fine ramo follow/search (stay salta il movimento)
  });
}
function eyeHeight() {
  return state.cosmetics.form === "human" ? 1.62 : 0.95;
}
// ---------- Mira e interazione ----------
// Con mouse bloccato (pointer lock) il mouse non appare a schermo: si mira con il pallino centrale.
// In prima persona il raggio parte dall'occhio; in terza persona dalla camera: in entrambi i casi
// il punto di mira è il centro dello schermo e l'hitbox è il rettangolo reale dello sprite proiettato.
function aimPoint() { // coordinate render 480x270, come quelle restituite da project()
  if (document.pointerLockElement === canvas) return { x: RENDER_W / 2, y: RENDER_H / 2 };
  return { x: R.mouse.x || RENDER_W / 2, y: R.mouse.y || RENDER_H / 2 };
}
function spriteBoxForTarget(t) {
  if (!t || !t.cell) return null;
  if (t.kind === "tree") return { h: 4.6, aspect: 32 / 44, y0: 0 };
  if (t.kind === "rock") return { h: 1.25, aspect: 20 / 16, y0: 0 };
  if (t.kind === "wild") return { h: 1.05, aspect: 14 / 20, y0: 0 };
  if (t.kind === "plantMature" || t.kind === "plantWater" || t.kind === "plantInfo") {
    const p = plantAtCell(t.cell); const g = p ? plantGrowth(p) : 1;
    const stage = g >= 1 ? 3 : (g < 0.15 ? 0 : (g < 0.45 ? 1 : 2));
    return { h: [0.5, 0.72, 0.9, 1.0][stage], aspect: 14 / 20, y0: 0 };
  }
  if (t.kind === "chicken") return { h: 0.95, aspect: 1, y0: 0 };
  if (t.kind === "cow") return { h: 1.5, aspect: 1.25, y0: 0 };
  if (t.kind === "firefly") { const bob = Math.sin(R.time * 2 + t.cell.x * 0.5) * 0.3; return { h: 0.95, aspect: 1, y0: 0.35 + bob }; }
  if (t.kind === "pond") return { h: 0.7, aspect: 1.8, y0: 0 };
  if (t.kind === "portal" || t.kind === "lagoonPortal" || t.kind === "farmPortal") return { h: 3.5, aspect: 28 / 36, y0: 0 };
  if (t.kind === "grotto" || t.kind === "lagoonReturn" || t.kind === "farmReturn") return { h: 3.6, aspect: 30 / 36, y0: 0 };
  if (t.kind === "deco") {
    const d = state.decorations.find((x) => x.uid === t.id); if (!d) return null;
    const info = decoSpriteFor(d); const c = decoCenter(d);
    const wWorld = Math.max(c.size.x, c.size.y) * TS * 0.9;
    const hh2 = d.type === "oven" ? 2.3 : info.h;
    return { h: hh2, aspect: Math.max(0.3, wWorld / Math.max(0.2, hh2)), y0: 0, cx: c.x, cz: c.z };
  }
  return null;
}
function lineBlocked(x0, z0, x1, z1, exceptCell) { // occlusione: una cella solida intermedia copre il bersaglio
  const d = Math.hypot(x1 - x0, z1 - z0);
  if (!(d > TS)) return false;
  const steps = Math.max(2, Math.floor(d / 0.5));
  const c0 = worldToCell(x0, z0), c1 = worldToCell(x1, z1);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const c = worldToCell(lerp(x0, x1, t), lerp(z0, z1, t));
    if ((c.x === c0.x && c.y === c0.y) || (c.x === c1.x && c.y === c1.y)) continue;
    if (exceptCell && c.x === exceptCell.x && c.y === exceptCell.y) continue;
    if (isSolidCell(c)) return true;
  }
  return false;
}
function findCenterSpriteTarget() {
  if (state.inHouse) return null;
  setupCamera();
  const aim = aimPoint();
  const pc = worldToCell(R.pos.x, R.pos.z);
  const ACTIONABLE = ["plantMature", "plantWater", "plantInfo", "wild", "tree", "rock", "firefly", "pond", "deco", "portal", "grotto", "lagoonPortal", "lagoonReturn", "chicken", "cow", "farmPortal", "farmReturn"];
  let bestContain = null, bestNear = null;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const cell = { x: pc.x + dx, y: pc.y + dy };
    if (!inBoundsCell(cell)) continue;
    const t = targetForCell(cell);
    if (!t || !ACTIONABLE.includes(t.kind)) continue;
    const box = spriteBoxForTarget(t);
    if (!box) continue;
    const cw = cellToWorld(cell.x, cell.y);
    const wx = box.cx != null ? box.cx : cw.x, wz = box.cz != null ? box.cz : cw.z;
    const maxDist = box.h > 2 ? 7.4 : 6.4;
    if (Math.hypot(wx - R.pos.x, wz - R.pos.z) > maxDist) continue;
    const q = project(wx, box.y0, wz);
    if (!q || q.z < 0.3 || q.z > 34) continue;
    const hPx = box.h * q.s, wPx = hPx * box.aspect;
    if (hPx < 2 || wPx < 2) continue;
    const left = q.x - wPx / 2, right = q.x + wPx / 2, top = q.y - hPx, bottom = q.y;
    const dxr = aim.x < left ? left - aim.x : (aim.x > right ? aim.x - right : 0);
    const dyr = aim.y < top ? top - aim.y : (aim.y > bottom ? aim.y - bottom : 0);
    const dist = Math.hypot(dxr, dyr);
    if (dist === 0) {
      if (lineBlocked(R.pos.x, R.pos.z, wx, wz, cell)) continue; // oggetto davanti copre il bersaglio: non mirare attraverso i muri/alberi
      if (!bestContain || q.z < bestContain.depth) bestContain = { t, depth: q.z };
    } else if (dist <= 8) {
      if (lineBlocked(R.pos.x, R.pos.z, wx, wz, cell)) continue;
      if (!bestNear || dist < bestNear.dist || (dist === bestNear.dist && q.z < bestNear.depth)) bestNear = { t, depth: q.z, dist };
    }
  }
  if (bestContain) return bestContain.t;
  if (bestNear) return bestNear.t;
  return null;
}
function updateTarget() {
  R.target = null;
  if (state.inHouse) {
    const spots = [
      { id: "door", label: "Esci dalla casa", x: ROOM.door.x, z: ROOM.door.z, r: 2.4 },
      { id: "bed", label: "Letto: riposati un momento", x: ROOM.bed.x + 1.5, z: ROOM.bed.z + 0.8, r: 3.0 },
      { id: "shelf", label: "Libreria: storie di giardini", x: ROOM.shelf.x, z: ROOM.shelf.z + 1.4, r: 3.0 },
      { id: "mirror", label: "Specchio", x: ROOM.mirror.x + 0.8, z: ROOM.mirror.z + 1.2, r: 2.8 },
      { id: "wardrobe", label: "Armadio: cambia stile", x: ROOM.wardrobe.x, z: ROOM.wardrobe.z + 1.0, r: 2.5 },
      { id: "rug", label: "Tappeto morbido", x: ROOM.rug.x, z: ROOM.rug.z, r: 2.6 }
    ];
    for (const s of spots) {
      if (Math.hypot(R.pos.x - s.x, R.pos.z - s.z) <= s.r) { R.target = { kind: "house", id: s.id, label: s.label }; return; }
    }
    return;
  }
  const f = fwd2();
  for (const id of activePetIds()) {
    const pp = R.petPosById[id];
    if (!pp) continue;
    const dx = pp.x - R.pos.x, dz = pp.z - R.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 3.4 && d > 0.01 && (dx * f.x + dz * f.z) / d > 0.3) {
      R.target = { kind: "pet", id, label: "Accarezza " + petDef(id).name };
      return;
    }
  }
  // Mira centrale (pallino al centro con mouse bloccato): prima lo sprite sotto il pallino,
  // poi la cella colpita dal raggio centrale/camera. Click o E agiscono sullo stesso target.
  setupCamera();
  const sprT = findCenterSpriteTarget();
  if (sprT) { R.target = sprT; return; }
  const aimC = aimPoint();
  const gc = screenRayCell(aimC.x, aimC.y);
  let groundT = null;
  if (gc && inBoundsCell(gc)) {
    const pc2 = worldToCell(R.pos.x, R.pos.z);
    const gw = cellToWorld(gc.x, gc.y);
    if (Math.abs(gc.x - pc2.x) <= 3 && Math.abs(gc.y - pc2.y) <= 3 && Math.hypot(gw.x - R.pos.x, gw.z - R.pos.z) <= 7.4) {
      const gt = targetForCell(gc);
      if (gt && gt.kind !== "ground") { R.target = gt; return; }
      if (gt) groundT = gt;
    }
  }
  // Fallback di prossimità (tastiera/touch): se il pallino non punta nulla, l'interattivo direzionale più vicino
  const fb = findFallbackTarget();
  if (fb) { R.target = fb; return; }
  if (groundT) R.target = groundT;
}
function findFallbackTarget() {
  const pc = worldToCell(R.pos.x, R.pos.z);
  const f = fwd2();
  const ACTIONABLE = ["plantMature", "plantWater", "plantInfo", "wild", "tree", "rock", "firefly", "pond", "chicken", "cow", "farmPortal", "farmReturn", "tilled", "bed", "deco", "portal", "grotto", "lagoonPortal", "lagoonReturn"];
  let best = null, bestScore = Infinity;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    if (dx === 0 && dy === 0) continue;
    const cell = { x: pc.x + dx, y: pc.y + dy };
    if (!inBoundsCell(cell)) continue;
    const t = targetForCell(cell);
    if (!t || !ACTIONABLE.includes(t.kind)) continue;
    const w = cellToWorld(cell.x, cell.y);
    const vx = w.x - R.pos.x, vz = w.z - R.pos.z;
    const d = Math.hypot(vx, vz);
    if (d > 4.8 || d < 0.01) continue;
    const dot = (vx * f.x + vz * f.z) / d;
    if (dot < -0.3) continue;
    const score = (1 - dot) * 3 + d * 0.35 + (Math.abs(dx) + Math.abs(dy)) * 0.15;
    if (score < bestScore) { bestScore = score; best = t; }
  }
  return best;
}
function targetForCell(cell) {
  const plant = plantAtCell(cell);
  if (plant) {
    if (plantGrowth(plant) >= 1) return { kind: "plantMature", cell, label: CROP_TYPES.includes(plant.type) ? "Raccogli " + RES_NAMES[plant.type] + " [E]" : "Raccogli il fiore maturo [E]" };
    if (!plant.watered && plantGrowth(plant) < 1) return { kind: "plantWater", cell, label: "Annaffia la pianta [E]" };
    return { kind: "plantInfo", cell, label: "Pianta in crescita · pronta tra ~" + Math.max(1, Math.ceil((1 - plantGrowth(plant)) * PLANT_GROWTH_MS / 1000)) + "s" };
  }
  // Fiori selvatici per area (a mano = non ricresce; con cesoie in mano = 80% ricresce qui)
  const wildFlowers = wildFlowersNow();
  const wild = wildFlowers.find((f) => f.x === cell.x && f.y === cell.y);
  if (wild && !wildFlowerGone(wild)) {
    const held = currentHeld();
    if (!state.discovered.includes(wild.id)) return { kind: "wild", cell, id: wild.id, label: "Raccogli: " + FLOWER_NAMES[wild.id] + " [E] (mano vuota = a mano · cesoie = può ricrescere)" };
    return { kind: "wild", cell, id: wild.id, label: FLOWER_NAMES[wild.id] + " [E] raccogli (" + (held === "shears" ? "cesoie Liv." + (state.toolLevel.shears || 1) + ": " + Math.round(shearsRegrowChance() * 100) + "% ricresce" : "a mano: non ricresce · cesoie: " + Math.round(shearsRegrowChance() * 100) + "% ricresce") + ")" };
  }
  // Alberi tagliabili (statici non ancora tagliati + alberelli ripiantati)
  const planted = plantedTreeAt(cell);
  const tnAt = treeNodeAt(cell);
  const treeNode = planted ? { x: cell.x, y: cell.y, wood: 3, planted: true } : (tnAt && !isCutTree(state.area, tnAt.x, tnAt.y) ? tnAt : null);
  if (treeNode) {
    const resName = RES_NAMES[treeResourceForArea(state.area)];
    return { kind: "tree", cell, label: "Taglia albero [E] (ascia) · " + resName + ": " + treeNode.wood + " · alberelli 0-3" };
  }
  // Rocce
  const rock = rockNodeAt(cell);
  if (rock) {
    const icons = { stone: "🪨", copper: "🟤", iron: "⚙️", gold: "💰", crystal: "💎" };
    return { kind: "rock", cell, label: "Rompi roccia [E] (piccone) · " + (RES_NAMES[rock.type] || rock.type) + " " + (icons[rock.type] || "") + " ×" + rock.yield };
  }
  // Lucciole (solo notte)
  if (daylight() < 0.5) {
    const fireflySpawns = fireflySpawnsNow();
    const ff = fireflySpawns.find((n) => n.x === cell.x && n.y === cell.y);
    if (ff && !cellTakenByPlaced(cell)) return { kind: "firefly", cell, label: "Cattura lucciola [E]" };
  }
  // Laghetto: pesca (§5) — prima del controllo terra/terreno calpestabile
  if (isPondCell(cell)) {
    return { kind: "pond", cell, label: fishingLabel() };
  }
  // Terra zappata
  const tilled = tilledAt(cell);
  if (tilled) {
    const hrs = tilled.expires ? Math.max(0, Math.round((tilled.expires - Date.now()) / 3600000)) : null;
    return { kind: "tilled", cell, label: "Terra zappata" + (tilled.wet ? " (bagnata 💧)" : "") + (hrs != null ? " · scade tra ~" + hrs + "h" : "") + " · " + (currentHeld() ? "Pianta seme [E]" : "Bagna la terra [E] · poi pianta con uno strumento in mano") + " · Shift+E bagna" };
  }
  if (state.area === "haven" && isBedCell(cell)) {
    return { kind: "bed", cell, label: "Pianta " + FLOWER_NAMES[R.seedType] + " (semi: " + state.seeds + ")" };
  }
  const deco = decoAtCell(cell);
  if (deco) {
    if (deco.type === "wardrobe" || deco.type === "mirror") {
      return { kind: "deco", cell, id: deco.uid, label: DECO_DEFS[deco.type].label + " · [E] apri stile · Shift+E recupera" };
    }
    if (deco.type === "vase") {
      return { kind: "deco", cell, id: deco.uid, label: deco.flower
        ? ("Vaso con " + FLOWER_NAMES[deco.flower] + " · [E] cambia fiore (" + FLOWER_NAMES[R.seedType] + ") · Shift+E recupera vaso")
        : ("Vaso vuoto · [E] inserisci " + FLOWER_NAMES[R.seedType] + " (Q cambia seme) · Shift+E recupera vaso") };
    }
    if (deco.type === "oven") {
      return { kind: "deco", cell, id: deco.uid, label: "Forno 🍞 · [E] cucina/macina · Shift+E recupera" };
    }
    return { kind: "deco", cell, id: deco.uid, label: "Recupera " + DECO_DEFS[deco.type].label + " [E]" };
  }
  if (state.area === "haven" && cell.x === PORTAL_HAVEN.x && cell.y === PORTAL_HAVEN.y) {
    return { kind: "portal", cell, label: state.unlockedGrove ? "Entra nel Boschetto [E]" : "Portale del Boschetto (chiuso)" };
  }
  if (state.area === "grove" && cell.x === GROTTO_ENTRANCE.x && cell.y === GROTTO_ENTRANCE.y) {
    return { kind: "grotto", cell, label: "Ritorna al Rifugio [E]" };
  }
  if (state.area === "grove" && cell.x === LAGOON_PORTAL.x && cell.y === LAGOON_PORTAL.y) {
    return { kind: "lagoonPortal", cell, label: state.unlockedZone3 ? "Entra nella Laguna [E]" : "Portale della Laguna (chiuso — completa la missione Laguna)" };
  }
  if (state.area === "lagoon" && ((cell.x === LAGOON_SPAWN.x && cell.y === LAGOON_SPAWN.y) || (cell.x === GROVE_RETURN.x && cell.y === GROVE_RETURN.y))) {
    return { kind: "lagoonReturn", cell, label: "Ritorna al Boschetto [E]" };
  }
  if (state.area === "haven" && cell.x === FARM_PORTAL.x && cell.y === FARM_PORTAL.y) {
    return { kind: "farmPortal", cell, label: state.unlockedFarm ? "Portale Fattoria 🐄 [E] entra" : "Portale Fattoria 🔒 [E] completa il Boschetto" };
  }
  if (state.area === "farm" && cell.x === FARM_RETURN.x && cell.y === FARM_RETURN.y) {
    return { kind: "farmReturn", cell, label: "Portale Rifugio [E] torna indietro" };
  }
  const fa = farmAnimalAt(cell);
  if (fa) {
    const base = fa.kind === "chicken" ? "Gallina 🐔 · [E] raccogli uovo" : "Mucca 🐄 · [E] mungi per il latte";
    return { kind: fa.kind, cell, id: fa.uid, label: base + (canFeedAnimal(fa) ? " · [T] dai da mangiare 🌾🥕 (produce subito)" : "") };
  }
  if (inBoundsCell(cell) && !isSolidCell(cell)) {
    const selectedItem = currentHeld();
    const isDeco = DECO_DEFS[selectedItem] !== undefined;
    const isHoe = selectedItem === "hoe";
    if (isDeco) {
      const ok = placementValid3D(selectedItem, cell, R.decoRot);
      return { kind: "ground", cell, label: ok ? ("Posa " + DECO_DEFS[selectedItem].label + " [E]") : "Terreno occupato", canPlace: ok };
    } else if (isHoe) {
      const occupied = isBedCell(cell) || isPathCell(cell) || isPondCell(cell) || isTreeCell(cell) || isBushCell(cell) || decoAtCell(cell) || plantAtCell(cell) || tilled;
      return { kind: "ground", cell, label: occupied ? "Terreno occupato" : "Zappa terra [E] (zappa)", canPlace: !occupied };
    } else if (!selectedItem) {
      const canSap = (state.resources.sapling || 0) > 0 && saplingPlacementValid(cell);
      return { kind: "ground", cell, label: canSap ? "Mano vuota · [E] pianta alberello qui (×" + state.resources.sapling + ")" : "Mano vuota · seleziona uno strumento (1-4) o ripremi lo slot per rimetterlo in mano", canPlace: canSap };
    } else {
      return { kind: "ground", cell, label: "Slot 4 🔧 zappa · Slot 6 🔨 costruisci · Slot 5 🎒 zaino", canPlace: false };
    }
  }
  return null;
}
function canUseTool(tool) {
  return state.tools[tool] === true;
}
function getToolYield(tool) {
  const level = state.toolLevel[tool] || 1;
  return level; // base yield multiplier
}
function shearsRegrowChance() { // Lv1 80% · Lv2 90% · Lv3 100% (le cesoie migliorate servono davvero)
  return Math.min(1, 0.8 + Math.max(0, (state.toolLevel.shears || 1) - 1) * 0.1);
}
function harvestTree(tx, ty) {
  if (currentHeld() !== "axe") { showToast(state.emptyHand ? "Hai la mano vuota: seleziona l'ascia (slot 1) per tagliare." : "Per tagliare serve l'ascia in mano 🪓 (slot 1)."); return; }
  if (!canUseTool("axe")) { showToast("Ti serve un'ascia per tagliare gli alberi."); return; }
  const area = state.area;
  const planted = plantedTreeAt({ x: tx, y: ty });
  if (cellTakenByPlaced({ x: tx, y: ty }, true)) { showToast("Qui c'è già un oggetto piazzato: l'albero non è tagliabile finché non lo liberi."); return; }
  const treeNodes = treeNodesNow();
  const idx = planted ? -1 : treeNodes.findIndex((n) => n.x === tx && n.y === ty && !isCutTree(area, n.x, n.y));
  if (!planted && idx === -1) { showToast("Nessun albero da tagliare qui."); return; }
  const node = planted ? { x: tx, y: ty, wood: 3 } : treeNodes[idx];
  const yieldAmt = node.wood * getToolYield("axe");
  const res = treeResourceForArea(area);
  state.resources[res] = (state.resources[res] || 0) + yieldAmt;
  if (res === "wood") state.stats.woodGathered = (state.stats.woodGathered || 0) + yieldAmt;
  else if (res === "darkwood") state.stats.darkwoodGathered = (state.stats.darkwoodGathered || 0) + yieldAmt;
  else if (res === "palewood") state.stats.palewoodGathered = (state.stats.palewoodGathered || 0) + yieldAmt;
  const saplings = Math.floor(Math.random() * 4); // 0..3 alberelli
  state.resources.sapling = (state.resources.sapling || 0) + saplings;
  spawnParticles(tx * TS + TS/2, ty * TS + TS/2, 1.5, 12, "#b9865d", "spark");
  spawnFloater(tx * TS + TS / 2, ty * TS + TS / 2, 1.7, "+" + yieldAmt + " " + RES_NAMES[res], "#e8c898");
  if (saplings) spawnFloater(tx * TS + TS / 2, ty * TS + TS / 2, 2.5, "+" + saplings + " 🌱", "#a8d18a");
  playSfx3D("harvest");
  showToast("Hai tagliato l'albero! +" + yieldAmt + " " + RES_NAMES[res] + (saplings ? " · +" + saplings + " alberello/i 🌱" : " · nessun alberello questa volta") + ". L'albero non ricrescerà qui: ripianta un alberello dove vuoi.");
  if (planted) {
    state.plantedTrees = state.plantedTrees.filter((t) => !(t.area === area && t.x === tx && t.y === ty));
  } else {
    treeNodes.splice(idx, 1);
    if (!state.cutTrees) state.cutTrees = [];
    const k = treeKey(area, tx, ty);
    if (!state.cutTrees.includes(k)) state.cutTrees.push(k);
  }
  markDirty(); saveGame(false); updateHud(); renderHotbar(); advanceQuests(false);
}
function harvestRock(tx, ty) {
  if (currentHeld() !== "pickaxe") { showToast(state.emptyHand ? "Hai la mano vuota: seleziona il piccone (slot 3) per rompere le rocce." : "Per rompere le rocce serve il piccone in mano ⛏️ (slot 3)."); return; }
  if (!canUseTool("pickaxe")) { showToast("Ti serve un piccone per rompere le rocce."); return; }
  const area = state.area;
  if (cellTakenByPlaced({ x: tx, y: ty })) { showToast("Qui c'è già un oggetto piazzato: non puoi rompere la roccia finché non lo liberi."); return; }
  const rockNodes = rockNodesNow();
  const idx = rockNodes.findIndex((n) => n.x === tx && n.y === ty);
  if (idx === -1) { showToast("Nessuna roccia da rompere qui."); return; }
  const node = rockNodes[idx];
  const mult = getToolYield("pickaxe");
  const amt = node.yield * mult;
  if (["stone", "copper", "iron", "gold", "crystal"].includes(node.type)) state.resources[node.type] = (state.resources[node.type] || 0) + amt;
  state.stats.mineralsGathered = (state.stats.mineralsGathered || 0) + amt;
  if (node.type === "crystal") state.stats.crystalGathered = (state.stats.crystalGathered || 0) + amt;
  const icon = { stone: "🪨", copper: "🟤", iron: "⚙️", gold: "💰", crystal: "💎" }[node.type] || "";
  spawnParticles(tx * TS + TS/2, ty * TS + TS/2, 1.5, 12, "#9a9a9a", "spark");
  spawnFloater(tx * TS + TS / 2, ty * TS + TS / 2, 1.7, "+" + amt + " " + (RES_NAMES[node.type] || node.type), "#d8e2ea");
  showToast("Hai rotto la roccia! +" + amt + " " + (RES_NAMES[node.type] || node.type) + " " + icon + ". Una nuova roccia apparirà a caso altrove.");
  rockNodes.splice(idx, 1);
  recordRemovedNode("rock", area, node.x, node.y);
  schedulePendingSpawn("rock", area, 90000);
  playSfx3D("harvest");
  markDirty(); saveGame(false); updateHud(); renderHotbar(); advanceQuests(false);
}
function collectFirefly(tx, ty) {
  const area = state.area;
  if (cellTakenByPlaced({ x: tx, y: ty })) { showToast("La lucciola è nascosta sotto un oggetto piazzato."); return; }
  const fireflySpawns = fireflySpawnsNow();
  const idx = fireflySpawns.findIndex((n) => n.x === tx && n.y === ty);
  if (idx === -1) { showToast("Nessuna lucciola qui."); return; }
  state.resources.fireflies = (state.resources.fireflies || 0) + 1;
  state.stats.firefliesGathered = (state.stats.firefliesGathered || 0) + 1;
  spawnParticles(tx * TS + TS/2, ty * TS + TS/2, 1.5, 8, "#f7d654", "heart");
  spawnFloater(tx * TS + TS / 2, ty * TS + TS / 2, 1.5, "+1 ✨ Lucciola", "#f7d654");
  if (daylight() < 0.35 && Math.random() < 0.12) { // spawn raro solo notturno con ricompensa (§5 notte)
    state.resources.crystal = (state.resources.crystal || 0) + 1;
    state.stats.crystalGathered = (state.stats.crystalGathered || 0) + 1;
    spawnFloater(tx * TS + TS / 2, ty * TS + TS / 2, 2.4, "+1 💎 Cristallo notturno!", "#9adcf0");
  }
  showToast("Hai catturato una lucciola! ✨ Una nuova apparirà a caso altrove.");
  fireflySpawns.splice(idx, 1);
  recordRemovedNode("firefly", area, tx, ty);
  schedulePendingSpawn("firefly", area, 60000);
  playSfx3D("flower");
  markDirty(); saveGame(false); updateHud(); renderHotbar(); advanceQuests(false);
}
function tilledAt(cell) {
  if (!cell || !Array.isArray(state.tilledSoil)) return null;
  return state.tilledSoil.find((t) => t.x === cell.x && t.y === cell.y && (!t.area || t.area === state.area)) || null;
}
function pruneTilledSoil() { // la terra zappata non scade più (expires conservato per compatibilità, mai usato per rimuovere)
  // Nessuna rimozione automatica: la terra zappata resta fino a che il giocatore non riutilizza la cella
}
function waterTilledSoil(cell) { // annaffiatoio improvvisato: mano vuota/Shift+E sulla terra zappata la bagna (bonus crescita alla semina)
  const t = tilledAt(cell);
  if (!t) { showToast("Zappa prima la terra con la zappa 🔨 (slot 4)."); return false; }
  if (t.wet) { showToast("Terra già bagnata 💧: semina con E per il bonus di crescita."); return false; }
  t.wet = true;
  const w = cellToWorld(cell.x, cell.y);
  spawnParticles(w.x, w.z, 0.9, 14, "#8fc3d9", "drop");
  showToast("💧 Terra bagnata! Pianta ora (E con uno strumento in mano): la pianta crescerà prima.");
  playSfx3D("plant");
  markDirty(); saveGame(false);
  return true;
}
function tillSoil(cell) {
  if (currentHeld() !== "hoe") { showToast(state.emptyHand ? "Hai la mano vuota: seleziona la zappa (slot 4) per zappare." : "Per zappare serve la zappa in mano 🔨 (slot 4)."); return false; }
  if (!canUseTool("hoe")) { showToast("Ti serve una zappa per zappare la terra."); return false; }
  if (isBedCell(cell) || isPathCell(cell) || isPondCell(cell) || isTreeCell(cell) || isBushCell(cell) || decoAtCell(cell) || plantAtCell(cell)) {
    showToast("Qui non puoi zappare: terreno occupato.");
    return false;
  }
  if (tilledAt(cell)) {
    showToast("Questa terra è già zappata.");
    return false;
  }
  state.tilledSoil.push({ x: cell.x, y: cell.y, wet: false, area: state.area });
  spawnParticles(cell.x * TS + TS/2, cell.y * TS + TS/2, 0.5, 8, "#8a6240", "spark");
  showToast("Terra zappata! Ora puoi piantarci sopra (usa i semi).");
  playSfx3D("dig");
  markDirty(); saveGame(false); updateHud();
  return true;
}
function plantOnTilled(cell) {
  const tilled = tilledAt(cell);
  if (!tilled) { showToast("Zappa prima la terra con la zappa."); return false; }
  const type = seedAllowed(R.seedType) ? R.seedType : "common";
  if (!consumeSeed(type)) return false;
  state.plants.push({ uid: state.nextPlantId++, x: cell.x, y: cell.y, type, plantedAt: Date.now(), bonusMs: tilled.wet ? WATERING_BONUS_MS : 0, watered: tilled.wet, area: state.area });
  state.tilledSoil = state.tilledSoil.filter((t) => t !== tilled); // la terra zappata è consumata dalla semina
  state.stats.planted++;
  spawnParticles(cell.x * TS + TS/2, cell.y * TS + TS/2, 0.4, 10, "#a8d18a", "spark");
  showToast("Seminato su terra zappata!");
  playSfx3D("plant");
  markDirty(); saveGame(false); updateHud(); advanceQuests(false);
  return true;
}
function harvestWildFlower(f, mode) {
  if (!f) return;
  if (mode !== "hand" && mode !== "shears") mode = (currentHeld() === "shears") ? "shears" : "hand";
  if (mode === "shears" && !canUseTool("shears")) { showToast("Ti servono le cesoie per raccogliere così i fiori selvatici."); return; }
  refreshWildRegrowth();
  if (wildFlowerGone(f)) {
    showToast("Qui il fiore non c'è più: raccolto a mano non ricresce, con le cesoie può ricrescere dopo un po'.");
    return;
  }
  if (!state.discovered.includes(f.id)) state.discovered.push(f.id);
  state.stats.wildHarvested = (state.stats.wildHarvested || 0) + 1;
  const petalAmt = 2 + getToolYield("shears"); // Lv1:3 · Lv2:4 · Lv3:5 petali (wallet unico)
  addPetals(petalAmt);
  if (!state.wildRegrow) state.wildRegrow = [];
  if (!state.wildFlowersCollected) state.wildFlowersCollected = [];
  const key = wildKey(state.area, f);
  const w = cellToWorld(f.x, f.y);
  spawnParticles(w.x, w.z, 1.1, 16, FLOWER_COLORS[f.id] || "#f3c7c0", "heart");
  spawnFloater(w.x, w.z, 1.5, "+" + petalAmt + " 🌸 " + FLOWER_NAMES[f.id], FLOWER_COLORS[f.id] || "#f3c7c0");
  const regrowP = shearsRegrowChance();
  if (mode === "shears" && Math.random() < regrowP) {
    state.wildRegrow.push({ area: state.area, id: f.id, x: f.x, y: f.y, respawnAt: Date.now() + 120000 });
    showToast(FLOWER_NAMES[f.id] + " tagliato con le cesoie! +" + petalAmt + " petali ❀. Ricrescerà qui tra poco (" + Math.round(regrowP * 100) + "% di probabilità).");
  } else {
    if (!state.wildFlowersCollected.includes(key)) state.wildFlowersCollected.push(key);
    state.wildRegrow = state.wildRegrow.filter((r) => !(r.area === state.area && r.id === f.id && r.x === f.x && r.y === f.y));
    showToast(FLOWER_NAMES[f.id] + " raccolto a mano! +" + petalAmt + " petali ❀. Non ricrescerà qui" + (mode === "shears" ? " (le cesoie non l'hanno risparmiato questa volta)" : "") + ".");
  }
  playSfx3D("flower");
  markDirty(); saveGame(false); updateHud(); evaluateProgression();
}
// ---------- Pesca al laghetto (§5) ----------
function fishingLabel() {
  if (!R.fishing) return "Pesca 🎣 [E] getta la lenza (aspetta le ondine, poi tira su!)";
  const now = Date.now();
  if (R.fishing.stage === "bite") return "🐟 ORA! [E] tira su subito!";
  return "Pesca… 🎣 aspetta le ondine ○○○ ([E] tira su prima = scappa quasi sempre)";
}
function startFishing(cell) {
  const wNow = effectiveWeather();
  const base = 3500 + Math.random() * 5000;
  const mult = (wNow === "pioggia" || wNow === "temporale") ? 0.6 : 1;
  R.fishing = { x: cell.x, y: cell.y, stage: "wait", biteAt: Date.now() + base * mult, windowEnd: 0 };
  const cw = cellToWorld(cell.x, cell.y);
  spawnParticles(cw.x, cw.z, 0.4, 6, "#bfe3f2", "spark");
  playSfx3D("step");
  showToast("🎣 Hai gettato la lenza: aspetta che l'acqua si increspi…");
}
function reelFishing() {
  const f = R.fishing;
  if (!f) return;
  if (f.stage !== "bite") {
    R.fishing = null;
    showToast("Troppo presto: il pesce è scappato. Aspetta le ondine, poi premi E quando si increspano! 🐟💨");
    return;
  }
  R.fishing = null;
  const golden = daylight() < 0.35 && Math.random() < 0.12;
  state.resources.fish = (state.resources.fish || 0) + 1;
  state.stats.fishCaught = (state.stats.fishCaught || 0) + 1;
  const cw = cellToWorld(f.x, f.y);
  spawnParticles(cw.x, cw.z, 0.8, 12, "#bfe3f2", "spark");
  if (golden) {
    addPetals(3);
    spawnFloater(cw.x, cw.z, 1.8, "🐠 Pesce dorato! +1 🐟 +3 ❀", "#ffd75e");
    showToast("🐠 Pesce dorato notturno! +1 Pesce e +3 petali ❀");
  } else {
    spawnFloater(cw.x, cw.z, 1.8, "+1 🐟 Pesce", "#bfe3f2");
    showToast("🐟 Hai pescato! +1 Pesce (cuocilo/≥vendilo allo zaino 🎒).");
  }
  playSfx3D("flower");
  markDirty(); saveGame(false); updateHud(); advanceQuests(false);
}
function updateFishingTick() {
  const f = R.fishing;
  if (!f) return;
  const cw = cellToWorld(f.x, f.y);
  if (state.inHouse || Math.hypot(cw.x - R.pos.x, cw.z - R.pos.z) > 9) { R.fishing = null; return; }
  const now = Date.now();
  if (f.stage === "wait" && now >= f.biteAt) {
    f.stage = "bite";
    f.windowEnd = now + 1300;
    spawnParticles(cw.x, cw.z, 0.5, 10, "#bfe3f2", "spark");
    spawnFloater(cw.x, cw.z, 1.4, "🐟!", "#bfe3f2");
    tone3D(880, 0.12, { type: "triangle", vol: 0.12 });
    tone3D(1180, 0.18, { type: "triangle", vol: 0.12, delay: 0.09 });
  } else if (f.stage === "bite" && now > f.windowEnd) {
    R.fishing = null;
    showToast("🐟💨 Il pesce ha abboccato e se n'è andato… Riprova: premi E appena vedi le ondine!");
  }
}
// ---------- Alimentazione animali fattoria (§5) ----------
function canFeedAnimal(a) {
  if (!a) return false;
  const now = Date.now();
  if (a.fedAt && now - a.fedAt < 20000) return false;
  if (a.readyAt && now >= a.readyAt) return false; // prima raccogli il prodotto
  return (state.resources.wheat || 0) > 0 || (state.resources.carrot || 0) > 0;
}
function feedAnimal(a) {
  if (!a) return;
  const now = Date.now();
  if (a.readyAt && now >= a.readyAt) { showToast("Prima raccogli il prodotto, poi dagli da mangiare."); return; }
  if (a.fedAt && now - a.fedAt < 20000) { showToast("Ha appena mangiato: aspetta ancora un po' per nutrirlo di nuovo."); return; }
  let food = "";
  if ((state.resources.wheat || 0) > 0) { state.resources.wheat--; food = "grano 🌾"; }
  else if ((state.resources.carrot || 0) > 0) { state.resources.carrot--; food = "carote 🥕"; }
  else { showToast("Per nutrire gli animali serve grano 🌾 o carote 🥕 (coltivali nella terra zappata, fattoria)."); return; }
  a.fedAt = now;
  a.readyAt = 0; // nutrito: produce subito
  state.stats.fedAnimals = (state.stats.fedAnimals || 0) + 1;
  const w = cellToWorld(a.x, a.y);
  spawnParticles(w.x, w.z, 1.2, 10, "#f7c8d8", "heart");
  spawnFloater(w.x, w.z, 1.8, "♥ " + food, "#f7c8d8");
  showToast((a.kind === "chicken" ? "🐔 La gallina" : "🐄 La mucca") + " ha mangiato " + food + " ed è di nuovo pronto a produrre!");
  playSfx3D("flower");
  markDirty(); saveGame(false); updateHud(); advanceQuests(false);
}
function feedTargetedAnimal() {
  const t = R.target;
  if (!t || (t.kind !== "chicken" && t.kind !== "cow")) { showToast("🍽️ Punta una gallina o una mucca per darle da mangiare (grano/carote)."); return; }
  const a = (state.farmAnimals || []).find((x) => x.uid === t.id);
  if (a) feedAnimal(a);
}
function doInteract() {
  const t = R.target;
  if (!t) { showToast("Non c'è nulla qui vicino."); return; }
  const selectedItem = currentHeld();
  const isTool = ["axe","shears","pickaxe","hoe"].includes(selectedItem);
  const isDeco = DECO_DEFS[selectedItem] !== undefined;
  if (t.kind === "pet") { petThePet(t.id); return; }
  // Tool interactions
  if (t.kind === "tree") { harvestTree(t.cell.x, t.cell.y); return; }
  if (t.kind === "rock") { harvestRock(t.cell.x, t.cell.y); return; }
  if (t.kind === "firefly") { collectFirefly(t.cell.x, t.cell.y); return; }
  if (t.kind === "plantMature") { const p = plantAtCell(t.cell); if (p) harvestPlant(p); return; }
  if (t.kind === "plantWater") { const p = plantAtCell(t.cell); if (p) waterPlant(p); return; }
  if (t.kind === "plantInfo") { showToast("Sta crescendo serenamente; fiorirà da sola."); return; }
  if (t.kind === "wild") {
    const wf = wildFlowersNow().find((x) => x.x === t.cell.x && x.y === t.cell.y) || wildFlowersNow().find((x) => x.id === t.id);
    if (!wf) return;
    if (selectedItem === "shears") harvestWildFlower(wf, "shears");
    else if (!selectedItem) harvestWildFlower(wf, "hand");
    else showToast("Per i fiori selvatici: mano vuota (raccolta a mano, non ricresce) o cesoie ✂️ in mano (80% ricresce). Ripremi lo slot tenuto per svuotare la mano.");
    return;
  }
  if (t.kind === "wildInfo") { showToast("Una fogliolina resta qui: i fiori non appassiscono."); return; }
  if (t.kind === "bed") {
    if (selectedItem === "hammer") { showToast("Sulle aiuole non si costruisce: premi E per piantare."); return; }
    plantSeedAt(t.cell); return;
  }
  // Tilled soil
  if (t.kind === "tilled") {
    if (selectedItem === "hammer") { showToast("Non puoi costruire su terra zappata."); return; }
    if (!selectedItem) { waterTilledSoil(t.cell); return; }
    plantOnTilled(t.cell); return;
  }
  if (t.kind === "deco") {
    const d = state.decorations.find((x) => x.uid === t.id);
    if (d) {
      if (d.type === "wardrobe" || d.type === "mirror") { openStylePanel(); }
      else if (d.type === "vase") {
        d.flower = R.seedType;
        spawnParticles(R.pos.x, R.pos.z, 1.1, 8, "#f2a8c8", "heart");
        showToast("🌸 " + FLOWER_NAMES[R.seedType] + " nel vaso, per sempre. Q cambia seme · Shift+E recupera il vaso.");
        markDirty(); saveGame(false);
      } else if (d.type === "oven") {
        cookAtOven();
      } else { pushBuildUndo(); retrieveDeco(d); }
    }
    return;
  }
  if (t.kind === "portal") { parcelPortal(); return; }
  if (t.kind === "grotto") { grottoInteract(); return; }
  if (t.kind === "lagoonPortal") { lagoonPortalInteract(); return; }
  if (t.kind === "lagoonReturn") { lagoonReturnInteract(); return; }
  if (t.kind === "farmPortal") { farmPortalInteract(); return; }
  if (t.kind === "farmReturn") { farmReturnInteract(); return; }
  if (t.kind === "chicken" || t.kind === "cow") { const a = (state.farmAnimals || []).find((x) => x.uid === t.id); if (a) collectFarmAnimal(a); return; }
  if (t.kind === "pond") { if (!R.fishing) startFishing(t.cell); else reelFishing(); return; }
  if (t.kind === "ground") {
    if (selectedItem === "hammer") {
      if (blockStackHeight(t.cell) > 0) {
        const nowH = Date.now();
        const arm = R.hammerArm;
        if (!arm || arm.x !== t.cell.x || arm.y !== t.cell.y || arm.area !== state.area || nowH > arm.until) {
          R.hammerArm = { x: t.cell.x, y: t.cell.y, area: state.area, until: nowH + 3000 };
          showToast("🔨 Premi di nuovo E entro 3 secondi per demolire il blocco in cima: tornerà nel magazzino (Ctrl+Z annulla).", 3000);
        } else {
          R.hammerArm = null;
          pushBuildUndo();
          const top = removeTopBlock(t.cell);
          if (top) showToast(BLOCK_DEFS[top.type].label + " recuperata nel magazzino.");
        }
      } else { R.hammerArm = null; toggleBuildMode(true); }
    } else if (selectedItem === "hoe") {
      tillSoil(t.cell);
    } else if (!selectedItem) {
      if ((state.resources.sapling || 0) > 0) plantSaplingAt(t.cell);
      else showToast("Mano vuota. Seleziona uno strumento con 1-4 (ripremi lo slot per rimetterlo in mano).");
    } else {
      showToast("Zappa (slot 4) per preparare la terra · Martello 🔨 (slot 6) per costruire.");
    }
    return;
  }
}
function parcelPortal() { portalInteract(); }
// ---------- Stile pixel-art: override CSS ----------
const PIXEL_CSS = `
body{font-family:"Courier New",ui-monospace,monospace;overscroll-behavior:none}
#c3d{image-rendering:pixelated}
.hud .chip{background:#173329;border:3px solid #0d1f18;border-radius:0;box-shadow:3px 3px 0 rgba(0,0,0,.45);font-weight:700;letter-spacing:.02em}
.bar button,.panel button,.overlay button{font-family:inherit;font-weight:800;border:3px solid #0d1f18;border-radius:0;background:#2c5a46;color:#f4efe2;box-shadow:0 4px 0 rgba(0,0,0,.55);text-transform:none}
.bar button:active,.panel button:active{transform:translateY(3px);box-shadow:0 1px 0 rgba(0,0,0,.55)}
.bar button.active{background:#e0b264;color:#241d10}
.panel{background:#14291f;border-top:4px solid #0d1f18;border-radius:0}
.panel button.sel{background:#e0b264;color:#241d10;border-color:#0d1f18}
.panel .sec{color:#f2dfa2;font-weight:800}
.panel .sw{border-radius:0;border:2px solid #0d1f18;width:14px;height:14px}
.card{background:#173329;border:4px solid #0d1f18;border-radius:0;box-shadow:8px 8px 0 rgba(0,0,0,.5)}
.card .big{background:#e0b264;color:#241d10;border:3px solid #0d1f18;border-radius:0}
.prompt,.toast{background:#173329;border:3px solid #0d1f18;border-radius:0;box-shadow:4px 4px 0 rgba(0,0,0,.5);font-weight:700}
.crosshair:before,.crosshair:after{background:#f4efe2;width:3px}
.crosshair:before{width:3px}.crosshair:after{height:3px}
.crosshair i{inset:6px;border:2px solid #f4efe2;border-radius:0}
#joy{border-radius:0;border:3px solid rgba(13,31,24,.8);background:rgba(20,45,35,.4)}
#joyKnob{border-radius:0;background:#f4efe2;border:3px solid #0d1f18}
.panel input[type=color]{width:52px;height:40px;border:3px solid #0d1f18;background:#2c5a46;padding:2px;cursor:pointer}
`;
document.head.appendChild(document.createElement("style")).textContent = PIXEL_CSS;
ctx.imageSmoothingEnabled = false;

// ---------- Renderer pixel (prospettiva software + sprite billboard) ----------
// Low-res buffer with integer scaling for consistent pixel-art look and performance
let RENDER_W = 480, RENDER_H = 270; // risoluzione base 270p: larghezza adattiva all'aspect della finestra (niente letterbox/tagli)
let screenW = 0, screenH = 0, focal = 600;
let renderCanvas = document.createElement("canvas");
renderCanvas.width = RENDER_W;
renderCanvas.height = RENDER_H;
let renderCtx = renderCanvas.getContext("2d");
renderCtx.imageSmoothingEnabled = false;
const CFG = { near: 0.18, renderW: RENDER_W, renderH: RENDER_H, bufferScale: "integer" }; // raggruppamento costanti renderer (struttura §7)
const GFX_MAP = { alta: { cellR: 16, rad: 17, fx: 1, fps: 0 }, media: { cellR: 12, rad: 13, fx: 0.6, fps: 0 }, bassa: { cellR: 9, rad: 10, fx: 0.35, fps: 30 } };
function gfxQ() { return GFX_MAP[state.gfx] || GFX_MAP.alta; }
const CAM = { fwd: { x: 0, y: 0, z: 1 }, right: { x: -1, y: 0, z: 0 }, up: { x: 0, y: 1, z: 0 }, pos: { x: 0, y: 2, z: 0 } };
function resize() {
  screenW = window.innerWidth; screenH = window.innerHeight;
  const asp = clamp(screenW / Math.max(1, screenH), 1.15, 3.4);
  RENDER_H = 270;
  RENDER_W = Math.max(320, Math.round(270 * asp / 2) * 2);
  if (renderCanvas.width !== RENDER_W || renderCanvas.height !== RENDER_H) { renderCanvas.width = RENDER_W; renderCanvas.height = RENDER_H; }
  try { if (spriteCache) spriteCache.delete("vignette"); } catch (e) { /* cache non ancora pronta al primo resize */ }
  const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
  const scale = Math.max(1, Math.floor(Math.min(screenW / RENDER_W, screenH / RENDER_H) * dpr));
  canvas.width = RENDER_W * scale;
  canvas.height = RENDER_H * scale;
  canvas.style.width = ""; canvas.style.height = ""; // CSS 100%/100%: il buffer ha già l'aspect della finestra
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = false;
  if (typeof CFG !== "undefined") { CFG.renderW = RENDER_W; CFG.renderH = RENDER_H; }
  focal = (RENDER_H * 0.5) / Math.tan(((state.fov || 68) * Math.PI / 180) / 2);
}
let resizeTimer3D = 0;
window.addEventListener("resize", () => {
  if (resizeTimer3D) clearTimeout(resizeTimer3D);
  resizeTimer3D = setTimeout(resize, 100);
});
resize();
function clientToRender(cx, cy) { // pixel CSS -> coordinate del buffer 480x270 (stesso sistema di project/aimPoint)
  const r = canvas.getBoundingClientRect();
  if (!r.width || !r.height) return { x: RENDER_W / 2, y: RENDER_H / 2 };
  return {
    x: clamp((cx - r.left) / r.width * RENDER_W, 0, RENDER_W),
    y: clamp((cy - r.top) / r.height * RENDER_H, 0, RENDER_H)
  };
}
function setMouseFromClient(cx, cy) {
  const p = clientToRender(cx, cy);
  R.mouse.x = p.x; R.mouse.y = p.y;
  return p;
}
function fwd3() {
  const cp = Math.cos(R.pitch);
  return { x: Math.sin(R.yaw) * cp, y: Math.sin(R.pitch), z: Math.cos(R.yaw) * cp };
}
function setupCamera() {
  const eye = eyeHeight();
  const bob = (R.moving && !state.reducedMotion) ? Math.abs(Math.sin(R.walkPhase * Math.PI / 1.5)) * 0.06 : 0;
  const f = fwd3();
  if (R.view === "fp") {
    CAM.pos.x = R.pos.x; CAM.pos.z = R.pos.z; CAM.pos.y = eye + bob;
  } else {
    const tx = R.pos.x, tz = R.pos.z, ty = eye * 0.85;
    CAM.pos.x = tx - f.x * R.tpDist;
    CAM.pos.z = tz - f.z * R.tpDist;
    CAM.pos.y = Math.max(0.9, ty - f.y * R.tpDist);
  }
  CAM.fwd = f;
  let rx = -f.z, rz = f.x;
  const rl = Math.hypot(rx, rz) || 1;
  rx /= rl; rz /= rl;
  CAM.right = { x: rx, y: 0, z: rz };
  CAM.up = {
    x: CAM.right.y * f.z - CAM.right.z * f.y,
    y: CAM.right.z * f.x - CAM.right.x * f.z,
    z: CAM.right.x * f.y - CAM.right.y * f.x
  };
  R.camPos = { x: CAM.pos.x, y: CAM.pos.y, z: CAM.pos.z };
}
function camDepth(x, y, z) {
  return (x - CAM.pos.x) * CAM.fwd.x + (y - CAM.pos.y) * CAM.fwd.y + (z - CAM.pos.z) * CAM.fwd.z;
}
function project(x, y, z) {
  const dx = x - CAM.pos.x, dy = y - CAM.pos.y, dz = z - CAM.pos.z;
  const cz = dx * CAM.fwd.x + dy * CAM.fwd.y + dz * CAM.fwd.z;
  if (cz < 0.18) return null;
  const cx = dx * CAM.right.x + dy * CAM.right.y + dz * CAM.right.z;
  const cy = dx * CAM.up.x + dy * CAM.up.y + dz * CAM.up.z;
  return { x: RENDER_W / 2 + (cx / cz) * focal, y: RENDER_H / 2 - (cy / cz) * focal, s: focal / cz, z: cz };
}
function clipToNearPlane(pts) {
  const NEAR = 0.18;
  const out = [];
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[j], b = pts[i];
    const da = a[2] * CAM.fwd.z + a[0] * CAM.fwd.x + a[1] * CAM.fwd.y - CAM.pos.x * CAM.fwd.x - CAM.pos.y * CAM.fwd.y - CAM.pos.z * CAM.fwd.z;
    const db = b[2] * CAM.fwd.z + b[0] * CAM.fwd.x + b[1] * CAM.fwd.y - CAM.pos.x * CAM.fwd.x - CAM.pos.y * CAM.fwd.y - CAM.pos.z * CAM.fwd.z;
    const ina = da >= NEAR, inb = db >= NEAR;
    if (ina !== inb) {
      const t = (NEAR - da) / (db - da);
      out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]);
    }
    if (inb) out.push(b);
  }
  return out;
}
function poly3(pts, color, alpha) {
  const clipped = clipToNearPlane(pts);
  if (clipped.length < 3) return false;
  const sp = [];
  for (const p of clipped) {
    const q = project(p[0], p[1], p[2]);
    if (!q) return false;
    sp.push(q);
  }
  ctx.globalAlpha = alpha == null ? 1 : alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(sp[0].x, sp[0].y);
  for (let i = 1; i < sp.length; i++) ctx.lineTo(sp[i].x, sp[i].y);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  return true;
}
function quad3(x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3, color, alpha) {
  const pts = [[x0,y0,z0],[x1,y1,z1],[x2,y2,z2],[x3,y3,z3]];
  const clipped = clipToNearPlane(pts);
  if (clipped.length < 3) return false;
  const sp = [];
  for (const p of clipped) {
    const q = project(p[0], p[1], p[2]);
    if (!q) return false;
    sp.push(q);
  }
  // culling schermo: il poligono è fuori solo se TUTTI i vertici lo sono (sp può avere 3 vertici dopo il clipping)
  let allLeft = true, allRight = true, allTop = true, allBottom = true;
  for (const q of sp) {
    if (q.x >= -400) allLeft = false;
    if (q.x <= RENDER_W + 400) allRight = false;
    if (q.y >= -400) allTop = false;
    if (q.y <= RENDER_H + 400) allBottom = false;
  }
  if (allLeft || allRight || allTop || allBottom) return false;
  ctx.globalAlpha = alpha == null ? 1 : alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(sp[0].x, sp[0].y);
  for (let i = 1; i < sp.length; i++) ctx.lineTo(sp[i].x, sp[i].y);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  return true;
}
function drawFlatDisc(x, z, y, r, color, alpha) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    pts.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r]);
  }
  poly3(pts, color, alpha);
}
function rotLocal(cx, cz, yaw, lx, lz) {
  return { x: cx - lx * Math.cos(yaw) + lz * Math.sin(yaw), z: cz + lx * Math.sin(yaw) + lz * Math.cos(yaw) };
}
function drawBoxC(cx, cz, w, d, y0, h, color, alpha) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
  quad3(x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1, shade(color, 1.1), alpha);
  quad3(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, shade(color, 0.95), alpha);
  quad3(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, shade(color, 0.78), alpha);
  quad3(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, shade(color, 0.86), alpha);
  quad3(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, shade(color, 0.7), alpha);
}
const _entryPool = []; // pool riutilizzabile degli oggetti entry {depth,fn}: niente migliaia di oggetti nuovi per frame
function drawEntries(entries) {
  entries.sort((a, b) => b.depth - a.depth);
  for (const e of entries) { e.fn(); e.fn = null; _entryPool.push(e); }
  entries.length = 0;
}
function addEntry(entries, x, y, z, fn, radius) {
  const e = _entryPool.pop() || {};
  e.depth = camDepth(x, y, z) - (radius || 0); e.fn = fn; // bounding-sphere: gli oggetti grandi si ordinano sul bordo vicino, non sul centro
  entries.push(e);
}
// ---------- Sprite pixel: utility ----------
const spriteCache = new Map();
function mkSprite(w, h, drawFn) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const g = cv.getContext("2d");
  g.imageSmoothingEnabled = false;
  drawFn(g);
  return cv;
}
function PX(g, x, y, w, h, col) {
  g.fillStyle = col;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
function pixCircle(g, cx, cy, r, colFn) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x - cx, (y - cy) * 1.15);
      if (d <= r) {
        const col = typeof colFn === "function" ? colFn(x, y) : colFn;
        if (col) PX(g, x, y, 1, 1, col);
      }
    }
  }
}
function cachedSprite(key, builder) {
  let s = spriteCache.get(key);
  if (s) { spriteCache.delete(key); spriteCache.set(key, s); return s; } // LRU: l'accesso recente protegge dalla sfratto
  s = builder();
  spriteCache.set(key, s);
  while (spriteCache.size > 400) spriteCache.delete(spriteCache.keys().next().value); // sfratta solo i più vecchi, niente clear totale
  return s;
}
function drawSprite(sprite, x, y, z, worldH, flip) {
  const q = project(x, y, z);
  if (!q) return;
  const hPx = worldH * q.s;
  if (hPx < 1.5) return;
  const wPx = hPx * sprite.width / sprite.height;
  const foggy = effectiveWeather() === "nebbia";
  const fogStart = foggy ? FOG_MIST.start : FOG_NORMAL.start, fogEnd = foggy ? FOG_MIST.end : FOG_NORMAL.end;
  const fogA = q.z <= fogStart ? 1 : Math.max(0.3, 1 - (q.z - fogStart) / (fogEnd - fogStart));
  ctx.imageSmoothingEnabled = false;
  if (fogA < 1) ctx.globalAlpha = Math.max(fogA, 0.6); // niente fantasmi: alpha minima + tinta verso la nebbia qui sotto
  if (flip) {
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.scale(-1, 1);
    ctx.drawImage(sprite, -wPx / 2, -hPx, wPx, hPx);
    ctx.restore();
  } else {
    ctx.drawImage(sprite, q.x - wPx / 2, q.y - hPx, wPx, hPx);
  }
  if (fogA < 1) {
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    ctx.globalAlpha = (1 - fogA) * 0.75;
    ctx.fillStyle = fogColorNow();
    ctx.fillRect(q.x - wPx / 2, q.y - hPx, wPx, hPx);
    ctx.restore();
  }
}
function windSway(seed) { // oscillazione da vento (disattivata con reducedMotion)
  if (state.reducedMotion) return 0;
  const amp = effectiveWeather() === "vento" ? 0.17 : 0.06;
  return Math.sin(R.time * 1.6 + seed) * amp;
}
function drawPixelGlow(x, y, z, r, color) {
  const q = project(x, y, z);
  if (!q) return;
  const pr = Math.max(1, r * q.s);
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = color;
  ctx.fillRect(q.x - pr, q.y - pr, pr * 2, pr * 2);
  ctx.globalAlpha = 0.12;
  ctx.fillRect(q.x - pr * 1.7, q.y - pr * 1.7, pr * 3.4, pr * 3.4);
  ctx.globalAlpha = 1;
}
function mixRGB(c1, c2, t) {
  const p = (c) => {
    if (typeof c === "string" && c[0] === "#") return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    const m = /(\d+)\D+(\d+)\D+(\d+)/.exec(String(c || ""));
    return m ? [+m[1], +m[2], +m[3]] : [128, 128, 128];
  };
  const a = p(c1), b = p(c2);
  return "rgb(" + Math.round(lerp(a[0], b[0], t)) + "," + Math.round(lerp(a[1], b[1], t)) + "," + Math.round(lerp(a[2], b[2], t)) + ")";
}
function skinColor() {
  const t = SKINS.find((s) => s.id === state.cosmetics.skin) || SKINS[1];
  return t.color;
}
// Sprite del personaggio: disegno e personalizzazione stanno nel motore condiviso LHChar (fronte e retro).
const CHAR_WORLD_H = 44 * (1.82 / 31);   // altezza della tela in unità-mondo: il corpo (31 px) misura ~1.82
function makeHumanSprite(c, frame, view) { return LHChar.build(c, view || "front", frame); }
function humanSpriteKey(c, frame, view) { return LHChar.key(c, view || "front", frame); }
// ---------- Sprite animali (32x24): giocatore in forma animale e pet ----------
function makeAnimalSprite(species, main, light, frame, opts) {
  opts = opts || {};
  return mkSprite(32, 24, (g) => {
    const dk = shade(main, 0.72);
    // coda (dietro, a sinistra)
    if (species === "fox") {
      PX(g, 1, 9, 5, 1, main); PX(g, 0, 10, 7, 5, main); PX(g, 1, 15, 5, 1, main);
      PX(g, 0, 11, 2, 3, light);
    } else if (species === "cat") {
      PX(g, 3, 4, 2, 10, main);
      PX(g, 2, 2, 3, 2, light);
      PX(g, 4, 8, 2, 3, shade(main, 1.1));
    } else {
      pixCircle(g, 3, 13, 2.2, light);
    }
    // corpo
    PX(g, 8, 11, 15, 1, shade(main, 0.88));
    PX(g, 7, 12, 17, 4, main);
    PX(g, 8, 16, 15, 1, main);
    PX(g, 10, 15, 11, 2, light);
    // zampe (frame di camminata)
    const legXs = [9, 13, 18, 21];
    legXs.forEach((lx, i) => {
      const raised = (frame === 1 && (i === 0 || i === 3)) || (frame === 2 && (i === 1 || i === 2));
      const bottomY = raised ? 20 : 22;
      PX(g, lx, 17, 2, bottomY - 17, main);
      PX(g, lx, bottomY - 1, 2, 1, dk);
    });
    // testa
    PX(g, 22, 7, 8, 1, shade(main, 0.9));
    PX(g, 22, 8, 8, 5, main);
    PX(g, 24, 12, 6, 2, light);
    PX(g, 22, 13, 6, 1, main);
    // muso e naso
    PX(g, 29, 10, 3, 3, light);
    PX(g, 31, 10, 1, 2, species === "rabbit" ? "#d69083" : "#4a3430");
    // occhio
    PX(g, 25, 9, 2, 2, "#33261f");
    PX(g, 25, 9, 1, 1, "#ffffff");
    // orecchie
    if (species === "rabbit") {
      PX(g, 23, 0, 2, 7, main); PX(g, 26, 0, 2, 7, main);
      PX(g, 23, 1, 1, 5, "#e8b4bd"); PX(g, 26, 1, 1, 5, "#e8b4bd");
    } else if (species === "fox") {
      PX(g, 23, 3, 3, 4, main); PX(g, 27, 3, 3, 4, main);
      PX(g, 24, 4, 1, 2, "#e8b4bd"); PX(g, 28, 4, 1, 2, "#e8b4bd");
      PX(g, 23, 3, 1, 1, dk); PX(g, 27, 3, 1, 1, dk);
    } else {
      PX(g, 23, 4, 3, 3, main); PX(g, 27, 4, 3, 3, main);
      PX(g, 24, 5, 1, 1, "#e8b4bd"); PX(g, 28, 5, 1, 1, "#e8b4bd");
    }
    if (species === "cat") {
      const wk = "#cfd4d9";
      PX(g, 29, 12, 3, 1, wk); PX(g, 29, 14, 2, 1, wk);
    }
    // accessori
    const accCol = opts.accColor || "#c95f6a";
    if (opts.accKind === "backpack") {
      PX(g, 11, 7, 8, 5, accCol);
      PX(g, 11, 7, 8, 2, shade(accCol, 0.78));
      PX(g, 14, 9, 2, 2, shade(accCol, 1.2));
    }
    if (opts.accKind === "scarf") {
      PX(g, 21, 13, 4, 2, accCol);
      PX(g, 21, 15, 2, 3, accCol);
    } else if (opts.accKind === "bell") {
      PX(g, 23, 14, 2, 2, "#e8c35a");
    } else if (opts.accKind === "bow") {
      PX(g, 21, 3, 3, 3, "#e87a9a"); PX(g, 25, 3, 3, 3, "#e87a9a");
      PX(g, 24, 4, 2, 2, "#c95f84");
    }
    // cappelli mini (solo forma animale del giocatore)
    const hat = opts.hat || "none";
    if (hat === "sun") {
      PX(g, 20, 5, 12, 1, "#e8cf9a");
      PX(g, 24, 2, 5, 3, "#f0dcab");
      PX(g, 24, 4, 5, 1, "#c95f6a");
    } else if (hat === "cap") {
      PX(g, 23, 3, 7, 2, "#c95f6a");
      PX(g, 28, 5, 4, 1, shade("#c95f6a", 0.8));
    } else if (hat === "beret") {
      PX(g, 23, 2, 8, 2, "#8a3a4a");
      PX(g, 22, 4, 7, 1, "#7a3342");
    } else if (hat === "crown") {
      PX(g, 24, 3, 6, 2, "#e8c35a");
      PX(g, 24, 1, 1, 2, "#e8c35a"); PX(g, 26, 0, 1, 3, "#e8c35a"); PX(g, 28, 1, 1, 2, "#e8c35a");
      PX(g, 26, 4, 1, 1, "#e87a8a");
    } else if (hat === "witch") {
      PX(g, 21, 5, 11, 1, "#5a4a8a");
      PX(g, 25, 0, 2, 3, "#5a4a8a"); PX(g, 24, 3, 4, 2, "#e08a3a");
    } else if (hat === "flowers") {
      const cols = ["#ffaaa6", "#fff1a8", "#b5c8ff", "#ffffff"];
      [22, 25, 28].forEach((fx, i) => PX(g, fx, 4, 2, 2, cols[i % cols.length]));
    } else if (hat === "bow") {
      PX(g, 26, 2, 3, 3, "#e87a9a"); PX(g, 30, 2, 3, 3, "#e87a9a");
      PX(g, 29, 3, 2, 2, "#c95f84");
    }
  });
}
function animalSprite(species, main, light, frame, opts) {
  const key = ["a", species, main, light, frame, opts && opts.hat, opts && opts.accKind, opts && opts.accColor].join("|");
  return cachedSprite(key, () => makeAnimalSprite(species, main, light, frame, opts));
}
// ---------- Sprite oggetti del mondo ----------
function makeTreeSprite(season, variant) {
  return mkSprite(32, 44, (g) => {
    const trunk = "#6e5138", trunkD = "#54382a";
    PX(g, 14, 28, 4, 16, trunk);
    PX(g, 16, 28, 2, 16, trunkD);
    PX(g, 12, 42, 9, 2, trunkD);
    PX(g, 13, 36, 1, 4, trunkD); PX(g, 18, 38, 1, 3, trunkD);
    if (season === "inverno") {
      const branch = (x0, y0, dx, dy, steps) => {
        for (let i = 0; i < steps; i++) PX(g, x0 + dx * i, y0 + dy * i, i > steps - 3 ? 1 : 2, 1, trunkD);
      };
      branch(15, 28, -1, -2, 5); branch(16, 27, 1, -2, 5); branch(15, 25, 0, -3, 4);
      branch(11, 19, -1, -1, 3); branch(20, 18, 1, -1, 3);
      return;
    }
    let cols;
    if (season === "autunno") cols = ["#c9772e", "#b85c28", "#d98f3a", "#a87c3a"];
    else if (season === "estate") cols = ["#4d7a44", "#59884c", "#426c3c", "#678f57"];
    else cols = ["#678f57", "#739c61", "#5c8250", "#84ad70"];
    const fill = (x, y) => {
      const h = hash01(x * 1.31 + variant * 7, y * 0.97);
      if (season === "autunno") return cols[Math.floor(h * 4) % 4];
      return cols[Math.floor(h * cols.length) % cols.length];
    };
    pixCircle(g, 16, 15, 10.5, fill);
    pixCircle(g, 8, 21, 6.5, fill);
    pixCircle(g, 24, 21, 6.5, fill);
    pixCircle(g, 16, 8, 5, (x, y) => shade(fill(x, y), 1.18));
    // frutti / fiori secondo la stagione
    const fruitCol = season === "primavera" ? "#f2a8b8" : (season === "estate" ? "#d94f4f" : "#e08a3a");
    const nFruit = season === "estate" ? 7 : 9;
    for (let i = 0; i < nFruit; i++) {
      const fx = 6 + Math.floor(hash01(i * 3.7, variant * 11) * 20);
      const fy = 9 + Math.floor(hash01(i * 1.9, variant * 5) * 16);
      PX(g, fx, fy, 2, 2, fruitCol);
    }
    if (variant === 1) PX(g, 16, 3, 1, 4, trunkD);
  });
}
function makeBushSprite(season) {
  return mkSprite(24, 16, (g) => {
    const cols = season === "inverno" ? ["#8a9a8c", "#7d8f80", "#9aab9c"]
      : season === "autunno" ? ["#8a7a3a", "#978a4e", "#7d6f3c"]
      : ["#55784a", "#648c58", "#48693e"];
    const fill = (x, y) => cols[Math.floor(hash01(x * 2.3, y * 1.7) * cols.length) % cols.length];
    pixCircle(g, 12, 10, 6, fill);
    pixCircle(g, 6, 12, 4, fill);
    pixCircle(g, 18, 12, 4, fill);
    if (season === "primavera") { PX(g, 8, 8, 2, 2, "#f2a8b8"); PX(g, 15, 10, 2, 2, "#f2a8b8"); }
  });
}
function makeHouseSprite(lit) {
  return mkSprite(56, 48, (g) => {
    const wall = "#f0e3c8", wallD = shade(wall, 0.86);
    // camino dietro il tetto
    PX(g, 42, 3, 6, 12, "#9a8a7a");
    PX(g, 41, 2, 8, 2, "#8a7a68");
    // tetto a gradini
    for (let r = 0; r < 11; r++) {
      const w = 16 + r * 4;
      const col = r % 2 ? "#b06a54" : "#a85f4e";
      PX(g, 28 - w / 2, 5 + r * 1.6, w, 2, col);
      if (r % 3 === 0) PX(g, 28 - w / 2, 5 + r * 1.6 + 1, w, 1, shade(col, 0.85));
    }
    PX(g, 8, 22, 40, 2, "#8a5040");
    // pareti
    PX(g, 10, 24, 36, 22, wall);
    PX(g, 10, 24, 36, 2, wallD);
    PX(g, 10, 44, 36, 2, wallD);
    // travi di legno
    PX(g, 10, 32, 36, 1, "#b08a5e");
    PX(g, 18, 24, 1, 22, "#b08a5e"); PX(g, 37, 24, 1, 22, "#b08a5e");
    // porta
    PX(g, 13, 31, 9, 15, "#7d563c");
    PX(g, 13, 31, 9, 1, "#6e4a33");
    PX(g, 13, 38, 9, 1, "#6e4a33");
    PX(g, 20, 38, 1, 1, "#e8c35a");
    PX(g, 11, 31, 13, 1, "#a97c50");
    // finestre
    const winCol = lit ? "#ffd98a" : "#9fc4d4";
    PX(g, 27, 29, 8, 8, winCol);
    PX(g, 27, 32, 8, 1, "#6e5138"); PX(g, 30, 29, 1, 8, "#6e5138");
    PX(g, 38, 29, 6, 6, winCol);
    PX(g, 40, 29, 1, 6, "#6e5138"); PX(g, 38, 31, 6, 1, "#6e5138");
    // fioriera sotto la finestra
    PX(g, 26, 38, 10, 2, "#a97c50");
    PX(g, 27, 37, 2, 1, "#ffaaa6"); PX(g, 30, 37, 2, 1, "#fff1a8"); PX(g, 33, 37, 2, 1, "#b5c8ff");
    // gradino
    PX(g, 11, 46, 13, 2, "#b8a888");
  });
}
function makePortalSprite(open) {
  return mkSprite(28, 36, (g) => {
    const stone = "#8a9484", stoneD = "#6f7a68", stoneL = "#a3ad9a";
    PX(g, 2, 8, 6, 27, stone); PX(g, 20, 8, 6, 27, stone);
    PX(g, 2, 8, 2, 27, stoneD); PX(g, 24, 8, 2, 27, stoneD);
    PX(g, 0, 33, 28, 3, stoneD);
    PX(g, 0, 3, 28, 6, stone);
    PX(g, 0, 3, 28, 2, stoneL);
    PX(g, 3, 14, 1, 5, stoneD); PX(g, 23, 20, 1, 5, stoneD); PX(g, 12, 5, 4, 1, stoneD);
    // interno ad arco
    const glow = open ? "#a8e6c9" : "#5f7268";
    const glowD = open ? "#6fc7a8" : "#47564e";
    for (let y = 9; y < 33; y++) {
      const inset = y < 15 ? (15 - y) : 0;
      const x0 = 8 + inset, x1 = 20 - inset;
      PX(g, x0, y, x1 - x0, 1, y % 5 === 0 ? glowD : glow);
    }
    if (open) {
      PX(g, 12, 12, 2, 2, "#eafff4"); PX(g, 16, 20, 2, 2, "#eafff4"); PX(g, 11, 26, 2, 2, "#eafff4");
    } else {
      PX(g, 13, 10, 2, 2, "#93a89c"); PX(g, 13, 16, 2, 2, "#93a89c"); PX(g, 13, 22, 2, 2, "#93a89c");
    }
  });
}
function makeGrottoSprite() {
  return mkSprite(30, 36, (g) => {
    const bark = "#6e5138", barkD = "#54382a";
    PX(g, 0, 10, 8, 24, bark); PX(g, 22, 10, 8, 24, bark);
    PX(g, 0, 10, 3, 24, barkD); PX(g, 27, 10, 3, 24, barkD);
    PX(g, 0, 32, 30, 4, barkD);
    PX(g, 2, 18, 2, 6, barkD); PX(g, 26, 22, 2, 6, barkD);
    // apertura scura
    pixCircle(g, 15, 24, 6, "#22331f");
    PX(g, 11, 12, 8, 8, "#22331f");
    // chioma
    pixCircle(g, 15, 6, 8, (x, y) => ["#55784a", "#648c58", "#48693e"][Math.floor(hash01(x * 1.7, y) * 3) % 3]);
    pixCircle(g, 7, 10, 5, "#5d8252");
    pixCircle(g, 23, 10, 5, "#5d8252");
    PX(g, 8, 10, 2, 2, "#ffaaa6"); PX(g, 20, 8, 2, 2, "#b5c8ff");
    // muschio alla base
    PX(g, 2, 31, 4, 2, "#6fa45e"); PX(g, 24, 30, 4, 2, "#6fa45e");
  });
}
function makeBenchSprite() {
  return mkSprite(26, 18, (g) => {
    PX(g, 2, 12, 22, 3, "#b9865d");
    PX(g, 2, 12, 22, 1, "#cfa06e");
    PX(g, 3, 5, 20, 2, "#b9865d");
    PX(g, 3, 8, 20, 2, "#a97a52");
    PX(g, 4, 15, 3, 3, "#6e5138"); PX(g, 19, 15, 3, 3, "#6e5138");
    PX(g, 4, 5, 3, 10, "#8a6240"); PX(g, 19, 5, 3, 10, "#8a6240");
  });
}
function makeLanternSprite() {
  return mkSprite(12, 26, (g) => {
    PX(g, 5, 8, 2, 18, "#4a4a44");
    PX(g, 2, 24, 8, 2, "#3c3c36");
    PX(g, 3, 3, 6, 7, "#ffd98a");
    PX(g, 3, 3, 6, 1, "#ffe9b0");
    PX(g, 5, 5, 2, 3, "#fff3c8");
    PX(g, 2, 1, 8, 2, "#3c3c36");
    PX(g, 5, 0, 2, 1, "#3c3c36");
    PX(g, 3, 10, 6, 1, shade("#ffd98a", 0.8));
  });
}
function makeFountainSprite(winter) {
  return mkSprite(32, 24, (g) => {
    const stone = "#9db8ba", stoneD = "#7d999c";
    PX(g, 2, 15, 28, 8, stone);
    PX(g, 2, 15, 28, 2, shade(stone, 1.12));
    PX(g, 2, 21, 28, 2, stoneD);
    PX(g, 4, 12, 24, 4, winter ? "#cfe4ea" : "#7fb8c9");
    PX(g, 6, 13, 4, 1, "#ffffff"); PX(g, 20, 13, 4, 1, "#ffffff");
    PX(g, 13, 6, 6, 8, stone);
    PX(g, 10, 3, 12, 4, stoneD);
    PX(g, 11, 4, 10, 2, winter ? "#dceef2" : "#a8d4e2");
    PX(g, 15, 1, 2, 2, winter ? "#f2f8fa" : "#cdeef7");
    if (winter) { PX(g, 4, 11, 6, 2, "#f2f8fa"); PX(g, 22, 10, 6, 2, "#f2f8fa"); }
  });
}
function makeArchSprite() {
  return mkSprite(28, 28, (g) => {
    PX(g, 2, 10, 4, 18, "#a97c50");
    PX(g, 22, 10, 4, 18, "#a97c50");
    PX(g, 2, 10, 1, 18, "#8a6240"); PX(g, 25, 10, 1, 18, "#8a6240");
    PX(g, 0, 5, 28, 6, "#b9865d");
    PX(g, 0, 5, 28, 2, "#cfa06e");
    const cols = ["#ffaaa6", "#fff1a8", "#b5c8ff", "#f3c7c0", "#ffffff"];
    for (let i = 0; i < 7; i++) {
      PX(g, 1 + i * 4, 3 + (i % 2), 3, 3, cols[i % cols.length]);
      PX(g, 4 + i * 4, 8, 2, 2, "#6fa45e");
    }
    PX(g, 3, 16, 3, 4, "#6fa45e"); PX(g, 23, 18, 3, 4, "#6fa45e");
    PX(g, 4, 15, 2, 2, "#ffaaa6"); PX(g, 23, 17, 2, 2, "#fff1a8");
  });
}
function makePlanterSprite() {
  return mkSprite(24, 16, (g) => {
    PX(g, 2, 10, 20, 6, "#a97c50");
    PX(g, 2, 10, 20, 1, "#c09364");
    PX(g, 3, 8, 18, 3, "#5d4634");
    const cols = ["#ffaaa6", "#fff1a8", "#b5c8ff"];
    for (let i = 0; i < 3; i++) {
      const fx = 5 + i * 7;
      PX(g, fx + 1, 5, 1, 4, "#5d8a4c");
      PX(g, fx, 3, 3, 3, cols[i]);
      PX(g, fx + 1, 4, 1, 1, "#f2c94c");
    }
  });
}
function makeMushroomSprite() {
  return mkSprite(12, 12, (g) => {
    PX(g, 5, 7, 2, 5, "#efe3cd");
    PX(g, 1, 4, 10, 3, "#c95f6a");
    PX(g, 3, 2, 6, 2, "#d96a74");
    PX(g, 3, 4, 2, 1, "#f6e8da"); PX(g, 8, 4, 2, 1, "#f6e8da");
  });
}
function makePlantSprite(type, stage) {
  return mkSprite(14, 20, (g) => {
    const stemH = [3, 8, 12, 13][stage] || 8;
    const baseY = 19;
    PX(g, 6, baseY - stemH, 2, stemH, "#5d8a4c");
    if (stage >= 1) {
      PX(g, 3, baseY - Math.floor(stemH * 0.55), 4, 2, "#6fa45e");
      PX(g, 7, baseY - Math.floor(stemH * 0.72), 4, 2, "#84b873");
    }
    const col = FLOWER_COLORS[type] || FLOWER_COLORS.common;
    const topY = baseY - stemH;
    if (stage === 0) {
      PX(g, 4, topY - 1, 3, 2, "#84b873"); PX(g, 7, topY - 2, 3, 2, "#9cc48c");
    } else if (stage === 2) {
      PX(g, 5, topY - 4, 4, 5, shade(col, 0.85));
      PX(g, 6, topY - 5, 2, 1, shade(col, 0.7));
    } else if (stage === 3) {
      const cx = 7, cy = topY - 3;
      const petals = [[-3,-1],[0,-3],[3,-1],[-2,2],[2,2]];
      for (const p of petals) PX(g, cx + p[0] - 1, cy + p[1] - 1, 3, 3, col);
      PX(g, cx - 1, cy - 1, 3, 3, "#f2c94c");
    }
  });
}
function makeWildSprite(id, found) {
  return mkSprite(14, 20, (g) => {
    PX(g, 6, 10, 2, 9, "#5d8a4c");
    PX(g, 3, 14, 4, 2, "#6fa45e"); PX(g, 7, 13, 4, 2, "#84b873");
    if (found) {
      PX(g, 4, 8, 6, 3, "#7fae6b");
      PX(g, 5, 6, 4, 2, "#8fbf7c");
      return;
    }
    const col = FLOWER_COLORS[id] || "#fff1a8";
    const cx = 7, cy = 6;
    const petals = [[-3,-1],[0,-3],[3,-1],[-2,2],[2,2]];
    for (const p of petals) PX(g, cx + p[0] - 1, cy + p[1] - 1, 3, 3, col);
    PX(g, cx - 1, cy - 1, 3, 3, "#f2c94c");
    PX(g, 2, 3, 2, 2, "#ffffff"); PX(g, 11, 2, 2, 2, "#ffffff");
  });
}
function makeBedSprite() {
  return mkSprite(36, 20, (g) => {
    PX(g, 1, 4, 4, 15, "#8a6240");
    PX(g, 2, 4, 34, 3, "#a97c50");
    PX(g, 4, 8, 31, 9, "#c97a72");
    PX(g, 4, 8, 31, 2, shade("#c97a72", 1.12));
    PX(g, 5, 7, 8, 5, "#f4efe2");
    PX(g, 30, 14, 4, 5, "#8a6240");
  });
}
function makeShelfSprite() {
  return mkSprite(24, 30, (g) => {
    PX(g, 2, 1, 20, 28, "#8a6240");
    PX(g, 4, 3, 16, 24, "#6e4f30");
    const cols = ["#c95f6a", "#7fa8c9", "#e0b264", "#91b884", "#9c82b5"];
    for (let r = 0; r < 3; r++) {
      const y0 = 5 + r * 8;
      PX(g, 5, y0 + 4, 14, 1, "#8a6240");
      for (let i = 0; i < 4; i++) {
        PX(g, 6 + i * 3, y0, 2, 4, cols[(i + r * 2) % cols.length]);
      }
    }
  });
}
function makeMirrorSprite() {
  return mkSprite(16, 24, (g) => {
    PX(g, 1, 1, 14, 22, "#6e5138");
    PX(g, 3, 3, 10, 18, "#cfe4ea");
    PX(g, 5, 5, 2, 8, "#eef7fa");
    PX(g, 9, 4, 1, 5, "#eef7fa");
  });
}
function makeWardrobeSprite() {
  return mkSprite(24, 36, (g) => {
    // corpo armadio
    PX(g, 2, 4, 20, 30, "#8a6240");
    PX(g, 2, 4, 20, 2, "#9a7250");
    PX(g, 2, 32, 20, 2, "#7a5230");
    // ante
    PX(g, 3, 6, 9, 26, "#7a5230");
    PX(g, 12, 6, 9, 26, "#7a5230");
    // maniglie
    PX(g, 10, 18, 2, 1, "#e8c35a");
    PX(g, 11, 18, 1, 1, "#e8c35a");
    PX(g, 12, 18, 1, 1, "#e8c35a");
    PX(g, 13, 18, 2, 1, "#e8c35a");
    // decorazioni intagliate
    PX(g, 5, 10, 2, 2, "#6a4220"); PX(g, 17, 10, 2, 2, "#6a4220");
    PX(g, 5, 24, 2, 2, "#6a4220"); PX(g, 17, 24, 2, 2, "#6a4220");
    // base
    PX(g, 1, 34, 22, 2, "#5a3a20");
  });
}
function makeLampSprite() {
  return mkSprite(12, 20, (g) => {
    PX(g, 5, 8, 2, 11, "#4a4a44");
    PX(g, 2, 18, 8, 2, "#3c3c36");
    PX(g, 2, 2, 8, 7, "#ffd98a");
    PX(g, 2, 2, 8, 1, "#ffe9b0");
  });
}
function makeHandSprite(sleeveCol, skinCol) {
  return mkSprite(16, 16, (g) => {
    PX(g, 2, 12, 12, 4, sleeveCol);
    PX(g, 2, 11, 12, 1, shade(sleeveCol, 0.8));
    PX(g, 3, 5, 10, 6, skinCol);
    PX(g, 3, 1, 2, 4, skinCol); PX(g, 5, 0, 2, 5, skinCol); PX(g, 8, 0, 2, 5, skinCol); PX(g, 11, 1, 2, 4, skinCol);
    PX(g, 2, 6, 1, 3, skinCol);
  });
}
function makePawSprite(main, light) {
  return mkSprite(16, 14, (g) => {
    PX(g, 2, 4, 12, 9, main);
    PX(g, 4, 8, 8, 4, light);
    PX(g, 5, 2, 2, 3, main); PX(g, 8, 1, 2, 4, main); PX(g, 11, 2, 2, 3, main);
    PX(g, 6, 10, 4, 1, shade(main, 0.6));
  });
}
function makeEarTipSprite(species, main) {
  if (species === "rabbit") {
    return mkSprite(8, 20, (g) => {
      PX(g, 2, 3, 4, 17, main);
      PX(g, 3, 6, 2, 12, "#e8b4bd");
      PX(g, 3, 1, 2, 2, main);
    });
  }
  return mkSprite(12, 14, (g) => {
    PX(g, 5, 0, 2, 2, main);
    PX(g, 3, 2, 6, 3, main);
    PX(g, 1, 5, 10, 3, main);
    PX(g, 4, 4, 4, 4, "#e8b4bd");
  });
}
function makeMoonSpritePhase(phase) {
  return mkSprite(16, 16, (g) => {
    pixCircle(g, 8, 8, 6, "#e8eef7");
    pixCircle(g, 6, 6, 2, "#c9d4e2"); pixCircle(g, 10, 10, 2, "#d3dde8");
    // ombra che copre la luna secondo la fase (0 nuova, 4 piena)
    const cover = [8, 6, 4, 2, 0, 2, 4, 6][phase & 7];
    if (cover > 0) {
      g.globalCompositeOperation = "destination-out";
      pixCircle(g, 8 + (phase <= 4 ? cover : -cover), 8, 6, "rgba(0,0,0,1)");
      g.globalCompositeOperation = "source-over";
    }
  });
}
function makeSunSprite() {
  return mkSprite(16, 16, (g) => {
    pixCircle(g, 8, 8, 5, "#f7d654");
    pixCircle(g, 7, 7, 3, "#fbe98a");
    PX(g, 7, 0, 2, 2, "#f7d654"); PX(g, 7, 14, 2, 2, "#f7d654");
    PX(g, 0, 7, 2, 2, "#f7d654"); PX(g, 14, 7, 2, 2, "#f7d654");
    PX(g, 2, 2, 2, 2, "#f7d654"); PX(g, 12, 2, 2, 2, "#f7d654");
    PX(g, 2, 12, 2, 2, "#f7d654"); PX(g, 12, 12, 2, 2, "#f7d654");
  });
}
function makeMoonSprite() {
  return mkSprite(14, 14, (g) => {
    pixCircle(g, 7, 7, 6, "#e8eef7");
    // falce: ritaglia tagliando il cerchio scuro
    g.globalCompositeOperation = "destination-out";
    pixCircle(g, 11, 5, 5, "rgba(0,0,0,1)");
    g.globalCompositeOperation = "source-over";
  });
}
function makeCloudSprite() {
  return mkSprite(34, 12, (g) => {
    pixCircle(g, 10, 8, 5, "rgba(248,250,252,0.92)");
    pixCircle(g, 18, 6, 6, "rgba(248,250,252,0.95)");
    pixCircle(g, 26, 8, 5, "rgba(248,250,252,0.92)");
    PX(g, 5, 9, 24, 2, "rgba(240,244,248,0.9)");
  });
}
// ---------- Cielo pixel (bande orizzontali) ----------
function drawSky() {
  const dl = daylight();
  const w = effectiveWeather();
  let top = mixRGB("#1b2a4a", "#6fa8d8", dl);
  let hor = mixRGB("#2c3a55", "#cfe5ee", dl);
  if (w === "pioggia" || w === "temporale") { top = mixRGB(top, "#5a6a72", 0.5); hor = mixRGB(hor, "#93a5a8", 0.5); }
  if (w === "nebbia") { top = mixRGB(top, "#aebbb4", 0.6); hor = mixRGB(hor, "#c3cec6", 0.65); }
  if (state.season === "inverno" && w !== "nebbia") top = mixRGB(top, "#9db8cc", 0.22);
  if (periodName() === "Tramonto" || periodName() === "Alba") hor = mixRGB(hor, "#f2b183", 0.45);
  const BAND = 10;
  const bands = 14;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = mixRGB(top.startsWith("#") ? top : "#7fb2d9", hor.startsWith("#") ? hor : "#cfe5ee", i / (bands - 1));
    ctx.fillRect(0, Math.floor((i * RENDER_H) / bands), RENDER_W, Math.ceil(RENDER_H / bands) + BAND);
  }
  // stelle pixel di notte (deterministiche)
  if (dl < 0.55 && w !== "nebbia") {
    const bucket = Math.floor(R.time / 1.5);
    for (let i = 0; i < 70; i++) {
      const sx = hash01(i * 3.1, 7.7) * RENDER_W;
      const sy = hash01(i * 1.3, 2.9) * RENDER_H * 0.5;
      if (hash01(i, bucket) < 0.45) continue;
      ctx.globalAlpha = (0.85 - dl) * 1.4;
      ctx.fillStyle = "#f4f7ff";
      ctx.fillRect(sx, sy, 3, 3);
    }
    ctx.globalAlpha = 1;
  }
  const t = state.timeOfDay;
  if (dl > 0.3 && w !== "pioggia" && w !== "temporale" && w !== "nebbia") {
    const sunSpr = cachedSprite("sun", makeSunSprite);
    const sx = RENDER_W * (0.12 + 0.76 * clamp((t - 0.18) / 0.66, 0, 1));
    const sy = RENDER_H * (0.34 - 0.2 * Math.sin(Math.PI * clamp((t - 0.18) / 0.66, 0, 1)));
    const ss = 52;
    ctx.drawImage(sunSpr, sx - ss / 2, sy - ss / 2, ss, ss);
  }
  if (dl < 0.45) {
    const phase = Math.floor(Date.now() / 86400000) % 8; // fase lunare dal giorno reale (0=nuova ... 4=piena)
    const moonSpr = cachedSprite("moon|" + phase, () => makeMoonSpritePhase(phase));
    ctx.drawImage(moonSpr, RENDER_W * 0.78 - 22, RENDER_H * 0.14, 44, 44);
  }
  if (w === "arcobaleno") {
    const cols = ["rgba(230,90,90,.45)", "rgba(240,170,80,.45)", "rgba(245,220,120,.45)", "rgba(120,200,130,.45)", "rgba(110,160,230,.45)"];
    cols.forEach((c, i) => {
      ctx.strokeStyle = c; ctx.lineWidth = 12;
      ctx.beginPath(); ctx.arc(RENDER_W * 0.5, RENDER_H * 0.95, RENDER_H * (0.75 - i * 0.024), Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    });
  }
}
function drawPixelClouds() {
  if (state.inHouse) return;
  const dl = daylight();
  if (dl < 0.35) return;
  const w = effectiveWeather();
  if (w === "temporale" || w === "nebbia") return;
  const horizonY = RENDER_H / 2 + Math.tan(R.pitch) * focal;
  if (horizonY < 110) return;
  const spr = cachedSprite("cloud", makeCloudSprite);
  const span = RENDER_W + 340;
  const yawOff = -(((R.yaw / (Math.PI * 2)) % 1 + 1) % 1) * RENDER_W * 0.35;
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const speed = 4 + (i % 3) * 2;
    let x = ((i * 173 + R.time * speed + yawOff) % span + span) % span - 170;
    const yFrac = 0.05 + (i % 3) * 0.09;
    const y = Math.min(RENDER_H * yFrac, horizonY - 46);
    if (y < 4) continue;
    const cw = Math.min(280, RENDER_W * (0.17 + (i % 3) * 0.035));
    const ch = cw * spr.height / spr.width;
    ctx.globalAlpha = Math.min(0.9, 0.35 + dl * 0.5) * (w === "pioggia" ? 0.55 : 1);
    ctx.drawImage(spr, x, y, cw, ch);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}
// ---------- Terreno pixel ----------
function groundColor(cx, cy) {
  if (isPondCell({ x: cx, y: cy })) {
    if (state.season === "inverno") return (cx + cy) % 2 ? "#bcd6dc" : "#cde4ea";
    return mixRGB("#3a5a66", "#6fa8b8", daylight());
  }
  if (isBedCell({ x: cx, y: cy })) return (cx + cy) % 2 ? "#7a5636" : "#84603d";
  if (isPathCell({ x: cx, y: cy })) return (cx * 3 + cy) % 2 ? "#c9b48a" : "#d3c09a";
  if (state.area === "haven" && cx === PORTAL_HAVEN.x && cy === PORTAL_HAVEN.y) return "#9aa38e";
  if (state.area === "grove" && cx === GROTTO_ENTRANCE.x && cy === GROTTO_ENTRANCE.y) return "#8a7a5c";
  if (state.area === "grove" && cx === LAGOON_PORTAL.x && cy === LAGOON_PORTAL.y) return "#7a9a8e";
  if (state.area === "lagoon" && ((cx === LAGOON_SPAWN.x && cy === LAGOON_SPAWN.y) || (cx === GROVE_RETURN.x && cy === GROVE_RETURN.y))) return "#8a9a8a";
  if (state.area === "haven" && cx === FARM_PORTAL.x && cy === FARM_PORTAL.y) return "#9aa38e";
  if (state.area === "farm" && ((cx === FARM_SPAWN.x && cy === FARM_SPAWN.y) || (cx === FARM_RETURN.x && cy === FARM_RETURN.y))) return "#9a8a6a";
  const pal = GROUND_PALETTES[state.area][state.season] || GROUND_PALETTES.haven.primavera;
  let col = pal[Math.floor(hash01(cx * 1.7, cy * 2.3) * pal.length) % pal.length];
  const w = effectiveWeather();
  if (w === "pioggia" || w === "temporale") col = shade(col, 0.84);
  if (w === "nebbia") col = mixRGB(col, "#aebbb4", 0.3);
  return col;
}
const groundColorCache = new Map();
function groundCellPalette(cx, cy) {
  const dlB = Math.round(daylight() * 8);
  const key = state.area + "|" + state.season + "|" + effectiveWeather() + "|" + dlB + "|" + cx + "," + cy;
  let v = groundColorCache.get(key);
  if (!v) {
    while (groundColorCache.size > 6000) groundColorCache.delete(groundColorCache.keys().next().value);
    const col = groundColor(cx, cy);
    v = { col, edge: shade(col, 0.88), dark: shade(col, 0.86), light: shade(col, 1.1), furrow: shade(col, 0.75) };
    groundColorCache.set(key, v);
  }
  return v;
}
function fogColorNow() {
  const dl = daylight();
  const w = effectiveWeather();
  let c = mixRGB("#8fa5a8", "#c5d6d2", dl);
  if (w === "nebbia") c = "#aebbb4";
  else if (w === "pioggia" || w === "temporale") c = mixRGB(c, "#6a7a80", 0.45);
  if (dl < 0.4) c = mixRGB(c, "#1c2a44", 0.35 * (1 - dl / 0.4));
  return c;
}
function drawGround() {
  const dl = daylight();
  const fogCol = fogColorNow();
  const farBase = shade(GROUND_PALETTES[state.area][state.season][0], 0.5 + 0.5 * dl);
  const farCol = mixRGB(farBase, fogCol, 0.55);
  const horizonY = clamp(RENDER_H / 2 + focal * CAM.fwd.y / Math.max(0.001, CAM.up.y), 0, RENDER_H);
  ctx.fillStyle = farCol;
  ctx.fillRect(0, horizonY, RENDER_W, RENDER_H - horizonY);
  if (state.inHouse) return;
  const pc = worldToCell(R.pos.x, R.pos.z);
  const R_CELL = gfxQ().cellR;
  const R2 = R_CELL * R_CELL;
  for (let cy = Math.max(0, pc.y - R_CELL); cy <= Math.min(GRID_H - 1, pc.y + R_CELL); cy++) {
    for (let cx = Math.max(0, pc.x - R_CELL); cx <= Math.min(GRID_W - 1, pc.x + R_CELL); cx++) {
      const dxc = cx - pc.x, dyc = cy - pc.y;
      const d2 = dxc * dxc + dyc * dyc;
      if (d2 > R2) continue;
      const dist = Math.sqrt(d2);
      const edgeFade = clamp((R_CELL - dist - 0.8) / 3, 0, 1);
      const wx = (cx + 0.5) * TS, wz = (cy + 0.5) * TS;
      if (camDepth(wx, 0, wz) < -4) continue;
      const pal = groundCellPalette(cx, cy);
      const col = mixRGB(farCol, pal.col, edgeFade);
      const x0 = cx * TS, x1 = x0 + TS, z0 = cy * TS, z1 = z0 + TS;
      quad3(x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1, col);
      const distCells = Math.ceil(dist);
      if (distCells <= 12) {
        quad3(x0, 0.015, z1 - 0.07, x1, 0.015, z1 - 0.07, x1, 0.015, z1, x0, 0.015, z1, pal.edge, edgeFade);
        quad3(x1 - 0.07, 0.015, z0, x1, 0.015, z0, x1, 0.015, z1, x1 - 0.07, 0.015, z1, pal.edge, edgeFade);
      }
      if (distCells > 7) continue; // macchie solo vicino: lontano pesano più del quad base (§3 terreno)
      const detailFade = edgeFade * clamp((7 - dist) / 2, 0, 1);
      const projected = project(wx, 0, wz);
      if (detailFade <= 0 || !projected || projected.s * 0.3 < 1.25) continue;
      for (let i = 0; i < 3; i++) {
        const hx = hash01(cx * 3.7 + i * 9.1, cy * 2.9);
        const hz = hash01(cx * 5.3 + i * 3.3, cy * 4.1 + i * 7.7);
        const px = x0 + 0.25 + hx * (TS - 0.65), pz = z0 + 0.25 + hz * (TS - 0.65);
        const scol = i === 0 ? pal.dark : (i === 1 ? pal.light : pal.edge);
        quad3(px, 0.02, pz, px + 0.3, 0.02, pz, px + 0.3, 0.02, pz + 0.3, px, 0.02, pz + 0.3, scol, detailFade);
      }
      if (isPondCell({ x: cx, y: cy }) && state.season !== "inverno") {
        if (hash01(cx * 11 + 1, cy * 13 + 2) > 0.72) {
          const px = x0 + 0.4 + hash01(cx + 3, cy + 5) * 1.1;
          const pz = z0 + 0.4 + hash01(cx + 7, cy + 11) * 1.1;
          const shimmer = state.reducedMotion ? 0.7 : 0.55 + 0.25 * Math.sin(R.time * 1.3 + cx + cy);
          quad3(px, 0.03, pz, px + 0.3, 0.03, pz, px + 0.3, 0.03, pz + 0.12, px, 0.03, pz + 0.12, "#eaf7fb", detailFade * shimmer);
        }
        const wob = state.reducedMotion ? 0 : Math.sin(R.time * 2 + cx * 1.3 + cy) * 0.18;
        const ry = z0 + 0.5 + hash01(cx + 13, cy + 17) * 0.9 + wob * 0.2;
        quad3(x0 + 0.3 + wob, 0.025, ry, x0 + 0.9 + wob, 0.025, ry, x0 + 0.9 + wob, 0.025, ry + 0.07, x0 + 0.3 + wob, 0.025, ry + 0.07, shade(pal.col, 1.35), detailFade);
      }
      if (isBedCell({ x: cx, y: cy })) {
        quad3(x0 + 0.15, 0.02, z0 + 0.55, x1 - 0.15, 0.02, z0 + 0.55, x1 - 0.15, 0.02, z0 + 0.72, x0 + 0.15, 0.02, z0 + 0.72, pal.furrow, detailFade);
        quad3(x0 + 0.15, 0.02, z0 + 1.25, x1 - 0.15, 0.02, z0 + 1.25, x1 - 0.15, 0.02, z0 + 1.42, x0 + 0.15, 0.02, z0 + 1.42, pal.furrow, detailFade);
      }
    }
  }
}
// ---------- Oggetti del mondo (sprite billboard) ----------
function treeVariant(cx, cy) { return Math.floor(hash01(cx * 7.3, cy * 3.9) * 2); }
function drawTree(entries, cx, cy) {
  const w = cellToWorld(cx, cy);
  const spr = cachedSprite("tree|" + state.season + "|" + treeVariant(cx, cy), () => makeTreeSprite(state.season, treeVariant(cx, cy)));
  addEntry(entries, w.x, 2, w.z, () => {
    drawFlatDisc(w.x, w.z, 0.04, 1.05, "rgba(20,35,20,.4)");
    drawSprite(spr, w.x + windSway(cx * 1.7 + cy * 2.3), 0, w.z, 4.6, false);
  }, 1.3);
}
function drawBush(entries, cx, cy) {
  const w = cellToWorld(cx, cy);
  const spr = cachedSprite("bush|" + state.season, () => makeBushSprite(state.season));
  addEntry(entries, w.x, 0.6, w.z, () => {
    drawFlatDisc(w.x, w.z, 0.04, 0.8, "rgba(20,35,20,.35)");
    drawSprite(spr, w.x + windSway(cx * 2.3 + cy) * 0.6, 0, w.z, 1.15, false);
  });
}
function drawMushroom(entries, cx, cy) {
  const w = cellToWorld(cx, cy);
  const spr = cachedSprite("mush", makeMushroomSprite);
  addEntry(entries, w.x, 0.3, w.z, () => drawSprite(spr, w.x, 0, w.z, 0.5, false));
}
function drawHouse(entries) {
  const lit = daylight() < 0.75;
  const spr = cachedSprite("house|" + (lit ? "lit" : "day"), () => makeHouseSprite(lit));
  const cx = 36, cz = 10;
  addEntry(entries, cx, 2, cz, () => {
    drawFlatDisc(cx, cz, 0.04, 2.9, "rgba(20,35,20,.35)");
    drawSprite(spr, cx, 0, cz, 4.7, false);
  }, 2.4);
}
function drawPortal(entries) {
  const open = state.unlockedGrove;
  const spr = cachedSprite("portal|" + (open ? "open" : "locked"), () => makePortalSprite(open));
  const w = cellToWorld(PORTAL_HAVEN.x, PORTAL_HAVEN.y);
  addEntry(entries, w.x, 1.6, w.z, () => {
    drawFlatDisc(w.x, w.z, 0.05, 1.3, open ? "rgba(120,220,180,.4)" : "rgba(120,130,140,.35)");
    drawSprite(spr, w.x, 0, w.z, 3.5, false);
    if (open && !state.reducedMotion && fxGate("portal", 3)) {
      spawnParticles(w.x + (Math.random() - 0.5) * 1.4, w.z, 1.2, 1, "#a8e6c9", "spark");
    }
  });
}
function makeMountainSprite(height, type) {
  const winter = state.season === "inverno";
  return mkSprite(28, 30, (g) => {
    const base = type === "peak" ? "#67787a" : (type === "slope" ? "#77898a" : "#879797");
    const dark = shade(base, 0.72), light = shade(base, 1.18);
    const peakY = height >= 3 ? 0 : (height === 2 ? 6 : 12);
    for (let y = peakY; y < 30; y++) {
      const t = (y - peakY) / Math.max(1, 30 - peakY);
      const halfW = Math.floor(2 + t * 12);
      PX(g, 14 - halfW, y, halfW * 2, 1, y % 5 === 0 ? dark : base);
      PX(g, 14 - halfW, y, 1, 1, light);
      PX(g, 14 + halfW - 1, y, 1, 1, dark);
      if (y % 7 === 0) PX(g, 14 - halfW + 2, y, Math.max(1, halfW - 3), 1, shade(base, 0.85));
    }
    if (height >= 3 || winter) {
      PX(g, 10, peakY, 8, 3, "#f0f8ff");
      PX(g, 11, peakY + 3, 6, 2, "#dceef2");
      PX(g, 13, peakY + 5, 2, 2, "#f0f8ff");
    }
    PX(g, 3, 28, 22, 2, dark);
  });
}
function drawMountain(entries, cx, cy, height, type) {
  const w = cellToWorld(cx, cy);
  const h = height * 1.5 + 1;
  const spr = cachedSprite("mtn|" + type + "|" + height + "|" + state.season, () => makeMountainSprite(height, type));
  addEntry(entries, w.x, h * 0.5, w.z, () => {
    drawFlatDisc(w.x, w.z, 0.04, 1.15, "rgba(20,35,20,.3)");
    drawSprite(spr, w.x, 0, w.z, h * 1.35, false);
  }, 1.4);
}
function drawTreeNode(entries, cx, cy) {
  const w = cellToWorld(cx, cy);
  const spr = cachedSprite("treenode|" + state.season, () => makeTreeSprite(state.season, 0));
  addEntry(entries, w.x, 2, w.z, () => {
    drawFlatDisc(w.x, w.z, 0.04, 1.05, "rgba(20,35,20,.4)");
    drawSprite(spr, w.x + windSway(cx * 1.7 + cy * 2.3), 0, w.z, 4.6, false);
    // indicatore ascia
    if (!state.reducedMotion) {
      const q = project(w.x, 5, w.z);
      if (q) {
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(R.time * 3);
        ctx.fillStyle = "#f2dfa2";
        ctx.font = "800 14px 'Courier New',monospace";
        ctx.textAlign = "center";
        ctx.fillText("🪓", q.x, q.y - 10);
        ctx.globalAlpha = 1;
      }
    }
  }, 1.3);
}
function drawRockNode(entries, cx, cy, type) {
  const w = cellToWorld(cx, cy);
  const colors = { stone: "#8a8a8a", copper: "#b87a4a", iron: "#6a7a8a", gold: "#e8c35a", crystal: "#9adcf0" };
  const col = colors[type] || colors.stone;
  const spr = cachedSprite("rock|" + type, () => mkSprite(20, 16, (g) => {
    pixCircle(g, 10, 10, 8, col);
    pixCircle(g, 6, 8, 4, shade(col, 0.7));
    pixCircle(g, 14, 12, 3, shade(col, 1.3));
  }));
  addEntry(entries, w.x, 0.8, w.z, () => {
    drawFlatDisc(w.x, w.z, 0.04, 1.0, "rgba(20,35,20,.35)");
    drawSprite(spr, w.x, 0, w.z, 1.2, false);
    if (!state.reducedMotion) {
      const q = project(w.x, 1.5, w.z);
      if (q) {
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(R.time * 3);
        ctx.fillStyle = "#f2dfa2";
        ctx.font = "800 14px 'Courier New',monospace";
        ctx.textAlign = "center";
        ctx.fillText("⛏️", q.x, q.y - 10);
        ctx.globalAlpha = 1;
      }
    }
  });
}
function drawFirefly(entries, cx, cy) {
  const w = cellToWorld(cx, cy);
  const bob = Math.sin(R.time * 2 + cx * 0.5) * 0.3;
  addEntry(entries, w.x, 0.8 + bob, w.z, () => {
    const q = project(w.x, 0.8 + bob, w.z);
    if (!q) return;
    const pulse = 0.5 + 0.5 * Math.sin(R.time * 4 + cx);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = "#f7d654";
    const s = Math.max(2, 0.15 * q.s);
    ctx.fillRect(q.x - s, q.y - s, s * 2, s * 2);
    ctx.globalAlpha = 0.3 * pulse;
    ctx.fillStyle = "#fff8c0";
    ctx.fillRect(q.x - s * 3, q.y - s * 3, s * 6, s * 6);
    ctx.globalAlpha = 1;
  });
}
function drawTilledSoil(entries, cx, cy, wet) {
  const w = cellToWorld(cx, cy);
  addEntry(entries, w.x, 0.03, w.z, () => {
    const col = wet ? "#5a4a3a" : "#7a5a3a";
    const x0 = cx * TS, x1 = x0 + TS, z0 = cy * TS, z1 = z0 + TS;
    quad3(x0, 0.03, z0, x1, 0.03, z0, x1, 0.03, z1, x0, 0.03, z1, col);
    // solchi
    for (let i = 1; i < 4; i++) {
      const z = z0 + (TS / 4) * i;
      quad3(x0 + 0.1, 0.035, z, x1 - 0.1, 0.035, z, x1 - 0.1, 0.035, z + 0.05, x0 + 0.1, 0.035, z + 0.05, shade(col, 0.8));
    }
    if (wet) {
      quad3(x0 + 0.2, 0.04, z0 + 0.2, x1 - 0.2, 0.04, z0 + 0.2, x1 - 0.2, 0.04, z1 - 0.2, x0 + 0.2, 0.04, z1 - 0.2, "rgba(100,180,220,0.4)");
    }
  });
}
function drawFarmAnimal(entries, a) {
  const w = cellToWorld(a.x, a.y);
  addEntry(entries, w.x, 0.7, w.z, () => {
    drawFlatDisc(w.x, w.z, 0.04, 1.0, "rgba(20,35,20,.3)");
    const bob = state.reducedMotion ? 0 : Math.abs(Math.sin(R.time * 3 + a.uid * 1.7)) * 0.06;
    if (a.kind === "chicken") {
      drawBoxC(w.x, w.z, 0.85, 0.7, 0.05 + bob, 0.55, "#f7f3e8");
      drawBoxC(w.x, w.z - 0.42, 0.42, 0.42, 0.55 + bob, 0.42, "#fffaf0");
      drawBoxC(w.x, w.z - 0.68, 0.2, 0.18, 0.72 + bob, 0.16, "#ff9a3a");
      drawBoxC(w.x, w.z - 0.42, 0.22, 0.12, 0.97 + bob, 0.14, "#e05555");
      drawBoxC(w.x, w.z + 0.42, 0.3, 0.18, 0.55 + bob, 0.3, "#e8e0cc");
    } else {
      drawBoxC(w.x, w.z, 1.5, 1.0, 0.35 + bob, 0.85, "#a9714b");
      drawBoxC(w.x - 0.35, w.z, 0.55, 1.04, 0.75 + bob, 0.4, "#f3e8d0");
      drawBoxC(w.x + 0.95, w.z, 0.5, 0.6, 0.75 + bob, 0.55, "#b57f56");
      drawBoxC(w.x + 0.88, w.z - 0.38, 0.16, 0.14, 1.3 + bob, 0.18, "#f0e0c0");
      drawBoxC(w.x + 0.88, w.z + 0.38, 0.16, 0.14, 1.3 + bob, 0.18, "#f0e0c0");
      for (const sx of [-0.55, 0.55]) for (const sz of [-0.35, 0.35]) drawBoxC(w.x + sx, w.z + sz, 0.18, 0.18, 0, 0.35, "#6f4f36");
    }
    if (!a.readyAt || Date.now() >= a.readyAt) drawPixelGlow(w.x, a.kind === "chicken" ? 1.3 : 1.75, w.z, 0.35, "#fff2b0");
  });
}
function drawGrottoAt(entries, cell) {
  const spr = cachedSprite("grotto", makeGrottoSprite);
  const w = cellToWorld(cell.x, cell.y);
  addEntry(entries, w.x, 1.8, w.z, () => {
    drawFlatDisc(w.x, w.z, 0.04, 1.2, "rgba(20,35,20,.4)");
    drawSprite(spr, w.x, 0, w.z, 3.6, false);
  });
}
function drawGrotto(entries) { drawGrottoAt(entries, GROTTO_ENTRANCE); }
function drawLagoonPortal(entries) {
  const open = state.unlockedZone3;
  const spr = cachedSprite("lagoonportal|" + (open ? "open" : "locked"), () => makePortalSprite(open));
  const w = cellToWorld(LAGOON_PORTAL.x, LAGOON_PORTAL.y);
  addEntry(entries, w.x, 1.6, w.z, () => {
    drawFlatDisc(w.x, w.z, 0.05, 1.3, open ? "rgba(130,220,220,.45)" : "rgba(120,130,140,.35)");
    drawSprite(spr, w.x, 0, w.z, 3.5, false);
  });
}
function drawSaplingGhost(entries, cell) {
  const w = cellToWorld(cell.x, cell.y);
  const spr = cachedSprite("sapling", makeSaplingSprite);
  addEntry(entries, w.x, 0.8, w.z, () => {
    ctx.globalAlpha = 0.6;
    drawFlatDisc(w.x, w.z, 0.04, 0.9, R.placeValid ? "rgba(120,230,160,.55)" : "rgba(240,120,120,.55)");
    drawSprite(spr, w.x, 0, w.z, 1.1, false);
    ctx.globalAlpha = 1;
  });
}
function drawPlant(entries, p) {
  const w = cellToWorld(p.x, p.y);
  const g = plantGrowth(p);
  const stage = g >= 1 ? 3 : (g < 0.15 ? 0 : (g < 0.45 ? 1 : 2));
  const spr = cachedSprite("plant|" + p.type + "|" + stage, () => makePlantSprite(p.type, stage));
  const worldH = [0.5, 0.72, 0.9, 1.0][stage];
  addEntry(entries, w.x, 0.7, w.z, () => {
    drawSprite(spr, w.x + windSway(p.x * 3.1 + p.y * 1.3) * 0.5, 0, w.z, worldH, false);
    if (g >= 1 && !state.reducedMotion && fxGate("plantRipe", 1)) {
      spawnParticles(w.x, w.z, 1.1, 1, "#f2dfa2", "spark");
    }
  });
}
function drawWildFlower(entries, f) {
  const w = cellToWorld(f.x, f.y);
  const found = state.discovered.includes(f.id);
  const spr = cachedSprite("wild|" + f.id + "|" + (found ? "f" : "u"), () => makeWildSprite(f.id, found));
  addEntry(entries, w.x, 0.8, w.z, () => {
    drawSprite(spr, w.x + windSway(f.x * 2.7 + f.y * 1.9) * 0.6, 0, w.z, 1.05, false);
    if (!found) {
      const pulse = state.reducedMotion ? 0.35 : 0.25 + 0.15 * Math.sin(R.time * 2.5 + f.x);
      drawPixelGlow(w.x, 0.95, w.z, 0.5, "#f2dfa2");
      ctx.globalAlpha = pulse;
      const q = project(w.x, 1.5, w.z);
      if (q) {
        const s = Math.max(2, 0.12 * q.s);
        ctx.fillStyle = "#f2dfa2";
        ctx.fillRect(q.x - s, q.y - s * 2, s * 2, s * 4);
        ctx.fillRect(q.x - s * 2, q.y - s, s * 4, s * 2);
      }
      ctx.globalAlpha = 1;
    }
  });
}
function makeTableSprite() {
  return mkSprite(26, 16, (g) => {
    PX(g, 2, 6, 22, 3, "#b9865d");
    PX(g, 2, 6, 22, 1, "#cfa06e");
    PX(g, 4, 9, 3, 6, "#6e5138"); PX(g, 19, 9, 3, 6, "#6e5138");
    PX(g, 9, 3, 8, 3, "#f4efe2");
    PX(g, 11, 0, 4, 3, "#c47a5a");
    PX(g, 12, 0, 2, 1, "#91b884");
  });
}
function makeRugSprite() {
  return mkSprite(24, 18, (g) => {
    PX(g, 1, 1, 22, 16, "#8e4448");
    PX(g, 3, 3, 18, 12, "#b35a5e");
    PX(g, 5, 5, 14, 8, "#c97a72");
    PX(g, 7, 7, 10, 4, "#e0a08a");
    for (let i = 0; i < 5; i++) PX(g, 2 + i * 5, 0, 2, 1, "#e8d9b0");
  });
}
function makeFireplaceSprite() {
  return mkSprite(22, 26, (g) => {
    PX(g, 2, 0, 18, 26, "#8f8f8f");
    PX(g, 2, 0, 18, 2, "#a8a8a8");
    for (let r = 0; r < 5; r++) PX(g, 2, 4 + r * 5, 18, 1, "#6f6f6f");
    PX(g, 7, 14, 8, 10, "#2c2320");
    PX(g, 8, 20, 6, 3, "#5a3d24");
    PX(g, 9, 16, 4, 5, "#e07a3c");
    PX(g, 10, 17, 2, 3, "#f7c95c");
    PX(g, 4, 3, 3, 2, "#7d7d7d"); PX(g, 15, 8, 3, 2, "#7d7d7d");
  });
}
function makeVaseSprite() {
  return mkSprite(16, 18, (g) => {
    PX(g, 3, 0, 10, 3, "#d98a63");
    PX(g, 2, 3, 12, 2, "#c47a5a");
    PX(g, 3, 5, 10, 8, "#b06a4a");
    PX(g, 5, 13, 6, 3, "#9c5f42");
    PX(g, 4, 5, 2, 8, "#cd815e");
    PX(g, 3, 7, 10, 1, "#8a5138");
  });
}
function makeVaseFlowerSprite(ft) {
  const col = FLOWER_COLORS[ft] || FLOWER_COLORS.common;
  return mkSprite(14, 20, (g) => {
    PX(g, 6, 8, 2, 12, "#4a7a3c");
    PX(g, 3, 12, 4, 2, "#5d9a4a"); PX(g, 8, 14, 4, 2, "#5d9a4a");
    PX(g, 4, 2, 6, 6, col);
    PX(g, 5, 3, 4, 4, shade(col, 1.15));
    PX(g, 6, 4, 2, 2, "#f7d654");
    PX(g, 2, 5, 2, 2, col); PX(g, 10, 5, 2, 2, col);
  });
}
function makeTotemSprite() {
  return mkSprite(16, 30, (g) => {
    PX(g, 5, 2, 6, 28, "#5a4030");
    PX(g, 5, 2, 2, 28, "#6e5138");
    PX(g, 3, 6, 10, 4, "#4a3527");
    PX(g, 4, 8, 2, 2, "#d8b77d"); PX(g, 10, 8, 2, 2, "#d8b77d");
    PX(g, 6, 12, 4, 2, "#c95f6a");
    PX(g, 3, 16, 10, 4, "#4a3527");
    PX(g, 6, 22, 4, 3, "#7fa8c9");
    PX(g, 2, 28, 12, 2, "#3a2a20");
  });
}
function makeCrystalDecoSprite() {
  return mkSprite(18, 26, (g) => {
    PX(g, 4, 18, 10, 6, "#8a8a8a");
    PX(g, 4, 18, 10, 2, "#b5b5b5");
    PX(g, 8, 2, 3, 16, "#9adcf0");
    PX(g, 8, 2, 1, 16, "#d6f4ff");
    PX(g, 5, 10, 3, 9, "#6fc3dd");
    PX(g, 11, 12, 3, 7, "#57b7d4");
    PX(g, 7, 6, 2, 2, "#ffffff"); PX(g, 12, 4, 2, 2, "#ffffff");
  });
}
function makeSaplingSprite() {
  return mkSprite(14, 18, (g) => {
    PX(g, 6, 10, 2, 8, "#6e5138");
    pixCircle(g, 7, 6, 5, (x, y) => ["#6fa45e", "#84b873", "#5d9a4a"][Math.floor(hash01(x * 1.7, y) * 3) % 3]);
    PX(g, 5, 4, 2, 2, "#9cc48c");
  });
}
function makeHeldItemSprite(tool) {
  return mkSprite(20, 20, (g) => {
    if (tool === "axe") {
      PX(g, 4, 4, 3, 15, "#8a6240"); PX(g, 4, 4, 1, 15, "#a97c50");
      PX(g, 6, 2, 11, 7, "#b8c0c8"); PX(g, 14, 3, 3, 5, "#d7dee6"); PX(g, 6, 2, 11, 2, "#e6edf2");
    } else if (tool === "shears") {
      PX(g, 3, 12, 6, 3, "#c95f6a"); PX(g, 11, 12, 6, 3, "#5d7fa8");
      PX(g, 8, 8, 2, 6, "#c8d0d8"); PX(g, 11, 8, 2, 6, "#c8d0d8"); PX(g, 9, 6, 3, 3, "#8aa0b0");
      PX(g, 8, 1, 2, 6, "#dfe7ee"); PX(g, 12, 1, 2, 6, "#8fa5b5");
    } else if (tool === "pickaxe") {
      PX(g, 9, 7, 3, 12, "#8a6240");
      PX(g, 2, 2, 16, 3, "#9aa5b0"); PX(g, 2, 2, 3, 6, "#b8c2cc"); PX(g, 15, 2, 3, 6, "#b8c2cc"); PX(g, 4, 2, 12, 1, "#d5dde4");
    } else if (tool === "hoe") {
      PX(g, 4, 3, 3, 15, "#8a6240");
      PX(g, 6, 15, 12, 3, "#9aa5b0"); PX(g, 15, 12, 3, 5, "#7d8a96"); PX(g, 6, 15, 12, 1, "#d5dde4");
    } else if (tool === "hammer") {
      PX(g, 4, 8, 3, 11, "#8a6240");
      PX(g, 2, 2, 13, 6, "#8f8f8f"); PX(g, 2, 2, 13, 2, "#b5b5b5"); PX(g, 14, 3, 4, 4, "#6f6f6f");
    } else if (tool === "backpack") {
      PX(g, 4, 5, 12, 13, "#b3543e"); PX(g, 4, 5, 12, 3, "#cf6a50"); PX(g, 6, 3, 8, 3, "#8a3b2c");
      PX(g, 7, 10, 6, 5, "#e0b264"); PX(g, 4, 5, 2, 13, "#8a3b2c");
    } else if (tool === "sapling") {
      PX(g, 9, 9, 2, 9, "#6e5138");
      pixCircle(g, 10, 6, 5, "#6fa45e");
    } else {
      PX(g, 2, 8, 16, 4, "#999999");
    }
  });
}
function makeBlockSprite(type) {
  return mkSprite(24, 24, (g) => {
    if (type === "log") {
      PX(g, 3, 2, 18, 20, "#8a6240");
      PX(g, 3, 2, 18, 3, "#c9a876");
      PX(g, 5, 9, 2, 12, "#6e5138"); PX(g, 11, 9, 2, 12, "#75563a"); PX(g, 17, 9, 2, 12, "#6e5138");
      PX(g, 3, 2, 3, 20, "#a97c50");
      PX(g, 9, 3, 6, 2, "#a97c50");
    } else if (type === "plank") {
      PX(g, 2, 3, 20, 19, "#c49a68");
      for (let i = 0; i < 4; i++) PX(g, 2, 3 + i * 5, 20, 1, "#9a7a4e");
      PX(g, 11, 3, 1, 19, "#9a7a4e"); PX(g, 17, 13, 1, 9, "#9a7a4e");
      PX(g, 2, 3, 20, 2, "#dcb98a");
    } else if (type === "darkplank") {
      PX(g, 2, 3, 20, 19, "#5a4030");
      for (let i = 0; i < 4; i++) PX(g, 2, 3 + i * 5, 20, 1, "#3a2a20");
      PX(g, 11, 3, 1, 19, "#3a2a20"); PX(g, 17, 13, 1, 9, "#3a2a20");
      PX(g, 2, 3, 20, 2, "#7a5c44");
    } else if (type === "paleplank") {
      PX(g, 2, 3, 20, 19, "#e8dcc3");
      for (let i = 0; i < 4; i++) PX(g, 2, 3 + i * 5, 20, 1, "#c4b294");
      PX(g, 11, 3, 1, 19, "#c4b294"); PX(g, 17, 13, 1, 9, "#c4b294");
      PX(g, 2, 3, 20, 2, "#f7efda");
    } else if (type === "brick") {
      PX(g, 2, 3, 20, 19, "#9a8f88");
      const rows = ["#8a7f78", "#a79a92", "#93867e", "#8a7f78"];
      for (let r = 0; r < 4; r++) { PX(g, 2, 3 + r * 5, 20, 4, rows[r]); PX(g, 2, 3 + r * 5 + 4, 20, 1, "#6f655e"); }
      PX(g, 11, 3, 1, 4, "#6f655e"); PX(g, 6, 8, 1, 4, "#6f655e"); PX(g, 16, 8, 1, 4, "#6f655e");
      PX(g, 11, 13, 1, 4, "#6f655e"); PX(g, 6, 18, 1, 4, "#6f655e"); PX(g, 16, 18, 1, 4, "#6f655e");
    } else {
      PX(g, 2, 3, 20, 19, "#8f8f8f");
      PX(g, 4, 6, 5, 3, "#a3a3a3"); PX(g, 13, 10, 6, 3, "#7d7d7d"); PX(g, 6, 15, 4, 3, "#a3a3a3"); PX(g, 15, 17, 5, 2, "#7d7d7d");
      PX(g, 2, 3, 20, 2, "#b5b5b5");
    }
    PX(g, 2, 3, 20, 1, "rgba(255,255,255,.22)");
  });
}
function decoSpriteFor(d) {
  if (d.type === "bench") return { spr: cachedSprite("bench", makeBenchSprite), h: 0.95 };
  if (d.type === "lantern") return { spr: cachedSprite("lantern", makeLanternSprite), h: 1.85 };
  if (d.type === "fountain") return { spr: cachedSprite("fountain|" + (state.season === "inverno" ? "w" : "s"), () => makeFountainSprite(state.season === "inverno")), h: 1.35 };
  if (d.type === "arch") return { spr: cachedSprite("arch", makeArchSprite), h: 2.5 };
  if (d.type === "bed") return { spr: cachedSprite("bed", makeBedSprite), h: 1.15 };
  if (d.type === "mirror") return { spr: cachedSprite("mirror", makeMirrorSprite), h: 1.9 };
  if (d.type === "bookshelf") return { spr: cachedSprite("shelf", makeShelfSprite), h: 2.2 };
  if (d.type === "wardrobe") return { spr: cachedSprite("wardrobe", makeWardrobeSprite), h: 2.4 };
  if (d.type === "table") return { spr: cachedSprite("table", makeTableSprite), h: 0.95 };
  if (d.type === "rug") return { spr: cachedSprite("rug", makeRugSprite), h: 1.1 };
  if (d.type === "fireplace") return { spr: cachedSprite("fireplace", makeFireplaceSprite), h: 1.9 };
  if (d.type === "vase") return { spr: cachedSprite("vase", makeVaseSprite), h: 0.85 };
  if (d.type === "totem") return { spr: cachedSprite("totem", makeTotemSprite), h: 2.1 };
  if (d.type === "crystalDeco") return { spr: cachedSprite("crystaldeco", makeCrystalDecoSprite), h: 1.5 };
  return { spr: cachedSprite("planter", makePlanterSprite), h: 0.95 };
}
function decoCenter(d) {
  const def = DECO_DEFS[d.type];
  const size = (d.rot % 2 === 1) ? { x: def.size.y, y: def.size.x } : def.size;
  return { x: (d.x + size.x / 2) * TS, z: (d.y + size.y / 2) * TS, size };
}
function drawOven3D(c, alpha) {
  const a = alpha == null ? 1 : alpha;
  drawBoxC(c.x, c.z, TS * 0.85, TS * 0.85, 0, 1.5, "#8f8f8f", a);
  drawBoxC(c.x, c.z, TS * 0.95, TS * 0.95, 1.5, 0.18, "#6f6f6f", a);
  drawBoxC(c.x, c.z + TS * 0.36, TS * 0.42, 0.12, 0.35, 0.62, "#2b2118", a);
  drawBoxC(c.x - 0.42, c.z - 0.3, 0.34, 0.34, 1.68, 0.72, "#777777", a);
  if (daylight() < 0.85) drawPixelGlow(c.x, 0.66, c.z + 0.55, 0.5, "#ffb066");
  if (a >= 1 && !state.reducedMotion && fxGate("oven", 3.5)) spawnParticles(c.x - 0.42, c.z - 0.3, 2.45, 1, "#d8d8d8", "spark");
}
function drawDeco(entries, d) {
  const c = decoCenter(d);
  const info = decoSpriteFor(d);
  addEntry(entries, c.x, 0.8, c.z, () => {
    drawFlatDisc(c.x, c.z, 0.04, Math.max(c.size.x, c.size.y) * TS * 0.45, "rgba(20,35,20,.3)");
    if (d.type === "oven") { drawOven3D(c, 1); return; }
    drawSprite(info.spr, c.x, 0, c.z, info.h, false);
    if (d.type === "lantern" && daylight() < 0.8) drawPixelGlow(c.x, 1.45, c.z, 0.85, "#ffd682");
    if (d.type === "fireplace" && daylight() < 0.85) drawPixelGlow(c.x, 0.8, c.z, 0.9, "#ffb066");
    if (d.type === "vase" && d.flower) drawSprite(cachedSprite("vaseflower|" + d.flower, () => makeVaseFlowerSprite(d.flower)), c.x, 0.4, c.z, 0.95, false);
    if (d.type === "fountain" && !state.reducedMotion && state.season !== "inverno" && fxGate("fountain", 10)) {
      spawnParticles(c.x + (Math.random() - 0.5) * 0.5, c.z + (Math.random() - 0.5) * 0.5, 1.3, 1, "#bfe6f2", "drop");
    }
  }, Math.hypot(c.size.x, c.size.y) * TS * 0.5);
}
function drawDecoGhost(entries, type, cell) {
  const temp = { type, x: cell.x, y: cell.y, rot: R.decoRot };
  const c = decoCenter(temp);
  const info = decoSpriteFor(temp);
  addEntry(entries, c.x, 0.8, c.z, () => {
    ctx.globalAlpha = 0.55;
    drawFlatDisc(c.x, c.z, 0.04, Math.max(c.size.x, c.size.y) * TS * 0.45, R.placeValid ? "rgba(120,230,160,.55)" : "rgba(240,120,120,.55)");
    if (type === "oven") drawOven3D(c, 0.55);
    else drawSprite(info.spr, c.x, 0, c.z, info.h, false);
    ctx.globalAlpha = 1;
  });
}
const BLOCK_COLORS = { log: "#8a6240", plank: "#c49a68", darkplank: "#5a4030", paleplank: "#e8dcc3", brick: "#9a8f88", stone: "#8f8f8f", glass: "#b0d6db", window: "#bcd8dd", door: "#7a5638", plankStairs: "#c49a68", darkStairs: "#5a4030", paleStairs: "#e8dcc3", stoneStairs: "#8f8f8f", brickStairs: "#9a8f88", plankSlab: "#c49a68", darkSlab: "#5a4030", paleSlab: "#e8dcc3", stoneSlab: "#8f8f8f", plankRoof: "#9a6a44", darkRoof: "#4a3428", paleRoof: "#d9c9a8", brickRoof: "#a55f51", stoneRoof: "#777777", chimney: "#8f8f8f", grassBlock: "#8a6240", flowerBlock: "#7aa15e", crystalBlock: "#7fc9dd" };
const BLOCK_TOPS = { log: "#c9a876", plank: "#dcb98a", darkplank: "#7a5c44", paleplank: "#f7efda", brick: "#a79a92", stone: "#b5b5b5", glass: "#dff4f7", grassBlock: "#6fa45e", flowerBlock: "#8a6240", crystalBlock: "#bdeefc" };
const NONSOLID_BLOCKS = new Set(["plankStairs", "darkStairs", "paleStairs", "stoneStairs", "brickStairs", "plankSlab", "darkSlab", "paleSlab", "stoneSlab"]);
// Cuboide fisso a tutta cella (non sprite billboard): occupa l'intero blocco di griglia, i blocchi adiacenti si toccano senza gaps.
function drawCuboid(wx, wz, y0, w2, d2, h, base, top, alpha) {
  const x0 = wx - w2 / 2, x1 = wx + w2 / 2, z0 = wz - d2 / 2, z1 = wz + d2 / 2, y1 = y0 + h;
  quad3(x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1, top, alpha);
  if (CAM.pos.z > wz) quad3(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, shade(base, 0.92), alpha);
  else quad3(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, shade(base, 0.78), alpha);
  if (CAM.pos.x > wx) quad3(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, shade(base, 0.84), alpha);
  else quad3(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, shade(base, 0.7), alpha);
}
function drawBlockBox(wx, wz, y0, type, alpha, tint) {
  const inset = 0.03, s = TS - inset * 2;
  const a = alpha == null ? 1 : alpha;
  const base = tint || BLOCK_COLORS[type] || "#8f8f8f";
  const top = tint ? shade(tint, 1.15) : (BLOCK_TOPS[type] || shade(base, 1.18));
  if (tint) { drawCuboid(wx, wz, y0, s, s, BLOCK_H, base, top, a); return; }
  if (type === "glass") { drawCuboid(wx, wz, y0, s, s, BLOCK_H, "#b0d6db", "#dff4f7", a * 0.45); return; }
  if (type.endsWith("Stairs")) {
    const stepD = s / 3;
    for (let i = 0; i < 3; i++) {
      const cz = wz + s / 2 - stepD / 2 - i * stepD;
      drawCuboid(wx, cz, y0, s, stepD, BLOCK_H * (i + 1) / 3, base, top, a);
    }
    return;
  }
  if (type.endsWith("Slab")) { drawCuboid(wx, wz, y0, s, s, BLOCK_H * 0.5, base, top, a); return; }
  if (type.endsWith("Roof")) {
    const x0 = wx - s / 2, x1 = wx + s / 2, z0 = wz - s / 2, z1 = wz + s / 2, zm = wz, y1 = y0 + BLOCK_H;
    quad3(x0, y0, z1, x1, y0, z1, x1, y1, zm, x0, y1, zm, shade(base, 0.95), a);
    quad3(x1, y0, z0, x0, y0, z0, x0, y1, zm, x1, y1, zm, shade(base, 0.75), a);
    poly3([[x0, y0, z0], [x0, y0, z1], [x0, y1, zm]], shade(base, 0.85), a);
    poly3([[x1, y0, z1], [x1, y0, z0], [x1, y1, zm]], shade(base, 0.8), a);
    return;
  }
  if (type === "window") {
    drawCuboid(wx, wz, y0, s, s, BLOCK_H, "#b0d6db", "#dff4f7", a * 0.55);
    const fc = base;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) drawBoxC(wx + sx * (s / 2 - 0.09), wz + sz * (s / 2 - 0.09), 0.18, 0.18, y0, BLOCK_H, fc);
    drawBoxC(wx, wz - s / 2 + 0.09, s, 0.18, y0, 0.18, fc); drawBoxC(wx, wz - s / 2 + 0.09, s, 0.18, y0 + BLOCK_H - 0.18, 0.18, fc);
    drawBoxC(wx, wz + s / 2 - 0.09, s, 0.18, y0, 0.18, fc); drawBoxC(wx, wz + s / 2 - 0.09, s, 0.18, y0 + BLOCK_H - 0.18, 0.18, fc);
    drawBoxC(wx - s / 2 + 0.09, wz, 0.18, s, y0, 0.18, fc); drawBoxC(wx - s / 2 + 0.09, wz, 0.18, s, y0 + BLOCK_H - 0.18, 0.18, fc);
    drawBoxC(wx + s / 2 - 0.09, wz, 0.18, s, y0, 0.18, fc); drawBoxC(wx + s / 2 - 0.09, wz, 0.18, s, y0 + BLOCK_H - 0.18, 0.18, fc);
    return;
  }
  if (type === "door") {
    drawBoxC(wx, wz, s * 0.8, 0.22, y0, BLOCK_H, "#7a5638");
    drawBoxC(wx - s * 0.44, wz, 0.18, 0.3, y0, BLOCK_H, "#5a4030");
    drawBoxC(wx + s * 0.44, wz, 0.18, 0.3, y0, BLOCK_H, "#5a4030");
    drawBoxC(wx, wz, s * 0.95, 0.3, y0 + BLOCK_H - 0.18, 0.18, "#5a4030");
    drawBoxC(wx + s * 0.28, wz + 0.18, 0.16, 0.12, y0 + BLOCK_H * 0.45, 0.16, "#e8c35a");
    return;
  }
  if (type === "chimney") {
    drawCuboid(wx, wz, y0, s * 0.62, s * 0.62, BLOCK_H * 1.25, base, top, a);
    drawBoxC(wx, wz, s * 0.82, s * 0.82, y0 + BLOCK_H * 1.25, 0.24, "#6f6f6f");
    return;
  }
  if (type === "flowerBlock") {
    drawCuboid(wx, wz, y0, s, s, BLOCK_H, base, top, a);
    drawBoxC(wx - 0.45, wz - 0.3, 0.22, 0.22, y0 + BLOCK_H, 0.2, "#ff8fb5");
    drawBoxC(wx + 0.15, wz + 0.35, 0.22, 0.22, y0 + BLOCK_H, 0.2, "#f7d654");
    drawBoxC(wx + 0.5, wz - 0.45, 0.22, 0.22, y0 + BLOCK_H, 0.2, "#ffffff");
    return;
  }
  drawCuboid(wx, wz, y0, s, s, BLOCK_H, base, top, a);
}
function drawBlock(entries, b) {
  const wx = (b.x + 0.5) * TS, wz = (b.y + 0.5) * TS;
  addEntry(entries, wx, BLOCK_H * (b.z + 0.5), wz, () => {
    if (b.z === 0) drawFlatDisc(wx, wz, BLOCK_H * b.z + 0.03, TS * 0.52, "rgba(20,35,20,.25)");
    drawBlockBox(wx, wz, BLOCK_H * b.z, b.type, 1);
    if (b.type === "chimney" && !state.reducedMotion && fxGate("chimney", 4)) spawnParticles(wx, wz, BLOCK_H * b.z + BLOCK_H * 1.55, 1, "#d8d8d8", "spark");
  }, 1.4);
}
function drawBlockGhost(entries, type, cell) {
  const lvl = blockStackHeight(cell);
  const wx = (cell.x + 0.5) * TS, wz = (cell.y + 0.5) * TS;
  addEntry(entries, wx, BLOCK_H * (lvl + 0.5), wz, () => {
    drawFlatDisc(wx, wz, BLOCK_H * lvl + 0.04, TS * 0.52, R.placeValid ? "rgba(120,230,160,.55)" : "rgba(240,120,120,.55)");
    drawBlockBox(wx, wz, BLOCK_H * lvl, type, R.placeValid ? 0.6 : 0.4);
  });
}
function drawRemoveGhost(entries, cell) {
  const bs = blocksAtCell(cell);
  if (!bs.length) return;
  const top = bs.reduce((a, b) => (b.z > a.z ? b : a), bs[0]);
  const wx = (cell.x + 0.5) * TS, wz = (cell.y + 0.5) * TS;
  addEntry(entries, wx, BLOCK_H * (top.z + 0.5), wz, () => {
    drawBlockBox(wx, wz, BLOCK_H * top.z, top.type, 0.65, "#e06666");
  });
}
function drawBeacon(entries) {
  if (!R.beacon || state.inHouse) return;
  if (R.beacon.area !== state.area || Date.now() > R.beacon.until) { if (Date.now() > R.beacon.until) R.beacon = null; return; }
  const b = R.beacon;
  addEntry(entries, b.x, 3, b.z, () => {
    const pulse = state.reducedMotion ? 0.6 : 0.45 + 0.2 * Math.sin(R.time * 4);
    for (let i = 0; i < 8; i++) {
      const hgt = (((R.time * 1.6 + i / 8) % 1)) * 7;
      const q = project(b.x, hgt, b.z);
      if (!q) continue;
      const s = Math.max(2, (0.34 - hgt * 0.03) * q.s);
      ctx.globalAlpha = (1 - hgt / 7) * pulse;
      ctx.fillStyle = "#f2dfa2";
      ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    drawFlatDisc(b.x, b.z, 0.06, 1.1, "rgba(242,223,162,1)", pulse * 0.65);
  });
}
// ---------- Interno casa (pixel) ----------
function drawInterior(entries) {
  addEntry(entries, ROOM.w / 2, 1, ROOM.d / 2, () => {
    const wood = ["#b9865d", "#c2936a", "#ad7f57"];
  for (let i = 0; i < 7; i++) {
      const z0 = (i * ROOM.d) / 6, z1 = z0 + ROOM.d / 6;
      quad3(0, 0.01, z0, ROOM.w, 0.01, z0, ROOM.w, 0.01, z1, 0, 0.01, z1, wood[i % 3]);
    }
    // tappeto pixel quadrato a cerchi concentrici
    const rugCols = ["#b35a5e", "#c97a72", "#e0a08a", "#b35a5e"];
    rugCols.forEach((col, i) => {
      const r = 1.9 - i * 0.45;
      quad3(ROOM.rug.x - r, 0.03 + i * 0.004, ROOM.rug.z - r, ROOM.rug.x + r, 0.03 + i * 0.004, ROOM.rug.z - r,
        ROOM.rug.x + r, 0.03 + i * 0.004, ROOM.rug.z + r, ROOM.rug.x - r, 0.03 + i * 0.004, ROOM.rug.z + r, col);
    });
    // pareti
    drawBoxC(ROOM.w / 2, -0.25, ROOM.w + 0.6, 0.5, 0, 3.2, "#e8ddc9");
    drawBoxC(-0.25, ROOM.d / 2, 0.5, ROOM.d + 0.6, 0, 3.2, "#e2d5bd");
    drawBoxC(ROOM.w + 0.25, ROOM.d / 2, 0.5, ROOM.d + 0.6, 0, 3.2, "#e2d5bd");
    quad3(0, 1.1, 0.02, ROOM.w, 1.1, 0.02, ROOM.w, 1.3, 0.02, 0, 1.3, 0.02, "#b08a5e");
    // finestra nord
    const lit = mixRGB("#2c3a55", "#bcd8e2", daylight());
    quad3(7.4, 1.5, 0.03, 9.0, 1.5, 0.03, 9.0, 2.6, 0.03, 7.4, 2.6, 0.03, lit);
    quad3(8.15, 1.5, 0.04, 8.25, 1.5, 0.04, 8.25, 2.6, 0.04, 8.15, 2.6, 0.04, "#6e5138");
    // fascio di luce dalla finestra + polvere nell'aria (§4 interni)
    if (daylight() > 0.4) {
      quad3(7.5, 2.4, 0.1, 8.9, 2.4, 0.1, 9.3, 0.05, 3.4, 7.1, 0.05, 3.4, "rgba(255,243,176,.16)");
      if (!state.reducedMotion && fxGate("houseDust", 7)) spawnParticles(7.4 + Math.random() * 1.8, 0.3 + Math.random() * 3, 0.6 + Math.random() * 1.6, 1, "#fff3b0", "spark");
    }
    // mobili sprite
    drawSprite(cachedSprite("bed", makeBedSprite), 2.2, 0, 1.7, 1.7, false);
    drawSprite(cachedSprite("shelf", makeShelfSprite), 10.2, 0, 1.4, 2.3, false);
    drawSprite(cachedSprite("mirror", makeMirrorSprite), 5.2, 0, 0.5, 2.0, false);
    drawSprite(cachedSprite("wardrobe", makeWardrobeSprite), ROOM.wardrobe.x, 0, ROOM.wardrobe.z, 2.8, false);
    drawSprite(cachedSprite("lamp", makeLampSprite), 9.8, 0, 3.2, 1.7, false);
    if (daylight() < 0.8) drawPixelGlow(9.8, 1.5, 3.2, 0.8, "#ffd682");
    // porta a sud: montanti e luce
    drawBoxC(ROOM.door.x - 0.75, ROOM.d - 0.05, 0.28, 0.3, 0, 2.4, "#6e4a33");
    drawBoxC(ROOM.door.x + 0.75, ROOM.d - 0.05, 0.28, 0.3, 0, 2.4, "#6e4a33");
    drawBoxC(ROOM.door.x, ROOM.d - 0.05, 1.8, 0.28, 2.3, 0.3, "#6e4a33");
    drawFlatDisc(ROOM.door.x, ROOM.d - 0.5, 0.05, 0.75, "rgba(242,223,162,.55)");
  });
}
// ---------- Personaggi pixel ----------
function walkFrameOf() {
  if (!R.moving || state.reducedMotion) return 0;
  return (Math.floor(R.walkPhase / 1.5) % 2) + 1;
}
function drawPlayerFigure() {
  const c = state.cosmetics;
  const form = c.form;
    const bobY = (R.moving && !state.reducedMotion) ? Math.abs(Math.sin(R.walkPhase * Math.PI / 1.5)) * 0.05 : 0;
  drawFlatDisc(R.pos.x, R.pos.z, 0.04, form === "human" ? 0.55 : 0.8, "rgba(20,35,20,.4)");
  if (form === "human") {
    // Fronte/retro: se ti allontani dalla camera si vede la schiena, se vieni verso la camera il volto.
    // Da fermo resta l'ultimo orientamento (isteresi per evitare scatti).
    if (R.moving && R.moveDir) {
      const f2 = fwd2(), dd = R.moveDir.x * f2.x + R.moveDir.z * f2.z;
      if (dd > 0.25) R.facingBack = true; else if (dd < -0.25) R.facingBack = false;
    }
    const cview = R.facingBack ? "back" : "front", cfr = walkFrameOf();
    const spr = cachedSprite(humanSpriteKey(c, cfr, cview), () => makeHumanSprite(c, cfr, cview));
    drawSprite(spr, R.pos.x, bobY, R.pos.z, CHAR_WORLD_H, false);
  } else {
    const fur = furFor(form, c.fur);
    const accKind = c.accessory === "backpack" ? "backpack" : (c.accessory === "scarf" ? "scarf" : (c.accessory === "bell" ? "bell" : "none"));
    const spr = animalSprite(form, fur.main, fur.light, walkFrameOf(), { hat: c.hat, accKind, accColor: c.accessoryColor });
    const md = R.moveDir || fwd2();
    const r = right2();
    const flip = (md.x * r.x + md.z * r.z) < 0;
    const hop = form === "rabbit" && R.moving && !state.reducedMotion ? Math.abs(Math.sin(R.walkPhase)) * 0.16 : 0;
    const worldH = form === "rabbit" ? 1.25 : (form === "fox" ? 1.2 : 1.05);
    drawSprite(spr, R.pos.x, bobY + hop, R.pos.z, worldH, flip);
  }
  const held = R.buildMode ? "hammer" : currentHeld();
  if (held && !state.emptyHand) {
    const r2 = right2(), f2 = fwd2();
    const hx = R.pos.x + r2.x * 0.55 + f2.x * 0.22;
    const hz = R.pos.z + r2.z * 0.55 + f2.z * 0.22;
    const hy = form === "human" ? 0.92 : 0.42;
    const sprH = cachedSprite("held|" + held, () => makeHeldItemSprite(held));
    drawSprite(sprH, hx, hy, hz, form === "human" ? 0.62 : 0.5, false);
  }
}
function drawPetFigure(id, pp, headingYaw) {
  const def = petDef(id);
  const frame = walkFrameOf();
  let accKind = "none";
  let accColor = "#c95f6a";
  if (state.cosmetics.petAccessory === "scarf") { accKind = "scarf"; accColor = PET_SCARF_COLORS[state.cosmetics.petScarf] || "#c95f6a"; }
  else if (state.cosmetics.petAccessory === "bow") accKind = "bow";
  else if (state.cosmetics.petAccessory === "bell") accKind = "bell";
  // compatibilità: vecchia sciarpa pet senza accessorio scelto
  if (accKind === "none" && state.cosmetics.petScarf && state.cosmetics.petScarf !== "none" && !state.cosmetics.petAccessory) {
    accKind = "scarf"; accColor = PET_SCARF_COLORS[state.cosmetics.petScarf] || "#c95f6a";
  }
  const spr = animalSprite(def.species, def.coat, def.coatLight, frame, { accKind, accColor });
  drawFlatDisc(pp.x, pp.z, 0.04, 0.5, "rgba(20,35,20,.35)");
  const r = right2();
  const flip = (Math.sin(headingYaw) * r.x + Math.cos(headingYaw) * r.z) < 0;
  const worldH = def.species === "rabbit" ? 0.78 : (def.species === "fox" ? 0.74 : 0.64);
  drawSprite(spr, pp.x, pp.y || 0, pp.z, worldH, flip);
  const d = Math.hypot(pp.x - R.pos.x, pp.z - R.pos.z);
  if (d < 10 && !state.inHouse) {
    const q = project(pp.x, 1.35, pp.z);
    if (q && q.s > 20) {
      ctx.font = "800 " + clamp(0.3 * q.s, 11, 22) + "px 'Courier New',monospace";
      ctx.textAlign = "center";
      ctx.lineWidth = 4; ctx.strokeStyle = "rgba(13,31,24,.85)";
      const label = def.name + " ♥" + (state.bonds[id] || 0);
      ctx.strokeText(label, q.x, q.y);
      ctx.fillStyle = "#f4efe2";
      ctx.fillText(label, q.x, q.y);
    }
  }
}
function drawFpHands() {
  if (R.view === "tp") return;
  const c = state.cosmetics;
  const bob = (R.moving && !state.reducedMotion) ? Math.sin(R.walkPhase) * 5 : 0;
  const w = RENDER_W, h = RENDER_H;
  ctx.imageSmoothingEnabled = false;
  if (c.form === "human") {
    const hand = cachedSprite("hand|" + c.topColor + "|" + skinColor(), () => makeHandSprite(c.topColor || "#91b884", skinColor()));
    const hs = h * 0.17;
    ctx.drawImage(hand, w * 0.05, h - hs + 8 + bob, hs, hs * hand.height / hand.width);
    ctx.save();
    ctx.translate(w * 0.95, h - hs + 8 - bob);
    ctx.scale(-1, 1);
    ctx.drawImage(hand, -hs / 2, 0, hs, hs * hand.height / hand.width);
    ctx.restore();
  } else {
    const fur = furFor(c.form, c.fur);
    const paw = cachedSprite("paw|" + fur.main + "|" + fur.light, () => makePawSprite(fur.main, fur.light));
    const ps = h * 0.16;
    ctx.drawImage(paw, w * 0.06, h - ps * 0.75 + bob, ps, ps * paw.height / paw.width);
    ctx.save();
    ctx.translate(w * 0.94, h - ps * 0.75 - bob);
    ctx.scale(-1, 1);
    ctx.drawImage(paw, -ps / 2, 0, ps, ps * paw.height / paw.width);
    ctx.restore();
    const ear = cachedSprite("eartip|" + c.form + "|" + fur.main, () => makeEarTipSprite(c.form, fur.main));
    const es = h * (c.form === "rabbit" ? 0.22 : 0.15);
    const ew = es * ear.width / ear.height;
    ctx.drawImage(ear, w * 0.16 - ew / 2, -6 + bob * 0.4, ew, es);
    ctx.save();
    ctx.translate(w * 0.84, -6 - bob * 0.4);
    ctx.scale(-1, 1);
    ctx.drawImage(ear, -ew / 2, 0, ew, es);
    ctx.restore();
  }
  const heldFp = R.buildMode ? "hammer" : currentHeld();
  if (heldFp && !state.emptyHand) {
    const hspr = cachedSprite("held|" + heldFp, () => makeHeldItemSprite(heldFp));
    const ih = h * 0.17;
    const iw = ih * hspr.width / hspr.height;
    const swing = (R.moving && !state.reducedMotion) ? Math.sin(R.walkPhase) * 4 : 0;
    ctx.save();
    ctx.translate(w * 0.895, h * 0.80 - bob + swing * 0.4);
    ctx.rotate(heldFp === "axe" || heldFp === "pickaxe" ? -0.35 : -0.12);
    ctx.drawImage(hspr, -iw / 2, -ih, iw, ih);
    ctx.restore();
  }
}
// ---------- Particelle pixel ----------
function drawPixelHeart(qx, qy, unit, color) {
  const rows = ["XX.XX", "XXXXX", ".XXX.", "..X.."];
  ctx.fillStyle = color;
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      if (rows[r][c] === "X") ctx.fillRect(qx + (c - 2) * unit, qy + (r - 1) * unit, unit, unit);
    }
  }
}
function spawnFloater(wx, wz, wy, text, color) { // numeri fluttuanti "+3 Legno" (§4 feedback)
  if (!R.floaters) R.floaters = [];
  R.floaters.push({ x: wx, z: wz, y: wy || 1.2, text, color: color || "#f2dfa2", life: 0, ttl: 1.6 });
  if (R.floaters.length > 24) R.floaters.shift();
}
function drawFloaters(dt) {
  if (!R.floaters || !R.floaters.length) return;
  for (let i = R.floaters.length - 1; i >= 0; i--) {
    const f = R.floaters[i];
    f.life += dt; f.y += dt * 0.55;
    if (f.life >= f.ttl) { R.floaters.splice(i, 1); continue; }
    const q = project(f.x, f.y, f.z);
    if (!q) continue;
    const a = clamp(1 - f.life / f.ttl, 0, 1);
    ctx.globalAlpha = a;
    ctx.font = "800 " + clamp(0.34 * q.s, 11, 20) + "px 'Courier New',monospace";
    ctx.textAlign = "center";
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(13,31,24,.85)";
    ctx.strokeText(f.text, q.x, q.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, q.x, q.y);
    ctx.globalAlpha = 1;
  }
}
function drawParticles3D() {
  for (const p of R.particles) {
    const q = project(p.x, p.y, p.z);
    if (!q) continue;
    const a = clamp(1 - p.life / p.ttl, 0, 1);
    ctx.globalAlpha = a;
    if (p.kind === "heart") {
      drawPixelHeart(q.x, q.y, Math.max(2, p.size * q.s * 0.55), p.color);
    } else if (p.kind === "drop") {
      const ww = Math.max(2, p.size * 0.55 * q.s), hh = Math.max(3, p.size * 1.7 * q.s);
      ctx.fillStyle = p.color;
      ctx.fillRect(q.x - ww / 2, q.y - hh / 2, ww, hh);
    } else {
      const s = Math.max(2, p.size * 1.5 * q.s);
      ctx.fillStyle = p.color;
      ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }
}
function drawWeatherFx(dt) {
  const w = effectiveWeather();
  const dl = daylight();
  if (w === "pioggia" || w === "temporale") {
    ctx.fillStyle = "rgba(190,215,235,.6)";
    const n = Math.round((w === "temporale" ? 120 : 75) * gfxQ().fx);
    for (let i = 0; i < n; i++) {
      const x = Math.random() * RENDER_W, y = Math.random() * RENDER_H;
      ctx.fillRect(x, y, 2, 11);
    }
    if (w === "temporale" && Math.random() < dt * 0.25) {
      ctx.fillStyle = "rgba(240,244,255,.3)";
      ctx.fillRect(0, 0, RENDER_W, RENDER_H);
    }
  } else if (w === "neve") {
    ctx.fillStyle = "rgba(255,255,255,.9)";
    const nn = Math.round(110 * gfxQ().fx);
    for (let i = 0; i < nn; i++) {
      const x = Math.random() * RENDER_W, y = Math.random() * RENDER_H;
      const s = 2 + Math.floor(Math.random() * 3);
      ctx.fillRect(x, y, s, s);
    }
  } else if (w === "vento") {
    ctx.fillStyle = "rgba(255,255,240,.4)";
    for (let i = 0; i < 24; i++) {
      const x = Math.random() * RENDER_W, y = Math.random() * RENDER_H * 0.8 + RENDER_H * 0.1;
      ctx.fillRect(x, y, 18 + Math.random() * 26, 2);
    }
  }
  if (w === "nebbia") {
    ctx.fillStyle = "rgba(190,200,195,.45)";
    ctx.fillRect(0, RENDER_H * 0.68, RENDER_W, RENDER_H * 0.32);
    ctx.fillStyle = "rgba(190,200,195,.25)";
    ctx.fillRect(0, RENDER_H * 0.55, RENDER_W, RENDER_H * 0.16);
  }
  if (dl < 0.9 && !state.inHouse) {
    ctx.fillStyle = "rgba(12,18,44," + (0.26 * (1 - dl)).toFixed(3) + ")";
    ctx.fillRect(0, 0, RENDER_W, RENDER_H);
  }
  // Grading per ora del giorno (§4): alba arancio, tramonto viola, giorno neutro
  if (!state.inHouse) {
    const pn = periodName();
    if (pn === "Alba") { ctx.fillStyle = "rgba(255,150,70,.10)"; ctx.fillRect(0, 0, RENDER_W, RENDER_H); }
    else if (pn === "Tramonto") { ctx.fillStyle = "rgba(130,70,170,.13)"; ctx.fillRect(0, 0, RENDER_W, RENDER_H); }
    else if (pn === "Notte") { ctx.fillStyle = "rgba(40,60,140,.10)"; ctx.fillRect(0, 0, RENDER_W, RENDER_H); }
  }
  // Vignettatura leggera (sprite prerenderizzato, niente gradienti per frame)
  const vig = cachedSprite("vignette", makeVignetteSprite);
  ctx.drawImage(vig, 0, 0, RENDER_W, RENDER_H);
}
function makeVignetteSprite() {
  const c = document.createElement("canvas");
  c.width = RENDER_W; c.height = RENDER_H;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(RENDER_W / 2, RENDER_H / 2, Math.min(RENDER_W, RENDER_H) * 0.42, RENDER_W / 2, RENDER_H / 2, Math.max(RENDER_W, RENDER_H) * 0.72);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(6,10,8,.28)");
  g.fillStyle = grad;
  g.fillRect(0, 0, RENDER_W, RENDER_H);
  return c;
}
// ---------- Mondo: assemblaggio ----------
function buildWorldEntries() {
  const entries = [];
  if (state.inHouse) {
    drawInterior(entries);
    for (const id of activePetIds()) {
      const pp = R.petPosById[id];
      if (pp) addEntry(entries, pp.x, 0.6, pp.z, () => drawPetFigure(id, pp, pp.heading == null ? R.yaw : pp.heading));
    }
    addEntry(entries, R.pos.x, 1, R.pos.z, () => { if (R.view === "tp") drawPlayerFigure(); });
    R._entryCount = entries.length; R._cellsDrawn = 0;
    return entries;
  }
  const pc = worldToCell(R.pos.x, R.pos.z);
  const RAD = gfxQ().rad;
  const RAD2 = RAD * RAD;
  const viewDirX = Math.sin(R.yaw);
  const viewDirZ = -Math.cos(R.yaw);
  const near = (cx, cy) => {
    const dx = cx - pc.x, dy = cy - pc.y;
    if (dx * dx + dy * dy > RAD2) return false;
    const wx = (cx + 0.5) * TS - R.pos.x;
    const wz = (cy + 0.5) * TS - R.pos.z;
    const dist = Math.hypot(wx, wz);
    if (dist > 0.01) {
      const forward = (wx * viewDirX + wz * viewDirZ) / dist;
      if (forward < -0.75 && dist > RAD * 0.7) return false;
    }
    return true;
  };
  // Montagne (sempre visibili se vicine)
  for (const m of MOUNTAINS) if (near(m[0], m[1])) drawMountain(entries, m[0], m[1], m[2], m[3]);
  for (const t of treesNow()) if (near(t[0], t[1])) drawTree(entries, t[0], t[1]);
  for (const b of BUSHES) if (near(b[0], b[1])) drawBush(entries, b[0], b[1]);
  for (const m of MUSHROOMS) if (near(m[0], m[1]) && state.area === "haven") drawMushroom(entries, m[0], m[1]);
  // Nodi alberi tagliabili (statici non tagliati; gli alberi tagliati NON ricrescono qui)
  const treeNodes = treeNodesNow();
  for (const n of treeNodes) if (near(n.x, n.y) && !isCutTree(state.area, n.x, n.y) && !cellTakenByPlaced(n)) drawTreeNode(entries, n.x, n.y);
  // Alberelli ripiantati dal giocatore (persistenti, dove li ha piantati lui)
  for (const t of (state.plantedTrees || [])) if (t.area === state.area && near(t.x, t.y) && !cellTakenByPlaced(t, true)) drawTreeNode(entries, t.x, t.y);
  // Nodi rocce
  const rockNodes = rockNodesNow();
  for (const n of rockNodes) if (near(n.x, n.y) && !cellTakenByPlaced(n)) drawRockNode(entries, n.x, n.y, n.type);
  // Lucciole (notte)
  const fireflySpawns = fireflySpawnsNow();
  if (daylight() < 0.5) for (const n of fireflySpawns) if (near(n.x, n.y) && !cellTakenByPlaced(n)) drawFirefly(entries, n.x, n.y);
  if (state.area === "haven") {
    if (near(PORTAL_HAVEN.x, PORTAL_HAVEN.y)) drawPortal(entries);
    if (near(FARM_PORTAL.x, FARM_PORTAL.y)) drawGrottoAt(entries, FARM_PORTAL);
  } else if (state.area === "grove") {
    if (near(GROTTO_ENTRANCE.x, GROTTO_ENTRANCE.y)) drawGrotto(entries);
    if (near(LAGOON_PORTAL.x, LAGOON_PORTAL.y)) drawLagoonPortal(entries);
  } else if (state.area === "lagoon") {
    if (near(LAGOON_SPAWN.x, LAGOON_SPAWN.y)) drawGrottoAt(entries, LAGOON_SPAWN);
    if (near(GROVE_RETURN.x, GROVE_RETURN.y)) drawGrottoAt(entries, GROVE_RETURN);
  } else if (state.area === "farm") {
    if (near(FARM_RETURN.x, FARM_RETURN.y)) drawGrottoAt(entries, FARM_RETURN);
    for (const a of (state.farmAnimals || [])) if (near(a.x, a.y)) drawFarmAnimal(entries, a);
  }
  for (const p of state.plants) if ((p.area || "haven") === state.area && near(p.x, p.y)) drawPlant(entries, p);
  // Fiori selvatici per area
  const wildFlowers = wildFlowersNow();
  for (const f of wildFlowers) if (near(f.x, f.y) && !wildFlowerGone(f)) drawWildFlower(entries, f);
  // Terra zappata
  for (const t of state.tilledSoil) if ((!t.area || t.area === state.area) && near(t.x, t.y)) drawTilledSoil(entries, t.x, t.y, t.wet);
  for (const b of state.blocks) {
    if (b.area !== state.area) continue;
    if (near(b.x, b.y)) drawBlock(entries, b);
  }
  for (const d of state.decorations) {
    if (d.area !== state.area) continue;
    if (near(d.x, d.y)) drawDeco(entries, d);
  }
  if (R.placeMode && R.placeCell && near(R.placeCell.x, R.placeCell.y)) {
    if (R.placeMode.kind === "block") drawBlockGhost(entries, R.placeMode.type, R.placeCell);
    else if (R.placeMode.kind === "remove") drawRemoveGhost(entries, R.placeCell);
    else if (R.placeMode.kind === "sapling") drawSaplingGhost(entries, R.placeCell);
    else drawDecoGhost(entries, R.placeMode.type, R.placeCell);
  }
  drawBeacon(entries);
  for (const id of activePetIds()) {
    const pp = R.petPosById[id];
    if (pp) addEntry(entries, pp.x, 0.6, pp.z, () => drawPetFigure(id, pp, pp.heading == null ? R.yaw : pp.heading));
  }
  addEntry(entries, R.pos.x, 1, R.pos.z, () => { if (R.view === "tp") drawPlayerFigure(); });
  R._entryCount = entries.length; R._cellsDrawn = Math.min(GRID_W, RAD * 2 + 1) * Math.min(GRID_H, RAD * 2 + 1);
  return entries;
}
function drawTargetHighlight() {
  const t = R.target;
  if (!t) return;
  const pulse = state.reducedMotion ? 0.85 : 0.6 + 0.3 * Math.sin(R.time * 5);
  ctx.strokeStyle = t.kind === "place" ? (R.placeValid ? "rgba(120,230,160," + pulse.toFixed(2) + ")" : "rgba(240,120,120," + pulse.toFixed(2) + ")") : "rgba(242,223,162," + pulse.toFixed(2) + ")";
  ctx.lineWidth = 3;
  if (t.cell && !state.inHouse) {
    const x0 = t.cell.x * TS, x1 = x0 + TS, z0 = t.cell.y * TS, z1 = z0 + TS;
    const pts = [];
    pts.push(project(x0, 0.06, z0), project(x1, 0.06, z0), project(x1, 0.06, z1), project(x0, 0.06, z1));
    if (pts.every(Boolean)) {
      const minX = Math.min(...pts.map((p) => p.x)), maxX = Math.max(...pts.map((p) => p.x));
      const minY = Math.min(...pts.map((p) => p.y)), maxY = Math.max(...pts.map((p) => p.y));
      const L = Math.max(7, Math.min(20, (maxX - minX) * 0.25));
      ctx.beginPath();
      // quattro angoli a L
      ctx.moveTo(minX, minY + L); ctx.lineTo(minX, minY); ctx.lineTo(minX + L, minY);
      ctx.moveTo(maxX - L, minY); ctx.lineTo(maxX, minY); ctx.lineTo(maxX, minY + L);
      ctx.moveTo(maxX, maxY - L); ctx.lineTo(maxX, maxY); ctx.lineTo(maxX - L, maxY);
      ctx.moveTo(minX + L, maxY); ctx.lineTo(minX, maxY); ctx.lineTo(minX, maxY - L);
      ctx.stroke();
    }
  } else if (t.kind === "pet") {
    const pp = R.petPosById[t.id];
    if (pp) drawFlatDisc(pp.x, pp.z, 0.06, 0.85, "rgba(242,223,162,1)", pulse * 0.7);
  } else if (t.kind === "house") {
    drawFlatDisc(R.pos.x, R.pos.z, 0.05, 1.0, "rgba(242,223,162,1)", pulse * 0.4);
  }
}
function render(dt) {
  // Use offscreen canvas for low-res rendering
  const targetCtx = renderCtx;
  const prevCtx = ctx;
  ctx = targetCtx;
  try {
    setupCamera();
  // sfondo: esterno (cielo pixel) o base stanza
  if (!state.inHouse) drawSky();
  else { targetCtx.fillStyle = "#e8ddc9"; targetCtx.fillRect(0, 0, RENDER_W, RENDER_H); }
  if (!state.inHouse) drawPixelClouds();
  drawGround();
  const entries = buildWorldEntries();
  drawEntries(entries);
  drawTargetHighlight();
  drawParticles3D();
  drawFloaters(dt);
  drawWeatherFx(dt);
  drawFpHands();
   const pr = R.promptEl || (R.promptEl = $("prompt"));
   // Prompt: un solo [E] (le label lo contengono già in vari punti); su touch niente scorciatoia da tastiera
   const isTouch = !!R.isTouch;
   const cleanLabel = R.target ? String(R.target.label || "").replace(/\s*\[E\]/g, "").replace(/\s{2,}/g, " ").trim() : "";
   const promptText = R.target ? (isTouch ? cleanLabel : "[E] " + cleanLabel) : "";
   if (R._lastPrompt !== promptText) {
     R._lastPrompt = promptText;
     if (R.target) {
       pr.style.display = "block";
       pr.textContent = promptText;
     } else {
       pr.style.display = "none";
     }
   }
  if (state.inHouse) {
    targetCtx.fillStyle = "rgba(244,239,226,.9)";
    targetCtx.font = "800 15px 'Courier New',monospace";
    targetCtx.textAlign = "center";
    targetCtx.fillText("LA TUA STANZA", RENDER_W / 2, 66);
  }
  
  // Blit del buffer 480x270 sul canvas visibile (backing a fattore intero impostato in resize)
  } catch (e) {
    console.error("Render failed:", e);
    if (window.__LH_REPORT_ERROR) window.__LH_REPORT_ERROR(e);
  } finally {
    ctx = prevCtx;
    prevCtx.save();
    prevCtx.setTransform(1, 0, 0, 1, 0, 0);
    prevCtx.imageSmoothingEnabled = false;
    prevCtx.drawImage(renderCanvas, 0, 0, canvas.width, canvas.height);
  prevCtx.restore();
  }
}
// ---------- Tempo / meteo ----------
function updateTime(dt) {
  state.timeOfDay = (state.timeOfDay + dt / DAY_SECONDS) % 1;
  if (state.weatherAuto) {
    state.weatherElapsed += dt;
    if (state.weatherElapsed >= 90) {
      state.weatherElapsed = 0;
      const pool = WEATHERS.slice(0, -1).filter((w) => w !== state.weatherActual);
      state.weatherActual = pool[Math.floor(Math.random() * pool.length)];
      showToast("Atmosfera: " + WEATHER_LABELS[state.weatherActual] + " · " + periodName());
      markDirty();
    }
  }
}





// ---------- HUD e pulsanti ----------
let hudInitialized = false;
const hudEls = {};
function updateHud() {
  const area = state.inHouse ? "Casa" : (state.area === "farm" ? "Fattoria" : (state.area === "lagoon" ? "Laguna" : (state.area === "grove" ? "Boschetto" : "Rifugio")));
  if ($("c3d")) $("c3d").setAttribute("aria-label", "Rifugio Little Haven in vista " + area + ". " + state.petals + " petali, " + state.plants.length + " piante, " + state.decorations.length + " decorazioni.");
  const ready = abilityReadyId();
  let abilityLabel = "✦ Abilità [F]";
  if (ready) abilityLabel = "✦ " + petDef(ready).name + ": " + petDef(ready).ability.name + " [F]";
  else {
    const active = activePetIds();
    const soonest = active.length ? Math.min(...active.map((a) => Math.ceil(R.abilityCd[a] || 0))) : 0;
    abilityLabel = "✦ " + soonest + "s [F]";
  }
  const quest = state.area === "farm" ? currentQuest("farm") : (!state.quests || !state.quests.groveDone ? currentQuest("grove") :
           (!state.quests.lagoonDone ? currentQuest("lagoon") : null));
  
  if (!hudInitialized) {
    $("hud").innerHTML =
      '<span class="chip" data-hud="area"><b>' + area + "</b></span>" +
      '<span class="chip" data-hud="season"></span>' +
      '<span class="chip" data-hud="time"></span>' +
      '<span class="chip" data-hud="petals"></span>' +
      '<span class="chip" data-hud="seeds"></span>' +
      '<span class="chip" data-hud="saplings"></span>' +
      '<span class="chip" data-hud="emptyhand"></span>' +
      '<span class="chip" data-hud="quest"></span>' +
      '<span class="chip" data-hud="stamina"></span>' +
      '<span class="chip" data-hud="saved"></span>' +
      '<span class="chip" data-hud="form"></span>';
    hudInitialized = true;
  }
  
  const setText = (sel, text) => {
    let el = hudEls[sel];
    if (!el) { el = $("hud") && $("hud").querySelector(sel); if (el) hudEls[sel] = el; }
    if (el && el.textContent !== text) el.textContent = text;
  };
  
  setText('[data-hud="area"]', area);
  setText('[data-hud="season"]', SEASON_LABELS[state.season] + " · " + WEATHER_LABELS[effectiveWeather()] + (state.weatherAuto ? " (auto)" : ""));
  setText('[data-hud="time"]', periodName());
  setText('[data-hud="petals"]', "❀ " + state.petals + " petali");
  setText('[data-hud="seeds"]', "🌱 " + state.seeds + " semi");
  setText('[data-hud="saplings"]', "🌱 " + (state.resources.sapling || 0) + " alberelli");
  setText('[data-hud="emptyhand"]', state.emptyHand ? "✋ Mano vuota" : "");
  setText('[data-hud="quest"]', quest ? ("✦ " + quest.label + " (" + quest.cur + "/" + quest.target + ")") : "✦ Tutti i mondi sbloccati!");
  const stam = R.stamina == null ? 1 : R.stamina;
  setText('[data-hud="stamina"]', stam < 0.985 ? ("⚡ " + "▮".repeat(Math.round(stam * 5)) + "▯".repeat(5 - Math.round(stam * 5)) + (R.exhausted ? " (affanno)" : "")) : "");
  setText('[data-hud="form"]', (state.cosmetics.form === "human" ? "Forma umana" : "Forma: " + FORMS[state.cosmetics.form].label));
  setText('[data-hud="saved"]', R.lastSaveLabel || (storage.persistent ? "💾 Autosalvataggio attivo" : "⚠️ Solo in memoria (chiudi = perdi tutto)"));
  
  const ab = $("btnAbility");
  if (ab) {
    ab.textContent = abilityLabel;
    ab.disabled = !ready;
    ab.classList.toggle("active", !!ready);
  }
}
function refreshBar() {
  renderHotbar();
  updateHud();
}
function updateCompass() { // bussola: nord = yaw 0 (-Z mappa); marker ✦ = direzione quest corrente nota (portale)
  const track = $("compassTrack");
  if (!track) return;
  const period = 94 * 4;
  let off = -(((R.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * period;
  track.style.transform = "translateX(" + off.toFixed(1) + "px)";
}
function updateDebugOverlay() { // F3: FPS, entry, celle, ms render (§7)
  const el = $("debugOverlay");
  if (!el) return;
  el.textContent =
    "FPS " + Math.round(R._fps || 0) + " · render " + (R._renderMs || 0).toFixed(1) + "ms\n" +
    "entry " + (R._entryCount || 0) + " · celle ~" + (R._cellsDrawn || 0) + " · particelle " + R.particles.length + "\n" +
    "qualità " + state.gfx + " · " + state.area + " · pos " + R.pos.x.toFixed(1) + "," + R.pos.z.toFixed(1);
}
function applyTextScale() {
  // Scala solo i contenitori UI (non il canvas/body): niente alterazione di layout e coordinate del mondo
  try {
    const v = state.textScale || 1;
    document.querySelectorAll("#hud,.panel,.overlay,.hotbar,.placebar,.build-picker,#btnSettings,#btnFull,#btnExportQuick,#btnAbility,#btnHelp,#btnInteract,#compass,#tutorialHint,#prompt,#toast,#debugOverlay,#joy,#lookHint").forEach((el) => { el.style.zoom = v === 1 ? "" : String(v); });
  } catch (e) { /* */ }
}
function buildCostText(cost) {
  return Object.entries(cost || {}).map(([k, v]) => (RES_ICONS[k] || "") + " " + v + " " + (RES_NAMES[k] || k)).join(" · ");
}
function buildItemData(kind, type) {
  if (kind === "deco") {
    const def = DECO_DEFS[type];
    return { kind, type, icon: DECO_ICONS[type] || "🏺", label: def.label, sub: "Creazione: " + buildCostText(def.recipe), stock: state.decoStock[type] || 0 };
  }
  if (kind === "block") {
    const def = BLOCK_DEFS[type];
    return { kind, type, icon: def.icon, label: def.label, sub: "Da " + buildCostText(def.recipe) + " → ×" + (def.yield || 1), stock: state.blockStock[type] || 0 };
  }
  if (kind === "sapling") {
    return { kind, type: null, icon: "🌱", label: "Alberello", sub: "Taglia un albero per ottenerne da 0 a 3", stock: state.resources.sapling || 0 };
  }
  return { kind: "remove", type: null, icon: "⛏️", label: "Demolisci", sub: "Recupera blocchi e decorazioni", stock: 999 };
}
function buildItemHTML(it) {
  const owned = it.stock > 0;
  const st = it.kind === "remove" ? "∞" : "×" + it.stock;
  const sub = it.kind === "remove" ? it.sub : (owned ? "In magazzino · " + it.sub : "Non posseduto · " + it.sub);
  return '<button type="button" class="build-item' + (owned ? "" : " none") + '" data-build-kind="' + it.kind + '"' + (it.type ? ' data-build-type="' + it.type + '"' : "") + ' title="' + it.label + '"><span class="ic">' + it.icon + '</span><span class="tx"><b>' + it.label + "</b><small>" + sub + '</small></span><span class="st">' + st + "</span></button>";
}
function renderBuildPicker() {
  const picker = $("buildPicker");
  const list = $("buildPickerList");
  if (!picker || !list) return;
  const show = !!R.buildMode && !R.placeMode;
  picker.classList.toggle("open", show);
  if (!show) return;
  const items = [];
  for (const t of Object.keys(DECO_DEFS)) items.push(buildItemData("deco", t));
  for (const t of Object.keys(BLOCK_DEFS)) items.push(buildItemData("block", t));
  items.push(buildItemData("sapling", null));
  items.push(buildItemData("remove", null));
  const ownedItems = items.filter((it) => it.stock > 0);
  let html = '<div class="build-sec">🎒 Posseduti (' + ownedItems.length + ")</div>";
  html += ownedItems.length ? ownedItems.map(buildItemHTML).join("") : '<div class="build-empty">Niente in magazzino: crea oggetti nello zaino 🎒 (slot 5), poi tornano qui in cima.</div>';
  html += '<div class="build-sec" style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="inv-act" data-build-undo="1">↩️ Annulla (Ctrl+Z)</button><button type="button" class="inv-act" data-build-redo="1">↪️ Ripeti (Ctrl+Shift+Z)</button><button type="button" class="inv-act" data-build-clear="1">🧹 Rimuovi tutto da quest\'area</button></div>';
  html += '<div class="build-sec">🧱 Tutti gli oggetti</div>' + items.map(buildItemHTML).join("");
  const keepScroll = list.scrollTop;
  list.innerHTML = html;
  list.scrollTop = keepScroll;
  list.querySelectorAll("[data-build-undo]").forEach((el) => el.addEventListener("click", () => undoBuild()));
  list.querySelectorAll("[data-build-redo]").forEach((el) => el.addEventListener("click", () => redoBuild()));
  list.querySelectorAll("[data-build-clear]").forEach((el) => el.addEventListener("click", () => removeAreaBuild()));
  list.querySelectorAll("[data-build-kind]").forEach((el) => {
    el.addEventListener("click", () => {
      const kind = el.dataset.buildKind;
      const type = el.dataset.buildType || null;
      if (kind === "remove") {
        if (enterPlacement(null, "remove")) showToast("⛏️ Demolizione: punta un blocco in cima o una decorazione e premi E/clicca. Esc per uscire.");
        return;
      }
      if (kind === "sapling") {
        if (!enterPlacement(null, "sapling")) showToast("Non hai alberelli: taglia un albero per ottenerne da 0 a 3.");
        return;
      }
      if (!enterPlacement(type, kind)) {
        showToast(kind === "block" ? "Trasforma le risorse in " + BLOCK_DEFS[type].label + " dallo zaino 🎒 (slot 5 in basso)." : DECO_DEFS[type].label + ": creala prima nello zaino 🎒 (slot 5 in basso).");
      }
    });
  });
}
function renderHotbar() {
  const container = $("hotbarSlots");
  if (!container) return;
  let html = "";
  for (let i = 0; i < 7; i++) {
    const slot = state.hotbar[i] || "";
    const isSel = i === state.hotbarSel && !state.emptyHand;
    html += '<button type="button" class="hotbar-slot' + (isSel ? " sel" : "") + '" data-slot="' + i + '" aria-label="' + (TOOL_NAMES[slot] || "Vuoto") + ' (tasto ' + (i + 1) + ')" aria-pressed="' + isSel + '" title="' + (TOOL_NAMES[slot] || "Vuoto") + ' [' + (i + 1) + ']" style="' + (i === state.hotbarSel && state.emptyHand ? "opacity:.55" : "") + '">' +
      '<span class="key">' + (i + 1) + '</span>' +
      '<span class="icon">' + (TOOL_ICONS[slot] || "") + '</span>' +
      '<span class="lab">' + ({ axe: "Ascia", shears: "Cesoie", pickaxe: "Piccone", hoe: "Zappa", backpack: "Zaino", hammer: "Martello", questbook: "Quest" }[slot] || "") + '</span></button>';
  }
  container.innerHTML = html;
  container.querySelectorAll(".hotbar-slot").forEach((el) => {
    el.addEventListener("click", () => selectHotbar(parseInt(el.dataset.slot, 10)));
  });
  // La hotbar strumenti resta SEMPRE in basso (anche in costruzione): gli oggetti stanno nel picker a destra
  renderBuildPicker();
}
function selectHotbar(i) {
  if (R.placeMode) return;
  // Ripremere lo slot già in mano (tavolino/touch o stesso numero 1-4) = mano vuota
  if (i >= 0 && i <= 3 && i === state.hotbarSel && !state.emptyHand) {
    state.emptyHand = true;
    markDirty(); saveGame(false);
    renderHotbar(); updateHud();
    showToast("✋ Mano vuota. Ripremi " + (i + 1) + " per rimettere in mano: " + (TOOL_NAMES[state.hotbar[i]] || ""));
    return;
  }
  if (i === 4) { toggleInvPanel(); renderHotbar(); return; }
  if (i === 5) { state.emptyHand = false; toggleBuildMode(!R.buildMode); return; }
  if (i === 6) { state.emptyHand = false; toggleQuestPanel(); renderHotbar(); return; }
  if (R.buildMode) toggleBuildMode(false);
  state.hotbarSel = i;
  state.emptyHand = false;
  R.lastTool = i;
  markDirty(); saveGame(false);
  renderHotbar(); updateHud();
  showToast("In mano: " + (TOOL_NAMES[state.hotbar[i]] || "Vuoto") + " (ripremi " + (i + 1) + " per mano vuota)");
}
function toggleBuildMode(on) {
  if (R.placeMode) exitPlacement(false);
  if (on) {
    if (state.inHouse) { showToast("In casa non si costruisce: esci in giardino."); return; }
    if (R.buildMode) { renderBuildPicker(); return; }
    if (state.hotbarSel <= 3 && !state.emptyHand) R.lastTool = state.hotbarSel; state.emptyHand = false;
    state.hotbarSel = 5;
    R.buildMode = true;
    renderHotbar();
    showToast("🔨 Costruzione: scegli a destra (posseduti in cima, poi tutto il catalogo: scorri con la rotella). La hotbar in basso resta per tornare agli strumenti. ✕ Esci chiude.");
  } else {
    R.buildMode = false;
    state.hotbarSel = R.lastTool || 0;
    renderHotbar();
  }
}
function canUpgradeTool3D(tool) {
  if (!TOOL_UPG_DEFS[tool]) return false;
  if ((state.toolLevel[tool] || 1) >= 2 && state.sideDone.includes(TOOL_UPG_DEFS[tool].quest)) return true;
  if (tool === "axe" || tool === "pickaxe") return state.unlockedGrove;
  return (state.stats.wildHarvested || 0) >= 5;
}
function upgradeTool3D(tool) {
  ensureQuestState3D();
  const def = TOOL_UPG_DEFS[tool];
  if (!def) return false;
  if (!canUpgradeTool3D(tool)) { showToast("🔒 Miglioramento bloccato: completa la quest " + tool + " nel Libro quest 📖 (slot 7)."); return false; }
  const lvl = state.toolLevel[tool] || 1;
  if (lvl >= 3) { showToast("Questo strumento è già al massimo (Liv.3)."); return false; }
  const mult = lvl === 1 ? 1 : 2;
  const cost = {};
  for (const [r, q] of Object.entries(def.cost)) cost[r] = q * mult;
  for (const [r, q] of Object.entries(cost)) if ((state.resources[r] || 0) < q) { showToast("Risorse insufficienti per migliorare: servono " + Object.entries(cost).map(([k, v]) => (RES_ICONS[k] || "") + " " + v + " " + (RES_NAMES[k] || k)).join(" · ")); return false; }
  for (const [r, q] of Object.entries(cost)) state.resources[r] -= q;
  state.toolLevel[tool] = lvl + 1;
  markDirty(); saveGame(false);
  showToast("✦ " + TOOL_NAMES[tool] + " migliorata a Liv." + state.toolLevel[tool] + "!");
  advanceQuests(false);
  renderHotbar(); updateHud();
  if ($("invPanel").classList.contains("open")) renderInvPanel();
  if ($("questPanel") && $("questPanel").classList.contains("open")) renderQuestPanel();
  return true;
}
function craftCosmetic3D(id) {
  ensureQuestState3D();
  const def = COSMETIC_CRAFT_DEFS[id];
  if (!def) return false;
  if (!state.sideDone.includes(def.quest)) { showToast("🔒 Cosmetico bloccato: completa la quest nel Libro quest 📖 (slot 7)."); return false; }
  for (const [r, q] of Object.entries(def.cost)) if ((state.resources[r] || 0) < q) { showToast("Risorse insufficienti: servono " + Object.entries(def.cost).map(([k, v]) => (RES_ICONS[k] || "") + " " + v).join(" · ")); return false; }
  for (const [r, q] of Object.entries(def.cost)) state.resources[r] -= q;
  if (!state.craftCosmetics.includes(id)) state.craftCosmetics.push(id);
  markDirty(); saveGame(false);
  showToast("✨ Cosmetico creato! Indossalo dal pannello Stile (armadio).");
  advanceQuests(false);
  if ($("invPanel").classList.contains("open")) renderInvPanel();
  return true;
}
function questCostText3D(cost) { return Object.entries(cost).map(([r, q]) => (RES_ICONS[r] || "") + " " + q + " " + (RES_NAMES[r] || r)).join(" · "); }
function sideQuestStatus3D(q) {
  if (state.sideDone.includes(q.id)) return "done";
  try { if (q.check()) return "ready"; } catch (e) { /* ignore */ }
  return "todo";
}
// ---------- Obiettivi giornalieri + trofei (§5 economia/r progressione) ----------
const DAILY_GOALS = [
  { id: "d_plant", label: "🌱 Pianta 3 fiori", target: 3, reward: 10, cur: () => state.stats.planted || 0 },
  { id: "d_harvest", label: "🌸 Raccogli 5 fiori o piante", target: 5, reward: 8, cur: () => (state.stats.harvested || 0) + (state.stats.wildHarvested || 0) },
  { id: "d_water", label: "💧 Annaffia 3 piante", target: 3, reward: 8, cur: () => state.stats.watered || 0 },
  { id: "d_wood", label: "🪓 Raccogli 15 legno/legname scuro", target: 15, reward: 12, cur: () => (state.stats.woodGathered || 0) + (state.stats.darkwoodGathered || 0) + (state.stats.palewoodGathered || 0) },
  { id: "d_fish", label: "🐟 Pesca 2 pesci al laghetto", target: 2, reward: 15, cur: () => state.stats.fishCaught || 0 },
  { id: "d_build", label: "🔨 Piazza/costruisci 2 oggetti", target: 2, reward: 10, cur: () => (state.stats.placed || 0) + (state.stats.blocksPlaced || 0) }
];
const ACHIEV_DEFS = [
  { id: "a_first", label: "🌸 Primo raccolto", reward: 5, check: () => (state.stats.harvested || 0) >= 1 },
  { id: "a_thumb", label: "🌱 Pollice verde: 10 fiori piantati", reward: 10, check: () => (state.stats.planted || 0) >= 10 },
  { id: "a_wood", label: "🪓 Boscaiolo: 100 legname raccolto", reward: 15, check: () => ((state.stats.woodGathered || 0) + (state.stats.darkwoodGathered || 0) + (state.stats.palewoodGathered || 0)) >= 100 },
  { id: "a_miner", label: "⛏️ Minatore: 50 minerali estratti", reward: 15, check: () => (state.stats.mineralsGathered || 0) >= 50 },
  { id: "a_rich", label: "❀ Ricco: 250 petali in tasca", reward: 20, check: () => (state.petals || 0) >= 250 },
  { id: "a_angler", label: "🐟 Pescatore provetto: 10 pesci", reward: 15, check: () => (state.stats.fishCaught || 0) >= 10 },
  { id: "a_builder", label: "🔨 Costruttore: 25 oggetti piazzati", reward: 15, check: () => (state.stats.placed || 0) >= 25 },
  { id: "a_friend", label: "♥ Amico dei compagni: 10 legami totali", reward: 15, check: () => Object.values(state.bonds || {}).reduce((a, b) => a + (b || 0), 0) >= 10 },
  { id: "a_explorer", label: "🌲 Esploratore: missione Boschetto completata", reward: 25, check: () => !!(state.quests && state.quests.groveDone) },
  { id: "a_discoverer", label: "🔍 Naturalista: 10 fiori scoperti", reward: 15, check: () => (state.discovered || []).length >= 10 },
  { id: "a_feeder", label: "🐔 Allevatore premuroso: 5 animali nutriti", reward: 10, check: () => (state.stats.fedAnimals || 0) >= 5 },
  { id: "a_seller", label: "🏪 Mercante: 20 oggetti venduti", reward: 10, check: () => (state.stats.soldItems || 0) >= 20 }
];
const CHAPTER_DEFS = [
  { id: "ch1", title: "Capitolo 1 — Il Rifugio", desc: "Completa la missione del Boschetto e raggiungi il portale", reward: 30, check: () => !!(state.quests && state.quests.groveDone) },
  { id: "ch2", title: "Capitolo 2 — La Laguna", desc: "Completa la missione della Laguna", reward: 40, check: () => !!(state.quests && state.quests.lagoonDone) },
  { id: "ch3", title: "Capitolo 3 — La Fattoria", desc: "Completa la missione della Fattoria", reward: 40, check: () => !!(state.quests && state.quests.farmDone) },
  { id: "ch4", title: "Capitolo 4 — Il Giardino Completo", desc: "Piazza/costruisci 25 oggetti e scopri 12 fiori", reward: 60, check: () => ((state.stats.placed || 0) + (state.stats.blocksPlaced || 0)) >= 25 && (state.discovered || []).length >= 12 }
];
function todayKey() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function dailyProgress(g) {
  const base = state.dailyBase && Number.isFinite(state.dailyBase[g.id]) ? state.dailyBase[g.id] : g.cur();
  return Math.max(0, g.cur() - base);
}
function ensureDailyState() {
  const key = todayKey();
  if (state.dailyDate !== key) {
    const hadPrevious = !!state.dailyDate;
    state.dailyDate = key;
    state.dailyBase = {};
    for (const g of DAILY_GOALS) state.dailyBase[g.id] = g.cur();
    state.dailyDone = [];
    markDirty();
    if (hadPrevious) showToast("☀️ Nuovi obiettivi giornalieri! Aprili nel Libro quest 📖 (slot 7) per le ricompense in petali ❀.");
  }
  if (!state.dailyBase) { state.dailyBase = {}; for (const g of DAILY_GOALS) state.dailyBase[g.id] = g.cur(); }
  if (!Array.isArray(state.dailyDone)) state.dailyDone = [];
  if (!Array.isArray(state.achv)) state.achv = [];
  if (!Array.isArray(state.chapters)) state.chapters = [];
}
function updateDailyTick(dt) {
  R._dailyTimer = (R._dailyTimer || 0) + (dt || 0);
  if (R._dailyTimer < 2) return;
  R._dailyTimer = 0;
  ensureDailyState();
  let changed = false;
  for (const g of DAILY_GOALS) {
    if (state.dailyDone.includes(g.id)) continue;
    if (dailyProgress(g) >= g.target) {
      state.dailyDone.push(g.id);
      addPetals(g.reward);
      changed = true;
      spawnFloater(R.pos.x, R.pos.z, 2.0, "☀️ +" + g.reward + " ❀", "#f2dfa2");
      showToast("☀️ Obiettivo giornaliero completato: " + g.label + " → +" + g.reward + " petali ❀");
      playSfx3D("unlock");
    }
  }
  for (const a of ACHIEV_DEFS) {
    if (state.achv.includes(a.id)) continue;
    let ok = false;
    try { ok = a.check(); } catch (e) { ok = false; }
    if (ok) {
      state.achv.push(a.id);
      addPetals(a.reward);
      changed = true;
      spawnFloater(R.pos.x, R.pos.z, 2.4, "🏆 +" + a.reward + " ❀", "#ffd75e");
      showToast("🏆 Trofeo sbloccato: " + a.label + " → +" + a.reward + " petali ❀ (vedi Libro quest 📖)");
      playSfx3D("unlock");
    }
  }
  for (const ch of CHAPTER_DEFS) {
    if (state.chapters.includes(ch.id)) continue;
    let okCh = false;
    try { okCh = ch.check(); } catch (e) { okCh = false; }
    if (okCh) {
      state.chapters.push(ch.id);
      addPetals(ch.reward);
      changed = true;
      spawnFloater(R.pos.x, R.pos.z, 2.8, "📖 +" + ch.reward + " ❀", "#ffd75e");
      showToast("📖 " + ch.title + " completato! +" + ch.reward + " petali ❀ — " + ch.desc + ".");
      playSfx3D("unlock");
    }
  }
  if (changed) {
    markDirty(); saveGame(false); updateHud();
    const qp = $("questPanel");
    if (qp && qp.classList.contains("open")) renderQuestPanel();
  }
}
// ---------- Tutorial guidato: suggerimento + faro verso il prossimo passo ----------
function updateTutorialTick(dt) {
  R._tutTimer = (R._tutTimer || 0) + (dt || 0);
  if (R._tutTimer < 0.6) return;
  R._tutTimer = 0;
  const hint = $("tutorialHint");
  if (!hint) return;
  let text = "", beacon = null;
  if (!state.inHouse && state.area) {
    if ((state.stats.harvested || 0) === 0) {
      text = "🌸 Passo 1: raccogli un fiore selvatico — avvicinati e premi E (il faro ⭐ lo indica)";
      const wf = (wildFlowersNow() || []).find((f) => !wildFlowerGone(f));
      if (wf) { const w = cellToWorld(wf.x, wf.y); beacon = { x: w.x, z: w.z }; }
    } else if ((state.stats.planted || 0) === 0 && state.area === "haven") {
      text = "🌱 Passo 2: pianta un fiore in un'aiuola — premi E sull'aiuola (semi: " + (state.seeds || 0) + ")";
      const pc = worldToCell(R.pos.x, R.pos.z);
      let best = null, bestD = Infinity;
      for (const [bx, by] of BED_CELLS) {
        if (plantAtCell({ x: bx, y: by })) continue;
        const d = Math.abs(bx - pc.x) + Math.abs(by - pc.y);
        if (d < bestD) { bestD = d; best = { x: bx, y: by }; }
      }
      if (best) { const w = cellToWorld(best.x, best.y); beacon = { x: w.x, z: w.z }; }
    } else if ((state.discovered || []).length === 0) {
      text = "🔍 Passo 3: scopri un nuovo fiore selvatico per sbloccare i suoi semi (E su un fiore mai raccolto)";
    } else if (state.quests && !state.quests.groveDone) {
      const q = currentQuest("grove");
      if (q) text = "📖 Obiettivo: " + q.label + " (" + q.cur + "/" + q.target + ") — dettagli nel Libro quest (slot 7)";
    }
  }
  if (text) {
    hint.textContent = text;
    hint.style.display = "block";
    if (beacon) R.beacon = { x: beacon.x, z: beacon.z, area: state.area, until: Date.now() + 2500 };
  } else {
    hint.style.display = "none";
  }
}
function renderQuestPanel() {
  const panel = $("questPanel");
  if (!panel) return;
  ensureQuestState3D();
  // Niente advanceQuests qui: aprire il libro non deve completare quest in silenzio (i toast scattano all'azione che le completa).
  let html = '<h2>📖 Libro quest</h2>';
  function chainSection(title, chain) {
    const doneKey = chain === "lagoon" ? "lagoonDone" : (chain === "farm" ? "farmDone" : "groveDone");
    let s = '<div class="inv-section"><h3>' + title + "</h3>";
    if (state.quests[doneKey]) s += '<div class="inv-item">✅ Missione completata!</div>';
    else {
      const steps = questSteps(chain);
      const idx = clamp(state.quests[chain] || 0, 0, steps.length - 1);
      steps.forEach((st, i) => {
        const done = i < idx, cur = i === idx;
        s += '<div class="inv-item"><span class="name">' + (done ? "✅ " : (cur ? "▶ " : "⬜ ")) + st.label + '</span><span class="qty">' + Math.min(st.target, st.cur()) + "/" + st.target + "</span></div>";
      });
    }
    return s + "</div>";
  }
  html += chainSection("🌲 Missione Boschetto", "grove");
  if (state.quests.groveDone) html += chainSection("🌴 Missione Laguna", "lagoon");
  else html += '<div class="inv-section"><h3>🌴 Missione Laguna</h3><div class="inv-item">🔒 Completa prima la missione del Boschetto.</div></div>';
  if (state.unlockedFarm || state.quests.farmDone) html += chainSection("🐄 Missione Fattoria", "farm");
  else html += '<div class="inv-section"><h3>🐄 Missione Fattoria</h3><div class="inv-item">🔒 Completa prima la missione del Boschetto: il portale Fattoria è a sud-ovest del Rifugio.</div></div>';
  html += '<div class="inv-section"><h3>🐾 Compagni e abilità speciali (' + ownedPetIds().length + "/8 posseduti · slot attivi " + activePetIds().length + "/" + Math.max(1, state.petSlots || 1) + ")</h3>";
  for (const def of PET_DEFS) {
    const owned = ownedPetIds().includes(def.id);
    const isActive = activePetIds().includes(def.id);
    html += '<div class="inv-item"><span class="icon">' + (def.species === "cat" ? "🐱" : (def.species === "fox" ? "🦊" : "🐰")) + '</span><span class="name"><b>' + def.name + "</b> · " + def.rarity + (isActive ? " · attivo ✦" : "") + '<br><small><b>' + def.ability.name + "</b>: " + def.ability.desc + " (ricarica " + def.ability.cd + "s)</small><br><small>" + (owned ? "♥ Legame " + (state.bonds[def.id] || 0) : "🔒 " + PET_UNLOCKS[def.id]) + "</small></span></div>";
  }
  html += "</div>";
  html += '<div class="inv-section"><h3>🧺 Quest secondarie — slot, strumenti e cosmetici</h3>';
  for (const q of SIDE_QUESTS) {
    if (PET_DEFS.some((p) => p.id === q.id.slice(2))) continue;
    const st = sideQuestStatus3D(q);
    html += '<div class="inv-item"><span class="name">' + (st === "done" ? "✅ " : (st === "ready" ? "⭐ " : "⬜ ")) + "<b>" + q.title + "</b><br><small>" + q.desc + '</small></span><span class="qty">' + (st === "done" ? "Fatta" : (st === "ready" ? "Pronta!" : "Da fare")) + "</span></div>";
  }
  html += "</div>";
  html += '<div class="inv-section"><h3>✨ Cosmetici (richiedono le quest)</h3><div class="inv-grid">';
  const cosNames = { honey: "🧣 Sciarpina miele", berry: "🧣 Sciarpina bacca", mint: "🧣 Sciarpina menta", crown: "👑 Corona glitter", star: "⭐ Stella glitter" };
  for (const [cid, cdef] of Object.entries(COSMETIC_CRAFT_DEFS)) {
    const locked = !state.sideDone.includes(cdef.quest);
    const made = state.craftCosmetics.includes(cid);
    html += '<div class="inv-item"><span class="icon">' + (cdef.kind === "scarf" ? "🧣" : "✨") + '</span><span class="name">' + cosNames[cid] + '<br><small>Costo: ' + questCostText3D(cdef.cost) + "</small></span><span class=\"qty\">" + (made ? "Creato ✓" : (locked ? "🔒 Quest" : "×?")) + '</span><div class="inv-actions"><button type="button" class="inv-act" data-craft-cos="' + cid + '"' + (locked || made ? " disabled" : "") + ">" + (made ? "Fatto" : "Crea") + "</button></div></div>";
  }
  html += "</div></div>";
  ensureDailyState();
  html += '<div class="inv-section"><h3>📖 La storia di Little Haven (' + state.chapters.length + "/" + CHAPTER_DEFS.length + ' capitoli)</h3>';
  for (const ch of CHAPTER_DEFS) {
    const got = state.chapters.includes(ch.id);
    html += '<div class="inv-item"><span class="name">' + (got ? "✅ " : "⬜ ") + "<b>" + ch.title + "</b><br><small>" + ch.desc + " · Ricompensa: +" + ch.reward + " ❀</small></span><span class=\"qty\">" + (got ? "Completato" : "Da completare") + "</span></div>";
  }
  html += "</div>";
  html += '<div class="inv-section"><h3>☀️ Obiettivi giornalieri — ' + todayKey() + ' (ricompense in petali ❀)</h3>';
  for (const g of DAILY_GOALS) {
    const done = state.dailyDone.includes(g.id);
    const cur = Math.min(g.target, dailyProgress(g));
    html += '<div class="inv-item"><span class="name">' + (done ? "✅ " : "⬜ ") + g.label + '<br><small>Ricompensa: +' + g.reward + ' ❀</small></span><span class="qty">' + cur + "/" + g.target + "</span></div>";
  }
  html += "</div>";
  html += '<div class="inv-section"><h3>🏆 Trofei (' + state.achv.length + "/" + ACHIEV_DEFS.length + ')</h3>';
  for (const a of ACHIEV_DEFS) {
    const got = state.achv.includes(a.id);
    html += '<div class="inv-item"><span class="name">' + (got ? "🏆 " : "🔒 ") + a.label + '<br><small>Ricompensa: +' + a.reward + ' ❀</small></span><span class="qty">' + (got ? "Sbloccato" : "Da sbloccare") + "</span></div>";
  }
  html += "</div>";
  html += '<p style="font-size:12px">Gli strumenti si migliorano nello zaino 🎒 → Strumenti (Liv.2 richiede la quest, Liv.3 costa il doppio). I compagni si attivano dal pannello Stile (armadio). Premi <b>F</b> per usare l’abilità di un compagno attivo.</p>';
  html += '<button type="button" id="closeQuest" style="width:100%;margin-top:8px">Chiudi</button>';
  panel.innerHTML = html;
  panel.querySelectorAll("[data-craft-cos]").forEach((b) => b.addEventListener("click", () => { craftCosmetic3D(b.dataset.craftCos); renderQuestPanel(); }));
  const close = $("closeQuest");
  if (close) close.addEventListener("click", closeQuestPanel);
}
function openQuestPanel() {
  if (document.pointerLockElement) document.exitPointerLock();
  closeInvPanel(); closeStylePanel();
  renderQuestPanel();
  $("questPanel").classList.add("open");
  const cq = $("closeQuest"); if (cq) cq.focus({ preventScroll: true });
}
function closeQuestPanel() { const p = $("questPanel"); if (p) p.classList.remove("open"); }
function toggleQuestPanel() {
  if ($("questPanel").classList.contains("open")) closeQuestPanel();
  else openQuestPanel();
}
function openInvPanel() {
  if (document.pointerLockElement) document.exitPointerLock();
  closeQuestPanel();
  renderInvPanel();
  $("invPanel").classList.add("open");
  const ci = $("closeInv"); if (ci) ci.focus({ preventScroll: true });
}
function closeInvPanel() {
  $("invPanel").classList.remove("open");
}
function toggleInvPanel() {
  if ($("invPanel").classList.contains("open")) closeInvPanel();
  else openInvPanel();
}
const SELL_PRICES = { wheat: 2, carrot: 3, pumpkin: 4, flour: 3, egg: 2, milk: 3, bread: 6, cake: 12, cheese: 9, stew: 10, fish: 6, wood: 1, stone: 1, petals: 0 };
function sellPriceFor(k) {
  let p = SELL_PRICES[k] || 0;
  if (!p) return 0;
  if (state.season === "estate" && ["wheat", "carrot"].includes(k)) p = Math.round(p * 1.2);
  if (state.season === "autunno" && k === "pumpkin") p = Math.round(p * 1.5);
  if (state.season === "inverno" && ["wheat", "flour", "bread"].includes(k)) p = Math.round(p * 1.3);
  if (state.season === "primavera" && k === "egg") p = Math.round(p * 1.3);
  return p;
}
function sellItem3D(k) {
  return sellItems3D(k, 1);
}
function sellItems3D(k, amount) {
  amount = Math.max(1, Math.min(amount || 1, state.resources[k] || 0));
  if (amount <= 0) return false;
  const price = sellPriceFor(k);
  if (!price) { showToast("Non si vende: " + (RES_NAMES[k] || k) + "."); return false; }
  const total = price * amount;
  state.resources[k] -= amount;
  addPetals(total);
  state.stats.soldItems = (state.stats.soldItems || 0) + amount;
  spawnFloater(R.pos.x, R.pos.z, 1.8, "+" + total + " ❀", "#f2dfa2");
  showToast("Venduti " + amount + " " + (RES_NAMES[k] || k) + ": +" + total + " petali ❀");
  markDirty(); saveGame(false); updateHud();
  return true;
}
function buySeed3D(id) {
  const cost = id === "common" ? 3 : 8;
  if (state.petals < cost) { showToast("Servono " + cost + " petali ❀ per questo seme (ne hai " + state.petals + ")."); return false; }
  spendPetals(cost);
  state.seeds++;
  if (id !== "common" && !state.discovered.includes(id)) state.discovered.push(id);
  showToast("Comprato: seme di " + (FLOWER_NAMES[id] || id) + " 🌱");
  markDirty(); saveGame(false); updateHud();
  return true;
}
function buySapling3D() {
  if (state.petals < 10) { showToast("Un alberello costa 10 petali ❀ (ne hai " + state.petals + ")."); return false; }
  spendPetals(10);
  state.resources.sapling = (state.resources.sapling || 0) + 1;
  markDirty(); saveGame(false); updateHud();
  return true;
}
function renderInvPanel() {
  syncPetals(); // lo zaino mostra lo stesso wallet dell'HUD
  const panel = $("invPanel");
  let html = '<h2>🎒 Zaino — inventario & crafting</h2>';
  const totalItems = Object.values(state.resources).reduce((a, b) => a + (b || 0), 0) + (state.seeds || 0); // resources.petals è lo specchio del wallet: non sommarlo due volte
  html += '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px">' +
    '<input type="search" data-inv-search="1" placeholder="🔍 Cerca materiale…" value="' + (R.invQuery || "") + '" style="flex:1;min-width:140px;padding:7px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:rgba(23,51,42,.9);color:#f4efe2">' +
    '<button type="button" class="inv-act" data-inv-sort="1">Ordina: ' + (R.invSort === "qty" ? "quantità ↓" : "nome A-Z") + '</button>' +
    '<span style="font-size:12px;color:#b9cfc0">Totale oggetti: ' + totalItems + '</span></div>';
  // Materiali (con [Butta]: scarta 1 unità)
  html += '<div class="inv-section"><h3>Materiali</h3><div class="inv-grid">';
  const resList = [
    ["wood", state.resources.wood || 0], ["petals", state.resources.petals || 0],
    ["stone", state.resources.stone || 0], ["fireflies", state.resources.fireflies || 0],
    ["copper", state.resources.copper || 0], ["iron", state.resources.iron || 0],
    ["gold", state.resources.gold || 0], ["darkwood", state.resources.darkwood || 0],
    ["palewood", state.resources.palewood || 0], ["crystal", state.resources.crystal || 0],
    ["sapling", state.resources.sapling || 0], ["seeds", state.seeds || 0],
    ["wheat", state.resources.wheat || 0], ["carrot", state.resources.carrot || 0], ["pumpkin", state.resources.pumpkin || 0],
    ["flour", state.resources.flour || 0], ["egg", state.resources.egg || 0], ["milk", state.resources.milk || 0],
    ["bread", state.resources.bread || 0], ["cake", state.resources.cake || 0], ["cheese", state.resources.cheese || 0], ["stew", state.resources.stew || 0], ["fish", state.resources.fish || 0]
  ];
  if (R.invSort === "qty") resList.sort((a, b) => b[1] - a[1]);
  else resList.sort((a, b) => String(a[0] === "seeds" ? "Semi" : RES_NAMES[a[0]]).localeCompare(String(b[0] === "seeds" ? "Semi" : RES_NAMES[b[0]])));
  for (const [k, qty] of resList) {
    const icon = k === "seeds" ? "🌱" : RES_ICONS[k];
    const name = k === "seeds" ? "Semi" : RES_NAMES[k];
    html += '<div class="inv-item" data-res-name="' + String(name).toLowerCase() + '"><span class="icon">' + icon + '</span><span class="name">' + name + '</span><span class="qty">×' + qty + '</span>' +
      '<div class="inv-actions">' +
      (k === "sapling" ? '<button type="button" class="inv-act" data-plant-sapling="1"' + (qty > 0 ? "" : " disabled") + '>Pianta</button>' : "") +
      (FOOD_TYPES.includes(k) ? '<button type="button" class="inv-act" data-eat-res="' + k + '"' + (qty > 0 ? "" : " disabled") + '>Mangia</button>' : "") +
      '<button type="button" class="inv-act" data-drop-res="' + k + '"' + (qty > 0 ? "" : " disabled") + '>Butta</button></div></div>';
  }
  html += '</div></div>';
  // Strumenti (livello + migliorie gated da quest secondarie)
  html += '<div class="inv-section"><h3>Strumenti</h3><div class="inv-grid">';
  for (const k of ["axe", "shears", "pickaxe", "hoe"]) {
    const lvl = state.toolLevel[k] || 1;
    const udef = TOOL_UPG_DEFS[k];
    const lockedUpg = !canUpgradeTool3D(k);
    const mult = lvl === 1 ? 1 : 2;
    const costTxt = udef ? Object.entries(udef.cost).map(([r, q]) => (RES_ICONS[r] || "") + " " + (q * mult)).join(" · ") : "";
    html += '<div class="inv-item"><span class="icon">' + TOOL_ICONS[k] + '</span><span class="name">' + TOOL_NAMES[k] + '<br><small>' + (lvl >= 3 ? "Liv. massimo" : (lockedUpg ? "🔒 Migliora: completa la quest nel Libro quest 📖" : "Migliora a Liv." + (lvl + 1) + ": " + costTxt)) + '</small></span><span class="qty">Liv. ' + lvl + '</span>' +
      '<div class="inv-actions"><button type="button" class="inv-act" data-upgrade-tool="' + k + '"' + (lvl >= 3 || lockedUpg ? " disabled" : "") + ">Migliora</button></div></div>";
  }
  html += '</div></div>';
  // Cosmetici craftabili (gated da quest)
  html += '<div class="inv-section"><h3>✨ Cosmetici</h3><div class="inv-grid">';
  {
    const cosNames = { honey: "🧣 Sciarpina miele", berry: "🧣 Sciarpina bacca", mint: "🧣 Sciarpina menta", crown: "👑 Corona glitter", star: "⭐ Stella glitter" };
    for (const [cid, cdef] of Object.entries(COSMETIC_CRAFT_DEFS)) {
      const lockedC = !state.sideDone.includes(cdef.quest);
      const madeC = state.craftCosmetics.includes(cid);
      html += '<div class="inv-item"><span class="icon">' + (cdef.kind === "scarf" ? "🧣" : "✨") + '</span><span class="name">' + cosNames[cid] + '<br><small>Costo: ' + questCostText3D(cdef.cost) + (lockedC ? " · 🔒 quest nel Libro quest" : "") + '</small></span><span class="qty">' + (madeC ? "Creato ✓" : "×?") + '</span><div class="inv-actions"><button type="button" class="inv-act" data-craft-cos-inv="' + cid + '"' + (lockedC || madeC ? " disabled" : "") + ">" + (madeC ? "Fatto" : "Crea") + "</button></div></div>";
    }
  }
  html += '</div></div>';
  // Magazzino decorazioni ([Piazza] entra in placement, [Butta] scarta 1)
  html += '<div class="inv-section"><h3>Decorazioni nel magazzino</h3><div class="inv-grid">';
  for (const [decoId, def] of Object.entries(DECO_DEFS)) {
    const qty = state.decoStock[decoId] || 0;
    html += '<div class="inv-item"><span class="icon">' + DECO_ICONS[decoId] + '</span><span class="name">' + def.label + '</span><span class="qty">×' + qty + '</span>' +
      '<div class="inv-actions"><button type="button" class="inv-act" data-place-deco="' + decoId + '"' + (qty > 0 ? "" : " disabled") + '>Piazza</button>' +
      '<button type="button" class="inv-act" data-drop-deco="' + decoId + '"' + (qty > 0 ? "" : " disabled") + '>Butta</button></div></div>';
  }
  html += '</div></div>';
  // Blocchi da costruzione (magazzino + piazza/butta)
  html += '<div class="inv-section"><h3>🧱 Blocchi da costruzione</h3><div class="inv-grid">';
  for (const [bt, def] of Object.entries(BLOCK_DEFS)) {
    const qty = state.blockStock[bt] || 0;
    html += '<div class="inv-item"><span class="icon">' + def.icon + '</span><span class="name">' + def.label + '</span><span class="qty">×' + qty + '</span>' +
      '<div class="inv-actions"><button type="button" class="inv-act" data-place-block="' + bt + '"' + (qty > 0 ? "" : " disabled") + '>Piazza</button>' +
      '<button type="button" class="inv-act" data-drop-block="' + bt + '"' + (qty > 0 ? "" : " disabled") + '>Butta</button></div></div>';
  }
  html += '</div></div>';
  // Trasformazioni: risorse grezze -> blocchi (legno -> tronchi/assi, pietra -> pietra/mattoni)
  html += '<div class="inv-section"><h3>🔨 Trasformazioni materiali → blocchi</h3><div class="craft-grid">';
  for (const [bt, def] of Object.entries(BLOCK_DEFS)) {
    const can = Object.entries(def.recipe).every(([r, q]) => (state.resources[r] || 0) >= q);
    html += '<button type="button" class="craft-btn' + (can ? "" : " disabled") + '" data-transform="' + bt + '"' + (can ? "" : " disabled") + '>' +
      '<div class="name">' + def.icon + " " + def.label + " ×" + def.yield + '</div>' +
      '<div class="cost">da ' + Object.entries(def.recipe).map(([r, q]) => RES_ICONS[r] + " " + q).join(" · ") + '</div>' +
      (can ? '<div class="can">✓ Trasforma</div>' : '<div class="cannot">✗ Risorse insufficienti</div>') +
      '</button>';
  }
  html += '</div></div>';
  // Crafting: il prodotto finisce nel magazzino (decoStock[key]++)
  html += '<div class="inv-section"><h3>Crafting (finisce nel magazzino)</h3><div class="craft-grid">';
  for (const [decoId, def] of Object.entries(DECO_DEFS)) {
    if (!def.recipe) continue;
    const canCraft = Object.entries(def.recipe).every(([res, qty]) => (state.resources[res] || 0) >= qty);
    html += '<button type="button" class="craft-btn' + (canCraft ? "" : " disabled") + '" data-craft="' + decoId + '"' + (canCraft ? "" : " disabled") + '>' +
      '<div class="name">' + DECO_ICONS[decoId] + " " + def.label + '</div>' +
      '<div class="cost">' + Object.entries(def.recipe).map(([r, q]) => RES_ICONS[r] + " " + q).join(" · ") + '</div>' +
      (canCraft ? '<div class="can">✓ Craftabile</div>' : '<div class="cannot">✗ Risorse insufficienti</div>') +
      '</button>';
  }
  html += '</div></div>';
  // Cucina: richiede un Forno piazzato nell'area attuale (lo stesso forno risponde anche a E/clic sul pallino)
  {
    const hasOven = state.decorations.some((d) => d.type === "oven" && d.area === state.area);
    html += '<div class="inv-section"><h3>🍞 Cucina al forno</h3><div class="craft-grid">';
    if (!hasOven) html += '<p class="action-copy">Crafta e piazza un <b>Forno</b> qui per cucinare (è anche nello slot costruzione 🔨).</p>';
    for (const r of COOK_RECIPES) {
      const can = hasOven && Object.entries(r.cost).every(([res, q]) => (state.resources[res] || 0) >= q);
      html += '<button type="button" class="craft-btn' + (can ? "" : " disabled") + '" data-cook="' + r.id + '"' + (can ? "" : " disabled") + '>' +
        '<div class="name">' + (RES_ICONS[r.out] || "") + " " + r.label + " ×1</div>" +
        '<div class="cost">da ' + Object.entries(r.cost).map(([res, q]) => (RES_ICONS[res] || "") + " " + q + " " + (RES_NAMES[res] || res)).join(" · ") + '</div>' +
        (can ? '<div class="can">✓ Cucina</div>' : '<div class="cannot">✗ ' + (hasOven ? "Ingredienti insufficienti" : "Serve un Forno piazzato qui") + '</div>') +
        '</button>';
    }
    html += '</div></div>';
  }
  // Mercato (§5 economia): vendi raccolti per petali (prezzi stagionali), compra semi/alberelli — sink per i petali
  html += '<div class="inv-section"><h3>🏪 Mercato — vendi e compra (sei a ' + state.petals + ' ❀)</h3><div class="inv-grid">';
  for (const k of Object.keys(SELL_PRICES)) {
    if (!SELL_PRICES[k]) continue;
    const qty = state.resources[k] || 0;
    html += '<div class="inv-item"><span class="icon">' + (RES_ICONS[k] || "") + '</span><span class="name">' + RES_NAMES[k] + '<br><small>×' + qty + ' · prezzo ' + sellPriceFor(k) + ' ❀</small></span><span class="qty"></span><div class="inv-actions"><button type="button" class="inv-act" data-sell-res="' + k + '"' + (qty > 0 ? "" : " disabled") + '>Vendi 1</button><button type="button" class="inv-act" data-sell-ten="' + k + '"' + (qty >= 10 ? "" : " disabled") + '>Vendi ×10</button><button type="button" class="inv-act" data-sell-all="' + k + '"' + (qty > 0 ? "" : " disabled") + '>Vendi tutto</button></div></div>';
  }
  for (const st of SEED_TYPES) {
    const cost = st.id === "common" ? 3 : 8;
    const known = st.id === "common" || CROP_TYPES.includes(st.id) || state.discovered.includes(st.id);
    const detail = st.id === "common" ? "Seme generico: serve a piantare, non a sbloccare specie" : ("Seme · " + cost + " ❀" + (known ? "" : " · scoprilo prima in natura"));
    html += '<div class="inv-item"><span class="icon">🌱</span><span class="name">' + st.label + '<br><small>' + detail + '</small></span><span class="qty"></span><div class="inv-actions"><button type="button" class="inv-act" data-buy-seed="' + st.id + '"' + (known && state.petals >= cost ? "" : " disabled") + '>Compra</button></div></div>';
  }
  html += '<div class="inv-item"><span class="icon">🌱</span><span class="name">Alberello<br><small>10 ❀</small></span><span class="qty"></span><div class="inv-actions"><button type="button" class="inv-act" data-buy-sapling="1"' + (state.petals >= 10 ? "" : " disabled") + '>Compra</button></div></div>';
  html += '</div></div>';
  html += '<button type="button" id="closeInv" style="width:100%;margin-top:8px">Chiudi</button>';
  panel.innerHTML = html;
  panel.querySelectorAll("[data-eat-res]").forEach((b) => { b.addEventListener("click", () => { if (eatFood3D(b.dataset.eatRes)) renderInvPanel(); }); });
  const invSearch = panel.querySelector("[data-inv-search]");
  if (invSearch) {
    invSearch.addEventListener("input", () => {
      R.invQuery = invSearch.value.toLowerCase();
      panel.querySelectorAll("[data-res-name]").forEach((el) => { el.style.display = !R.invQuery || el.dataset.resName.includes(R.invQuery) ? "" : "none"; });
    });
    if (R.invQuery) panel.querySelectorAll("[data-res-name]").forEach((el) => { el.style.display = el.dataset.resName.includes(R.invQuery) ? "" : "none"; });
  }
  const invSortBtn = panel.querySelector("[data-inv-sort]");
  if (invSortBtn) invSortBtn.addEventListener("click", () => { R.invSort = R.invSort === "qty" ? "name" : "qty"; renderInvPanel(); });
  panel.querySelectorAll("[data-sell-res]").forEach((b) => { b.addEventListener("click", () => { if (sellItem3D(b.dataset.sellRes)) renderInvPanel(); }); });
  panel.querySelectorAll("[data-sell-ten]").forEach((b) => { b.addEventListener("click", () => { if (sellItems3D(b.dataset.sellTen, 10)) renderInvPanel(); }); });
  panel.querySelectorAll("[data-sell-all]").forEach((b) => { b.addEventListener("click", () => { if (sellItems3D(b.dataset.sellAll, state.resources[b.dataset.sellAll] || 0)) renderInvPanel(); }); });
  panel.querySelectorAll("[data-buy-seed]").forEach((b) => { b.addEventListener("click", () => { if (buySeed3D(b.dataset.buySeed)) renderInvPanel(); }); });
  panel.querySelectorAll("[data-buy-sapling]").forEach((b) => { b.addEventListener("click", () => { if (buySapling3D()) renderInvPanel(); }); });
  panel.querySelectorAll("[data-cook]").forEach((b) => { b.addEventListener("click", () => { if (cookRecipe3D(b.dataset.cook)) renderInvPanel(); }); });
  panel.querySelectorAll("[data-drop-res]").forEach((b) => {
    b.addEventListener("click", () => {
      const k = b.dataset.dropRes;
      if (k === "seeds") { if (state.seeds > 0) state.seeds--; }
      else if (k === "petals") { spendPetals(1); }
      else if ((state.resources[k] || 0) > 0) state.resources[k]--;
      markDirty(); saveGame(false); updateHud(); renderInvPanel();
    });
  });
  panel.querySelectorAll("[data-drop-deco]").forEach((b) => {
    b.addEventListener("click", () => {
      const id = b.dataset.dropDeco;
      if ((state.decoStock[id] || 0) > 0) {
        state.decoStock[id]--;
        showToast(DECO_DEFS[id].label + " buttata via.");
        markDirty(); saveGame(false); renderInvPanel(); renderHotbar();
      }
    });
  });
  panel.querySelectorAll("[data-place-deco]").forEach((b) => {
    b.addEventListener("click", () => enterPlacement(b.dataset.placeDeco));
  });
  panel.querySelectorAll("[data-place-block]").forEach((b) => {
    b.addEventListener("click", () => enterPlacement(b.dataset.placeBlock, "block"));
  });
  panel.querySelectorAll("[data-plant-sapling]").forEach((b) => {
    b.addEventListener("click", () => { if (!enterPlacement(null, "sapling")) showToast("Non hai alberelli: taglia un albero per ottenerne da 0 a 3."); });
  });
  panel.querySelectorAll("[data-drop-block]").forEach((b) => {
    b.addEventListener("click", () => {
      const bt = b.dataset.dropBlock;
      if ((state.blockStock[bt] || 0) > 0) {
        state.blockStock[bt]--;
        showToast(BLOCK_DEFS[bt].label + " buttato via.");
        markDirty(); saveGame(false); renderInvPanel(); renderHotbar();
      }
    });
  });
  panel.querySelectorAll("[data-transform]").forEach((b) => {
    b.addEventListener("click", () => {
      const bt = b.dataset.transform;
      const def = BLOCK_DEFS[bt];
      for (const [res, qty] of Object.entries(def.recipe)) state.resources[res] = (state.resources[res] || 0) - qty;
      if (def.recipe.petals) state.petals = state.resources.petals || 0;
      syncPetals();
      state.blockStock[bt] = (state.blockStock[bt] || 0) + def.yield;
      markDirty(); saveGame(false);
      showToast(def.icon + " Trasformati: +" + def.yield + " " + def.label + " (magazzino ×" + state.blockStock[bt] + ").");
      renderInvPanel(); renderHotbar();
    });
  });
  panel.querySelectorAll("[data-craft]:not(.disabled)").forEach((b) => {
    b.addEventListener("click", () => {
      const decoId = b.dataset.craft;
      const def = DECO_DEFS[decoId];
      if (!def || !def.recipe) return;
      for (const [res, qty] of Object.entries(def.recipe)) state.resources[res] = (state.resources[res] || 0) - qty;
      if (def.recipe.petals) state.petals = state.resources.petals || 0; // spesa dal wallet canonico
      syncPetals();
      state.decoStock[decoId] = (state.decoStock[decoId] || 0) + 1;
      markDirty(); saveGame(false);
      showToast("Craftata: " + def.label + "! Ora è nel magazzino (×" + state.decoStock[decoId] + ").");
      renderInvPanel(); renderHotbar();
    });
  });
  panel.querySelectorAll("[data-upgrade-tool]").forEach((b) => {
    b.addEventListener("click", () => { upgradeTool3D(b.dataset.upgradeTool); renderInvPanel(); renderHotbar(); });
  });
  panel.querySelectorAll("[data-craft-cos-inv]").forEach((b) => {
    b.addEventListener("click", () => { craftCosmetic3D(b.dataset.craftCosInv); renderInvPanel(); });
  });
  const close = $("closeInv");
  if (close) close.addEventListener("click", closeInvPanel);
}
function setSeason(season) {
  if (!SEASONS.includes(season)) return;
  state.season = season;
  markDirty(); saveGame(false); updateHud();
  if ($("stylePanel").classList.contains("open")) renderStylePanel();
}
function setWeather(weather) {
  if (!WEATHERS.includes(weather)) return;
  if (weather === "automatico") { state.weatherAuto = true; state.weather = "automatico"; }
  else { state.weatherAuto = false; state.weather = weather; state.weatherActual = weather; }
  state.weatherElapsed = 0;
  markDirty(); saveGame(false); updateHud();
  if ($("stylePanel").classList.contains("open")) renderStylePanel();
}
function setTimeOfDay(t) {
  state.timeOfDay = t;
  markDirty(); saveGame(false); updateHud();
  if ($("stylePanel").classList.contains("open")) renderStylePanel();
}
// ---------- Editor del personaggio (pannello Stile) ----------
function drawCharPreview() {
  const cv = document.getElementById("charPreview"); if (!cv) return;
  const g = cv.getContext("2d"); g.imageSmoothingEnabled = false; g.clearRect(0, 0, cv.width, cv.height);
  const c = state.cosmetics, S = 4, w = LHChar.W * S, h = LHChar.H * S;
  [["front", 0], ["back", 0], ["front", 1]].forEach((q, i) => g.drawImage(LHChar.build(c, q[0], q[1]), i * w, 0, w, h));
}
function renderStylePanel() {
  const panel = $("stylePanel");
  const c = state.cosmetics;
  const owned = ownedPetIds();
  const active = activePetIds();
  const chip = (sel, attr, val, label, disabled) =>
    '<button type="button" class="' + (sel ? "sel" : "") + '" data-' + attr + '="' + val + '"' + (disabled ? " disabled" : "") + ">" + label + "</button>";
  const swatch = (sel, attr, val, color, label) =>
    chip(sel, attr, val, '<span class="sw" style="background:' + color + '"></span>' + label);
  const swatchColor = (sel, attr, val, color) =>
    chip(sel, attr, val, '<span class="sw" style="background:' + color + '"></span>');
  function colorPicker(label, field, presets) {
    const cur = c[field] || "#ffffff";
    let h = '<div class="sec">' + label + '</div><div class="grid">';
    for (const col of presets) h += swatchColor(cur.toLowerCase() === col.toLowerCase(), "color-" + field, col, col);
    h += '<label style="display:flex;align-items:center;gap:8px;font-size:13px">Colore libero <input type="color" data-colorfield="' + field + '" value="' + cur + '"></label>';
    h += "</div>";
    return h;
  }
  let html = "<h2>✦ Stile — editor del personaggio</h2>";
  html += "<p>Ogni modifica si vede subito in <b>terza persona</b> (tasto V). I colori possono essere scelti dai colori rapidi oppure liberi con la ruota cromatica.</p>";
  html += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px"><button type="button" class="inv-act" data-sec-jump="Compagni attivi">🐾 Compagni</button><button type="button" class="inv-act" data-sec-jump="Forma">✦ Aspetto</button><button type="button" class="inv-act" data-sec-jump="Ambiente">🌍 Ambiente</button><button type="button" class="inv-act" data-sec-jump="Impostazioni">🎛️ Impostazioni</button><button type="button" class="inv-act" data-sec-jump="Salvataggi">⚙️ Salvataggi</button></div>';
  html += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px"><button type="button" class="inv-act" data-fullscreen="1">⛶ Schermo intero</button><button type="button" class="inv-act" data-help-open="1">❓ Aiuto</button><button type="button" class="inv-act" data-view-switch="2d">🕹️ Vista 2D</button></div>';
  // Compagni attivi
  html += '<div class="sec">Compagni attivi (' + active.length + "/" + Math.max(1, state.petSlots || 1) + ')</div><div class="grid">';
  for (const def of PET_DEFS) {
    const isOwned = owned.includes(def.id);
    const sub = isOwned ? def.ability.name + " · ♥" + (state.bonds[def.id] || 0) : "🔒 " + PET_UNLOCKS[def.id];
    html += chip(isOwned && active.includes(def.id), "pet", def.id,
      '<span class="sw" style="background:' + (isOwned ? def.coat : "#5a6a60") + '"></span>' + def.name + "<br><small>" + sub + "</small>", !isOwned);
  }
  html += "</div>";
  html += '<div class="sec">Abilità attive</div><p>' + active.map((id) => {
    const d = petDef(id);
    const cd = R.abilityCd[id] || 0;
    return "<b>" + d.name + "</b>: " + d.ability.desc + " (" + d.ability.cd + "s" + (cd > 0 ? ", ricarica " + Math.ceil(cd) + "s" : ", pronta") + ")";
  }).join("<br>") + "</p>";
  html += '<div class="sec">Accessorio dei pet</div><div class="grid">';
  for (const id of Object.keys(PET_ACCESSORIES)) html += chip((c.petAccessory || "none") === id, "pet-acc", id, PET_ACCESSORIES[id]);
  html += "</div>";
  if ((c.petAccessory || "none") === "scarf") {
    html += '<div class="sec">Colore sciarpa dei pet</div><div class="grid">';
    for (const id of Object.keys(PET_SCARVES)) {
      const col = PET_SCARF_COLORS[id];
      html += chip((c.petScarf || "none") === id, "pet-scarf", id, (col ? '<span class="sw" style="background:' + col + '"></span>' : "") + PET_SCARVES[id]);
    }
    html += "</div>";
  }
  // Forma
  html += '<div class="sec">Forma</div><div class="grid">';
  for (const id of Object.keys(FORMS)) html += chip(c.form === id, "form", id, FORMS[id].label + "<br><small>" + FORMS[id].desc + "</small>");
  html += "</div>";
  if (c.form !== "human") {
    html += '<div class="sec">Pelliccia</div><div class="grid">';
    for (const f of FUR_OPTIONS[c.form] || []) {
      html += swatch(c.fur === f.id, "fur", f.id, f.main, f.label);
    }
    html += "</div>";
  } else {
    // Anteprima live fronte/retro + ripristino del personaggio di riferimento
    html += '<div class="sec">Anteprima (fronte · retro · passo)</div><canvas id="charPreview" width="' + (LHChar.W * 3 * 4) + '" height="' + (LHChar.H * 4) + '" style="width:100%;max-width:432px;image-rendering:pixelated;background:rgba(0,0,0,.18);border-radius:10px"></canvas>';
    html += '<div class="grid"><button type="button" class="inv-act" data-char-reset="1">↺ Personaggio di riferimento</button></div>';
    // Pelle
    html += '<div class="sec">Tonolità della pelle</div><div class="grid">';
    for (const t of SKINS) html += swatch(c.skin === t.id, "skin", t.id, t.color, t.label);
    html += "</div>";
    // Capelli: stile + colore
    html += '<div class="sec">Stile dei capelli</div><div class="grid">';
    for (const id of Object.keys(HAIR_STYLES)) html += chip(c.hairStyle === id, "hairstyle", id, HAIR_STYLES[id]);
    html += "</div>";
    html += colorPicker("Colore dei capelli", "hairColor", HAIR_PRESETS);
    // Volto e trucco
    html += '<div class="sec">Occhi</div><div class="grid">';
    for (const id of Object.keys(EYE_STYLES)) html += chip(c.eyeStyle === id, "eyes", id, EYE_STYLES[id]);
    html += "</div>";
    html += colorPicker("Colore degli occhi", "eyeColor", EYE_PRESETS);
    html += '<div class="sec">Ombretto</div><div class="grid">';
    for (const id of Object.keys(EYESHADOWS)) {
      html += id === "none" ? chip(c.eyeshadow === id, "shadow", id, "Nessuno")
        : swatch(c.eyeshadow === id, "shadow", id, EYESHADOWS[id], id === "blue" ? "Blu" : (id === "pink" ? "Rosa" : (id === "gold" ? "Oro" : "Fumo")));
    }
    html += "</div>";
    html += '<div class="sec">Blush (guance)</div><div class="grid">';
    for (const id of Object.keys(BLUSHES)) {
      html += id === "none" ? chip(c.blush === id, "blush", id, "Nessuno")
        : swatch(c.blush === id, "blush", id, BLUSHES[id], id === "pink" ? "Rosa" : (id === "peach" ? "Pesca" : "Rosa intenso"));
    }
    html += "</div>";
    html += '<div class="sec">Rossetto</div><div class="grid">';
    for (const id of Object.keys(LIPSTICKS)) {
      html += id === "none" ? chip(c.lipstick === id, "lip", id, "Naturale")
        : swatch(c.lipstick === id, "lip", id, LIPSTICKS[id], id === "red" ? "Rosso" : (id === "pink" ? "Rosa" : (id === "nude" ? "Nude" : "Bacca")));
    }
    html += "</div>";
    html += '<div class="sec">Lentiggini</div><div class="grid">';
    html += chip(c.freckles !== "yes", "freckles", "none", "Senza");
    html += chip(c.freckles === "yes", "freckles", "yes", "Con lentiggini");
    html += "</div>";
    html += '<div class="sec">Occhiali</div><div class="grid">';
    for (const id of Object.keys(GLASSES_STYLES)) html += chip(c.glasses === id, "glasses", id, GLASSES_STYLES[id]);
    html += "</div>";
    html += '<div class="sec">Orecchini</div><div class="grid">';
    for (const id of Object.keys(EARRING_STYLES)) html += chip(c.earrings === id, "earrings", id, EARRING_STYLES[id]);
    html += "</div>";
    // Nuovi dettagli del viso
    html += '<div class="sec">Naso</div><div class="grid">';
    for (const id of Object.keys(NOSE_STYLES)) html += chip(c.nose === id, "nose", id, NOSE_STYLES[id]);
    html += "</div>";
    html += '<div class="sec">Bocca</div><div class="grid">';
    for (const id of Object.keys(MOUTH_STYLES)) {
      const mlabel = id === "none" ? "Naturale" : (id === "smile" ? "Sorriso" : (id === "open" ? "Aperta" : (id === "pout" ? "Bucata" : "Rossetto")));
      html += id === "none" ? chip(c.mouth === id, "mouth", id, "Naturale")
        : swatch(c.mouth === id, "mouth", id, MOUTH_COLOR_PRESETS[0], mlabel);
    }
    html += "</div>";
    html += colorPicker("Colore della bocca / rossetto", "mouthColor", MOUTH_COLOR_PRESETS);
    html += '<div class="sec">Sopracciglia</div><div class="grid">';
    for (const id of Object.keys(EYEBROW_STYLES)) html += chip(c.eyebrows === id, "eyebrows", id, EYEBROW_STYLES[id]);
    html += "</div>";
    html += '<div class="sec">Orecchie</div><div class="grid">';
    for (const id of Object.keys(EAR_STYLES)) html += chip(c.ears === id, "ears", id, EAR_STYLES[id]);
    html += "</div>";
    // Accessori e dettagli corpo
    html += '<div class="sec">Collana</div><div class="grid">';
    for (const id of Object.keys(NECKLACE_STYLES)) {
      const nlabel = id === "none" ? "Nessuna" : (id === "chain" ? "Catena" : (id === "pearl" ? "Perle" : "Fiore"));
      html += id === "none" ? chip(c.necklaces === id, "necklaces", id, "Nessuna")
        : swatch(c.necklaces === id, "necklaces", id, NECKLACE_COLOR_PRESETS[0], nlabel);
    }
    html += "</div>";
    html += colorPicker("Colore della collana", "necklaceColor", NECKLACE_COLOR_PRESETS);
    html += '<div class="sec">Cuffie</div><div class="grid">';
    for (const id of Object.keys(HEADPHONE_STYLES)) html += chip(c.headphones === id, "headphones", id, HEADPHONE_STYLES[id]);
    html += "</div>";
    html += colorPicker("Colore delle cuffie", "headphoneColor", ACCESSORY_COLOR_PRESETS);
    html += '<div class="sec">Luci LED cuffie</div><div class="grid">';
    html += chip(c.headphoneLed === true, "led", "on", "Accese");
    html += chip(c.headphoneLed !== true, "led", "off", "Spente");
    html += "</div>";
    html += '<div class="sec">Maschera</div><div class="grid">';
    for (const id of Object.keys(MASK_STYLES)) {
      const mlabel2 = id === "none" ? "Nessuna" : (id === "surgical" ? "Chirurgica" : (id === "carnival" ? "Carnevale" : "Floreale"));
      html += id === "none" ? chip(c.mask === id, "mask", id, "Nessuna")
        : swatch(c.mask === id, "mask", id, id === "surgical" ? "#f2f2f2" : (id === "carnival" ? "#8a3a4a" : "#91b884"), mlabel2);
    }
    html += "</div>";
    html += colorPicker("Colore della maschera", "maskColor", ["#f2f2f2", "#e87a9a", "#91b884"]);
    html += '<div class="sec">Mantello</div><div class="grid">';
    for (const id of Object.keys(CAPE_STYLES)) {
      const clabel = id === "none" ? "Nessuno" : (id === "short" ? "Corto" : (id === "long" ? "Lungo" : "Fata"));
      html += id === "none" ? chip(c.cape === id, "cape", id, "Nessuno")
        : swatch(c.cape === id, "cape", id, CAPE_COLOR_PRESETS[0], clabel);
    }
    html += "</div>";
    html += colorPicker("Colore del mantello", "capeColor", CAPE_COLOR_PRESETS);
    html += '<div class="sec">Ali</div><div class="grid">';
    for (const id of Object.keys(WINGS_STYLES)) {
      const wlabel = id === "none" ? "Nessuna" : (id === "fairy" ? "Fata" : (id === "bat" ? "Pipistrello" : "Angelo"));
      html += id === "none" ? chip(c.wings === id, "wings", id, "Nessuna")
        : swatch(c.wings === id, "wings", id, WING_COLOR_PRESETS[0], wlabel);
    }
    html += "</div>";
    html += colorPicker("Colore delle ali", "wingColor", WING_COLOR_PRESETS);
    // Vestiti
    html += '<div class="sec">Stile del vestito</div><div class="grid">';
    for (const id of Object.keys(OUTFIT_STYLES)) html += chip(c.outfitStyle === id, "outfitstyle", id, OUTFIT_STYLES[id]);
    html += "</div>";
    if (c.outfitStyle !== "dress") {
      html += '<div class="sec">Parte sotto</div><div class="grid">';
      for (const id of Object.keys(BOTTOM_TYPES)) html += chip(c.bottomType === id, "bottomtype", id, BOTTOM_TYPES[id]);
      html += "</div>";
    }
    html += colorPicker("Colore della parte sopra", "topColor", CLOTH_PRESETS);
    html += colorPicker(c.outfitStyle === "dress" ? "Colore della gonna" : "Colore della parte sotto", "bottomColor", CLOTH_PRESETS);
    html += colorPicker("Colore delle scarpe", "shoesColor", SHOE_PRESETS);
  }
  // Cappello e accessorio (per tutte le forme)
  html += '<div class="sec">Cappello</div><div class="grid">';
  for (const id of Object.keys(HATS)) html += chip(c.hat === id, "hat", id, HATS[id]);
  html += "</div>";
  if (c.form === "human" && ["cap", "sun", "beret", "witch", "ears", "bow"].includes(c.hat)) {
    html += colorPicker("Colore del cappello", "hatColor", HAT_PRESETS);
    html += '<div class="grid">' + chip(!c.hatColor, "hatreset", "1", "Colore originale") + "</div>";
  }
  html += '<div class="sec">Accessorio</div><div class="grid">';
  for (const id of Object.keys(ACCESSORIES)) html += chip(c.accessory === id, "acc", id, ACCESSORIES[id]);
  html += "</div>";
  if (c.accessory === "backpack" || c.accessory === "scarf") {
    html += colorPicker(c.accessory === "backpack" ? "Colore dello zaino" : "Colore della sciarpa", "accessoryColor", CLOTH_PRESETS);
  }
  // Ambiente
  html += '<div class="sec">Ambiente</div><div class="grid">';
  for (const s of SEASONS) html += chip(state.season === s, "season", s, SEASON_LABELS[s]);
  html += '</div><div class="grid">';
  for (const w of WEATHERS) html += chip((state.weatherAuto ? "automatico" : state.weather) === w, "weather", w, WEATHER_LABELS[w]);
  html += '</div><div class="grid">';
  const moments = [["Notte", 0.08], ["Alba", 0.28], ["Giorno", 0.5], ["Tramonto", 0.78]];
  for (const m of moments) html += chip(periodName() === m[0], "moment", String(m[1]), m[0]);
  html += "</div>";
  // Missioni di sblocco mondi (catene sequenziali)
  html += '<div class="sec">✦ Missioni — sblocco mondi</div>';
  const questLine = (chain, title) => {
    const done = chain === "farm" ? state.quests.farmDone : (chain === "lagoon" ? state.quests.lagoonDone : state.quests.groveDone);
    if (done) return "<p>✅ <b>" + title + "</b>: completata e mondo sbloccato.</p>";
    const q = currentQuest(chain);
    return "<p>✦ <b>" + title + "</b>: " + (q ? q.label + " (" + q.cur + "/" + q.target + ")" : "—") + "</p>";
  };
  html += questLine("grove", "Boschetto");
  html += state.quests.groveDone ? questLine("lagoon", "Laguna") : "<p>🔒 <b>Laguna</b>: completa prima la missione del Boschetto.</p>";
  html += state.unlockedFarm ? questLine("farm", "Fattoria 🐄") : "<p>🔒 <b>Fattoria</b>: completa la missione del Boschetto — il portale è a sud-ovest del Rifugio.</p>";
  html += '<p style="font-size:13px;color:#d8e8d2">Nel Boschetto, il portale a sud-est (40,30) porta alla Laguna. Le rocce respawnano a caso su caselle libere (massimo per zona), le strade restano sempre raggiungibili.</p>';
  // Impostazioni di gioco (§5/§7): sensibilità, asse Y, FOV, volumi separati, qualità, scala testo
  html += '<div class="sec">🎛️ Impostazioni</div>';
  html += '<p style="font-size:13px;color:#d8e8d2">Sensibilità ' + (state.sens || 1).toFixed(1) + '× · Campo visivo ' + (state.fov || 68) + '° · Testo ' + Math.round((state.textScale || 1) * 100) + '%</p>';
  html += '<div class="grid">' +
    '<label style="font-size:12px">Sensibilità mouse<input type="range" min="0.4" max="2" step="0.1" value="' + (state.sens || 1) + '" data-set-sens="1" style="width:100%"></label>' +
    '<label style="font-size:12px">Campo visivo (FOV)<input type="range" min="50" max="90" step="1" value="' + (state.fov || 68) + '" data-set-fov="1" style="width:100%"></label>' +
    '<label style="font-size:12px">Scala testo<input type="range" min="0.85" max="1.3" step="0.05" value="' + (state.textScale || 1) + '" data-set-textscale="1" style="width:100%"></label>' +
    '<label style="font-size:12px">Musica ' + (state.music || 0) + '%<input type="range" min="0" max="100" step="5" value="' + (state.music || 0) + '" data-set-music="1" style="width:100%"></label>' +
    '<label style="font-size:12px">Effetti ' + (state.effects || 0) + '%<input type="range" min="0" max="100" step="5" value="' + (state.effects || 0) + '" data-set-effects="1" style="width:100%"></label>' +
    '</div>';
  html += '<div class="sec">Qualità grafica</div><div class="grid">';
  for (const q of [["alta", "Alta"], ["media", "Media"], ["bassa", "Bassa (30fps)"]]) html += chip(state.gfx === q[0], "gfx", q[0], q[1]);
  html += '</div><div class="sec">Opzioni</div><div class="grid">';
  html += chip(!!state.invertY, "toggle-inverty", "invertY", "↕️ Inverti asse Y");
  html += chip(!!state.reducedMotion, "toggle-rm", "reducedMotion", "🐢 Ridotta animazione");
  html += chip(state.vibration !== false, "toggle-vib", "vibration", "📳 Vibrazione");
  html += '</div><div class="sec">Compagni: comportamento</div><div class="grid">';
  html += chip(state.petMode === "follow", "petmode", "follow", "🐾 Seguimi");
  html += chip(state.petMode === "stay", "petmode", "stay", "🪑 Resta");
  html += chip(state.petMode === "search", "petmode", "search", "🔍 Cerca fiori");
  html += '</div><p style="font-size:12px;color:#b9cfc0">F3 = overlay debug · Ctrl+Z / Ctrl+Shift+Z = annulla/ripeti costruzione</p>';
  // Impostazioni: sezione Salvataggi (3 slot) + reset a zero
  html += '<div class="sec">⚙️ Impostazioni — Salvataggi</div>';
  html += '<p style="font-size:13px;color:#d8e8d2">Tre salvataggi indipendenti: caricane uno, iniziane uno nuovo o eliminane uno vecchio. Lo slot attivo è lo stesso usato dalla versione 2D.</p>';
  for (const s of listSlots()) {
    const when = s.savedAt ? new Date(s.savedAt).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
    html += '<div class="inv-item" style="margin-bottom:6px;align-items:flex-start;text-align:left">' +
      '<span class="name" style="font-size:13px"><b>Salvataggio ' + s.n + '</b>' + (s.active ? ' <span style="color:#f2dfa2">● attivo</span>' : "") + '</span>' +
      (s.exists
        ? '<span style="font-size:13px;color:#d8e8d2">Salvato: ' + when + ' · ❀ ' + s.petals + ' petali · raccolti ' + s.harvested + ' · decorazioni ' + s.placed + ({ haven: ' · 📍 Rifugio', grove: ' · 📍 Boschetto', lagoon: ' · 📍 Laguna', farm: ' · 📍 Fattoria' }[s.area] || "") + '</span>'
        : '<span style="font-size:13px;color:#d8e8d2">Vuoto</span>') +
      '<div class="inv-actions">' +
      (s.exists && !s.active ? '<button type="button" class="inv-act" data-slot-load="' + s.n + '">Carica</button>' : "") +
      '<button type="button" class="inv-act" data-slot-new="' + s.n + '">' + (s.exists ? "Nuovo (sovrascrive)" : "Nuovo") + '</button>' +
      (s.exists ? '<button type="button" class="inv-act" data-slot-del="' + s.n + '">Elimina</button>' : "") +
      '</div></div>';
  }
  html += '<div style="display:flex;gap:6px;margin-top:6px"><button type="button" data-export-save="1" style="flex:1">⬇️ Esporta salvataggio (JSON)</button><button type="button" data-import-save="1" style="flex:1">⬆️ Importa salvataggio</button></div>';
  html += '<input type="file" data-import-file="1" accept="application/json,.json" style="display:none">';
  html += '<button type="button" data-reset-save="1" style="width:100%;margin-top:4px;background:#8a3b3b">🔄 Azzera salvataggio corrente (slot ' + activeSlot + ')</button>';
  html += '<button type="button" id="closeStyle" style="width:100%;margin-top:6px">Chiudi</button>';
  panel.innerHTML = html;
  panel.querySelectorAll("[data-sec-jump]").forEach((b) => b.addEventListener("click", () => {
    const key = b.dataset.secJump;
    const secs = panel.querySelectorAll(".sec");
    for (const s of secs) { if (s.textContent.includes(key)) { s.scrollIntoView({ behavior: "smooth", block: "start" }); break; } }
  }));
  panel.querySelectorAll("[data-fullscreen]").forEach((b) => b.addEventListener("click", () => {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => { /* */ });
    } catch (e) { /* */ }
  }));
  panel.querySelectorAll("[data-help-open]").forEach((b) => b.addEventListener("click", () => { closeStylePanel(); toggleHelp(); }));
  panel.querySelectorAll("[data-view-switch]").forEach((b) => b.addEventListener("click", () => { if (window.__LH_SET_VIEW) window.__LH_SET_VIEW(b.dataset.viewSwitch); }));
  // --- binding ---
  panel.querySelectorAll("[data-pet]").forEach((b) => b.addEventListener("click", () => {
    const id = b.dataset.pet;
    const cur = activePetIds().slice();
    const idx = cur.indexOf(id);
    if (idx >= 0) {
      if (cur.length <= 1) { showToast("Almeno un compagno deve seguirti."); return; }
      cur.splice(idx, 1);
    } else {
      if (cur.length >= Math.max(1, state.petSlots || 1)) { showToast("Massimo " + Math.max(1, state.petSlots || 1) + " compagni attivi: disattivane uno prima (o completa le quest slot nel Libro quest 📖)."); return; }
      cur.push(id);
    }
    state.activePets = cur;
    resetFollowers(R.pos);
    markDirty(); saveGame(false); updateHud();
    renderStylePanel();
  }));
  const bindField = (attr, fieldName, after) => {
    panel.querySelectorAll("[data-" + attr + "]").forEach((b) => b.addEventListener("click", () => {
      state.cosmetics[fieldName] = b.dataset[attr.replace(/-(\w)/g, (m0, ch) => ch.toUpperCase())] || b.dataset[attr];
      if (after) after(state.cosmetics[fieldName]);
      markDirty(); saveGame(false); updateHud();
      renderStylePanel();
    }));
  };
  bindField("form", "form", (id) => {
    if (id !== "human") state.cosmetics.fur = furFor(id, state.cosmetics.fur).id;
    vibrate(12);
    showToast(id === "human" ? "Forma umana riassunta." : "Ti sei trasformato in " + FORMS[id].label.toLowerCase() + "!");
  });
  bindField("fur", "fur"); bindField("skin", "skin"); bindField("hairstyle", "hairStyle");
  bindField("eyes", "eyeStyle"); bindField("shadow", "eyeshadow"); bindField("blush", "blush");
  bindField("lip", "lipstick"); bindField("freckles", "freckles"); bindField("glasses", "glasses");
  bindField("earrings", "earrings"); bindField("outfitstyle", "outfitStyle"); bindField("bottomtype", "bottomType");
  bindField("hat", "hat"); bindField("acc", "accessory"); bindField("pet-acc", "petAccessory");
  bindField("pet-scarf", "petScarf");
  bindField("nose", "nose"); bindField("mouth", "mouth"); bindField("eyebrows", "eyebrows");
  bindField("ears", "ears"); bindField("necklaces", "necklaces"); bindField("headphones", "headphones");
  bindField("mask", "mask"); bindField("cape", "cape");
  bindField("wings", "wings");
  panel.querySelectorAll("[data-led]").forEach((b) => b.addEventListener("click", () => {
    state.cosmetics.headphoneLed = b.dataset.led === "on";
    markDirty(); saveGame(false); updateHud(); renderStylePanel();
  }));
  panel.querySelectorAll("[data-hatreset]").forEach((b) => b.addEventListener("click", () => {
    state.cosmetics.hatColor = ""; markDirty(); saveGame(false); updateHud(); renderStylePanel();
  }));
  panel.querySelectorAll("[data-char-reset]").forEach((b) => b.addEventListener("click", () => {
    Object.assign(state.cosmetics, LHChar.DEFAULTS); vibrate(12); showToast("Personaggio di riferimento ripristinato.");
    markDirty(); saveGame(false); updateHud(); renderStylePanel();
  }));
  drawCharPreview();
  // colori rapidi + ruota cromatica
  ["topColor", "bottomColor", "shoesColor", "hairColor", "eyeColor", "hatColor", "accessoryColor", "mouthColor", "necklaceColor", "headphoneColor", "maskColor", "capeColor", "wingColor"].forEach((fieldName) => {
    const dsKey = "color" + fieldName[0].toUpperCase() + fieldName.slice(1).toLowerCase();
    panel.querySelectorAll("[data-color-" + fieldName.toLowerCase() + "]").forEach((b) => {
      b.addEventListener("click", () => {
        state.cosmetics[fieldName] = b.dataset[dsKey];
        markDirty(); saveGame(false); updateHud();
        renderStylePanel();
      });
    });
  });
  panel.querySelectorAll("[data-colorfield]").forEach((inp) => {
    inp.addEventListener("input", () => {
      state.cosmetics[inp.dataset.colorfield] = inp.value;
      markDirty(); drawCharPreview();
    });
    inp.addEventListener("change", () => {
      saveGame(false); updateHud();
      renderStylePanel();
    });
  });
  panel.querySelectorAll("[data-season]").forEach((b) => b.addEventListener("click", () => setSeason(b.dataset.season)));
  panel.querySelectorAll("[data-weather]").forEach((b) => b.addEventListener("click", () => setWeather(b.dataset.weather)));
  panel.querySelectorAll("[data-moment]").forEach((b) => b.addEventListener("click", () => setTimeOfDay(parseFloat(b.dataset.moment))));
  // Impostazioni: slider (sens/FOV/testo/volumi), qualità, toggle, modalità pet
  const bindRange = (attr, apply) => panel.querySelectorAll("[data-set-" + attr + "]").forEach((inp) => inp.addEventListener("input", () => { apply(parseFloat(inp.value)); markDirty(); }));
  bindRange("sens", (v) => { state.sens = clamp(v, 0.4, 2); });
  bindRange("fov", (v) => { state.fov = clamp(Math.round(v), 50, 90); resize(); });
  bindRange("textscale", (v) => { state.textScale = clamp(v, 0.85, 1.3); applyTextScale(); });
  bindRange("music", (v) => { state.music = clamp(Math.round(v), 0, 100); ensureAudio3D(); syncAudioGains(); });
  bindRange("effects", (v) => { state.effects = clamp(Math.round(v), 0, 100); ensureAudio3D(); syncAudioGains(); });
  panel.querySelectorAll("[data-set-sens],[data-set-fov],[data-set-textscale],[data-set-music],[data-set-effects]").forEach((inp) => inp.addEventListener("change", () => { saveGame(false); renderStylePanel(); }));
  panel.querySelectorAll("[data-gfx]").forEach((b) => b.addEventListener("click", () => { state.gfx = b.dataset.gfx; markDirty(); saveGame(false); showToast("Qualità grafica: " + b.dataset.gfx + "."); renderStylePanel(); }));
  panel.querySelectorAll("[data-toggle-inverty]").forEach((b) => b.addEventListener("click", () => { state.invertY = !state.invertY; markDirty(); saveGame(false); renderStylePanel(); }));
  panel.querySelectorAll("[data-toggle-rm]").forEach((b) => b.addEventListener("click", () => { state.reducedMotion = !state.reducedMotion; markDirty(); saveGame(false); renderStylePanel(); }));
  panel.querySelectorAll("[data-toggle-vib]").forEach((b) => b.addEventListener("click", () => { state.vibration = !state.vibration; markDirty(); saveGame(false); renderStylePanel(); }));
  panel.querySelectorAll("[data-petmode]").forEach((b) => b.addEventListener("click", () => { state.petMode = b.dataset.petmode; markDirty(); saveGame(false); showToast("Compagni: " + b.textContent.trim() + "."); renderStylePanel(); }));
  // Salvataggi: carica / nuovo / elimina + reset a zero (con conferma)
  panel.querySelectorAll("[data-slot-load]").forEach((b) => b.addEventListener("click", () => switchSlot(parseInt(b.dataset.slotLoad, 10), false)));
  panel.querySelectorAll("[data-slot-new]").forEach((b) => b.addEventListener("click", async () => {
    const n = parseInt(b.dataset.slotNew, 10);
    const s = listSlots().find((x) => x.n === n);
    if (s && s.exists && !(await confirmCustom("Creare un nuovo salvataggio nello slot " + n + "? Quello attuale verrà sovrascritto."))) return;
    switchSlot(n, true);
  }));
  panel.querySelectorAll("[data-slot-del]").forEach((b) => b.addEventListener("click", async () => {
    const n = parseInt(b.dataset.slotDel, 10);
    if (await confirmCustom("Eliminare definitivamente il salvataggio " + n + "?")) deleteSlot(n);
  }));
  panel.querySelectorAll("[data-reset-save]").forEach((b) => b.addEventListener("click", async () => {
    if (await confirmCustom("Azzerare il salvataggio corrente (slot " + activeSlot + ") e ricominciare da zero?")) resetCurrentSave();
  }));
  const importInput = panel.querySelector("[data-import-file]");
  panel.querySelectorAll("[data-export-save]").forEach((b) => b.addEventListener("click", () => {
    try {
      const blob = new Blob([serializeSave3D()], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "little-haven-save.json";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast("Copia del salvataggio scaricata.");
    } catch (e) { showToast("Esportazione non riuscita su questo dispositivo."); }
  }));
  panel.querySelectorAll("[data-import-save]").forEach((b) => b.addEventListener("click", () => { if (importInput) importInput.click(); }));
  if (importInput) importInput.addEventListener("change", () => {
    const file = importInput.files && importInput.files[0];
    importInput.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast("File troppo grande: il limite è 5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const clean = parseImportSave3D(String(reader.result || ""));
      if (!clean) { showToast("File non valido: impossibile importare il salvataggio."); return; }
      const area = clean.area || "haven";
      const petals = clean.petals != null ? clean.petals : (clean.resources && clean.resources.petals) || 0;
      const plants = Array.isArray(clean.plants) ? clean.plants.length : 0;
      if (await confirmCustom("Anteprima importazione: area " + area + ", " + petals + " petali, " + plants + " piante. Sovrascrivere il salvataggio nello slot " + activeSlot + "?")) applyImportSave3D(clean);
    };
    reader.onerror = () => showToast("Impossibile leggere il file selezionato.");
    reader.readAsText(file);
  });
  const close = $("closeStyle");
  if (close) close.addEventListener("click", closeStylePanel);
}
function openStylePanel() {
  if (document.pointerLockElement) document.exitPointerLock();
  renderStylePanel();
  $("stylePanel").classList.add("open");
  const cs = $("closeStyle"); if (cs) cs.focus({ preventScroll: true });
}
function closeStylePanel() {
  $("stylePanel").classList.remove("open");
}
function toggleStylePanel() {
  if ($("stylePanel").classList.contains("open")) closeStylePanel();
  else openStylePanel();
}

// ---------- Input ----------
function isTypingTarget(e) {
  const t = e.target;
  return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT");
}
window.addEventListener("keydown", (e) => {
  if (isTypingTarget(e)) return;
  R.keys[e.code] = true;
  const panelOpen = $("stylePanel").classList.contains("open") || $("invPanel").classList.contains("open") || ($("questPanel") && $("questPanel").classList.contains("open"));
  const helpOpen = $("helpOverlay").classList.contains("open");
  if (helpOpen) { if (e.code === "Escape") toggleHelp(); return; }
  if (e.code === "Tab") { // focus trap nei pannelli/modale aperti
    const trapRoot = $("confirmOverlay").classList.contains("open") ? $("confirmOverlay")
      : ($("stylePanel").classList.contains("open") ? $("stylePanel")
      : ($("invPanel").classList.contains("open") ? $("invPanel")
      : ($("questPanel").classList.contains("open") ? $("questPanel") : null)));
    if (trapRoot) {
      const f = [...trapRoot.querySelectorAll("button,input,select,[tabindex]")].filter((el) => !el.disabled && el.offsetParent !== null);
      if (f.length) {
        e.preventDefault();
        const idx = f.indexOf(document.activeElement);
        const back = e.shiftKey;
        let nxt;
        if (idx < 0) nxt = back ? f[f.length - 1] : f[0];
        else nxt = f[(idx + (back ? -1 : 1) + f.length) % f.length];
        nxt.focus();
      }
      return;
    }
  }
  if (e.repeat) return; // azioni discrete (E/Q/R/F/I/T, slot, F3): niente ripetizioni da tasto tenuto premuto (R.keys per il movimento è già aggiornato sopra)
  if (e.code === "F3") { e.preventDefault(); R.debugShow = !R.debugShow; $("debugOverlay").classList.toggle("show", !!R.debugShow); if (R.debugShow) updateDebugOverlay(); return; }
  if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ") { e.preventDefault(); if (e.shiftKey) redoBuild(); else undoBuild(); return; }
  // Esc: annulla piazzamento → esci da costruzione → chiudi pannelli
  if (e.code === "Escape") {
    if ($("confirmOverlay").classList.contains("open")) { closeConfirm(false); return; }
    if (R.placeMode) { cancelPlacement(); return; }
    if (R.buildMode) { toggleBuildMode(false); return; }
    closeStylePanel(); closeInvPanel(); closeQuestPanel();
    return;
  }
  // Durante il piazzamento: E piazza, R ruota
  if (R.placeMode) {
    if (e.code === "KeyE") { updatePlaceTarget(); tryPlaceAt(R.placeCell); }
    else if (e.code === "KeyR") { R.decoRot = (R.decoRot + 1) % 4; updatePlaceTarget(); }
    return;
  }
  // Slot hotbar 1-7: anche in costruzione la hotbar resta in basso e seleziona gli strumenti reali
  if (/^Digit[1-7]$/.test(e.code)) {
    const n = parseInt(e.code.slice(5), 10) - 1;
    selectHotbar(n);
    return;
  }
  if (/^Digit[089]$/.test(e.code)) return; // hotbar a 7 slot: 0/8/9 non selezionano nulla (niente mapping morto verso slot 9)
  if (e.code === "KeyI") { if (R.buildMode) toggleBuildMode(false); toggleInvPanel(); return; }
  if (e.code === "KeyE") {
    if (!panelOpen) {
      if (e.shiftKey && R.target && R.target.kind === "deco") {
        const d = state.decorations.find((x) => x.uid === R.target.id);
        if (d) { pushBuildUndo(); retrieveDeco(d); }
      } else if (e.shiftKey && R.target && R.target.kind === "tilled") {
        waterTilledSoil(R.target.cell);
      } else doInteract();
    }
    return;
  }
  if (e.code === "KeyF") { if (!panelOpen) useAbility(); return; }
  if (e.code === "KeyT") { if (!panelOpen) feedTargetedAnimal(); return; }
  if (e.code === "KeyQ") { cycleSeed(); return; }
  if (e.code === "KeyR") {
    R.decoRot = (R.decoRot + 1) % 4;
    showToast("Rotazione: " + (R.decoRot * 90) + "°");
    return;
  }
  if (e.code === "KeyV") {
    R.view = R.view === "fp" ? "tp" : "fp";
    refreshBar();
    showToast(R.view === "fp" ? "Vista in prima persona." : "Vista in terza persona.");
    return;
  }
  // C ora apre stile solo da armadio (gestito in doInteract)
  if (e.code === "KeyC") { if (!panelOpen) showToast("Usa il pulsante ⚙️ in alto a destra per stile, impostazioni e salvataggi."); return; }
  if (e.code === "KeyH") { toggleHelp(); return; }
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
});
window.addEventListener("keyup", (e) => { R.keys[e.code] = false; });
window.addEventListener("blur", () => { R.keys = {}; });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    R.keys = {}; syncPlayerCell(); saveGame(true);
    if (Audio3D.ctx && Audio3D.ctx.state === "running") Audio3D.ctx.suspend().catch(() => {});
  } else if (R.started && Audio3D.ctx && Audio3D.ctx.state === "suspended") {
    Audio3D.ctx.resume().catch(() => {});
  }
});
// Ripristino da bfcache (pageshow persistito): il reload previsto non e avvenuto, riabilita i salvataggi.
window.addEventListener("pageshow", (e) => { if (e.persisted) suppressSaveUntilReload = false; });
let dragging = false, lastMX = 0, lastMY = 0, downInfo = null;
canvas.addEventListener("mousedown", (e) => {
  if (e.button !== 0) return; // only left click
  dragging = true; lastMX = e.clientX; lastMY = e.clientY;
  downInfo = { x: e.clientX, y: e.clientY, t: performance.now() };
  setMouseFromClient(e.clientX, e.clientY);
  if (R.placeMode && document.pointerLockElement === canvas) { tryPlaceAt(R.placeCell); return; }
  if (document.pointerLockElement === canvas) {
    // Mouse bloccato: il pallino centrale è il puntatore — il clic interagisce con ciò che sta sotto il pallino.
    if (!$("helpOverlay").classList.contains("open") && !$("stylePanel").classList.contains("open") && !$("invPanel").classList.contains("open") && !($("questPanel") && $("questPanel").classList.contains("open"))) {
      updateTarget();
      doInteract();
    }
    return;
  }
  if (!document.pointerLockElement && !R.placeMode && e.clientX > 0 && !$("helpOverlay").classList.contains("open") && !$("stylePanel").classList.contains("open")) {
    try {
      const pr = canvas.requestPointerLock && canvas.requestPointerLock();
      if (pr && pr.catch) pr.catch(() => { /* trascinamento */ });
    } catch (err) { /* trascinamento */ }
  }
});
window.addEventListener("mouseup", (e) => {
  dragging = false;
  if (e.button !== 0) { downInfo = null; return; }
  if (R.placeMode && downInfo && !document.pointerLockElement) {
    const moved = Math.hypot(e.clientX - downInfo.x, e.clientY - downInfo.y);
    if (moved < 6 && performance.now() - downInfo.t < 500) {
      const rp = setMouseFromClient(e.clientX, e.clientY);
      tryPlaceAt(screenRayCell(rp.x, rp.y) || R.placeCell);
    }
  }
  downInfo = null;
});
document.addEventListener("pointerlockchange", () => {
  document.body.classList.toggle("lh-locked", document.pointerLockElement === canvas);
});
window.addEventListener("mousemove", (e) => {
  setMouseFromClient(e.clientX, e.clientY);
  const sensK = (state.sens || 1) * 0.0024, invK = state.invertY ? -1 : 1;
  if (document.pointerLockElement === canvas) {
    R.yaw -= e.movementX * sensK;
    R.pitch = clamp(R.pitch + invK * -e.movementY * sensK, -1.25, 1.25);
  } else if (dragging) {
    const dx = e.clientX - lastMX, dy = e.clientY - lastMY;
    lastMX = e.clientX; lastMY = e.clientY;
    R.yaw -= dx * sensK * 2.1;
    R.pitch = clamp(R.pitch + invK * -dy * sensK * 2.1, -1.25, 1.25);
  }
});
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  if (R.view === "tp") R.tpDist = clamp(R.tpDist + Math.sign(e.deltaY) * 0.8, 3.5, 14);
}, { passive: false });
// Touch: joystick sinistro + sguardo a destra
let lookTouch = { id: -1, x: 0, y: 0 };
canvas.addEventListener("touchstart", (e) => {
  document.body.classList.add("touch-ui");
  for (const t of e.changedTouches) {
    if (t.clientX < window.innerWidth * 0.45 && R.joy.id === -1) {
      R.joy.id = t.identifier; R.joy.active = true;
      R.joy.x = 0; R.joy.y = 0;
      R.joy.cx = t.clientX; R.joy.cy = t.clientY; // centro = punto del PRIMO tocco (joystick flottante)
      const joyEl = $("joy");
      if (joyEl) { joyEl.style.left = (t.clientX - 59) + "px"; joyEl.style.top = (t.clientY - 59) + "px"; joyEl.style.bottom = "auto"; joyEl.style.right = "auto"; }
    } else if (lookTouch.id === -1) {
      lookTouch = { id: t.identifier, x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, st: performance.now() };
      setMouseFromClient(t.clientX, t.clientY);
    }
  }
  e.preventDefault();
}, { passive: false });
canvas.addEventListener("touchmove", (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === R.joy.id) {
      let dx = (t.clientX - R.joy.cx) / 59, dy = (t.clientY - R.joy.cy) / 59;
      const l = Math.hypot(dx, dy);
      if (l > 1) { dx /= l; dy /= l; }
      R.joy.x = dx; R.joy.y = dy;
      $("joyKnob").style.transform = "translate(calc(-50% + " + (dx * 34) + "px), calc(-50% + " + (dy * 34) + "px))";
    } else if (t.identifier === lookTouch.id) {
      const sk = (state.sens || 1) * (state.invertY ? -1 : 1);
      R.yaw -= (t.clientX - lookTouch.x) * 0.006 * (state.sens || 1);
      R.pitch = clamp(R.pitch - sk * (t.clientY - lookTouch.y) * 0.006, -1.25, 1.25);
      lookTouch.x = t.clientX; lookTouch.y = t.clientY;
    }
  }
  e.preventDefault();
}, { passive: false });
function endTouch(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === R.joy.id) {
      R.joy.id = -1; R.joy.active = false; R.joy.x = 0; R.joy.y = 0;
      $("joyKnob").style.transform = "translate(-50%,-50%)";
      const joyEl = $("joy");
      if (joyEl) { joyEl.style.left = ""; joyEl.style.top = ""; joyEl.style.bottom = ""; joyEl.style.right = ""; }
    }
    if (t.identifier === lookTouch.id) {
      const panelOpenT = $("stylePanel").classList.contains("open") || $("invPanel").classList.contains("open") || ($("questPanel") && $("questPanel").classList.contains("open")) || $("helpOverlay").classList.contains("open");
      const rp = clientToRender(t.clientX, t.clientY);
      // Tap breve in placement = piazza sul punto toccato; trascinamento = guarda intorno (mai sotto un pannello aperto)
      if (!panelOpenT && R.placeMode && lookTouch.sx != null && performance.now() - lookTouch.st < 400 &&
          Math.hypot(t.clientX - lookTouch.sx, t.clientY - lookTouch.sy) < 14) {
        R.mouse.x = rp.x; R.mouse.y = rp.y;
        tryPlaceAt(screenRayCell(rp.x, rp.y) || R.placeCell);
      } else if (!panelOpenT && !R.placeMode && lookTouch.sx != null && performance.now() - lookTouch.st < 400 &&
          Math.hypot(t.clientX - lookTouch.sx, t.clientY - lookTouch.sy) < 14) {
        R.mouse.x = rp.x; R.mouse.y = rp.y;
        updateTarget();
        doInteract();
      }
      lookTouch.id = -1;
    }
  }
}
canvas.addEventListener("touchend", endTouch);
canvas.addEventListener("touchcancel", endTouch);
let _confirmResolve = null;
function confirmCustom(msg) {
  return new Promise((res) => {
    _confirmResolve = res;
    $("confirmMsg").textContent = msg;
    $("confirmOverlay").classList.add("open");
    const no = $("confirmNo"); if (no) no.focus();
  });
}
function closeConfirm(v) {
  const o = $("confirmOverlay"); if (o) o.classList.remove("open");
  if (_confirmResolve) { const r = _confirmResolve; _confirmResolve = null; r(v); }
}
function toggleHelp() {
  const o = $("helpOverlay");
  o.classList.toggle("open");
  if (document.pointerLockElement && o.classList.contains("open")) document.exitPointerLock();
}
function wireButtons() {
  const btnSettings = $("btnSettings");
  if (btnSettings) btnSettings.addEventListener("click", toggleStylePanel);
  const btnFull = $("btnFull");
  if (btnFull) btnFull.addEventListener("click", () => {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => { /* */ });
    } catch (e) { /* */ }
  });
  const btnExportQuick = $("btnExportQuick");
  if (btnExportQuick) btnExportQuick.addEventListener("click", () => {
    try {
      const blob = new Blob([serializeSave3D()], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "little-haven-save.json";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast("Copia del salvataggio scaricata.");
    } catch (e) { showToast("Esportazione non riuscita."); }
  });
  const btnRotatePl = $("btnRotatePl");
  if (btnRotatePl) btnRotatePl.addEventListener("click", () => { R.decoRot = (R.decoRot + 1) % 4; updatePlaceTarget(); });
  const btnCancelPl = $("btnCancelPl");
  if (btnCancelPl) btnCancelPl.addEventListener("click", cancelPlacement);
  const btnExitBuild = $("btnExitBuild");
  if (btnExitBuild) btnExitBuild.addEventListener("click", () => toggleBuildMode(false));
  const btnHelp = $("btnHelp");
  if (btnHelp) btnHelp.addEventListener("click", toggleHelp);
  const btnAbility = $("btnAbility");
  if (btnAbility) btnAbility.addEventListener("click", () => useAbility());
  const btnInteract = $("btnInteract");
  if (btnInteract) btnInteract.addEventListener("click", () => {
    if (R.placeMode) { updatePlaceTarget(); tryPlaceAt(R.placeCell); }
    else doInteract();
  });
  const confirmYes = $("confirmYes"), confirmNo = $("confirmNo"), confirmOverlay = $("confirmOverlay");
  if (confirmYes) confirmYes.addEventListener("click", () => closeConfirm(true));
  if (confirmNo) confirmNo.addEventListener("click", () => closeConfirm(false));
  if (confirmOverlay) confirmOverlay.addEventListener("click", (e) => { if (e.target === confirmOverlay) closeConfirm(false); });
  const btnCloseHelp = $("btnCloseHelp");
  if (btnCloseHelp) btnCloseHelp.addEventListener("click", toggleHelp);
  const btnView2DHelp = $("btnView2DHelp");
  if (btnView2DHelp) btnView2DHelp.addEventListener("click", () => { if (window.__LH_SET_VIEW) window.__LH_SET_VIEW("2d"); });
  $("btnPlay").addEventListener("click", () => {
    storage.set("little-haven-seen-start", "1");
    toggleHelp();
    if (!window.matchMedia("(pointer:coarse)").matches) {
      try {
        const pr = canvas.requestPointerLock && canvas.requestPointerLock();
        if (pr && pr.catch) pr.catch(() => { /* */ });
      } catch (e) { /* */ }
    }
  });
}
// ---------- Loop principale ----------
let lastTs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const now = ts || performance.now();
  if (navigator.getGamepads) {
    const gp = navigator.getGamepads()[0];
    if (gp) {
      R.keys.KeyW = gp.axes[1] < -0.25;
      R.keys.KeyS = gp.axes[1] > 0.25;
      R.keys.KeyA = gp.axes[0] < -0.25;
      R.keys.KeyD = gp.axes[0] > 0.25;
    }
  }
  const fpsCap = gfxQ().fps; // limite FPS della qualità grafica (bassa = 30)
  if (fpsCap && lastTs && now - lastTs < 1000 / fpsCap) return;
  let dt = (now - lastTs) / 1000;
  lastTs = now;
  if (!(dt > 0)) dt = 0.016;
  dt = Math.min(dt, 0.05);
  R._fps = R._fps ? lerp(R._fps, 1 / Math.max(dt, 0.001), 0.05) : 60;
  R._fpsLowSamples = (R._fpsLowSamples || 0) + ((R._fps || 60) < 38 ? dt : -dt);
  R._fpsLowSamples = clamp(R._fpsLowSamples, 0, 12);
  if (R._fpsLowSamples >= 5) {
    R._fpsLowSamples = 0;
    if (state.gfx === "alta") { state.gfx = "media"; markDirty(); showToast("Qualità grafica ridotta automaticamente.", 2400); }
    else if (state.gfx === "media") { state.gfx = "bassa"; markDirty(); showToast("Qualità grafica ridotta automaticamente.", 2400); }
  }
  R.time += dt;
  R.elapsed += dt;
  const panelOpen = $("stylePanel").classList.contains("open") || $("invPanel").classList.contains("open") || ($("questPanel") && $("questPanel").classList.contains("open"));
  const helpOpen = $("helpOverlay").classList.contains("open");
  if (!panelOpen && !helpOpen) {
    updateMovement(dt);
    // direzione dei pet
    for (const id of Object.keys(R.petPosById)) {
      const pp = R.petPosById[id];
      if (pp.px == null) { pp.px = pp.x; pp.pz = pp.z; pp.heading = R.yaw; }
      const dx = pp.x - pp.px, dz = pp.z - pp.pz;
      if (Math.hypot(dx, dz) > 0.01) pp.heading = Math.atan2(dx, dz);
      pp.px = pp.x; pp.pz = pp.z;
    }
    updatePets(dt);
  }
  for (const id of Object.keys(R.abilityCd)) {
    if (R.abilityCd[id] > 0) R.abilityCd[id] = Math.max(0, R.abilityCd[id] - dt);
  }
  if (R.beacon && Date.now() > R.beacon.until) R.beacon = null;
  processPendingSpawns();
  refreshWildRegrowth();
  if (now - (R._tillPruneAt || 0) > 5000) { R._tillPruneAt = now; pruneTilledSoil(); }
  if (!panelOpen && !helpOpen && !state.inHouse) updateTime(dt); // in casa il mondo esterno è in pausa (niente toast meteo dentro la stanza)
  updateParticles(dt);
  if (!panelOpen && !helpOpen) {
    updateAmbientTick(dt); updateRainWaterTick(); updateReadyPingTick(); updateDailyTick(dt); updateFishingTick(); updateTutorialTick(dt); updateAmbienceTick(dt);
  } else { const th = $("tutorialHint"); if (th) th.style.display = "none"; } // pausa: con pannelli/aiuto aperti mondo e tick ambientali sono sospesi
  if ((!panelOpen && !helpOpen) || R.placeMode) updateTarget(); else R.target = null;
  if (!R._crossEl) R._crossEl = document.querySelector(".crosshair");
  if (R._crossEl) R._crossEl.classList.toggle("lh-focus", !!R.target && !state.inHouse);
  if (R.placeMode) updatePlaceTarget();
  const _rt0 = performance.now();
  try { render(dt); } catch (e) { console.error("Frame render failed:", e); if (window.__LH_REPORT_ERROR) window.__LH_REPORT_ERROR(e); }
  R._renderMs = performance.now() - _rt0;
  hudTimer += dt;
  if (hudTimer >= 0.25) { hudTimer = 0; updateHud(); updateCompass(); if (R.debugShow) updateDebugOverlay(); } // cooldown/abilità aggiornati 4×/s senza ricostruire l'HUD
  saveTimer += dt;
  if (saveTimer >= 5) {
    saveTimer = 0;
    syncPlayerCell();
    if (dirty) saveGame(false);
  }
}
// ---------- Avvio ----------
function init() {
  R.isTouch = !!(window.matchMedia && window.matchMedia("(pointer:coarse)").matches);
  try { const saved = JSON.parse(localStorage.getItem("little-haven-keybinds") || "{}"); if (saved && typeof saved === "object") R.keyBinds = { ...R.keyBinds, ...saved }; } catch (e) {}
  if (window.__LH_HIDE_LOADING) window.__LH_HIDE_LOADING();
  applyRemovedNodes(); // rocce/lucciole raccolte restano raccolte dopo reload (pendingSpawns le sostituiscono altrove)
  if (state.foodBuff && state.foodBuff.until > Date.now()) { R.foodBuffUntil = state.foodBuff.until; R.foodSpeed = state.foodBuff.speed || 1.15; }
  if (state.hotbarSel >= 4) state.hotbarSel = 0;
  syncPetals();
  // posizione iniziale dal salvataggio condiviso con la 2D
  const start = cellToWorld(state.playerCell.x, state.playerCell.y);
  R.pos.x = start.x; R.pos.z = start.z;
  R.yaw = Math.PI; // verso nord (in su nella mappa 2D)
  R.pitch = -0.03;
  resetFollowers(R.pos);
  wireButtons();
  window.addEventListener("pointerdown", ensureAudio3D);
  window.addEventListener("keydown", ensureAudio3D);
  refreshBar();
  saveGame(true); // materializza lo slot attivo (slot 1 vuoto o migrato da chiave canonica)
  // Niente schermata iniziale che copre il gioco per chi ha già giocato: si entra subito nella scena.
  // Al primissimo avvio (nessun progresso e schermata mai mostrata) si mostra invece la schermata iniziale/aiuto.
  const freshStart = (state.stats.harvested || 0) === 0 && (state.discovered || []).length === 0 && !state.unlockedGrove && !(state.petals > 0);
  if (freshStart && storage.get("little-haven-seen-start") !== "1") $("helpOverlay").classList.add("open");
  if (state._checksumOk === false) setTimeout(() => showToast("⚠️ Il salvataggio ha un checksum non valido (file modificato o corrotto): il gioco continua, ma eventuali valori incoerenti saranno corretti.", 6000), 7000);
  if (!storage.persistent) setTimeout(() => showToast("⚠️ Salvataggio solo in memoria: localStorage non disponibile (pagina da file locale o browser in incognito). Il progresso si perde alla chiusura: usa ⬇️ per esportare il salvataggio.", 8000), 9000);
  /* service worker rimosso nel file unificato */
  ensureDailyState(); saveGame(false);
  if (R.isTouch) document.body.classList.add("touch-ui");
  applyTextScale();
  setTimeout(() => {
    if (R.isTouch) showToast("Benvenuto! Usa joystick e trascina a destra per guardare · ✋ interagisce · 🎒 zaino · 🔨 costruisci · 📖 quest", 5600);
    else showToast("Benvenuto! WASD cammina · mouse bloccato: mira col pallino centrale e clicca/E per interagire · Slot 5 🎒 zaino · Slot 6 🔨 costruisci · Slot 7 📖 quest", 5600);
  }, 600);
  document.title = "Little Haven";
  requestAnimationFrame((ts) => { lastTs = ts; requestAnimationFrame(frame); });
}
// API di debug: esposta solo con flag esplicito (?debug=1, window.LH_DEBUG o localStorage little-haven-debug=1)
const LH_DEBUG = !!(window.LH_DEBUG || new URLSearchParams(location.search).has("debug") || storage.get("little-haven-debug") === "1");
if (LH_DEBUG) window.LittleHaven3D = {
  getState: () => state, version: 6, R, sanitizeState,
  setKeyBind,
  slots: () => listSlots(), activeSlot: () => activeSlot, resetSave: () => resetCurrentSave(), deleteSlot: (n) => deleteSlot(n), switchSlot: (n, f) => switchSlot(n, f), serializeSave3D, parseImportSave3D, applyImportSave3D, processPendingSpawns, playSfx3D, RES_DEFS,
  selectHotbar, toggleBuildMode, enterPlacement, tryPlaceAt, cancelPlacement, renderHotbar, renderBuildPicker,
  screenRayCell, placementValid3D, isSolidCell, findFreeCellNear, changeArea,
  updateMovement, blockStackHeight, blockPlacementValid, placeBlockAt, removeTopBlock,
  currentHeld, currentQuest, advanceQuests, evaluateProgression,
  harvestTree, harvestRock, collectFirefly, harvestWildFlower, plantSaplingAt, saplingPlacementValid,
  wildFlowerGone, randomFreeCellForSpawn, pathsReachable, portalInteract, lagoonPortalInteract, lagoonReturnInteract, grottoInteract, treeNodeAt, rockNodeAt, fireflySpawnsNow, wildFlowersNow, cellTakenByPlaced,
  toggleQuestPanel, renderQuestPanel, upgradeTool3D, craftCosmetic3D, canUpgradeTool3D, ownedPetIds, activePetIds, totalBonds, useAbility, findFallbackTarget, updateTarget, targetForCell, findCenterSpriteTarget, aimPoint, spriteBoxForTarget, doInteract, cookRecipe3D, cookAtOven, eatFood3D, seedAllowed, consumeSeed, COOK_RECIPES, CROP_TYPES, FOOD_TYPES, farmPortalInteract, farmReturnInteract, ensureFarmAnimals3D, farmAnimalAt, collectFarmAnimal, FARM_PORTAL, FARM_SPAWN, FARM_RETURN, FARM_QUEST_STEPS,
  saveGame: () => saveGame(true), markDirty,
  updateDailyTick, updateFishingTick, updateTutorialTick, updateMovement, confirmCustom, closeConfirm, applyTextScale, undoBuild, redoBuild, pushBuildUndo, removeAreaBuild, feedTargetedAnimal, feedAnimal, canFeedAnimal, startFishing, reelFishing, computeSaveChecksum, DAILY_GOALS, ACHIEV_DEFS, CHAPTER_DEFS
};
init();













})();
