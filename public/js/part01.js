window.LH_growth=function(p,now,base,crops,season){if(p.ripe)return 1;var ms=base*(crops.includes(p.type)?(season==="inverno"?1.8:season==="estate"?0.85:1):1);var g=Math.max(0,Math.min(1,((now==null?Date.now():now)-p.plantedAt+(p.bonusMs||0))/ms));if(g>=1)p.ripe=true;return g;};
/* =====================================================================================
   Little Haven · MOTORE DEL PERSONAGGIO PIXEL  (sprite 22×31, stile "Character Sprites")
   -------------------------------------------------------------------------------------
   Un solo motore condiviso da vista 3D e vista 2D.
   - Disegna lo sprite di riferimento (@Shana_Waffles) cella per cella, fronte e retro.
   - Il contorno nero ESTERNO è generato in automatico (regola a 4 vicini, verificata
     sul riferimento): cappelli, ali, mantello, orecchie ecc. si compongono da soli.
   - Ogni parte è un LIVELLO con colori "a ruolo" (pelle, ombra pelle, capelli, ombra capelli,
     parte sopra, parte sotto, scarpe…): le ombre/luci si calcolano con moltiplicatori
     per canale ricavati dal riferimento, quindi con i colori di default il risultato è
     identico al riferimento e con qualsiasi altro colore resta coerente.
   API:  LHChar.build(cosmetics, view, frame) -> <canvas> 36×44   (view: "front"|"back")
         LHChar.key(cosmetics, view, frame)   -> chiave di cache
         LHChar.sanitize(raw, base)           -> cosmetici validati
         LHChar.DEFAULTS, LHChar.OPT, LHChar.PRESETS
   ===================================================================================== */
(function (global) {
"use strict";

/* ---------- Geometria ---------- */
const BW = 22, BH = 31;          // corpo di riferimento (celle)
const OX = 7, OY = 13;           // posizione del corpo nella tela (margine per cappelli/ali/mantello)
const W = 36, H = 44;            // tela finale: i piedi toccano sempre l'ultima riga

/* ---------- Opzioni (etichette in italiano) ---------- */
const OPT = {
  skins: [
    { id: "tone1", label: "Pelle 1", color: "#f9d8c5" }, { id: "tone2", label: "Pelle 2", color: "#f0c8a0" },
    { id: "tone3", label: "Pelle 3", color: "#dfa878" }, { id: "tone4", label: "Pelle 4", color: "#c48850" },
    { id: "tone5", label: "Pelle 5", color: "#9a6238" }, { id: "tone6", label: "Pelle 6", color: "#6e4a2f" }
  ],
  hairStyles: { longtails: "Lunghi con codini", long: "Lunghi", bob: "Caschetto", short: "Corti", spiky: "Appuntiti",
    mohawk: "Cresta", ponytail: "Coda", twin: "Codini alti", bun: "Chignon", buzz: "Rasati", bald: "Calvo" },
  eyeStyles: { default: "Normali", happy: "Felici ^ ^", sleepy: "Sonni", wink: "Ammiccanti", stars: "Stelle", hearts: "Cuori" },
  eyeshadows: { none: "Nessuno", blue: "#7fa8e0", pink: "#f0a8c0", gold: "#e8c35a", smoke: "#8a8a96" },
  blushes: { none: "Nessuno", pink: "#f2a0a8", peach: "#f2b183", rose: "#e87a8a" },
  lipsticks: { none: "Naturale", red: "#c23b4e", pink: "#e87a9a", nude: "#c98a6a", berry: "#9c3a5e" },
  glasses: { none: "Nessuno", round: "Tondi", square: "Quadrati", star: "A stella" },
  outfitStyles: { dress: "Vestito", overalls: "Salopette", hoodie: "Felpa", sailor: "Marinaio", pajama: "Pigiama", explorer: "Esploratore" },
  bottomTypes: { pants: "Pantaloni", shorts: "Bermuda", skirt: "Gonna", longskirt: "Gonna lunga" },
  earrings: { none: "Nessuno", star: "Stelle", heart: "Cuori", pearl: "Perle" },
  noses: { none: "Nessuno", small: "Piccolo", button: "Pulsante", round: "Rotondo" },
  mouths: { none: "Naturale", smile: "Sorriso", open: "Aperta", pout: "Bucata", lipstick: "Rossetto" },
  eyebrows: { none: "Nessuno", normal: "Normali", arched: "Arcuate", angry: "Arrabbiate", surprised: "Sorprese" },
  ears: { human: "Umane", cat: "Gatto", bunny: "Coniglio", elf: "Elfo", fox: "Volpe" },
  necklaces: { none: "Nessuna", chain: "Catena", pearl: "Perle", flower: "Fiore" },
  headphones: { none: "Nessuno", normal: "Normali", led: "Con LED", cat: "Orecchie da gatto" },
  masks: { none: "Nessuna", surgical: "Chirurgica", carnival: "Carnevale", floral: "Floreale" },
  capes: { none: "Nessuno", short: "Corto", long: "Lungo", fairy: "Fata" },
  wings: { none: "Nessuna", fairy: "Fata", bat: "Pipistrello", angel: "Angelo" },
  hats: { none: "Nessuno", flowers: "Corona di fiori", cap: "Berretto", sun: "Paglia", ears: "Orecchiette", hood: "Cappuccio",
    bow: "Fiocchetto", beret: "Basco", crown: "Corona", witch: "Strega" },
  accessories: { none: "Nessuno", scarf: "Sciarpa", backpack: "Zaino", glasses: "Occhiali", bell: "Campanello" }
};
const PRESETS = {
  hair: ["#6c544a", "#2b2320", "#a9743f", "#e8c476", "#f2e3b8", "#c95f4a", "#e88bb0", "#7fa8e0", "#8fd0b2", "#b48ce0", "#e8e8e8", "#4aa8a0"],
  eye: ["#d36856", "#c0392b", "#e0a040", "#6fae5e", "#4a9a7a", "#5d7fa8", "#7fa8e0", "#9c82b5", "#6b4a2f", "#3a3a44"],
  cloth: ["#b89f9a", "#595b67", "#c95f6a", "#e08a5a", "#e8c35a", "#91b884", "#4a9a7a", "#5d9a8a", "#5d7fa8", "#7fa8e0", "#9c82b5", "#e8a8c8", "#8a6240", "#e8e0d0", "#3a3a44", "#f2f2f2"],
  shoes: ["#000000", "#3a3a44", "#5d4634", "#8a6240", "#c95f6a", "#5d7fa8", "#e8e0d0", "#f2f2f2"],
  accessory: ["#c95f6a", "#e08a5a", "#e8c35a", "#91b884", "#4a9a7a", "#5d9a8a", "#5d7fa8", "#7fa8e0", "#9c82b5", "#e8a8c8", "#8a6240", "#e8e0d0", "#3a3a44", "#f2f2f2", "#e8c3ff", "#ffc3c3"],
  mouth: ["#cf8c7b", "#c23b4e", "#e87a9a", "#c98a6a", "#9c3a5e", "#f2f2f2", "#8a5548"],
  necklace: ["#e8c35a", "#f6f1e6", "#c95f6a", "#91b884", "#7fa8e0"],
  cape: ["#c95f6a", "#91b884", "#7fa8e0", "#9c82b5", "#3a3a44", "#f2f2f2", "#e8a8c8"],
  wing: ["#e8c35a", "#f6f1e6", "#91b884", "#7fa8e0", "#3a3a44", "#e8a8c8"],
  mask: ["#f2f2f2", "#e87a9a", "#91b884"],
  hat: ["#c95f6a", "#8a3a4a", "#5a4a8a", "#e87a9a", "#e8b4bd", "#e8cf9a", "#4a9a7a", "#5d7fa8", "#3a3a44", "#f2f2f2"]
};

/* Preset di default = sprite di riferimento */
const DEFAULTS = {
  skin: "tone1", hairStyle: "longtails", hairColor: "#6c544a",
  eyeStyle: "default", eyeColor: "#d36856", eyeshadow: "none", blush: "none", lipstick: "none", freckles: "none",
  glasses: "none", nose: "none", mouth: "none", mouthColor: "#cf8c7b", eyebrows: "none", ears: "human",
  outfitStyle: "dress", bottomType: "pants", topColor: "#b89f9a", bottomColor: "#595b67", shoesColor: "#000000",
  accessory: "none", accessoryColor: "#c95f6a", hat: "none", hatColor: "",
  earrings: "none", necklaces: "none", necklaceColor: "#e8c35a",
  headphones: "none", headphoneColor: "#c95f6a", headphoneLed: false,
  mask: "none", maskColor: "#f2f2f2", cape: "none", capeColor: "#91b884", wings: "none", wingColor: "#e8c35a"
};
const HEX = /^#[0-9a-fA-F]{6}$/;

/* Validazione di un oggetto "cosmetics" (usata da 3D e 2D). `base` = valori di ripiego. */
function sanitize(raw, base) {
  const out = Object.assign({}, DEFAULTS, base || {});
  if (!raw || typeof raw !== "object") return out;
  const pick = (k, table) => { if (typeof raw[k] === "string" && Object.prototype.hasOwnProperty.call(table, raw[k])) out[k] = raw[k]; };
  const hex = (k, allowEmpty) => { if (HEX.test(raw[k]) || (allowEmpty && raw[k] === "")) out[k] = raw[k]; };
  if (OPT.skins.some((s) => s.id === raw.skin)) out.skin = raw.skin;
  pick("hairStyle", OPT.hairStyles); pick("eyeStyle", OPT.eyeStyles); pick("eyeshadow", OPT.eyeshadows);
  pick("blush", OPT.blushes); pick("lipstick", OPT.lipsticks); pick("glasses", OPT.glasses);
  pick("outfitStyle", OPT.outfitStyles); pick("bottomType", OPT.bottomTypes); pick("earrings", OPT.earrings);
  pick("nose", OPT.noses); pick("mouth", OPT.mouths); pick("eyebrows", OPT.eyebrows); pick("ears", OPT.ears);
  pick("necklaces", OPT.necklaces); pick("headphones", OPT.headphones); pick("mask", OPT.masks);
  pick("cape", OPT.capes); pick("wings", OPT.wings); pick("hat", OPT.hats); pick("accessory", OPT.accessories);
  if (raw.freckles === "yes" || raw.freckles === "none") out.freckles = raw.freckles;
  ["hairColor", "eyeColor", "mouthColor", "topColor", "bottomColor", "shoesColor", "accessoryColor", "necklaceColor",
    "headphoneColor", "maskColor", "capeColor", "wingColor"].forEach((k) => hex(k, false));
  hex("hatColor", true);
  if (typeof raw.headphoneLed === "boolean") out.headphoneLed = raw.headphoneLed;
  else if (raw.headphoneLed === "true") out.headphoneLed = true;   // il vecchio editor salvava la stringa
  else if (raw.headphoneLed === "false") out.headphoneLed = false;
  return out;
}

/* ---------- Colori ---------- */
const K_COL = [0, 0, 0];                      // contorno (stesso oggetto => riconoscibile)
const cl = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
function rgb(h) { if (!HEX.test(h)) return [128, 128, 128]; const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
const mul = (c, m) => [cl(c[0] * m[0]), cl(c[1] * m[1]), cl(c[2] * m[2])];
const mulS = (c, f) => [cl(c[0] * f), cl(c[1] * f), cl(c[2] * f)];
const mix = (a, b, t) => [cl(a[0] + (b[0] - a[0]) * t), cl(a[1] + (b[1] - a[1]) * t), cl(a[2] + (b[2] - a[2]) * t)];
const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
/* Moltiplicatori per canale ricavati dal riferimento (colore ombra / colore base) */
const M_HAIR = [0.713, 0.631, 0.581], M_SKIN = [0.956, 0.898, 0.838], M_TOP = [0.853, 0.799, 0.753];
const M_BOT1 = [1.258, 1.297, 1.301], M_BOT2 = [1.607, 1.637, 1.563], M_EYE = [0.583, 0.423, 0.360], M_MOUTH = [0.831, 0.648, 0.624];

function skinHex(id) { const s = OPT.skins.find((t) => t.id === id); return (s || OPT.skins[0]).color; }

function palette(c) {
  const skin = rgb(skinHex(c.skin)), hair = rgb(c.hairColor), top = rgb(c.topColor), bot = rgb(c.bottomColor);
  const shoes = rgb(c.shoesColor), eye = rgb(c.eyeColor);
  const P = {
    K: K_COL,
    s: skin, S: mul(skin, M_SKIN), u: mix(skin, hair, 0.35), g: skin,
    h: hair, H: mul(hair, M_HAIR), j: mix(hair, [255, 255, 255], 0.25),
    a: top, m: mul(top, M_TOP), t: mulS(top, 1.22),
    d: bot, l: mul(bot, M_BOT1), L: mul(bot, M_BOT2), D: mulS(bot, 0.8),
    o: shoes, O: lum(shoes) < 40 ? [77, 53, 43] : mix(shoes, [255, 255, 255], 0.28),
    w: [255, 255, 255], e: mul(eye, M_EYE), r: eye,
    G: [232, 195, 90], B: [110, 74, 51], R: [201, 95, 106]
  };
  P.mouth = rgb(c.mouthColor);
  P.mouthNat = mul(skin, M_MOUTH);
  P.eyeDark = [51, 38, 31];
  return P;
}

/* ---------- Tela di disegno a livelli (coordinate del corpo 0..21, 0..30) ---------- */
function Canvas() {
  const buf = new Array(W * H).fill(null);
  const protect = new Set();
  const ix = (x, y) => { x += OX; y += OY; return (x < 0 || y < 0 || x >= W || y >= H) ? -1 : y * W + x; };
  const o = {
    buf,
    put(x, y, c) { const i = ix(x, y); if (i >= 0 && c) buf[i] = c; },
    get(x, y) { const i = ix(x, y); return i >= 0 ? buf[i] : null; },
    rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o.put(x + i, y + j, c); },
    /* riga orizzontale da x0 a x1 inclusi */
    span(y, x0, x1, c) { for (let x = x0; x <= x1; x++) o.put(x, y, c); },
    /* ASCII → celle. '.'/' ' = niente; altri caratteri = colore del ruolo in `pal` */
    st(rows, x0, y0, pal) {
      for (let j = 0; j < rows.length; j++) { const r = rows[j];
        for (let i = 0; i < r.length; i++) { const ch = r[i]; if (ch === "." || ch === " ") continue; const c = pal[ch]; if (c) o.put(x0 + i, y0 + j, c); } }
    },
    /* come st ma specchiato rispetto all'asse del corpo (x → 21-x) */
    stm(rows, x0, y0, pal) {
      o.st(rows, x0, y0, pal);
      for (let j = 0; j < rows.length; j++) { const r = rows[j];
        for (let i = 0; i < r.length; i++) { const ch = r[i]; if (ch === "." || ch === " ") continue; const c = pal[ch]; if (c) o.put(BW - 1 - (x0 + i), y0 + j, c); } }
    },
    noOutline(x, y) { const i = ix(x, y); if (i >= 0) protect.add(i); },
    /* contorno esterno: cella vuota con un vicino (4-connesso) colorato e non-contorno */
    outline() {
      const add = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x; if (buf[i] || protect.has(i)) continue;
        const n = (xx, yy) => (xx < 0 || yy < 0 || xx >= W || yy >= H) ? null : buf[yy * W + xx];
        const a = n(x - 1, y), b = n(x + 1, y), c = n(x, y - 1), d = n(x, y + 1);
        if ((a && a !== K_COL) || (b && b !== K_COL) || (c && c !== K_COL) || (d && d !== K_COL)) add.push(i);
      }
      add.forEach((i) => { buf[i] = K_COL; });
    }
  };
  return o;
}

/* ---------- Sagoma della testa (colonne interne per riga) ---------- */
const SIL = { 1: [8, 13], 2: [6, 15], 3: [5, 16], 4: [5, 16], 5: [4, 17], 6: [4, 17], 7: [4, 17], 8: [4, 17], 9: [4, 17],
  10: [3, 18], 11: [3, 18], 12: [4, 17], 13: [4, 17], 14: [6, 15], 15: [8, 13] };

function drawHeadSkin(cv, P, view) {
  for (let y = 1; y <= 15; y++) cv.span(y, SIL[y][0], SIL[y][1], P.s);
  if (view === "front") {                       // ombre del volto (come nel riferimento)
    for (let y = 10; y <= 13; y++) { cv.put(6, y, P.S); cv.put(15, y, P.S); }
    cv.span(14, 6, 7, P.S); cv.span(14, 14, 15, P.S); cv.put(8, 15, P.S); cv.put(13, 15, P.S);
  }
}

/* ---------- CAPELLI ---------- */
const HP = (P) => ({ h: P.h, H: P.H, u: P.u, j: P.j, K: K_COL });
const LONGTAILS_F = [
  "........hhhhhh........", "......hhhhhhhhhh......", ".....hhhhhhhhhhhh.....", ".....hhhhhhhhhhhh.....",
  "....hhhhhhhhhhhhhh....", "....hhhhhhhhhhhhhh....", "....hhhhHhhhhHhhhh....", "....hhhH.HhhH.Hhhh....",
  "....hhH..HhhH..Hhh....", "....hH....HH....Hh....", "....hH..........Hh....", "....hH..........Hh....",
  "....hH..........Hh....", "...hhH..........Hhh...", "...HhH..........HhH...",
  "K.hHh............hHh.K", ".hH.h............h.Hh.", "...K..............K..."];
/* nuca/testa vista da dietro: righe y=1.. (x range per riga) */
function backCap(cv, h, H, y0, y1, bottomShade) {
  for (let y = y0; y <= y1; y++) { const r = SIL[y] || [3, 18]; const x0 = (y >= 10 && y <= 11) ? 4 : r[0], x1 = (y >= 10 && y <= 11) ? 17 : r[1]; cv.span(y, x0, x1, h); }
}
function bangsRef(cv, P, y0) { /* frangia del riferimento (righe 7-10) */
  cv.st(LONGTAILS_F.slice(6, 10), 0, 7, HP(P));
}
function drawHairFront(cv, P, c) {
  const p = HP(P), s = c.hairStyle;
  const dome = (y1) => { for (let y = 1; y <= y1; y++) cv.span(y, SIL[y][0], SIL[y][1], P.h); };
  const sides = (y0, y1, wide) => { for (let y = y0; y <= y1; y++) { cv.put(4, y, P.h); cv.put(5, y, P.H); cv.put(16, y, P.H); cv.put(17, y, P.h); } };
  if (s === "longtails") cv.st(LONGTAILS_F, 0, 1, p);
  else if (s === "bob" || s === "long") {
    cv.st(LONGTAILS_F.slice(0, 15), 0, 1, p);
    if (s === "long") {                                           // ciocche davanti alle spalle
      for (let y = 16; y <= 20; y++) { cv.span(y, 3, 5, P.h); cv.put(5, y, P.H); cv.span(y, 16, 18, P.h); cv.put(16, y, P.H); }
      cv.span(21, 4, 5, P.h); cv.span(21, 16, 17, P.h);
    }
  } else if (s === "short") {
    dome(6); cv.span(7, 4, 17, P.h);
    cv.span(8, 4, 6, P.h); cv.span(8, 9, 12, P.h); cv.span(8, 15, 17, P.h); cv.put(11, 9, P.H); cv.put(10, 9, P.h);
    sides(8, 11);
  } else if (s === "spiky") {
    dome(6); cv.span(7, 4, 17, P.h);
    cv.span(8, 4, 6, P.h); cv.span(8, 8, 9, P.h); cv.span(8, 11, 12, P.h); cv.span(8, 15, 17, P.h);
    cv.put(8, 9, P.H); cv.put(12, 9, P.H); sides(8, 10);
    cv.span(0, 7, 14, P.h); cv.span(-1, 7, 8, P.h); cv.span(-1, 10, 11, P.h); cv.span(-1, 13, 14, P.h);
    cv.span(-2, 10, 11, P.h); cv.span(-3, 10, 11, P.h);
  } else if (s === "mohawk") {
    for (let y = 2; y <= 8; y++) { const r = SIL[y]; cv.span(y, r[0], r[1], P.u); }
    cv.put(4, 9, P.u); cv.put(5, 9, P.u); cv.put(16, 9, P.u); cv.put(17, 9, P.u);
    for (let y = 1; y <= 8; y++) cv.span(y, 9, 12, P.h);
    for (let y = -3; y <= 0; y++) cv.span(y, 9, 12, P.h);
    cv.span(-4, 10, 11, P.h); cv.put(9, 3, P.H); cv.put(9, 5, P.H); cv.put(12, 4, P.H); cv.put(12, 6, P.H);
  } else if (s === "ponytail") {
    dome(6); cv.span(7, 4, 17, P.h); cv.span(8, 4, 6, P.h); cv.span(8, 9, 12, P.h); cv.span(8, 15, 17, P.h);
    cv.put(10, 9, P.h); cv.put(11, 9, P.H); sides(8, 11);
    cv.rect(18, 6, 2, 2, P.H);
    cv.st(["hhh", "hhh", ".hhh", ".hhh", ".hhH", ".hh", ".hH", "..h"], 18, 8, p);
    cv.st([".H", ".H", ".h", ".h"], 18, 8, {}); // (riservato)
  } else if (s === "twin") {
    cv.st(LONGTAILS_F.slice(0, 12), 0, 1, p);
    for (const L of [true, false]) {
      const f = (x) => (L ? x : BW - 1 - x);
      cv.put(f(2), 12, P.H); cv.put(f(3), 12, P.H);
      const rows = [[1, 3], [0, 3], [0, 3], [0, 3], [0, 3], [0, 3], [0, 3], [1, 3], [1, 2], [1, 2]];
      rows.forEach((r, i) => { for (let x = r[0]; x <= r[1]; x++) cv.put(f(x), 13 + i, (x === 3 && i < 8) ? P.H : P.h); });
    }
  } else if (s === "bun") {
    dome(6); cv.span(7, 4, 17, P.h); cv.span(8, 4, 6, P.h); cv.span(8, 9, 12, P.h); cv.span(8, 15, 17, P.h);
    cv.put(10, 9, P.h); cv.put(11, 9, P.H); sides(8, 13);
    cv.st(["..hhhh..", ".hhhhhh.", "hhhhhHhh", "hhhhhhHh", "hhhhhhhh", ".HHHHHH."], 7, -5, p);
  } else if (s === "buzz") {
    for (let y = 1; y <= 6; y++) cv.span(y, SIL[y][0], SIL[y][1], P.u);
    cv.span(7, 4, 5, P.u); cv.span(7, 16, 17, P.u); cv.span(8, 4, 4, P.u); cv.span(8, 17, 17, P.u);
  } else if (s === "bald") {
    cv.put(9, 3, mulS(P.s, 1.1)); cv.put(10, 3, mulS(P.s, 1.1)); cv.put(9, 4, mulS(P.s, 1.06));
  }
}
function drawHairBack(cv, P, c, forceHairOnly) {
  const s = c.hairStyle, p = HP(P);
  const cap = (y1) => { for (let y = 1; y <= y1; y++) { const r = SIL[y]; let x0 = r[0], x1 = r[1]; if (y >= 10 && y <= 11) { x0 = 4; x1 = 17; } cv.span(y, x0, x1, P.h); } };
  if (s === "longtails" || s === "long") {
    cap(13);
    cv.span(14, 3, 18, P.h); cv.span(15, 3, 18, P.h); cv.put(3, 15, P.H); cv.put(18, 15, P.H);
    if (s === "longtails") {
      cv.span(16, 2, 19, P.h); cv.put(3, 16, P.H); cv.put(18, 16, P.H);
      cv.span(17, 1, 2, P.h); cv.put(2, 17, P.H); cv.span(17, 4, 17, P.h); cv.span(17, 19, 20, P.h); cv.put(19, 17, P.H);
      cv.put(1, 17, P.h); cv.put(20, 17, P.h);
      for (let y = 18; y <= 22; y++) cv.span(y, 4, 17, P.h);
    } else {
      cv.span(16, 3, 18, P.h); cv.put(3, 16, P.H); cv.put(18, 16, P.H);
      for (let y = 17; y <= 22; y++) cv.span(y, 4, 17, P.h);
    }
    cv.span(23, 5, 16, P.h); cv.span(24, 5, 16, P.h); cv.span(25, 8, 13, P.h);
    cv.span(26, 8, 13, K_COL); cv.put(7, 25, K_COL); cv.put(14, 25, K_COL);
    if (s === "longtails") { cv.put(0, 16, K_COL); cv.put(21, 16, K_COL); }
  } else if (s === "bob") {
    cap(13); cv.span(14, 3, 18, P.h); cv.span(15, 3, 18, P.h); cv.put(3, 15, P.H); cv.put(18, 15, P.H);
  } else if (s === "short" || s === "ponytail" || s === "bun") {
    cap(12);
    if (s === "ponytail") {
      cv.span(9, 9, 12, P.H); cv.span(10, 9, 12, P.H);
      cv.span(11, 8, 13, P.h); for (let y = 12; y <= 19; y++) cv.span(y, 8, 13, P.h);
      for (let y = 20; y <= 22; y++) cv.span(y, 9, 12, P.h); cv.span(23, 10, 11, P.h);
      cv.put(8, 14, P.H); cv.put(8, 16, P.H); cv.put(13, 15, P.H); cv.put(13, 17, P.H);
    }
    if (s === "bun") cv.st(["..hhhh..", ".hhhhhh.", "hhhhhHhh", "hhhhhhHh", "hhhhhhhh", ".HHHHHH."], 7, -5, p);
  } else if (s === "twin") {
    cap(13);
    for (const L of [true, false]) {
      const f = (x) => (L ? x : BW - 1 - x);
      cv.put(f(2), 12, P.H); cv.put(f(3), 12, P.H);
      const rows = [[1, 3], [0, 3], [0, 3], [0, 3], [0, 3], [0, 3], [0, 3], [1, 3], [1, 2], [1, 2]];
      rows.forEach((r, i) => { for (let x = r[0]; x <= r[1]; x++) cv.put(f(x), 13 + i, (x === 3 && i < 8) ? P.H : P.h); });
    }
  } else if (s === "spiky") {
    cap(11);
    cv.span(0, 7, 14, P.h); cv.span(-1, 7, 8, P.h); cv.span(-1, 10, 11, P.h); cv.span(-1, 13, 14, P.h);
    cv.span(-2, 10, 11, P.h); cv.span(-3, 10, 11, P.h);
    cv.span(12, 5, 6, P.H); cv.span(12, 15, 16, P.H);
  } else if (s === "mohawk") {
    for (let y = 2; y <= 8; y++) { const r = SIL[y]; cv.span(y, r[0], r[1], P.u); }
    for (let y = 1; y <= 11; y++) cv.span(y, 9, 12, P.h);
    for (let y = -3; y <= 0; y++) cv.span(y, 9, 12, P.h);
    cv.span(-4, 10, 11, P.h);
  } else if (s === "buzz") {
    for (let y = 1; y <= 9; y++) { const r = SIL[y]; cv.span(y, r[0], r[1], P.u); }
    cv.span(10, 4, 5, P.u); cv.span(10, 16, 17, P.u);
  } else if (s === "bald") {
    cv.put(9, 3, mulS(P.s, 1.1)); cv.put(10, 3, mulS(P.s, 1.1));
  }
}

/* ---------- VOLTO ---------- */
function drawFace(cv, P, c) {
  const K = K_COL, ed = P.eyeDark;
  /* blush e lentiggini */
  if (c.blush !== "none" && OPT.blushes[c.blush]) { const b = rgb(OPT.blushes[c.blush]); cv.span(14, 6, 7, b); cv.span(14, 14, 15, b); cv.put(6, 13, mix(b, P.S, 0.4)); cv.put(15, 13, mix(b, P.S, 0.4)); }
  if (c.freckles === "yes") { const f = mulS(P.s, 0.72); [[6, 13], [8, 14], [12, 14], [15, 13], [9, 13], [12, 13]].forEach((q) => cv.put(q[0], q[1], f)); }
  /* naso */
  const nd = mulS(P.s, 0.86), nl = mulS(P.s, 0.93);
  if (c.nose === "small") cv.put(11, 14, nd);
  else if (c.nose === "button") { cv.put(10, 14, nd); cv.put(11, 14, nd); }
  else if (c.nose === "round") { cv.span(13, 10, 11, nl); cv.span(14, 10, 11, nd); }
  /* bocca */
  const lip = c.mouth === "lipstick" && c.lipstick !== "none" ? rgb(OPT.lipsticks[c.lipstick]) : P.mouth;
  const m = c.mouth;
  if (m === "none") { cv.put(10, 15, P.mouthNat); cv.put(11, 15, P.mouthNat); }
  else if (m === "smile") { cv.put(9, 14, mulS(lip, 0.8)); cv.put(12, 14, mulS(lip, 0.8)); cv.span(15, 10, 11, lip); }
  else if (m === "open") { cv.span(14, 10, 11, [90, 42, 42]); cv.span(15, 10, 11, mix(lip, [230, 120, 120], 0.5)); }
  else if (m === "pout") { cv.span(14, 10, 11, lip); cv.span(15, 10, 11, mulS(lip, 0.85)); }
  else if (m === "lipstick") { cv.span(15, 9, 12, lip); cv.put(10, 14, mulS(lip, 0.85)); cv.put(11, 14, mulS(lip, 0.85)); }
  /* sopracciglia (si dipingono prima dei capelli: la frangia può coprirle) */
  const bc = mulS(P.h, 0.6), eb = c.eyebrows;
  if (eb === "normal") { cv.span(9, 7, 8, bc); cv.span(9, 13, 14, bc); }
  else if (eb === "arched") { cv.put(7, 9, bc); cv.put(8, 8, bc); cv.put(13, 8, bc); cv.put(14, 9, bc); }
  else if (eb === "angry") { cv.put(7, 8, bc); cv.put(8, 9, bc); cv.put(13, 9, bc); cv.put(14, 8, bc); }
  else if (eb === "surprised") { cv.span(8, 7, 8, bc); cv.span(8, 13, 14, bc); }
  /* ombretto */
  if (c.eyeshadow !== "none" && OPT.eyeshadows[c.eyeshadow]) { const e = rgb(OPT.eyeshadows[c.eyeshadow]); cv.span(10, 7, 8, e); cv.span(10, 13, 14, e); cv.put(6, 11, e); cv.put(15, 11, e); }
  /* maschere di carnevale: banda sotto agli occhi (gli occhi vengono dopo) */
  if (c.mask === "carnival") { const mc = [138, 58, 74]; cv.span(10, 6, 15, mc); cv.span(11, 6, 15, mc); cv.span(12, 6, 15, mc); cv.span(13, 6, 15, mc); cv.put(10, 10, [246, 241, 230]); cv.put(11, 10, [246, 241, 230]); cv.put(10, 11, [246, 241, 230]); cv.put(11, 11, [246, 241, 230]); }
  else if (c.mask === "floral") { const mc = [145, 184, 132]; cv.span(10, 6, 15, mc); cv.span(11, 6, 15, mc); cv.span(12, 6, 15, mc); cv.span(13, 6, 15, mc); cv.put(10, 10, [232, 122, 154]); cv.put(11, 10, [232, 122, 154]); cv.put(6, 10, [232, 122, 154]); cv.put(15, 10, [232, 122, 154]); }
  /* occhi: sinistro x=7..8, destro x=13..14 */
  const eyeDef = (x, outerWhite) => {                 // 2×3: ciglia, bianco+iride scura, bianco+iride chiara
    const wx = outerWhite ? x : x + 1, ix = outerWhite ? x + 1 : x;
    cv.span(11, x, x + 1, K); cv.put(wx, 12, P.w); cv.put(wx, 13, P.w); cv.put(ix, 12, P.e); cv.put(ix, 13, P.r);
  };
  const es = c.eyeStyle;
  if (es === "happy") { [6, 13].forEach((x) => { cv.put(x, 13, K); cv.put(x + 1, 12, K); cv.put(x + 2, 13, K); }); }
  else if (es === "sleepy") {
    [7, 13].forEach((x) => { cv.span(12, x, x + 1, P.S); cv.span(13, x, x + 1, K); });
    cv.put(7, 14, mix(P.s, P.S, 0.5)); cv.put(14, 14, mix(P.s, P.S, 0.5));
  } else if (es === "wink") { eyeDef(7, true); cv.span(13, 13, 14, K); cv.put(15, 12, K); }
  else if (es === "stars") {
    const G = [240, 200, 70]; [[8, 12], [13, 12]].forEach((q) => { cv.put(q[0], q[1] - 1, G); cv.put(q[0] - 1, q[1], G); cv.put(q[0], q[1], [255, 240, 170]); cv.put(q[0] + 1, q[1], G); cv.put(q[0], q[1] + 1, G); });
  } else if (es === "hearts") {
    const Hc = [232, 100, 140]; [[7], [12]].forEach((q) => { const x = q[0]; cv.put(x, 11, Hc); cv.put(x + 2, 11, Hc); cv.span(12, x, x + 2, Hc); cv.put(x + 1, 13, Hc); cv.put(x, 11, Hc); });
  } else { eyeDef(7, true); eyeDef(13, false); }
}

/* ---------- Occhiali / maschera chirurgica / orecchini ---------- */
function drawGlasses(cv, kind) {
  const dk = [58, 47, 42];
  if (kind === "round" || kind === "square") {
    for (const x0 of [6, 11]) {
      for (let x = x0; x <= x0 + 3; x++) { if (!(kind === "round" && (x === x0 || x === x0 + 3))) { cv.put(x, 10, dk); cv.put(x, 14, dk); } }
      for (let y = 11; y <= 13; y++) { cv.put(x0, y, dk); cv.put(x0 + 3, y, dk); }
    }
    cv.put(10, 12, dk);
    cv.put(5, 11, dk); cv.put(16, 11, dk);
  } else if (kind === "star") {
    const g = [232, 195, 90];
    for (const cx of [8, 13]) { cv.put(cx, 10, g); cv.put(cx - 1, 11, g); cv.put(cx + 1, 11, g); cv.put(cx - 2, 12, g); cv.put(cx + 2, 12, g); cv.put(cx - 1, 13, g); cv.put(cx + 1, 13, g); cv.put(cx, 14, g); }
  }
}
function drawSurgicalMask(cv, P, c) {
  const m = rgb(c.maskColor), d = mulS(m, 0.85);
  for (let y = 13; y <= 15; y++) { const r = y === 15 ? [8, 13] : [6, 15]; cv.span(y, r[0], r[1], y === 15 ? d : m); }
  cv.span(14, 6, 15, m); cv.span(15, 8, 13, d); cv.span(13, 7, 14, mulS(m, 1.04));
  cv.put(5, 13, d); cv.put(16, 13, d);
}
function drawEarrings(cv, kind) {
  const G = [232, 195, 90], Pk = [232, 122, 154];
  const both = (fx) => { const f = (x) => x; fx(f); fx((x) => BW - 1 - x); };
  if (kind === "star") both((f) => { cv.put(f(3), 12, G); cv.put(f(3), 13, G); cv.put(f(2), 13, G); });
  else if (kind === "heart") both((f) => { cv.put(f(2), 12, Pk); cv.put(f(3), 12, Pk); cv.put(f(3), 13, Pk); });
  else if (kind === "pearl") both((f) => { cv.put(f(3), 12, [246, 241, 230]); cv.put(f(3), 13, [214, 208, 196]); });
}

/* ---------- Orecchie speciali ---------- */
function drawEars(cv, P, c) {
  const e = c.ears, p = { h: P.h, H: P.H, s: P.s, S: P.S, p: mix(P.s, [232, 140, 150], 0.45), f: mix(P.h, [255, 255, 255], 0.35) };
  if (e === "cat") cv.stm(["h...", "hh..", "hHh.", "hHhh", "hHhh"], 5, -2, p);
  else if (e === "fox") cv.stm(["h....", "hh...", "hfh..", "hffh.", "hfffh", "hHhhh"], 5, -4, { h: P.h, H: P.H, f: mix(P.h, [255, 235, 220], 0.55) });
  else if (e === "bunny") cv.stm(["sss", "sps", "sps", "sps", "sps", "sps", "sps", "sss", "sSs", "sss"], 6, -9, p);
  else if (e === "elf") cv.stm(["..s", "sss", ".ss"], 0, 9, p);
}

/* ---------- Cappelli e copricapo ---------- */
function drawHeadphones(cv, P, c, view) {
  const col = rgb(c.headphoneColor), dk = mulS(col, 0.75), lt = mulS(col, 1.2), base = [58, 58, 68];
  const mainBand = c.headphones === "led" ? base : col;
  cv.span(0, 8, 13, mainBand); cv.span(1, 6, 7, mainBand); cv.span(1, 14, 15, mainBand); cv.put(5, 2, mainBand); cv.put(16, 2, mainBand);
  cv.put(4, 3, mainBand); cv.put(4, 4, mainBand); cv.put(17, 3, mainBand); cv.put(17, 4, mainBand);
  for (let y = 5; y <= 8; y++) { cv.put(3, y, mainBand); cv.put(18, y, mainBand); }
  const cup = c.headphones === "led" ? col : dk;
  for (const L of [true, false]) {
    const f = (x) => (L ? x : BW - 1 - x);
    for (let y = 9; y <= 13; y++) for (let x = 1; x <= 3; x++) cv.put(f(x), y, x === 1 ? dk : cup);
    cv.span(9, f(1), f(1), lt); cv.put(f(2), 9, lt);
    if (c.headphones === "led") { const led = c.headphoneLed ? [250, 215, 100] : mulS(col, 1.0); for (let y = 10; y <= 12; y++) cv.put(f(2), y, y === 11 ? led : mulS(led, 0.85)); }
  }
  if (c.headphones === "cat") cv.stm(["h...", "hh..", "hHh.", "hHhh"], 4, -3, { h: P.h, H: P.H });
}
function drawHat(cv, P, c, view) {
  const hat = c.hat, hc = c.hatColor ? rgb(c.hatColor) : null;
  const back = view === "back";
  if (hat === "sun") {
    const st = hc || [232, 207, 154], dk = mulS(st, 0.82), band = hc ? [201, 95, 106] : [201, 95, 106];
    cv.stm(["...hhhhh", "..hhhhhh", ".hhhhhhh", ".bbbbbbb"], 3, -3, { h: mulS(st, 1.06), b: band });
    cv.span(1, 3, 18, band); cv.span(2, 0, 21, st); cv.span(3, 1, 20, dk);
    cv.span(-3, 8, 13, mulS(st, 1.06)); cv.span(-2, 7, 14, mulS(st, 1.06));
  } else if (hat === "cap") {
    const rd = hc || [201, 95, 106], dk = mulS(rd, 0.78);
    cv.span(-1, 8, 13, rd); cv.span(0, 6, 15, rd); cv.span(1, 5, 16, rd); cv.span(2, 5, 16, rd); cv.span(3, 4, 17, rd); cv.put(10, -1, dk); cv.put(11, -1, dk);
    cv.span(3, 4, 17, dk);
    if (!back) { cv.span(4, 4, 17, dk); cv.span(5, 6, 15, dk); cv.span(6, 8, 13, mulS(dk, 0.9)); } else { cv.span(4, 6, 15, dk); }
  } else if (hat === "beret") {
    const bc = hc || [138, 58, 74], dk = mulS(bc, 0.8);
    cv.span(-3, 10, 11, dk); cv.span(-2, 7, 14, bc); cv.span(-1, 5, 16, bc); cv.span(0, 3, 17, bc); cv.span(1, 2, 18, bc); cv.span(2, 3, 17, dk);
    cv.put(7, -1, mulS(bc, 1.15)); cv.put(8, -1, mulS(bc, 1.15));
  } else if (hat === "crown") {
    const g = [232, 195, 90], dk = mulS(g, 0.8);
    [7, 10, 11, 14].forEach((x) => { cv.put(x, -3, g); cv.put(x, -2, g); });
    cv.span(-1, 6, 15, g); cv.span(0, 6, 15, g); cv.span(1, 6, 15, dk); cv.put(10, 0, [232, 90, 110]); cv.put(11, 0, [232, 90, 110]); cv.put(7, 0, [130, 200, 230]); cv.put(14, 0, [130, 200, 230]);
  } else if (hat === "witch") {
    const wc = hc || [90, 74, 138], dk = mulS(wc, 0.78);
    cv.span(-10, 10, 11, wc); cv.span(-9, 10, 12, wc); cv.span(-8, 9, 12, wc); cv.span(-7, 9, 12, wc); cv.span(-6, 8, 13, wc); cv.span(-5, 8, 13, wc);
    cv.span(-4, 7, 14, wc); cv.span(-3, 7, 14, wc); cv.span(-2, 6, 15, wc); cv.span(-1, 6, 15, [224, 138, 58]); cv.span(0, 6, 15, wc);
    cv.span(1, 0, 21, dk); cv.span(2, 1, 20, dk); cv.put(11, -1, [250, 215, 100]); cv.put(10, -1, [250, 215, 100]);
  } else if (hat === "ears") {
    const e = hc || [232, 180, 189], i2 = mulS(e, 1.12);
    cv.stm(["..e", ".ee", "eie", "eie", "eee"], 4, -4, { e: e, i: i2 });
    cv.span(0, 7, 14, mulS(e, 0.85));
  } else if (hat === "bow") {
    const b = hc || [232, 122, 154], dk = mulS(b, 0.78);
    cv.st(["bb...bb", "bbb.bbb", "bbddbbb", "bbb.bbb", "bb...bb"], 12, -2, { b: b, d: dk });
  } else if (hat === "flowers") {
    const cols = [[255, 170, 166], [255, 241, 168], [181, 200, 255], [243, 199, 192], [255, 255, 255]];
    [6, 9, 12, 15].forEach((x, i) => { cv.rect(x, 0, 2, 2, cols[i % 5]); cv.put(x, 0, mulS(cols[i % 5], 1.0)); });
    cv.rect(5, 2, 1, 1, [111, 164, 94]); cv.rect(8, 2, 1, 1, [111, 164, 94]); cv.rect(11, 2, 1, 1, [111, 164, 94]); cv.rect(14, 2, 1, 1, [111, 164, 94]); cv.rect(16, 2, 1, 1, [111, 164, 94]);
  } else if (hat === "hood") {
    const hd = mulS(rgb(c.topColor), 0.86), hdk = mulS(rgb(c.topColor), 0.7);
    if (back) {
      cv.span(-1, 8, 13, hd); cv.span(0, 6, 15, hd);
      for (let y = 1; y <= 15; y++) { const r = SIL[y]; cv.span(y, Math.max(2, r[0] - 1), Math.min(19, r[1] + 1), y > 12 ? hdk : hd); }
      cv.span(16, 6, 15, hdk);
    } else {
      cv.span(-1, 8, 13, hd); cv.span(0, 6, 15, hd);
      for (let y = 1; y <= 15; y++) { const r = SIL[y]; const xl = Math.max(2, r[0] - 1), xr = Math.min(19, r[1] + 1);
        const fl = y >= 4 ? 6 : 99, fr = y >= 4 ? 15 : -1; /* apertura del viso: x 6..15 da riga 4 */
        for (let x = xl; x <= xr; x++) if (!(x >= fl && x <= fr)) cv.put(x, y, x === 5 || x === 16 ? hdk : hd); }
      cv.span(3, 5, 16, hd);
      for (let y = 4; y <= 14; y++) { cv.put(5, y, hdk); cv.put(16, y, hdk); }
    }
  }
}

/* ---------- Mantello, ali, zaino (livelli dietro/sopra al corpo) ---------- */
function drawCape(cv, P, c, view) {
  const col = rgb(c.capeColor), dk = mulS(col, 0.75), lt = mulS(col, 1.15);
  const len = { short: 7, fairy: 10, long: 13 }[c.cape] || 7, front = view === "front";
  for (let k = 0; k <= len; k++) {
    const y = 16 + k, fl = Math.floor(k / 3), xl = (front ? 4 : 5) - fl, xr = BW - 1 - xl;
    const hem = k === len || (c.cape === "fairy" && k >= len - 2 && ((y & 1) === 0));
    const edge = c.cape === "fairy" && k === len ? 2 : 0;
    cv.span(y, xl + edge, xr - edge, hem ? dk : (k === 0 ? dk : col));
    if (!hem && k > 0) { cv.put(xl, y, dk); cv.put(xr, y, dk); }
  }
  cv.span(16, 7, 14, dk);
  if (!front) { cv.put(10, 16, [232, 195, 90]); cv.put(11, 16, [232, 195, 90]); cv.span(17, 9, 12, lt); }
}
const WING_ART = {
  fairy: ["......vvv..", "....vvuuwv.", "..vvuuuuwwv", ".vuuuuuwwwv", ".vuuuuwwwwv", "vuuuuwwwwwv", "vuuuwwwwwwv", ".vuwwwwwwv.", "..vvwwwwvv.", "....vvvvv..",
    "....vwwwwv.", "...vwwwwwv.", "...vwwwwv..", "....vwwv...", ".....vv...."],
  bat: ["..........v", ".........vw", "......v.vww", "....v.vwwww", "..v.vwwwwww", ".vwvwwwwwww", "vwwwwwwwwwv", "vwwv.wwwwv.", ".v...vwwv..", "........v.."],
  angel: [".......vv..", "......vwwv.", ".....vwwwwv", "....vwwwwwv", "...vwwwwwwv", "..vwwwwwwwv", ".vwwwwwwwwv", ".vwwwwwwwwv", "vwwwwwwwwv.", "vwwuwwwwwv.", ".vwwwwwwv..", "..vwwwwv...", "...vwwv....", "....vv....."]
};
function drawWings(cv, P, c, view) {
  const base = c.wings === "bat" ? [58, 58, 68] : c.wings === "angel" ? [242, 242, 242] : rgb(c.wingColor);
  const pal = { w: base, v: mulS(base, c.wings === "bat" ? 0.62 : 0.74), u: mulS(base, 1.2) };
  const art = WING_ART[c.wings]; if (!art) return;
  const y0 = c.wings === "bat" ? 12 : c.wings === "angel" ? 8 : 9;
  cv.stm(art, view === "front" ? -6 : -5, y0, pal);
}
function drawBackpackBehind(cv, P, c) {   // vista frontale: sacca dietro al corpo
  const ac = rgb(c.accessoryColor), dk = mulS(ac, 0.75);
  cv.rect(3, 18, 16, 10, ac); cv.span(18, 3, 18, dk); cv.span(19, 3, 18, dk); cv.rect(3, 26, 16, 1, dk); cv.rect(3, 27, 16, 1, dk);
}
function drawBackpackFront(cv, P, c) {    // vista frontale: spallacci sopra al torso
  const dk = mulS(rgb(c.accessoryColor), 0.7);
  for (let y = 17; y <= 22; y++) { cv.put(7, y, dk); cv.put(14, y, dk); }
}
function drawBackpackBack(cv, P, c) {     // vista da dietro: zaino sopra al torso
  const ac = rgb(c.accessoryColor), dk = mulS(ac, 0.72), lt = mulS(ac, 1.15);
  cv.rect(5, 17, 12, 10, ac); cv.rect(5, 17, 12, 3, dk); cv.rect(7, 22, 8, 4, dk); cv.rect(8, 23, 6, 2, lt); cv.rect(10, 19, 2, 2, [232, 195, 90]);
}

/* ---------- CORPO ---------- */
const ARMS_F = [          // maniche (a), polsini (m), mani (S): sinistra; la destra si specchia
  "......a.", "......a.", ".....aa.", ".....aa.", "....aaa.", "....mm..", "....SS.."];
function drawLegsAndShoes(cv, P, c, frame, legCol, view) {
  const lift = [frame === 1 ? 1 : 0, frame === 2 ? 1 : 0];
  [[8, 0], [12, 1]].forEach((q) => {
    const x = q[0], l = lift[q[1]];
    const bt = c.bottomType, isDress = c.outfitStyle === "dress";
    const legMain = (isDress || bt === "skirt" || bt === "longskirt") ? P.S : (bt === "shorts" ? P.d : P.d);
    const longs = !isDress && bt === "longskirt";
    for (let y = 27; y <= 28 - l; y++) {
      let col = legMain;
      if (!isDress && bt === "shorts" && y === 28) col = P.S;
      if (isDress || bt === "skirt") col = P.S;
      if (longs) continue;
      cv.span(y, x, x + 1, col);
    }
    const sy = 29 - l;
    cv.put(x, sy, P.o); cv.put(x + 1, sy, P.o);
    cv.put(q[1] ? x : x + 1, sy, P.O);
  });
  cv.noOutline(7, 29); cv.noOutline(14, 29);
}
function drawBottoms(cv, P, c, view) {
  const bt = c.bottomType, os = c.outfitStyle;
  if (os === "dress") return;
  const y0 = 24;
  if (os === "overalls") cv.span(23, 7, 14, P.d);
  const cut = bt === "skirt" || bt === "longskirt";
  cv.span(y0, 7, 14, P.d);
  if (bt === "pants" || bt === "shorts") { cv.span(25, 7, 14, P.d); cv.span(26, 7, 14, P.d); }
  else if (bt === "skirt") { cv.span(25, 6, 15, P.d); cv.span(26, 6, 15, P.D); }
  else if (bt === "longskirt") { cv.span(25, 6, 15, P.d); cv.span(26, 6, 15, P.d); cv.span(27, 6, 15, P.d); cv.span(28, 6, 15, P.D); }
  if (!cut) { cv.span(24, 7, 14, P.d); }
}
function drawTorso(cv, P, c, view) {
  const os = c.outfitStyle, f = view === "front";
  const pal = { a: P.a, m: P.m, d: P.d, l: f ? P.l : P.d, L: P.L, S: P.S, h: P.h, t: P.t, D: P.D };
  const arms = (rows) => { /* maniche + polsini + mani, specchiate */
    cv.stm(ARMS_F.map((r) => r), 0, 16, { a: P.a, m: P.m, S: P.S });
  };
  if (os === "dress" || os === "overalls") {
    cv.st([
      "......ad......da......", "......addaaaadda......", ".....aaddllllddaa.....", ".....aa.dddddd.aa.....", "....aaa.dddddd.aaa....",
      "....mm.LddddddL.mm....", "....SS.LddddddL.SS....", ".......dddddddd.......", ".....h.dddddddd.h.....", ".......dddddddd......."], 0, 16, pal);
    if (os === "dress") cv.span(26, 7, 14, P.m);
    cv.stm(["", "", "", "", "", "", ""], 0, 0, {});
    if (os === "overalls") { cv.put(8, 19, P.G); cv.put(13, 19, P.G); }
    if (os === "dress" && !f) cv.span(18, 9, 12, P.d);
    cv.put(5, 24, P.h); cv.put(16, 24, P.h);
  } else {
    cv.st([
      "......aa......aa......", "......aaammmmaaa......", ".....aaaaaaaaaaaa.....", ".....aa.aaaaaa.aa.....", "....aaa.aaaaaa.aaa....",
      "....mm.aaaaaaaa.mm....", "....SS.aaaaaaaa.SS....", ".......mmmmmmmm......."], 0, 16, pal);
    cv.put(5, 24, P.h); cv.put(16, 24, P.h);
    if (os === "hoodie") {
      cv.span(17, 7, 14, P.m); cv.span(18, 8, 13, P.m);
      if (f) { cv.put(9, 19, [246, 241, 230]); cv.put(9, 20, [246, 241, 230]); cv.put(12, 19, [246, 241, 230]); cv.put(12, 20, [246, 241, 230]); cv.span(22, 8, 13, P.m); cv.span(23, 7, 14, P.m); }
      else { cv.span(19, 8, 13, P.m); cv.span(20, 9, 12, P.m); }
    } else if (os === "sailor") {
      if (f) { cv.put(7, 17, P.d); cv.put(8, 17, P.d); cv.put(13, 17, P.d); cv.put(14, 17, P.d); cv.put(8, 18, P.d); cv.put(9, 18, P.d); cv.put(12, 18, P.d); cv.put(13, 18, P.d); cv.put(9, 19, P.d); cv.put(12, 19, P.d);
        cv.rect(10, 19, 2, 2, P.R); cv.put(10, 21, mulS(P.R, 0.8)); cv.put(11, 21, mulS(P.R, 0.8)); }
      else { cv.span(17, 7, 14, P.d); cv.span(18, 7, 14, P.d); cv.span(19, 8, 13, P.d); cv.span(20, 8, 13, P.D); }
    } else if (os === "pajama") {
      [[8, 19], [11, 20], [13, 21], [9, 21], [12, 22], [8, 23], [10, 18], [13, 19]].forEach((q) => cv.put(q[0], q[1], P.t));
    } else if (os === "explorer") {
      cv.rect(7, 17, 2, 6, P.d); cv.rect(13, 17, 2, 6, P.d); cv.rect(7, 20, 2, 2, P.D); cv.rect(13, 20, 2, 2, P.D);
      cv.span(23, 7, 14, P.B); cv.put(10, 23, P.G); cv.put(11, 23, P.G);
    }
  }
  /* pantaloni / gonne + gambe + scarpe */
  drawBottoms(cv, P, c, view);
}
function drawNeckStuff(cv, P, c, view) {
  const f = view === "front";
  if (c.necklaces === "chain" && f) { const g = rgb(c.necklaceColor); cv.span(17, 9, 12, g); cv.put(10, 18, mulS(g, 0.8)); cv.put(11, 18, mulS(g, 0.8)); }
  else if (c.necklaces === "pearl" && f) { const g = rgb(c.necklaceColor); [9, 11].forEach((x) => cv.put(x, 17, [246, 241, 230])); [10, 12].forEach((x) => cv.put(x, 17, g)); cv.put(10, 18, [246, 241, 230]); cv.put(11, 18, [246, 241, 230]); }
  else if (c.necklaces === "flower" && f) { const g = rgb(c.necklaceColor); cv.span(17, 9, 12, g); cv.put(10, 18, [232, 122, 154]); cv.put(11, 18, [232, 122, 154]); cv.put(10, 19, [250, 215, 100]); cv.put(11, 19, [232, 122, 154]); }
  else if (c.necklaces !== "none" && !f) { const g = rgb(c.necklaceColor); cv.span(16, 9, 12, g); }
  const ac = rgb(c.accessoryColor), dk = mulS(ac, 0.75);
  if (c.accessory === "scarf") {
    cv.span(17, 7, 14, ac); cv.span(18, 7, 14, ac); cv.span(17, 9, 12, mulS(ac, 1.12));
    if (f) { for (let y = 19; y <= 24; y++) cv.span(y, 12, 14, y === 24 ? dk : ac); cv.span(21, 12, 14, dk); }
  } else if (c.accessory === "bell") {
    cv.span(17, 8, 13, ac); cv.span(16, 8, 13, dk);
    if (f) { cv.rect(10, 18, 2, 2, P.G); cv.span(20, 10, 11, [184, 148, 58]); }
  }
}

/* ---------- Composizione ---------- */
function build(cRaw, view, frame) {
  const c = sanitize(cRaw);
  view = view === "back" ? "back" : "front"; frame = frame | 0;
  const P = palette(c), cv = Canvas(), front = view === "front";
  const hatHood = c.hat === "hood";
  /* dietro al corpo */
  if (front) {
    if (c.wings !== "none") drawWings(cv, P, c, view);
    if (c.cape !== "none") drawCape(cv, P, c, view);
    if (c.accessory === "backpack") drawBackpackBehind(cv, P, c);
  }
  /* corpo */
  drawTorso(cv, P, c, view);
  cv.stm(ARMS_F, 0, 16, { a: P.a, m: P.m, S: P.S });
  cv.put(3, 19, K_COL); cv.put(18, 19, K_COL);
  drawLegsAndShoes(cv, P, c, frame, null, view);
  if (!front) {
    if (c.wings !== "none") drawWings(cv, P, c, view);
    if (c.cape !== "none") drawCape(cv, P, c, view);
    if (c.accessory === "backpack") drawBackpackBack(cv, P, c);
  } else if (c.accessory === "backpack") drawBackpackFront(cv, P, c);
  drawNeckStuff(cv, P, c, view);
  /* testa */
  drawHeadSkin(cv, P, view);
  if (front) { drawFace(cv, P, c); }
  if (c.ears !== "human") drawEars(cv, P, c);
  if (front) drawHairFront(cv, P, c); else drawHairBack(cv, P, c);
  if (front) {
    if (c.mask === "surgical") drawSurgicalMask(cv, P, c);
    if (c.glasses !== "none") drawGlasses(cv, c.glasses); else if (c.accessory === "glasses") drawGlasses(cv, "round");
  }
  if (c.earrings !== "none") drawEarrings(cv, c.earrings);
  if (c.headphones !== "none") drawHeadphones(cv, P, c, view);
  if (c.hat !== "none") drawHat(cv, P, c, view);
  cv.outline();
  return cv;
}

/* pixel → <canvas> */
function toCanvas(cv) {
  const doc = global.document; if (!doc) return null;
  const el = doc.createElement("canvas"); el.width = W; el.height = H;
  const g = el.getContext("2d"); const id = g.createImageData(W, H);
  for (let i = 0; i < W * H; i++) { const p = cv.buf[i]; if (p) { id.data[i * 4] = p[0]; id.data[i * 4 + 1] = p[1]; id.data[i * 4 + 2] = p[2]; id.data[i * 4 + 3] = 255; } }
  g.putImageData(id, 0, 0);
  return el;
}
function buildCanvas(c, view, frame) { return toCanvas(build(c, view, frame)); }

const KEYS = Object.keys(DEFAULTS);
function key(c, view, frame) { return "ch|" + view + "|" + (frame | 0) + "|" + KEYS.map((k) => c[k]).join("|"); }

global.LHChar = { W, H, OX, OY, BW, BH, OPT, PRESETS, DEFAULTS, sanitize, palette, build: buildCanvas, buildPixels: build, key, KEYS };
})(typeof window !== "undefined" ? window : globalThis);

