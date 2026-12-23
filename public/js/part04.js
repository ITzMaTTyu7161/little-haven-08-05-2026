(function () {
if (!new URLSearchParams(location.search).has("test")) return;
window.addEventListener("load", function () {
  var out = [];
  function log(s) { out.push(s); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function step(name, fn) {
    return Promise.resolve().then(fn).then(function () { log(name + ":OK"); })
      .catch(function (e) { log(name + ":FAIL(" + (e && e.message || e) + ")"); });
  }
  function assert(cond, msg) { if (!cond) throw new Error(msg || "assert"); }

  // ================= X1 · test della conservazione degli elementi fuori griglia 2D (PASS/FAIL) =================
  function xlog(name, fn) {
    return Promise.resolve().then(fn).then(function () { log("X1 " + name + " : PASS"); })
      .catch(function (e) { log("X1 " + name + " : FAIL(" + (e && e.message || e) + ")"); });
  }
  function jeq(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  var X1NOW = Date.now(); // istante fisso: le fixture devono essere identiche a ogni chiamata
  function x1fixture() {
    var now = X1NOW;
    return { schemaVersion: 2, petals: 12, area: "haven", unlockedFarm: true, playerCell: { x: 40, y: 30 },
      decorations: [{ uid: 1, type: "bench", x: 10, y: 10, rot: 0, area: "haven" }, { uid: 2, type: "bench", x: 10, y: 10, rot: 0, area: "grove" }, { uid: 3, type: "bench", x: 40, y: 30, rot: 0, area: "haven" }],
      plants: [{ uid: 1, x: 5, y: 5, type: "common", plantedAt: now - 1000, bonusMs: 9, watered: true, area: "haven" }, { uid: 2, x: 35, y: 25, type: "rose", plantedAt: now - 1000, bonusMs: 5, watered: false, area: "haven" }],
      blocks: [{ x: 12, y: 12, z: 2, type: "plank", area: "haven" }, { x: 30, y: 20, z: 0, type: "plank", area: "haven" }],
      tilledSoil: [{ x: 6, y: 6, wet: false, expires: now + 1e7, area: "haven" }, { x: 40, y: 10, wet: true, expires: now + 1e7, area: "haven" }],
      plantedTrees: [{ x: 3, y: 3, area: "haven" }, { x: 33, y: 30, area: "haven" }],
      farmAnimals: [{ uid: 1, kind: "chicken", x: 10, y: 10, readyAt: 5, fedAt: 6 }, { uid: 2, kind: "cow", x: 30, y: 10, readyAt: 0, fedAt: 0 }],
      nextPlantId: 3, nextDecoId: 4, nextFarmAnimalId: 3 };
  }
  function x1sig(s) { // firma ordinata dei contenuti, per confronti
    function n(a) { return (a || []).map(function (x) { return JSON.stringify(Object.keys(x).sort().reduce(function (r, k) { r[k] = x[k]; return r; }, {})); }).sort(); }
    return { d: n(s.decorations), p: n(s.plants), b: n(s.blocks), t: n(s.tilledSoil), r: n(s.plantedTrees), a: n(s.farmAnimals), pc: s.playerCell };
  }
  async function runX1_2D(H) {
    var san = H.sanitizeState;
    await xlog("2D: un animale dentro la griglia non fa fallire il caricamento (bug GRID_W)", function () {
      var s = san({ schemaVersion: 2, petals: 77, farmAnimals: [{ uid: 1, kind: "chicken", x: 10, y: 10, readyAt: 0, fedAt: 0 }] });
      assert(s.petals === 77 && s.farmAnimals.length === 1, "stato non caricato");
    });
    await xlog("2D: le liste contengono solo elementi dentro la griglia", function () {
      var s = san(x1fixture());
      assert(s.plants.length === 1 && s.blocks.length === 1 && s.tilledSoil.length === 1 && s.plantedTrees.length === 1, "conteggi 2D inattesi");
      assert(s.decorations.length === 2, "decorazioni di aree diverse sulla stessa cella: attese 2, trovate " + s.decorations.length);
    });
    await xlog("2D: conserva la terra zappata senza scadenza", function () {
      var s = san({ schemaVersion: 2, tilledSoil: [{ x: 8, y: 9, wet: true, area: "haven" }] });
      assert(s.tilledSoil.length === 1 && s.tilledSoil[0].wet && s.tilledSoil[0].expires === null, "terra zappata senza expires persa");
    });
    await xlog("2D: gli elementi fuori griglia sono conservati integralmente in offgrid", function () {
      var f = x1fixture(), s = san(f), og = s.offgrid;
      assert(og, "offgrid assente");
      assert(jeq(og.plants, [f.plants[1]]), "pianta diversa dall'originale");
      assert(jeq(og.blocks, [f.blocks[1]]), "blocco diverso dall'originale");
      assert(jeq(og.tilledSoil, [f.tilledSoil[1]]), "terra zappata diversa");
      assert(jeq(og.plantedTrees, [f.plantedTrees[1]]), "albero piantato diverso");
      assert(jeq(og.decorations, [f.decorations[2]]), "decorazione diversa");
    });
    await xlog("2D: l'animale fuori griglia resta intatto in offgrid e non diventa collidibile", function () {
      var f = x1fixture(), s = san(f), ch = s.farmAnimals.find(function (a) { return a.kind === "chicken"; });
      assert(s.farmAnimals.length === 1, "animale fuori griglia copiato nella lista visibile");
      assert(ch && ch.x === 10 && ch.y === 10 && ch.ox === undefined, "gallina modificata");
      assert(jeq(s.offgrid.farmAnimals, [f.farmAnimals[1]]), "mucca persa o modificata in offgrid");
    });
    await xlog("2D: salvare e ricaricare più volte non altera né duplica nulla", function () {
      var s1 = san(x1fixture()), cur = s1;
      for (var i = 0; i < 5; i++) cur = san(JSON.parse(JSON.stringify(cur)));
      assert(jeq(x1sig(s1), x1sig(cur)), "contenuti cambiati dopo 5 passaggi");
      assert(jeq(s1.offgrid, cur.offgrid), "offgrid cambiato dopo 5 passaggi");
    });
    await xlog("2D: posizione del personaggio fuori griglia ricordata e poi scartata se ci si muove", function () {
      var s = san(x1fixture());
      assert(s.offgrid.player && s.offgrid.player.x === 40 && s.offgrid.player.y === 30, "posizione vera non ricordata");
      var j = JSON.parse(JSON.stringify(s)); j.playerCell = { x: j.playerCell.x + 1, y: j.playerCell.y };
      var s2 = san(j);
      assert(!s2.offgrid || !s2.offgrid.player, "posizione vecchia non scartata dopo movimento");
    });
    await xlog("2D: un vecchio salvataggio senza elementi fuori griglia resta identico (nessun offgrid)", function () {
      var f = { schemaVersion: 2, petals: 5, plants: [{ uid: 1, x: 2, y: 2, type: "common", plantedAt: Date.now() - 5, bonusMs: 0, watered: false, area: "haven" }], decorations: [], blocks: [] };
      var s = san(f);
      assert(!s.offgrid && s.plants.length === 1 && s.petals === 5, "stato alterato");
    });
    await xlog("2D: i contatori degli id non regrediscono", function () {
      var s = san(x1fixture());
      assert(s.nextPlantId >= 3 && s.nextDecoId >= 4 && s.nextFarmAnimalId >= 3, "contatori: " + [s.nextPlantId, s.nextDecoId, s.nextFarmAnimalId]);
    });
    await xlog("2D: nessun falso allarme checksum con offgrid; manomissione ancora rilevata senza offgrid", function () {
      var s = san(x1fixture()); s.checksum = "deadbeef";
      assert(san(JSON.parse(JSON.stringify(s)))._checksumOk === true, "falso allarme con offgrid");
      var raw = JSON.parse(JSON.stringify(san({ schemaVersion: 2, petals: 3 }))); raw.checksum = H.computeSaveChecksum(san(raw)); // come fa saveGame
      assert(san(JSON.parse(JSON.stringify(raw)))._checksumOk === true, "checksum valido rifiutato");
      raw.petals = 4;
      assert(san(raw)._checksumOk === false, "manomissione non rilevata");
    });
    await xlog("2D: dati spazzatura in offgrid non causano errori", function () {
      var s = san({ schemaVersion: 2, petals: 1, offgrid: { plants: [null, 5, { x: "a" }, { x: 99, y: 99 }], decorations: "no", player: 7 } });
      assert(s.petals === 1 && !s.offgrid, "offgrid spazzatura mantenuto");
    });
  }
  async function runX1_3D(A) {
    var san = A.sanitizeState;
    function twoDForm() { // formato scritto dalla 2D (contratto con il 3D)
      var f = x1fixture();
      var out = JSON.parse(JSON.stringify(f));
      out.decorations = [f.decorations[0], f.decorations[1]]; out.plants = [f.plants[0]]; out.blocks = [f.blocks[0]];
      out.tilledSoil = [f.tilledSoil[0]]; out.plantedTrees = [f.plantedTrees[0]];
      out.farmAnimals = [f.farmAnimals[0]];
      out.playerCell = { x: 12, y: 13 };
      out.offgrid = { decorations: [f.decorations[2]], plants: [f.plants[1]], blocks: [f.blocks[1]], farmAnimals: [f.farmAnimals[1]], tilledSoil: [f.tilledSoil[1]], plantedTrees: [f.plantedTrees[1]], player: { x: 40, y: 30, sx: 12, sy: 13, area: "haven" } };
      return out;
    }
    await xlog("3D: la terra zappata senza scadenza sopravvive a salvataggio e caricamento", function () {
      var s = san({ schemaVersion: 2, tilledSoil: [{ x: 8, y: 9, wet: true, area: "haven" }, { x: 9, y: 9, wet: false, expires: null, area: "haven" }] });
      assert(s.tilledSoil.length === 2 && s.tilledSoil.every(function (t) { return t.expires === null; }), "terra senza expires scartata");
      var reloaded = san(JSON.parse(JSON.stringify(s)));
      assert(jeq(s.tilledSoil, reloaded.tilledSoil), "terra senza expires non sopravvive al reload");
    });
    await xlog("3D: reinserisce tutti gli elementi conservati dalla 2D", function () {
      var s = san(twoDForm()), ref = san(x1fixture());
      assert(!s.offgrid, "offgrid rimasto in memoria");
      var a = x1sig(s), b = x1sig(ref), bad = Object.keys(a).filter(function (k) { return !jeq(a[k], b[k]); });
      assert(!bad.length, "contenuti diversi in: " + bad.join(",") + " " + JSON.stringify(bad.map(function (k) { return [a[k], b[k]]; })).slice(0, 400));
    });
    await xlog("3D: ripristina l'animale offgrid e la posizione del personaggio", function () {
      var s = san(twoDForm()), co = s.farmAnimals.find(function (a) { return a.kind === "cow"; });
      assert(co.x === 30 && co.y === 10 && co.ox === undefined, "mucca non ripristinata: " + JSON.stringify(co));
      assert(s.playerCell.x === 40 && s.playerCell.y === 30, "posizione non ripristinata");
    });
    await xlog("3D: la posizione NON viene ripristinata se il personaggio si è mosso", function () {
      var f = twoDForm(); f.playerCell = { x: 13, y: 13 };
      var s = san(f);
      assert(s.playerCell.x === 13 && s.playerCell.y === 13, "posizione sovrascritta");
    });
    await xlog("3D: nessuna duplicazione se un elemento è già presente nelle liste", function () {
      var f = twoDForm(); f.plants.push(x1fixture().plants[1]); f.blocks.push(x1fixture().blocks[1]);
      var s = san(f);
      assert(s.plants.length === 2 && s.blocks.length === 2, "duplicati: " + s.plants.length + "/" + s.blocks.length);
    });
    await xlog("3D: caricare e salvare più volte è stabile (idempotente)", function () {
      var s1 = san(twoDForm()), cur = s1;
      for (var i = 0; i < 5; i++) cur = san(JSON.parse(JSON.stringify(cur)));
      assert(jeq(x1sig(s1), x1sig(cur)), "contenuti cambiati");
    });
    await xlog("3D: decorazioni di aree diverse sulla stessa cella sono entrambe conservate", function () {
      var s = san(x1fixture());
      assert(s.decorations.length === 3, "attese 3, trovate " + s.decorations.length);
    });
    await xlog("3D: vecchio salvataggio senza offgrid invariato", function () {
      var s = san({ schemaVersion: 2, petals: 9, farmAnimals: [{ uid: 1, kind: "cow", x: 30, y: 10, readyAt: 0, fedAt: 0 }] });
      assert(s.petals === 9 && s.farmAnimals.length === 1 && s.farmAnimals[0].x === 30, "alterato");
    });
    await xlog("3D: nessun falso allarme checksum con offgrid, dati spazzatura ignorati", function () {
      var f = twoDForm(); f.checksum = "deadbeef";
      assert(san(f)._checksumOk === true, "falso allarme");
      var s = san({ schemaVersion: 2, petals: 2, offgrid: { plants: [null, 7, { x: "a" }], decorations: "no", player: 3 } });
      assert(s.petals === 2 && s.plants.length === 0, "spazzatura non ignorata");
    });
  }

  (async function () {
    var A = window.LittleHaven3D;
    var st = A ? A.getState() : null;
    var R = A ? A.R : null;
    log("api:" + !!A);
    if (!A && window.LittleHaven) { log("vista:2D"); await runX1_2D(window.LittleHaven); finish(); return; }
    if (!A) { finish(); return; }
    var ho = document.getElementById("helpOverlay"); if (ho) ho.classList.remove("open");

    await step("moveW", async function () {
      var x0 = R.pos.x, z0 = R.pos.z;
      R.keys.KeyW = true; await wait(1100); R.keys.KeyW = false;
      var d = Math.hypot(R.pos.x - x0, R.pos.z - z0);
      log("  moveDist=" + d.toFixed(2));
      assert(d > 0.4, "player did not move, d=" + d);
    });
    await step("sprintStamina", async function () {
      R.stamina = 1; R.exhausted = false;
      R.keys.KeyW = true; R.keys.ShiftLeft = true;
      for (var i = 0; i < 60; i++) A.updateMovement(1 / 60); // drain deterministico: 1s di sprint
      var midStam = R.stamina, midMoving = R.moving;
      R.keys.KeyW = false; R.keys.ShiftLeft = false;
      log("  staminaAfter1sSprint=" + (midStam || 0).toFixed(2) + " moving=" + midMoving);
      assert(R.stamina < 0.9, "stamina did not drain while sprinting (direct updateMovement)");
      R.stamina = 1;
    });
    // find cells by scanning targets in haven
    var found = {};
    for (var y = 2; y < 36 && !(found.tree && found.rock && found.wild && found.bed); y++) {
      for (var x = 2; x < 48; x++) {
        var t = A.targetForCell({ x: x, y: y });
        if (!t) continue;
        if (!found.tree && t.kind === "tree") found.tree = { x: x, y: y };
        if (!found.rock && t.kind === "rock") found.rock = { x: x, y: y };
        if (!found.wild && t.kind === "wild") found.wild = { x: x, y: y, id: t.id };
        if (!found.bed && t.kind === "bed") found.bed = { x: x, y: y };
        if (found.tree && found.rock && found.wild && found.bed) break;
      }
    }
    log("  found tree=" + !!found.tree + " rock=" + !!found.rock + " wild=" + !!found.wild + " bed=" + !!found.bed);
    await step("harvestTree", function () {
      assert(found.tree, "no tree cell");
      var before = st.resources.wood || 0;
      st.hotbarSel = 2; st.emptyHand = false; // evita la mano vuota da ri-pressione sullo stesso slot
      A.selectHotbar(0);
      R.target = { kind: "tree", cell: found.tree };
      A.doInteract();
      log("  wood " + before + "->" + (st.resources.wood || 0));
      assert((st.resources.wood || 0) > before, "wood not gained");
    });
    await step("harvestRock", function () {
      assert(found.rock, "no rock cell");
      var beforeTot = (st.resources.stone || 0) + (st.resources.copper || 0) + (st.resources.iron || 0) + (st.resources.gold || 0) + (st.resources.crystal || 0);
      A.selectHotbar(2);
      R.target = { kind: "rock", cell: found.rock };
      A.doInteract();
      var afterTot = (st.resources.stone || 0) + (st.resources.copper || 0) + (st.resources.iron || 0) + (st.resources.gold || 0) + (st.resources.crystal || 0);
      log("  minerals " + beforeTot + "->" + afterTot);
      assert(afterTot > beforeTot, "minerals not gained");
    });
    await step("wildShears", function () {
      assert(found.wild, "no wild cell");
      A.selectHotbar(1);
      R.target = { kind: "wild", cell: { x: found.wild.x, y: found.wild.y }, id: found.wild.id };
      var p0 = st.petals || 0;
      A.doInteract();
      log("  petals " + p0 + "->" + (st.petals || 0) + " discovered=" + st.discovered.includes(found.wild.id));
      assert(st.discovered.includes(found.wild.id), "flower not discovered");
    });
    await step("plantWaterHarvest", function () {
      assert(found.bed, "no bed cell");
      A.selectHotbar(0); A.selectHotbar(0); // empty hand
      var plants0 = st.plants.length;
      R.target = { kind: "bed", cell: found.bed };
      A.doInteract();
      assert(st.plants.length === plants0 + 1, "seed not planted");
      var p = st.plants[st.plants.length - 1];
      assert(p.area === "haven", "plant area wrong: " + p.area);
      // water it
      var t2 = A.targetForCell({ x: p.x, y: p.y });
      log("  afterPlantTarget=" + (t2 && t2.kind));
      R.target = { kind: "plantWater", cell: { x: p.x, y: p.y } };
      A.doInteract();
      assert(p.watered === true, "plant not watered");
      // force mature and harvest
      p.plantedAt = Date.now() - 10000000;
      var harv0 = st.stats.harvested || 0;
      R.target = { kind: "plantMature", cell: { x: p.x, y: p.y } };
      A.doInteract();
      log("  harvestedStat " + harv0 + "->" + (st.stats.harvested || 0));
      assert((st.stats.harvested || 0) > harv0, "plant not harvested");
    });
    await step("tillAndSapling", function () {
      st.resources.sapling = (st.resources.sapling || 0) + 2;
      A.selectHotbar(3); // hoe
      var tilled0 = st.tilledSoil.length;
      var placed = false;
      var cands = [[14,16],[15,16],[13,17],[16,15],[12,18],[18,16]];
      for (var i = 0; i < cands.length && !placed; i++) {
        R.target = { kind: "ground", cell: { x: cands[i][0], y: cands[i][1] } };
        A.doInteract();
        placed = st.tilledSoil.length > tilled0;
      }
      log("  tilled " + tilled0 + "->" + st.tilledSoil.length);
      assert(placed, "till failed on all candidate cells");
      A.selectHotbar(0); A.selectHotbar(0); // empty hand
      var trees0 = st.plantedTrees.length;
      var sap = false;
      for (var j = 0; j < cands.length && !sap; j++) {
        R.target = { kind: "ground", cell: { x: cands[j][0], y: cands[j][1] } };
        A.doInteract();
        sap = st.plantedTrees.length > trees0;
      }
      log("  plantedTrees " + trees0 + "->" + st.plantedTrees.length);
      assert(sap, "sapling planting failed");
    });
    await step("panels", function () {
      A.selectHotbar(4);
      assert(document.getElementById("invPanel").classList.contains("open"), "inv panel did not open");
      assert(document.getElementById("invPanel").innerHTML.includes("Mercato"), "shop missing in inv");
      A.selectHotbar(4);
      A.selectHotbar(6);
      assert(document.getElementById("questPanel").classList.contains("open"), "quest panel did not open");
      A.selectHotbar(6);
      document.getElementById("btnSettings").click();
      assert(document.getElementById("stylePanel").classList.contains("open"), "style panel did not open");
      document.getElementById("btnSettings").click();
      assert(!document.getElementById("stylePanel").classList.contains("open"), "style panel did not close");
      var ab = document.getElementById("btnAbility");
      assert(!!ab, "btnAbility missing");
    });
    await step("buildPickerAndPlace", function () {
      A.toggleBuildMode(true);
      var pk = document.getElementById("buildPicker");
      assert(pk.classList.contains("open"), "build picker did not open");
      assert(pk.innerHTML.includes("data-build-undo"), "undo button missing in picker");
      var decoId = Object.keys(st.decoStock).find(function (k) { return true; });
      st.decoStock[decoId] = (st.decoStock[decoId] || 0) + 1;
      assert(A.enterPlacement(decoId), "enterPlacement failed");
      var done = false;
      for (var y = 8; y < 40 && !done; y++) for (var x = 8; x < 60 && !done; x++) {
        if (A.placementValid3D(decoId, { x: x, y: y }, 0)) { A.tryPlaceAt({ x: x, y: y }); done = true; }
      }
      assert(done, "could not place deco anywhere");
      var nDeco = st.decorations.length;
      A.undoBuild();
      assert(st.decorations.length === nDeco - 1, "undo placement failed: " + st.decorations.length + " vs " + (nDeco - 1));
      A.redoBuild();
      assert(st.decorations.length === nDeco, "redo placement failed");
      A.toggleBuildMode(false);
    });
    await step("abilityMochi", function () {
      st.ownedPets = ["mochi"]; st.activePets = ["mochi"]; st.petSlots = Math.max(st.petSlots || 1, 1);
      R.abilityCd = {};
      var r = A.useAbility();
      log("  useAbility=" + r + " beacon=" + !!R.beacon);
      assert(r === true || !!R.beacon, "mochi ability returned " + r);
    });
    await step("portals", async function () {
      st.unlockedGrove = true; st.quests.groveDone = true;
      R.target = { kind: "portal", cell: { x: 40, y: 30 } };
      A.doInteract();
      log("  areaAfterPortal=" + st.area);
      assert(st.area === "grove", "portal to grove failed");
      await wait(300);
      R.target = { kind: "grotto", cell: { x: 4, y: 4 } };
      A.doInteract();
      log("  areaAfterGrotto=" + st.area);
      assert(st.area === "haven", "grotto return failed");
    });
    await step("farmRoundTrip", function () {
      st.unlockedFarm = true; st.quests.farmDone = true;
      R.target = { kind: "farmPortal", cell: { x: 64, y: 30 } };
      A.doInteract();
      log("  areaAfterFarmPortal=" + st.area);
      assert(st.area === "farm", "farm portal failed");
      R.target = { kind: "farmReturn", cell: { x: 10, y: 10 } };
      A.doInteract();
      log("  areaAfterFarmReturn=" + st.area);
      assert(st.area === "haven", "farm return failed");
    });
    await step("dailyReward", function () {
      A.updateDailyTick(10); // seed/refresh
      // Deterministico: i tick del frame possono aver già completato/pagato d_plant durante gli step precedenti.
      st.dailyDone = (st.dailyDone || []).filter(function (id) { return id !== "d_plant"; });
      if (st.dailyBase) st.dailyBase.planted = st.stats.planted || 0;
      var p0 = st.petals || 0;
      st.stats.planted = (st.stats.planted || 0) + 6;
      A.updateDailyTick(10);
      log("  petalsForDaily " + p0 + "->" + (st.petals || 0) + " dailyDone=" + JSON.stringify(st.dailyDone));
      assert(st.dailyDone.includes("d_plant"), "d_plant not completed");
      assert((st.petals || 0) > p0, "daily reward not paid");
    });
    await step("fishingExpire", function () {
      R.pos.x = 69; R.pos.z = 34; // vicino al laghetto (cella 35,18)
      A.startFishing({ x: 35, y: 18 });
      assert(!!R.fishing, "fishing did not start");
      R.fishing.biteAt = Date.now() - 1; R.fishing.stage = "wait";
      A.updateFishingTick();
      assert(R.fishing && R.fishing.stage === "bite", "bite stage not reached");
      R.fishing.windowEnd = Date.now() - 1;
      A.updateFishingTick();
      assert(!R.fishing, "bite did not expire");
    });
    await step("saveChecksumCycle", function () {
      A.saveGame();
      assert(st.checksum === A.computeSaveChecksum(A.parseImportSave3D(A.serializeSave3D())), "stored checksum != canonical checksum");
      var clean = A.parseImportSave3D(A.serializeSave3D());
      assert(clean && clean._checksumOk === true, "clean import checksumOk != true");
      var raw = JSON.parse(A.serializeSave3D());
      raw.petals = (raw.petals || 0) + 999;
      var tampered = A.parseImportSave3D(JSON.stringify(raw));
      log("  tamperedOk=" + (tampered && tampered._checksumOk));
      assert(tampered && tampered._checksumOk === false, "tampered save not detected");
    });
    await step("a11yAndTouch", async function () {
      var slots = document.querySelectorAll("button.hotbar-slot");
      log("  hotbarButtons=" + slots.length);
      assert(slots.length === 7, "hotbar slots are not 7 buttons");
      assert(slots[0].getAttribute("aria-label"), "slot missing aria-label");
      var bi = document.getElementById("btnInteract");
      assert(!!bi, "btnInteract missing");
      bi.click(); // doInteract senza target: toast, nessun crash
      var savedChip = document.querySelector('[data-hud="saved"]');
      assert(!!savedChip, "saved chip missing");
      log("  savedChip='" + savedChip.textContent + "'");
      var cv = document.getElementById("c3d");
      var r = cv.getBoundingClientRect();
      var asp = r.width / Math.max(1, r.height);
      var winAsp = innerWidth / Math.max(1, innerHeight);
      log("  canvasRect=" + Math.round(r.width) + "x" + Math.round(r.height) + " aspect=" + asp.toFixed(2) + " winAsp=" + winAsp.toFixed(2) + " aria=" + cv.getAttribute("role"));
      assert(cv.getAttribute("role") === "img", "canvas role missing");
      assert(r.width >= innerWidth * 0.95 && r.height >= innerHeight * 0.95, "canvas does not fill the window");
      assert(Math.abs(asp - winAsp) < 0.12, "canvas aspect distorted vs window: " + asp + " vs " + winAsp);
      assert(!!document.getElementById("btnSettings"), "btnSettings missing");
      assert(!document.getElementById("btnFull") && !document.getElementById("btnHelp") && !document.getElementById("btnExportQuick"), "top-right cluster not decluttered");
    });
    await step("confirmModal", async function () {
      var p = A.confirmCustom("Test conferma?");
      assert(document.getElementById("confirmOverlay").classList.contains("open"), "confirm overlay did not open");
      A.closeConfirm(true);
      var v = await p;
      assert(v === true, "confirm resolved " + v);
      var p2 = A.confirmCustom("Test annulla?");
      document.getElementById("confirmNo").click();
      assert((await p2) === false, "confirmNo did not resolve false");
    });
    await step("chapters", function () {
      st.quests.groveDone = true; st.quests.farmDone = true;
      var p0 = st.petals || 0;
      A.updateDailyTick(10);
      log("  chapters=" + JSON.stringify(st.chapters) + " petals " + p0 + "->" + (st.petals || 0));
      assert(st.chapters.includes("ch1"), "ch1 not completed");
      assert(st.chapters.includes("ch3"), "ch3 not completed");
      A.renderQuestPanel();
      assert(document.getElementById("questPanel").innerHTML.includes("storia di Little Haven"), "chapters section missing in quest panel");
    });
    await step("settingsNavAndLabels", function () {
      document.getElementById("btnSettings").click();
      var jumps = document.querySelectorAll("[data-sec-jump]");
      log("  secJumps=" + jumps.length);
      assert(jumps.length >= 5, "settings nav missing");
      jumps[jumps.length - 1].click(); // Salvataggi: scrollIntoView
      document.getElementById("btnSettings").click();
      var labs = document.querySelectorAll(".hotbar-slot .lab");
      var firstLab = labs.length ? labs[0].textContent : "";
      log("  hotbarLabels=" + labs.length + " first='" + firstLab + "'");
      assert(labs.length === 7 && firstLab.length > 0, "hotbar text labels missing");
    });
    await step("textScaleScoped", function () {
      var old = st.textScale;
      st.textScale = 1.25;
      A.applyTextScale();
      var hudZoom = document.getElementById("hud").style.zoom;
      var bodyZoom = document.body.style.zoom;
      log("  hudZoom=" + hudZoom + " bodyZoom='" + bodyZoom + "'");
      assert(hudZoom === "1.25", "hud zoom not applied");
      assert(bodyZoom !== "1.25", "body zoom still used");
      st.textScale = old; A.applyTextScale();
    });
    await step("focusTrap", async function () {
      A.selectHotbar(4); // apre zaino (focus su Chiudi)
      await wait(120);
      var panel = document.getElementById("invPanel");
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "Tab" }));
      var inside = panel.contains(document.activeElement);
      log("  activeInsideAfterTab=" + inside);
      assert(inside, "focus escaped the open panel on Tab");
      A.selectHotbar(4); // chiude
    });
    await step("conflictPrompt", async function () {
      var raw = JSON.parse(A.serializeSave3D());
      raw.savedAt = Date.now() + 100000;
      raw.petals = (raw.petals || 0) + 500;
      var pBefore = st.petals || 0;
      window.dispatchEvent(new StorageEvent("storage", { key: "little-haven-save-v2", newValue: JSON.stringify(raw) }));
      await wait(400);
      var ov = document.getElementById("confirmOverlay");
      assert(ov.classList.contains("open"), "conflict prompt did not open");
      document.getElementById("confirmNo").click();
      await wait(120);
      log("  petalsAfterDecline=" + (st.petals || 0) + " before=" + pBefore);
      assert((st.petals || 0) === pBefore, "state synced despite declining the conflict prompt");
    });
    await step("debugOverlay", async function () {      window.dispatchEvent(new KeyboardEvent("keydown", { code: "F3" }));
      await wait(700);
      var el = document.getElementById("debugOverlay");
      var txt = el ? el.textContent : "";
      log("  debugShow=" + R.debugShow + " overlay=" + txt.replace(/\n/g, " | ").slice(0, 160));
      assert(txt.includes("FPS"), "debug overlay not updated");
    });
    await runX1_3D(A);
    finish();
  })().catch(function (e) { log("HARNESSFAIL " + (e && e.stack || e)); finish(); });

  function finish() {
    var el = document.createElement("div");
    el.id = "testout2";
    el.textContent = out.join(" || ");
    document.body.appendChild(el);
  }
});

})();
