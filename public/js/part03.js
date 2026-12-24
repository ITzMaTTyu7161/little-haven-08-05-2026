(function () {
"use strict";
if (window.__LH_VIEW !== "2d") return;

/* Little Haven — singolo file JS: CSS + DOM + gioco (nessuna risorsa esterna).
   Uso: apri index.html (loader) oppure includi questo file in una pagina.
   Nota PWA: il manifest viene generato in memoria; un service worker non può
   essere registrato da Blob URL, quindi offline si usa il file stesso. */

const CSS_TEXT = `
:root{color-scheme:dark;--ink:#f4eed6;--muted:#c7d2bd;--panel:rgba(17,41,34,.94);--panel-soft:rgba(30,58,47,.9);--line:rgba(211,224,176,.22);--gold:#e4c98f;--rose:#d98f85;--shadow:rgba(4,12,10,.42);--safe-top:max(12px,env(safe-area-inset-top));--safe-right:max(12px,env(safe-area-inset-right));--safe-bottom:max(12px,env(safe-area-inset-bottom));--safe-left:max(12px,env(safe-area-inset-left))}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
html,body{width:100%;height:100%;margin:0;overflow:hidden;background:#0b1a16;color:var(--ink);font-family:"Trebuchet MS","Segoe UI",system-ui,sans-serif}
button,input,select{font:inherit}button{color:inherit}
button:focus-visible,input:focus-visible,[tabindex]:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.app,.game{width:100%;height:100dvh;min-height:320px}
.game{position:relative;isolation:isolate;background:#17372f}
.game[hidden],.welcome[hidden]{display:none!important}
#lh2-gameCanvas{display:block;width:100%;height:100%;touch-action:none;image-rendering:pixelated;cursor:pointer}
#lh2-gameCanvas.dragging{cursor:grabbing}
.pixel-panel{border:2px solid var(--line);border-radius:14px;background:var(--panel);box-shadow:0 8px 24px var(--shadow),inset 0 1px rgba(255,255,255,.07);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
.welcome{position:absolute;z-index:30;inset:0;display:grid;place-items:center;overflow:hidden;padding:24px;background:linear-gradient(rgba(12,34,28,.55),rgba(5,17,14,.82)),radial-gradient(circle at 50% 24%,rgba(125,158,116,.85) 0,rgba(52,93,80,.9) 34%,rgba(23,55,47,.95) 68%,rgba(11,33,28,.97) 100%)}
.welcome::before,.welcome::after{content:"";position:absolute;width:46vmin;aspect-ratio:1;border:3vmin solid rgba(207,225,181,.07);transform:rotate(45deg)}
.welcome::before{left:-24vmin;top:-20vmin}.welcome::after{right:-24vmin;bottom:-21vmin}
.welcome__glow{position:absolute;width:min(82vw,680px);aspect-ratio:1;border-radius:50%;background:rgba(238,220,159,.12);animation:breathe 5s ease-in-out infinite}
.welcome__card{position:relative;z-index:1;width:min(92vw,560px);max-height:calc(100dvh - 40px);overflow:auto;padding:clamp(26px,5vw,48px);text-align:center}
.eyebrow{display:block;margin-bottom:8px;color:var(--gold);font-size:10px;font-weight:800;letter-spacing:.18em;text-transform:uppercase}
.welcome h1{margin:0;color:var(--ink);font-size:clamp(50px,12vw,88px);line-height:.78;letter-spacing:-.07em;text-shadow:4px 4px 0 #315348}
.welcome h1 span{color:var(--gold)}
.welcome__card p{max-width:420px;margin:24px auto 14px;color:var(--muted);line-height:1.65}
.welcome__card small{display:block;margin-top:16px;color:rgba(244,238,214,.58);font-size:11px;line-height:1.5}
.welcome__pills{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:0 auto 20px;max-width:440px}
.welcome__pills span{padding:5px 10px;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.05);color:var(--muted);font-size:10px;font-weight:700}
.welcome__actions{display:grid;gap:10px;justify-items:center}
.primary-button{display:inline-flex;align-items:center;justify-content:space-between;gap:24px;min-width:min(280px,86vw);padding:15px 18px;border:0;border-radius:10px;background:var(--gold);color:#20372f;font-weight:900;cursor:pointer;box-shadow:0 5px 0 #9f8055,0 12px 26px rgba(4,12,10,.35);transition:.16s ease}
.primary-button:hover{transform:translateY(-2px);box-shadow:0 7px 0 #9f8055,0 14px 30px rgba(4,12,10,.42)}
.primary-button:active{transform:translateY(4px);box-shadow:0 1px 0 #9f8055}
.secondary-button{min-width:min(280px,86vw);padding:11px 16px;border:1px solid var(--line);border-radius:10px;background:var(--panel-soft);color:var(--ink);font-weight:800;font-size:12px;cursor:pointer}
.topbar{position:absolute;z-index:5;top:var(--safe-top);left:var(--safe-left);right:var(--safe-right);display:flex;align-items:flex-start;gap:8px;pointer-events:none}.topbar>*{pointer-events:auto}
.brand{display:flex;align-items:center;gap:10px;min-height:52px;padding:8px 12px 8px 8px}
.brand__mark{display:grid;place-items:center;width:34px;height:34px;border:2px solid #d7c790;border-radius:8px;background:#315348;color:var(--gold);font-size:11px;font-weight:900;box-shadow:inset -3px -3px rgba(5,14,11,.28)}
.brand strong,.brand span{display:block}.brand strong{font-size:13px;letter-spacing:.04em}.brand div span{margin-top:2px;color:var(--muted);font-size:10px}
.status{display:flex;align-items:center;gap:8px;min-height:52px;margin-left:auto;padding:8px 12px;color:var(--muted);font-size:11px;flex-wrap:wrap;justify-content:flex-end}
.status b{color:var(--ink);font-size:13px}.status i{width:1px;height:18px;background:var(--line)}
.status .chip{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
.icon-button{display:grid;place-items:center;width:52px;height:52px;flex:0 0 auto;padding:0;border:2px solid var(--line);cursor:pointer}.icon-button svg{width:23px;fill:var(--gold);transition:transform .25s ease}.icon-button:hover svg,.icon-button[aria-expanded=true] svg{transform:rotate(42deg)}
.objective{position:absolute;z-index:5;top:calc(var(--safe-top) + 62px);left:var(--safe-left);max-width:min(340px,calc(100vw - 24px));padding:8px 12px;color:var(--muted);font-size:11px;line-height:1.45;pointer-events:none}
.objective b{color:var(--gold)}
.settings-panel,.action-panel{position:absolute;z-index:8;top:calc(var(--safe-top) + 64px);right:var(--safe-right);width:min(360px,calc(100vw - 24px));max-height:calc(100dvh - 160px);overflow:auto;padding:18px;opacity:0;visibility:hidden;transform:translateY(-8px);transition:.18s ease}
.settings-panel,.action-panel{overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.settings-panel.open,.action-panel.open{opacity:1;visibility:visible;transform:translateY(0)}
.action-panel{right:auto;left:var(--safe-left)}
.panel-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:14px}.panel-heading h2{margin:0;font-size:19px}
.close-button{width:34px;height:34px;flex:0 0 auto;border:1px solid var(--line);border-radius:8px;background:rgba(255,255,255,.05);color:var(--ink);font-size:22px;line-height:1;cursor:pointer}
.range-field,.toggle-field,.setting-row{display:block;margin-top:14px;padding-top:13px;border-top:1px solid var(--line)}
.range-field>span,.toggle-field,.setting-row{display:flex;align-items:center;justify-content:space-between;gap:14px}
.range-field b,.toggle-field b,.setting-row b{display:block;font-size:13px}.range-field small,.toggle-field small,.setting-row small{display:block;margin-top:3px;color:var(--muted);font-size:10px;line-height:1.35}.range-field output{color:var(--gold);font-size:12px;font-weight:800}
input[type=range]{width:100%;margin-top:10px;accent-color:var(--gold)}
.toggle-field input{position:absolute;opacity:0}
.toggle-field i{position:relative;width:42px;height:24px;flex:0 0 auto;border-radius:999px;background:#52665a;transition:.2s}
.toggle-field i::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:var(--ink);transition:.2s}
.toggle-field input:checked+i{background:#6f9867}.toggle-field input:checked+i::after{transform:translateX(18px)}
.toggle-field input:focus-visible+i{outline:2px solid var(--gold);outline-offset:2px}
.small-button,.text-button,.choice-button,.wide-button{border:1px solid var(--line);border-radius:8px;background:var(--gold);color:#20372f;font-size:11px;font-weight:800;cursor:pointer}
.small-button{padding:8px 10px}.small-button.ghost,.wide-button.ghost{background:var(--panel-soft);color:var(--ink)}
.text-button{width:100%;margin-top:16px;padding:10px;background:transparent;color:var(--rose)}
.wide-button{width:100%;margin-top:10px;padding:11px}
.wide-button.danger{background:transparent;color:var(--rose)}
.action-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.action-grid.cols3{grid-template-columns:repeat(3,minmax(0,1fr))}
.choice-button{min-height:44px;padding:10px 8px;background:var(--panel-soft);color:var(--ink);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center}
.choice-button small{font-weight:600;color:var(--muted);font-size:9px;line-height:1.3}
.choice-button.active{border-color:var(--gold);background:#526c58}
.choice-button:disabled{opacity:.45;cursor:default}
.choice-button .dot{width:14px;height:14px;border-radius:4px;border:1px solid rgba(0,0,0,.35);display:inline-block}
.choice-button .swatches{display:inline-flex;gap:3px}.choice-button .swatches i{width:11px;height:11px;border-radius:3px;border:1px solid rgba(0,0,0,.35)}
.action-copy{margin:0 0 12px;color:var(--muted);font-size:12px;line-height:1.55}
.action-copy b{color:var(--ink)}
.section-label{margin:16px 0 8px;color:var(--gold);font-size:10px;font-weight:800;letter-spacing:.14em;text-transform:uppercase}
.section-label:first-child{margin-top:0}
.progress-row{display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--line);border-radius:9px;background:rgba(255,255,255,.04);margin-bottom:7px;font-size:12px;color:var(--muted)}
.progress-row.done{color:var(--ink);border-color:rgba(228,201,143,.5)}
.progress-row .mark{width:22px;height:22px;flex:0 0 auto;display:grid;place-items:center;border-radius:50%;border:1px solid var(--line);color:var(--gold);font-size:11px}
.progress-row .count{margin-left:auto;color:var(--gold);font-weight:800;white-space:nowrap}
.journal-item{display:flex;gap:10px;align-items:flex-start;padding:9px 10px;border:1px solid var(--line);border-radius:9px;background:rgba(255,255,255,.04);margin-bottom:7px;font-size:12px}
.journal-item .dot{width:16px;height:16px;flex:0 0 auto;margin-top:1px;border-radius:5px;border:1px solid rgba(0,0,0,.35)}
.journal-item b{display:block;font-size:12px}.journal-item span{color:var(--muted);line-height:1.45}
.journal-item .right{margin-left:auto;text-align:right;color:var(--gold);font-weight:800;white-space:nowrap;font-size:11px}
.stat-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
.stat-cell{border:1px solid var(--line);border-radius:9px;background:rgba(255,255,255,.04);padding:9px 6px;text-align:center}
.stat-cell b{display:block;font-size:16px;color:var(--gold)}
.stat-cell span{font-size:9px;color:var(--muted);line-height:1.3;display:block;margin-top:2px}
.context-hint{position:absolute;z-index:4;left:50%;bottom:calc(var(--safe-bottom) + 74px);max-width:calc(100vw - 32px);padding:8px 12px;color:var(--muted);font-size:10px;text-align:center;transform:translateX(-50%);pointer-events:none}
.context-hint b{color:var(--ink)}
.zoom-controls{position:absolute;z-index:6;right:var(--safe-right);bottom:calc(var(--safe-bottom) + 74px);display:grid;gap:6px}
.zoom-controls button{width:40px;height:40px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:var(--gold);font-size:17px;font-weight:900;cursor:pointer;box-shadow:0 6px 18px var(--shadow)}
.zoom-controls button.ability-btn{width:auto;min-width:52px;padding:0 8px;font-size:10px;line-height:1.15}
.zoom-controls button.ability-btn:disabled{opacity:.45;cursor:default}
.pet-row{display:flex;gap:10px;align-items:flex-start;padding:9px 10px;border:1px solid var(--line);border-radius:9px;background:rgba(255,255,255,.04);margin-bottom:7px;font-size:12px}
.pet-row .dot{width:16px;height:16px;flex:0 0 auto;margin-top:1px;border-radius:5px;border:1px solid rgba(0,0,0,.35)}
.pet-row b{display:block;font-size:12px}.pet-row span{color:var(--muted);line-height:1.45}
.pet-row .ability{display:block;color:var(--gold);font-size:10px;font-weight:700;margin-top:2px}
.pet-toggle{margin-left:auto;flex:0 0 auto;padding:8px 10px}
.action-bar{position:absolute;z-index:7;left:50%;bottom:var(--safe-bottom);display:flex;gap:3px;padding:5px;transform:translateX(-50%);max-width:calc(100vw - 16px)}
.action-button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;width:clamp(50px,11vw,68px);min-height:52px;padding:5px;border:0;border-radius:9px;background:transparent;color:var(--muted);font-size:9px;font-weight:800;cursor:pointer;transition:.15s}
.action-button:hover,.action-button.active{background:rgba(228,201,143,.12);color:var(--gold)}
.action-button:active{transform:scale(.95)}
.action-button__icon{display:grid;place-items:center;width:27px;height:27px;border:1px solid var(--line);border-radius:7px;background:rgba(255,255,255,.04);color:var(--gold);font-size:15px}
.toast{position:absolute;z-index:12;left:50%;bottom:calc(var(--safe-bottom) + 82px);max-width:calc(100vw - 30px);padding:10px 14px;color:var(--ink);font-size:11px;line-height:1.45;text-align:center;opacity:0;visibility:hidden;transform:translate(-50%,8px);transition:.18s;pointer-events:none}
.toast.show{opacity:1;visibility:visible;transform:translate(-50%,0)}
.modal-backdrop{position:absolute;z-index:40;inset:0;display:none;place-items:center;padding:20px;background:rgba(4,12,10,.62)}
.modal-backdrop.open{display:grid}
.modal-card{width:min(92vw,420px);padding:22px;text-align:center}
.modal-card p{color:var(--muted);font-size:13px;line-height:1.6;margin:8px 0 16px}
.modal-card h2{margin:0;font-size:18px}
.modal-actions{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.modal-actions button{padding:12px;border-radius:9px;font-weight:800;font-size:12px;cursor:pointer;border:1px solid var(--line)}
.modal-confirm{background:var(--gold);color:#20372f;border:0!important}
.modal-cancel{background:var(--panel-soft);color:var(--ink)}
.hotbar{position:absolute;z-index:7;left:50%;bottom:calc(var(--safe-bottom) + 62px);display:flex;gap:4px;padding:5px;transform:translateX(-50%);max-width:calc(100vw - 16px)}
.hotbar button{position:relative;width:clamp(44px,9vw,56px);height:clamp(44px,9vw,56px);padding:3px;border:1px solid var(--line);border-radius:10px;background:rgba(255,255,255,.05);color:var(--ink);font-size:19px;cursor:pointer}
.hotbar button.active{border-color:var(--gold);background:rgba(228,201,143,.18)}
.hotbar button .n{position:absolute;top:2px;left:4px;font-size:9px;font-weight:900;color:var(--gold)}
.hotbar button .c{position:absolute;bottom:2px;right:4px;font-size:10px;font-weight:900;color:var(--gold)}
.hotbar button .lbl{position:absolute;bottom:2px;left:4px;font-size:8px;font-weight:800;color:var(--muted)}
.hotbar .held-chip{align-self:center;margin-left:4px;padding:5px 8px;border:1px solid var(--line);border-radius:8px;background:var(--panel-soft);color:var(--gold);font-size:10px;font-weight:800;white-space:nowrap}
.res-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.res-cell{border:1px solid var(--line);border-radius:9px;background:rgba(255,255,255,.04);padding:7px 5px;text-align:center;font-size:11px}
.res-cell b{display:block;color:var(--gold);font-size:14px}
.craft-row{display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid var(--line);border-radius:9px;background:rgba(255,255,255,.04);margin-bottom:6px;font-size:12px}
.craft-row b{display:block}.craft-row small{color:var(--muted);line-height:1.35;display:block}
.craft-row .wide-button,.craft-row .small-button{flex:0 0 auto;margin-top:0}
.quest-row{padding:8px 10px;border:1px solid var(--line);border-radius:9px;background:rgba(255,255,255,.04);margin-bottom:6px;font-size:12px}
.quest-row.done{border-color:rgba(228,201,143,.5)}
.quest-row b{display:block}.quest-row span{color:var(--muted);line-height:1.45;display:block}
.quest-row .prog{color:var(--gold);font-weight:800}
.build-picker2d{position:absolute;z-index:7;right:calc(var(--safe-right) + 2px);top:calc(var(--safe-top) + 64px);bottom:calc(var(--safe-bottom) + 150px);width:min(236px,74vw);display:none;flex-direction:column;overflow:hidden}
.build-picker2d.open{display:flex}
.build-picker2d .bp-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 10px 8px;border-bottom:1px solid var(--line);flex:none}
.build-picker2d .bp-head b{color:var(--gold);font-size:13px}
.build-picker2d .bp-exit{padding:7px 10px;font-size:11px}
.build-picker2d .bp-list{overflow-y:auto;flex:1;padding:8px;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.bp-item{display:flex;align-items:center;gap:8px;width:100%;text-align:left;padding:7px 8px;margin-bottom:6px;font-size:12px}
.bp-item .ic{font-size:19px;flex:none;width:25px;text-align:center}
.bp-item .tx{flex:1;min-width:0}
.bp-item .tx b{display:block;font-size:12px}
.bp-item .tx small{display:block;color:var(--muted);font-size:10px;line-height:1.3}
.bp-item .st{font-size:11px;font-weight:800;color:var(--gold);flex:none}
.bp-item.none{opacity:.55}
.bp-item.sel{border-color:var(--gold);background:rgba(228,201,143,.16)}
.bp-empty{font-size:11px;color:var(--muted);padding:2px 4px 6px;line-height:1.45}
@media(max-height:470px){.build-picker2d{bottom:calc(var(--safe-bottom) + 96px)}}
@keyframes breathe{50%{transform:scale(1.06);opacity:.72}}
@media(max-width:560px){.brand{padding-right:8px}.brand strong,.brand div span{display:none}.status{padding:8px 9px;gap:6px;font-size:10px}.status .hide-sm{display:none}.objective{top:calc(var(--safe-top) + 58px);font-size:10px;max-width:calc(100vw - 24px)}.action-bar{width:calc(100vw - 14px);justify-content:space-around;padding:4px}.action-button{width:16%;min-width:0}.settings-panel,.action-panel{top:calc(var(--safe-top) + 58px);right:8px;left:8px;width:auto}.action-panel{right:8px}.zoom-controls{bottom:calc(var(--safe-bottom) + 70px)}}
@media(max-height:470px){.topbar{align-items:center}.brand,.status,.icon-button{min-height:44px;height:44px}.action-bar{bottom:6px}.action-button{min-height:44px}.context-hint{display:none}.objective{display:none}.settings-panel,.action-panel{top:58px;max-height:calc(100dvh - 112px)}.zoom-controls{display:none}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{scroll-behavior:auto!important;animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}
`;

const FAVICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#17372f"/><path d="M12 31 32 15l20 16v20H12Z" fill="#d8b77d"/><path d="m8 31 24-20 24 20-6 7-18-15-18 15Z" fill="#a55f51"/><path d="M27 51V36h10v15Z" fill="#65483b"/><path d="M17 35h8v8h-8Zm22 0h8v8h-8Z" fill="#89b8b1"/><path d="M8 56h48v4H8Z" fill="#91b884"/></svg>';

const APP_HTML = `
<main id="lh2-app" class="app">
  <section id="lh2-welcome" class="welcome" aria-labelledby="welcome-title">
    <div class="welcome__glow"></div>
    <div class="welcome__card pixel-panel">
      <span class="eyebrow">Un piccolo rifugio tutto tuo</span>
      <h1 id="lh2-welcome-title">LITTLE<br><span>HAVEN</span></h1>
      <p>Coltiva, decora, esplora e condividi momenti gentili con i tuoi piccoli compagni. Senza fretta, senza penalità: il giardino cresce anche quando non guardi.</p>
      <div class="welcome__pills"><span>✿ Giardinaggio</span><span>⌂ Casa da arredare</span><span>♜ Boschetto segreto</span><span>☀ Giorno, stagioni e meteo</span></div>
      <div class="welcome__actions">
        <button id="lh2-startBtn" class="primary-button" type="button"><span id="lh2-startBtnLabel">Entra nel giardino</span><span aria-hidden="true">→</span></button>
        <button id="lh2-newBtn" class="secondary-button" type="button" hidden>Nuovo giardino (cancella il salvataggio)</button>
        <button id="lh2-view3dWelcome" class="secondary-button" type="button">✦ Prova anche la versione 3D →</button>
      </div>
      <small id="lh2-welcomeSaveInfo">Salvataggio locale · Nessun account · Gioca senza fretta<br>Tocca per muoverti/interagire · Trascina per guardare · Pizzica per zoom · WASD/arrows su tastiera</small>
    </div>
  </section>
  <section id="lh2-game" class="game" aria-label="Gioco Little Haven" hidden>
    <canvas id="lh2-gameCanvas" tabindex="0" aria-label="Giardino isometrico di Little Haven. Usa WASD o le frecce per camminare, Spazio per interagire, più e meno per lo zoom."></canvas>
    <header class="topbar">
      <div class="brand pixel-panel"><span class="brand__mark" aria-hidden="true">LH</span><div><strong>Little Haven</strong><span id="lh2-areaLabel">Rifugio</span></div></div>
      <div class="status pixel-panel" aria-live="polite">
        <span class="chip"><b id="lh2-petalCount">0</b> petali</span><i></i>
        <span class="chip"><b id="lh2-seedCount">3</b> semi</span><i class="hide-sm"></i>
        <span class="chip hide-sm"><b id="lh2-flowerCount">0/3</b> fiori</span><i class="hide-sm"></i>
        <span class="chip" id="lh2-clockLabel">Giorno</span>
      </div>
      <button id="lh2-settingsBtn" class="icon-button pixel-panel" type="button" aria-label="Apri impostazioni" aria-expanded="false">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.1a3.9 3.9 0 1 0 0 7.8 3.9 3.9 0 0 0 0-7.8Zm8.1 5.1c.1-.4.1-.8.1-1.2s0-.8-.1-1.2l2-1.5-2-3.4-2.4 1a8.5 8.5 0 0 0-2.1-1.2L15.3 3h-4l-.4 2.7a8.5 8.5 0 0 0-2.1 1.2l-2.4-1-2 3.4 2 1.5c-.1.4-.1.8-.1 1.2s0 .8.1 1.2l-2 1.5 2 3.4 2.4-1a8.5 8.5 0 0 0 2.1 1.2l.4 2.7h4l.4-2.7a8.5 8.5 0 0 0 2.1-1.2l2.4 1 2-3.4-2-1.5Z"/></svg>
      </button>
    </header>
    <div id="lh2-objectiveBar" class="objective pixel-panel" role="status"></div>
    <aside id="lh2-settingsPanel" class="settings-panel pixel-panel" aria-hidden="true">
      <div class="panel-heading"><div><span class="eyebrow">Personalizza</span><h2>Impostazioni</h2></div><button id="lh2-closeSettingsBtn" class="close-button" type="button" aria-label="Chiudi impostazioni">×</button></div>
      <label class="range-field"><span><b>Musica</b><output id="lh2-musicOutput">70%</output></span><input id="lh2-musicRange" type="range" min="0" max="100" value="70"></label>
      <label class="range-field"><span><b>Effetti sonori</b><output id="lh2-effectsOutput">80%</output></span><input id="lh2-effectsRange" type="range" min="0" max="100" value="80"></label>
      <label class="range-field"><span><b>Zoom vista</b><output id="lh2-zoomOutput">100%</output></span><input id="lh2-zoomRange" type="range" min="60" max="180" value="100"></label>
      <div class="setting-row"><span><b>Compagni</b><small>Seguono, restano fermi o cercano fiori maturi</small></span><select id="lh2-petModeSelect" class="small-button" aria-label="Modalità dei compagni"><option value="follow">Seguono</option><option value="stay">Restano</option><option value="search">Cercano</option></select></div>
      <div class="setting-row"><span><b>Vista</b><small>Stesso giardino, esplorazione in prima persona</small></span><button id="lh2-lhViewSwitch2d" class="small-button" type="button">🕹️ Vista 3D</button></div>
      <label class="toggle-field"><span><b>Vibrazione</b><small>Feedback leggero sui dispositivi compatibili</small></span><input id="lh2-vibrationToggle" type="checkbox" checked><i aria-hidden="true"></i></label>
      <label class="toggle-field"><span><b>Animazioni ridotte</b><small>Meno movimento di farfalle, scintille e cielo</small></span><input id="lh2-motionToggle" type="checkbox"><i aria-hidden="true"></i></label>
      <div class="setting-row"><span><b>Schermo intero</b><small>Adatta il gioco alla finestra attiva</small></span><button id="lh2-fullscreenBtn" class="small-button" type="button">Attiva</button></div>
      <div class="setting-row"><span><b>Copia del salvataggio</b><small id="lh2-exportInfo">Scarica o importa il tuo giardino</small></span><span style="display:flex;gap:6px"><button id="lh2-exportBtn" class="small-button ghost" type="button">Esporta</button><button id="lh2-importBtn" class="small-button ghost" type="button">Importa</button></span></div>
      <input id="lh2-importFile" type="file" accept="application/json,.json" hidden>
      <div id="lh2-slotsBox"></div>
      <button id="lh2-resetBtn" class="text-button" type="button">Reimposta il rifugio</button>
    </aside>
    <aside id="lh2-actionPanel" class="action-panel pixel-panel" aria-hidden="true">
      <div class="panel-heading"><div><span id="lh2-actionEyebrow" class="eyebrow">Attività</span><h2 id="lh2-actionTitle">Giardinaggio</h2></div><button id="lh2-closeActionBtn" class="close-button" type="button" aria-label="Chiudi pannello">×</button></div>
      <div id="lh2-actionContent"></div>
    </aside>
    <div id="lh2-contextHint" class="context-hint pixel-panel" role="status">Tocca il prato per camminare</div>
    <div class="zoom-controls" aria-label="Controlli vista e abilità">
      <button id="lh2-abilityBtn" class="ability-btn" type="button" aria-label="Usa abilità speciale del compagno (tasto F)">✦ Abilità</button>
      <button id="lh2-zoomInBtn" type="button" aria-label="Avvicina">+</button>
      <button id="lh2-zoomOutBtn" type="button" aria-label="Allontana">−</button>
    </div>
    <nav id="lh2-hotbar" class="hotbar pixel-panel" aria-label="Barra strumenti (tasti 1-7)"></nav>
    <div id="lh2-buildPicker2d" class="build-picker2d pixel-panel" aria-label="Oggetti da costruire">
      <div class="bp-head"><b>🔨 Costruisci</b><button id="lh2-btnExitBuild2d" class="small-button bp-exit" type="button">✕ Esci</button></div>
      <div id="lh2-buildPickerList2d" class="bp-list"></div>
    </div>
    <nav class="action-bar pixel-panel" aria-label="Azioni del gioco">
      <button class="action-button" data-action="garden" type="button"><span class="action-button__icon" aria-hidden="true">✿</span><span>Pianta</span></button>
      <button class="action-button" data-action="build" type="button"><span class="action-button__icon" aria-hidden="true">⌂</span><span>Arreda</span></button>
      <button class="action-button" data-action="questbook" type="button"><span class="action-button__icon" aria-hidden="true">📖</span><span>Quest</span></button>
      <button class="action-button" data-action="style" type="button"><span class="action-button__icon" aria-hidden="true">✦</span><span>Stile</span></button>
      <button class="action-button" data-action="journal" type="button"><span class="action-button__icon" aria-hidden="true">❦</span><span>Diario</span></button>
      <button class="action-button" data-action="weather" type="button"><span class="action-button__icon" aria-hidden="true">☀</span><span>Atmosfera</span></button>
      <button class="action-button" data-action="save" type="button"><span class="action-button__icon" aria-hidden="true">◇</span><span>Salva</span></button>
    </nav>
    <div id="lh2-toast" class="toast pixel-panel" role="status" aria-live="polite"></div>
    <div id="lh2-confirmModal" class="modal-backdrop" aria-hidden="true">
      <div class="modal-card pixel-panel" role="alertdialog" aria-modal="true" aria-labelledby="confirmTitle">
        <span class="eyebrow">Little Haven</span><h2 id="lh2-confirmTitle">Confermi?</h2><p id="lh2-confirmText"></p>
        <div class="modal-actions"><button id="lh2-confirmCancelBtn" class="modal-cancel" type="button">Annulla</button><button id="lh2-confirmOkBtn" class="modal-confirm" type="button">Conferma</button></div>
      </div>
    </div>
  </section>
</main>
`;

const TILE_W = 48, TILE_H = 24;
const GRID = { width: 25, height: 19 };
const SAVE_KEY = "little-haven-save-v2";
const BACKUP_KEY = "little-haven-save-v2-backup";
const TEMP_KEY = "little-haven-save-v2-temp";
const LEGACY_KEY = "little-haven-web-save-v1";
const SLOT_PREFIX = "little-haven-save-v2-slot";
const SLOTS_META_KEY = "little-haven-slots-meta";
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
function slotKey(n) { return SLOT_PREFIX + n; }
let activeSlot = 1;
function readSlotsMeta() {
  try {
    const m = JSON.parse(storage.get(SLOTS_META_KEY) || "null");
    if (m && [1, 2, 3].includes(m.active)) { activeSlot = m.active; return m; }
  } catch (e) { /* meta illeggibile */ }
  return null;
}
function writeSlotsMeta() { try { storage.set(SLOTS_META_KEY, JSON.stringify({ active: activeSlot, updatedAt: Date.now() })); } catch (e) { /* */ } }
const WALK_SPEED = 150;
const PLANT_GROWTH_MS = 120000;
const WATERING_BONUS_MS = 45000;
const DAY_SECONDS = 180;
const AUTOSAVE_SECONDS = 45;
const FLOWER_NAMES = { daisy: "Margherita", bluebell: "Campanula blu", rose: "Rosa", common: "Fiore comune", lily: "Giglio", sunflower: "Girasole", tulip: "Tulipano", orchid: "Orchidea", lotus: "Loto", wheat: "Grano", carrot: "Carota", pumpkin: "Zucca" };
const FLOWER_COLORS = { daisy: "#fff1a8", bluebell: "#b5c8ff", rose: "#ffaaa6", common: "#f3c7c0", lily: "#f2a8e8", sunflower: "#f7d654", tulip: "#ff8a6a", orchid: "#d9a0e8", lotus: "#f4a7c3", wheat: "#e8c35a", carrot: "#ff8a4a", pumpkin: "#ff9a3a" };
const WILD_FLOWERS = [
  { id: "daisy", x: 6, y: 8, desc: "Bianca e solare, cresce vicino alle aiuole." },
  { id: "bluebell", x: 18, y: 13, desc: "Campanelle blu che suonano piano col vento." },
  { id: "rose", x: 10, y: 15, desc: "Rosa gentile, profuma di mattina." },
  { id: "lily", x: 5, y: 11, desc: "Giglio chiaro tra l'erba alta." },
  { id: "sunflower", x: 16, y: 8, desc: "Girasole alto che guarda il sole." },
  { id: "tulip", x: 20, y: 15, desc: "Tulipano acceso vicino al laghetto." },
  { id: "orchid", x: 9, y: 16, desc: "Orchidea delicata all'ombra degli alberi." }
];
const GROVE_WILD_FLOWERS = [
  { id: "lily", x: 6, y: 7, desc: "Giglio selvatico, brilla nella penombra." },
  { id: "orchid", x: 15, y: 10, desc: "Orchidea rara del boschetto." },
  { id: "bluebell", x: 19, y: 6, desc: "Campanule che suonano nel vento gentile." }
];
const LAGOON_WILD_FLOWERS = [
  { id: "lotus", x: 10, y: 10, desc: "Loto rosa che galleggia sull'acqua calma." },
  { id: "lily", x: 18, y: 13, desc: "Giglio pallido delle rive." },
  { id: "bluebell", x: 21, y: 7, desc: "Campanula azzurra vicino alla laguna." },
  { id: "tulip", x: 13, y: 16, desc: "Tulipano chiaro tra le canne." }
];
const SEED_TYPES = [
  { id: "common", label: "Semina comune", desc: "Il primo seme del giardino" },
  { id: "daisy", label: "Margherita", desc: "Si semina dopo averla scoperta" },
  { id: "bluebell", label: "Campanula blu", desc: "Si semina dopo averla scoperta" },
  { id: "rose", label: "Rosa", desc: "Si semina dopo averla scoperta" },
  { id: "lily", label: "Giglio", desc: "Si semina dopo averlo scoperto" },
  { id: "sunflower", label: "Girasole", desc: "Si semina dopo averlo scoperto" },
  { id: "tulip", label: "Tulipano", desc: "Si semina dopo averlo scoperto" },
  { id: "orchid", label: "Orchidea", desc: "Si semina dopo averla scoperta" },
  { id: "lotus", label: "Loto", desc: "Si semina dopo averlo scoperto alla Laguna" },
  { id: "wheat", label: "Grano 🌾", desc: "Coltura della Fattoria: semina un Grano raccolto" },
  { id: "carrot", label: "Carota 🥕", desc: "Coltura della Fattoria: semina una Carota raccolta" },
  { id: "pumpkin", label: "Zucca 🎃", desc: "Coltura della Fattoria: semina una Zucca raccolta" }
];
const CROP_TYPES = ["wheat", "carrot", "pumpkin"];
const FOOD_TYPES = ["bread", "cake", "cheese", "stew"];
const COOK_RECIPES = [
  { id: "flour", label: "Farina", cost: { wheat: 2 }, out: "flour" },
  { id: "bread", label: "Pane", cost: { flour: 2 }, out: "bread" },
  { id: "cheese", label: "Formaggio", cost: { milk: 2 }, out: "cheese" },
  { id: "cake", label: "Torta", cost: { flour: 2, egg: 1, milk: 1 }, out: "cake" },
  { id: "stew", label: "Zuppa", cost: { carrot: 1, pumpkin: 1 }, out: "stew" }
];
const DECO_DEFS = {
  bench: { recipe: { wood: 10 }, label: "Panchina", size: { x: 1, y: 1 }, color: "#b9865d", desc: "Un posto tranquillo per guardare le farfalle" },
  lantern: { recipe: { wood: 6, fireflies: 5 }, label: "Lanterna", size: { x: 1, y: 1 }, color: "#efd29b", desc: "Si accende da sola quando scende la sera" },
  fountain: { recipe: { stone: 15, wood: 5 }, label: "Fontana", size: { x: 2, y: 1 }, color: "#85bcc1", desc: "Occupa 2 caselle · può ruotare" },
  arch: { recipe: { wood: 8, petals: 15 }, label: "Arco fiorito", size: { x: 1, y: 1 }, color: "#d9a0a8", desc: "Un passaggio di fiori per piccoli esploratori" },
  planter: { recipe: { wood: 8, stone: 4 }, label: "Fioriera", size: { x: 1, y: 1 }, color: "#a97c50", desc: "Fiori sempre freschi, senza bisogno di aiuola" },
  fence: { recipe: { wood: 4 }, label: "Recinzione", size: { x: 1, y: 1 }, color: "#8a6240", desc: "Delimita il tuo angolo di giardino" },
  well: { recipe: { stone: 15, wood: 5 }, label: "Pozzo", size: { x: 1, y: 1 }, color: "#7a7a7a", desc: "Acqua fresca per le piante" },
  gazebo: { recipe: { wood: 20, petals: 10, stone: 10 }, label: "Gazebo", size: { x: 2, y: 2 }, color: "#c9b896", desc: "Ombra per i pomeriggi caldi" },
  swing: { recipe: { wood: 12, stone: 4 }, label: "Altalena", size: { x: 1, y: 1 }, color: "#b9865d", desc: "Dondola verso il cielo" },
  birdhouse: { recipe: { wood: 6, petals: 5 }, label: "Casetta uccelli", size: { x: 1, y: 1 }, color: "#d9a06a", desc: "Una casetta per i piccoli ospiti" },
  lampost: { recipe: { wood: 4, fireflies: 3, stone: 2 }, label: "Lampione", size: { x: 1, y: 1 }, color: "#9a8a7a", desc: "Luce calda nelle sere d'estate" },
  bed: { recipe: { wood: 12, petals: 4 }, label: "Letto", size: { x: 1, y: 2 }, color: "#c97a72", desc: "Per riposare nella tua casa" },
  mirror: { recipe: { wood: 6, copper: 2 }, label: "Specchio", size: { x: 1, y: 1 }, color: "#bcd8e2", desc: "Per il tuo stile" },
  bookshelf: { recipe: { wood: 10 }, label: "Libreria", size: { x: 1, y: 1 }, color: "#8a6240", desc: "Storie di giardini lontani" },
  wardrobe: { recipe: { wood: 14 }, label: "Armadio", size: { x: 1, y: 1 }, color: "#a97c50", desc: "Vestiti per ogni stagione" },
  table: { recipe: { wood: 8 }, label: "Tavolo", size: { x: 1, y: 1 }, color: "#b9865d", desc: "Per merende e tè fioriti" },
  rug: { recipe: { petals: 6 }, label: "Tappeto", size: { x: 2, y: 2 }, color: "#b35a5e", desc: "Morbido sotto i piedi" },
  fireplace: { recipe: { stone: 10, wood: 4 }, label: "Camino", size: { x: 1, y: 1 }, color: "#9a8a7a", desc: "Calore nelle sere fredde" },
  oven: { recipe: { stone: 10, iron: 2 }, label: "Forno", size: { x: 1, y: 1 }, color: "#8f8f8f", desc: "🍞 Toccalo per cucinare: farina, pane, formaggio, torta, zuppa" },
  vase: { recipe: { stone: 3 }, label: "Vaso", size: { x: 1, y: 1 }, color: "#c47a5a", desc: "Un fiore permanente, solo da guardare" },
  totem: { recipe: { darkwood: 10, stone: 5 }, label: "Totem", size: { x: 1, y: 1 }, color: "#5a4030", desc: "Segno di legno scuro del Boschetto" },
  crystalDeco: { recipe: { crystal: 3, stone: 4 }, label: "Cristallo decorativo", size: { x: 1, y: 1 }, color: "#9adcf0", desc: "Brilla con luce calma" }
};
// Blocchi costruibili (coerenti con la 3D: stessi id, ricette e rese)
const BLOCK_DEFS = {
  log: { label: "Tronco", icon: "🪵", color: "#8a6240", recipe: { wood: 1 }, yield: 1 },
  plank: { label: "Assi di legno", icon: "🟫", color: "#b9865d", recipe: { wood: 1 }, yield: 4 },
  stone: { label: "Pietra", icon: "🪨", color: "#8a8a8a", recipe: { stone: 1 }, yield: 1 },
  brick: { label: "Mattoni di pietra", icon: "🧱", color: "#b35a4a", recipe: { stone: 2 }, yield: 1 },
  darkplank: { label: "Assi scure", icon: "🟫", color: "#5a4030", recipe: { darkwood: 1 }, yield: 4 },
  paleplank: { label: "Assi pallide", icon: "⬜", color: "#e8dcc3", recipe: { palewood: 1 }, yield: 4 },
  glass: { label: "Vetro", icon: "🟦", color: "#b0d6db", recipe: { crystal: 1 }, yield: 2 },
  window: { label: "Finestra con telaio", icon: "🪟", color: "#bcd8dd", recipe: { wood: 1, crystal: 1 }, yield: 1 },
  door: { label: "Porta di legno", icon: "🚪", color: "#7a5638", recipe: { wood: 2 }, yield: 1 },
  plankStairs: { label: "Scale di assi", icon: "🪜", color: "#b9865d", recipe: { wood: 1 }, yield: 2 },
  darkStairs: { label: "Scale scure", icon: "🪜", color: "#5a4030", recipe: { darkwood: 1 }, yield: 2 },
  paleStairs: { label: "Scale pallide", icon: "🪜", color: "#e8dcc3", recipe: { palewood: 1 }, yield: 2 },
  stoneStairs: { label: "Scale di pietra", icon: "🪜", color: "#8a8a8a", recipe: { stone: 1 }, yield: 2 },
  brickStairs: { label: "Scale di mattoni", icon: "🪜", color: "#b35a4a", recipe: { stone: 2 }, yield: 2 },
  plankSlab: { label: "Mezzo blocco di assi", icon: "▭", color: "#b9865d", recipe: { wood: 1 }, yield: 4 },
  darkSlab: { label: "Mezzo blocco scuro", icon: "▭", color: "#5a4030", recipe: { darkwood: 1 }, yield: 4 },
  paleSlab: { label: "Mezzo blocco pallido", icon: "▭", color: "#e8dcc3", recipe: { palewood: 1 }, yield: 4 },
  stoneSlab: { label: "Mezzo blocco di pietra", icon: "▭", color: "#8a8a8a", recipe: { stone: 1 }, yield: 2 },
  plankRoof: { label: "Tetto di assi", icon: "🏠", color: "#9a6a44", recipe: { wood: 2 }, yield: 1 },
  darkRoof: { label: "Tetto scuro", icon: "🏠", color: "#4a3428", recipe: { darkwood: 2 }, yield: 1 },
  paleRoof: { label: "Tetto pallido", icon: "🏠", color: "#d9c9a8", recipe: { palewood: 2 }, yield: 1 },
  brickRoof: { label: "Tetto di mattoni", icon: "🏠", color: "#a55f51", recipe: { stone: 3 }, yield: 1 },
  stoneRoof: { label: "Tetto di pietra", icon: "🏠", color: "#777777", recipe: { stone: 2 }, yield: 1 },
  chimney: { label: "Camino", icon: "🏭", color: "#8f8f8f", recipe: { stone: 2 }, yield: 1 },
  grassBlock: { label: "Blocco d'erba", icon: "🟩", color: "#6fa45e", recipe: { wood: 1, petals: 1 }, yield: 1 },
  flowerBlock: { label: "Blocco fiorito", icon: "🌸", color: "#7aa15e", recipe: { petals: 3 }, yield: 1 },
  crystalBlock: { label: "Blocco di cristallo", icon: "💎", color: "#9adcf0", recipe: { crystal: 2 }, yield: 1 }
};
const NONSOLID_BLOCKS = new Set(["plankStairs", "darkStairs", "paleStairs", "stoneStairs", "brickStairs", "plankSlab", "darkSlab", "paleSlab", "stoneSlab"]);
const AVATAR_STYLES = {
  warm: { label: "Caldo", hair: "#70483d", shirt: "#c87962", skin: "#f0d3ad" },
  mint: { label: "Menta", hair: "#4f5f54", shirt: "#79a99a", skin: "#f1d7b8" },
  violet: { label: "Viola", hair: "#584d70", shirt: "#9c82b5", skin: "#edceb2" }
};
const SEASONS = ["primavera", "estate", "autunno", "inverno"];
const WEATHERS = ["sole", "pioggia", "temporale", "neve", "nebbia", "vento", "arcobaleno", "automatico"];
const WEATHER_LABELS = { sole: "Sole", pioggia: "Pioggia", temporale: "Temporale", neve: "Neve", nebbia: "Nebbia", vento: "Vento", arcobaleno: "Arcobaleno", automatico: "Automatico" };
const PET_DEFS = [
  { id: "mochi", name: "Mochi", species: "rabbit", rarity: "Comune", coat: "#f3e8d0", coatLight: "#faf3e2", longEars: true,
    ability: { name: "Fiuto dolce", desc: "Segnala con scintille il fiore selvatico o il fiore maturo più vicino (14s)", cd: 20 } },
  { id: "clover", name: "Clover", species: "rabbit", rarity: "Comune", coat: "#c58c69", coatLight: "#d8a37e", longEars: false,
    ability: { name: "Scatto leggero", desc: "Cammini più veloce con Clover vicino; abilità: scatto ×1.3 per 3s", cd: 20 } },
  { id: "bruma", name: "Bruma", species: "fox", rarity: "Raro", coat: "#d98a4a", coatLight: "#f2c391", longEars: false,
    ability: { name: "Pioggia gentile", desc: "Annaffiature raddoppiate; abilità: aiuta tutte le piante a crescere", cd: 60 } },
  { id: "nimo", name: "Nimo", species: "cat", rarity: "Raro", coat: "#9aa3ab", coatLight: "#c3cbd2", longEars: false,
    ability: { name: "Fusa calmanti", desc: "Dorme tranquillo; abilità: +1 legame ♥ a tutti i compagni che possiedi", cd: 90 } },
  { id: "luna", name: "Luna", species: "cat", rarity: "Epico", coat: "#e8e4da", coatLight: "#f7f3ea", longEars: false,
    ability: { name: "Chiaro di luna", desc: "Segnala la roccia/cristallo più vicino con un faro di luce (14s)", cd: 45 } },
  { id: "favilla", name: "Favilla", species: "fox", rarity: "Epico", coat: "#c65a3a", coatLight: "#eda06a", longEars: false,
    ability: { name: "Braci gentili", desc: "Fa fiorire subito la pianta in crescita più vicina", cd: 60 } },
  { id: "onda", name: "Onda", species: "rabbit", rarity: "Leggendario", coat: "#7fc4bd", coatLight: "#bfe8e2", longEars: true,
    ability: { name: "Marea di petali", desc: "Raccoglie per te tutti i fiori piantati maturi in questa zona", cd: 60 } },
  { id: "stellina", name: "Stellina", species: "cat", rarity: "Leggendario", coat: "#e8c35a", coatLight: "#f7e3a0", longEars: false,
    ability: { name: "Pioggia di stelle", desc: "Fa fiorire subito tutte le piante di questa zona e dona +1♥ a tutti i compagni", cd: 120 } }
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
const GROVE_QUEST_STEPS = [
  { id: "g_petals", label: "Raccogli 5 petali", desc: "Raccogli fiori selvatici a mano o con le cesoie.", check: () => state.petals >= 5, progress: () => Math.min(5, state.petals) + "/5" },
  { id: "g_flowers", label: "Scopri 5 fiori selvatici", desc: "Tocca i fiori selvatici colorati.", check: () => state.discovered.length >= 5, progress: () => Math.min(5, state.discovered.length) + "/5" },
  { id: "g_plant", label: "Pianta 4 fiori", desc: "Semina fiori usando i semi.", check: () => state.stats.planted >= 4, progress: () => Math.min(4, state.stats.planted) + "/4" },
  { id: "g_deco", label: "Posiziona 3 decorazioni", desc: "Craftale e posizionale per rendere bello il giardino.", check: () => state.decorations.length >= 3, progress: () => Math.min(3, state.decorations.length) + "/3" },
  { id: "g_wood", label: "Raccogli 15 legni", desc: "Usa l'ascia sugli alberi del Rifugio.", check: () => (state.stats.woodGathered || 0) >= 15, progress: () => Math.min(15, state.stats.woodGathered || 0) + "/15" }
];
const LAGOON_QUEST_STEPS = [
  { id: "l_dark", label: "Raccogli 15 legni scuri", desc: "Nel Boschetto gli alberi danno Legno scuro.", check: () => (state.stats.darkwoodGathered || 0) >= 15, progress: () => Math.min(15, state.stats.darkwoodGathered || 0) + "/15" },
  { id: "l_firefly", label: "Cattura 8 lucciole", desc: "Tocca le lucciole luminose.", check: () => (state.stats.firefliesGathered || 0) >= 8, progress: () => Math.min(8, state.stats.firefliesGathered || 0) + "/8" },
  { id: "l_crystal", label: "Estrai 4 cristalli", desc: "Usa il piccone sui nodi di cristallo.", check: () => (state.stats.crystalGathered || 0) >= 4, progress: () => Math.min(4, state.stats.crystalGathered || 0) + "/4" },
  { id: "l_place", label: "Posiziona 6 oggetti nel Boschetto", desc: "Decorazioni, blocchi o alberelli nel Boschetto.", check: () => (state.stats.placedGrove || 0) >= 6, progress: () => Math.min(6, state.stats.placedGrove || 0) + "/6" }
];
const FARM_QUEST_STEPS = [
  { id: "f_egg", label: "Raccogli 3 uova dalle galline", desc: "Tocca le galline alla Fattoria ogni giorno (60s).", check: () => (state.stats.eggsGathered || 0) >= 3, progress: () => Math.min(3, state.stats.eggsGathered || 0) + "/3" },
  { id: "f_milk", label: "Mungi 3 volte le mucche", desc: "Tocca le mucche alla Fattoria (ricarica 90s).", check: () => (state.stats.milkGathered || 0) >= 3, progress: () => Math.min(3, state.stats.milkGathered || 0) + "/3" },
  { id: "f_crop", label: "Raccogli 5 colture", desc: "Grano, carote e zucche: semina il raccolto per ripiantare.", check: () => (state.stats.cropsHarvested || 0) >= 5, progress: () => Math.min(5, state.stats.cropsHarvested || 0) + "/5" },
  { id: "f_flour", label: "Macina 2 farine al forno", desc: "2 Grano → 1 Farina, al Forno o dallo zaino.", check: () => (state.stats.flourMade || 0) >= 2, progress: () => Math.min(2, state.stats.flourMade || 0) + "/2" },
  { id: "f_cook", label: "Cuoci 3 pietanze al forno", desc: "Pane, formaggio, torta o zuppa: il forno è tuo alleato.", check: () => (state.stats.cooked || 0) >= 3, progress: () => Math.min(3, state.stats.cooked || 0) + "/3" }
];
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
function questSteps(chain) { return chain === "farm" ? FARM_QUEST_STEPS : (chain === "lagoon" ? LAGOON_QUEST_STEPS : GROVE_QUEST_STEPS); }
function currentQuest(chain) {
  ensureQuestState();
  const steps = questSteps(chain);
  return steps[state.quests[chain] || 0] || null;
}
function ensureQuestState() {
  if (!state.quests || typeof state.quests !== "object") state.quests = { grove: 0, lagoon: 0, farm: 0, groveDone: false, lagoonDone: false, farmDone: false };
  if (typeof state.quests.farm !== "number") state.quests.farm = 0;
  if (typeof state.quests.farmDone !== "boolean") state.quests.farmDone = false;
  if (state.quests.groveDone && !state.unlockedFarm) state.unlockedFarm = true;
  if (!Array.isArray(state.sideDone)) state.sideDone = [];
  if (!Array.isArray(state.craftCosmetics)) state.craftCosmetics = [];
  if (!Array.isArray(state.ownedPets)) state.ownedPets = [];
}
function grantPet(id) {
  ensureQuestState();
  if (!state.ownedPets.includes(id)) state.ownedPets.push(id);
  if (!state.activePets.includes(id)) state.activePets.push(id);
  state.activePets = state.activePets.filter((p) => state.ownedPets.includes(p)).slice(0, Math.max(1, state.petSlots || 1));
}
function advanceQuests(silent) {
  ensureQuestState();
  let changed = false;
  const chains = [["grove", "Boschetto"], ["lagoon", "Laguna"], ["farm", "Fattoria 🐄"]];
  for (const [chain, label] of chains) {
    if (chain === "farm" && !state.unlockedFarm) continue;
    const steps = questSteps(chain);
    let idx = Math.min(state.quests[chain] || 0, steps.length);
    while (idx < steps.length && steps[idx].check()) idx++;
    if (idx !== (state.quests[chain] || 0)) { state.quests[chain] = idx; changed = true; }
    if (idx >= steps.length && !state.quests[chain + "Done"]) {
      state.quests[chain + "Done"] = true; changed = true;
      if (chain === "grove") { state.unlockedGrove = true; state.unlockedFarm = true; if (!silent) showToast("🌲 Boschetto sbloccato! Vai al portale a sud-est del Rifugio. Si apre anche la Fattoria 🐄 a sud-ovest.", 5000); burstSparkles(cellCenter(PORTAL_HAVEN), 26, "#f2dfa2"); }
      if (chain === "farm") { state.unlockedFarm = true; state.petals += 10; if (!silent) showToast("🐄 Fattoria completata! Tutte le missioni agricole sono tue: +10 petali 🌸.", 5000); }
      if (chain === "lagoon") { state.unlockedZone3 = true; state.unlockedGrove = true; if (!silent) showToast("🌴 Laguna sbloccata! Vai al portale nel Boschetto per entrare.", 4500); }
      if (!silent) { playSfx("unlock"); vibrate(30); }
    }
  }
  const petRewards = { q_mochi: "mochi", q_clover: "clover", q_bruma: "bruma", q_nimo: "nimo", q_luna: "luna", q_favilla: "favilla", q_onda: "onda", q_stellina: "stellina" };
  let petGranted = "";
  for (const q of SIDE_QUESTS) {
    if (state.sideDone.includes(q.id)) continue;
    if (!q.check()) continue;
    state.sideDone.push(q.id); changed = true;
    if (petRewards[q.id]) { grantPet(petRewards[q.id]); petGranted = petDef(petRewards[q.id]).name; }
    if (q.id === "q_slot2") state.petSlots = Math.max(state.petSlots || 1, 2);
    if (q.id === "q_slot3") state.petSlots = Math.max(state.petSlots || 1, 3);
    if (q.id === "q_slot4") state.petSlots = 4;
    if (!silent) showToast("📖 Quest completata: " + q.title + (petGranted ? " — " + petGranted + " si unisce a te! 🐾" : ""), 4200);
    petGranted = "";
  }
  state.activePets = (state.activePets || []).filter((p) => state.ownedPets.includes(p)).slice(0, Math.max(1, state.petSlots || 1));
  if (changed) { markDirty(); saveGame(false); }
  return changed;
}
const FORMS = {
  human: { label: "Umano", desc: "Il tuo aspetto di sempre" },
  rabbit: { label: "Coniglio", desc: "Saltelli allegri, passo più elastico" },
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
function furFor(form, furId) {
  const list = FUR_OPTIONS[form] || FUR_OPTIONS.rabbit;
  return list.find((f) => f.id === furId) || list[0];
}
const OUTFITS = {
  meadow: { label: "Prato", shirt: "#91b884", pants: "#7a5f4a", shoes: "#5d4634" },
  rose: { label: "Rosa", shirt: "#d98f85", pants: "#e8ddc4", shoes: "#9a6a58" },
  sky: { label: "Cielo", shirt: "#7fa8c9", pants: "#5d6f92", shoes: "#4a4a58" },
  berry: { label: "Bacca", shirt: "#9c82b5", pants: "#6e5570", shoes: "#54404f" },
  honey: { label: "Miele", shirt: "#e0b264", pants: "#8a6b4a", shoes: "#6e5138" }
};
const HATS = {
  none: "Nessuno", flowers: "Corona di fiori", cap: "Berretto", sun: "Paglia", ears: "Orecchiette",
  hood: "Cappuccio", bow: "Fiocchetto"
};
const ACCESSORIES = {
  none: "Nessuno", scarf: "Sciarpa", backpack: "Zaino", glasses: "Occhiali", bell: "Campanello"
};
const PET_SCARVES = {
  none: "Nessuna", red: "#c95f6a", sky: "#7fa8c9", honey: "#e0b264", berry: "#9c82b5", mint: "#91b884"
};
function totalBonds() { return PET_DEFS.reduce((s2, d) => s2 + (state.bonds[d.id] || 0), 0); }
function ownedPetIds() {
  const owned = Array.isArray(state.ownedPets) ? state.ownedPets : [];
  return PET_DEFS.map((d) => d.id).filter((id) => owned.includes(id));
}
function petDef(id) { return PET_DEFS.find((p) => p.id === id) || PET_DEFS[0]; }
function activePetIds() {
  const owned = ownedPetIds();
  const maxSlots = Math.max(0, state.petSlots || 1);
  const list = (state.activePets || []).filter((id) => owned.includes(id));
  return [...new Set(list)].slice(0, maxSlots);
}
function playerSpeedFactor() {
  let f = FORM_SPEED[state.cosmetics.form] || 1;
  const active = activePetIds();
  if (active.includes("clover")) f *= 1.15;
  if (R.speedBurstUntil > Date.now()) f *= 1.3;
  if (R.foodBuffUntil && R.foodBuffUntil > Date.now()) f *= (R.foodSpeed || 1.15);
  return f;
}
const TREES_HAVEN = [[2,3],[5,2],[9,2],[21,3],[23,6],[3,10],[2,15],[7,17],[21,16],[23,13]];
const TREES_GROVE = [[2,3],[5,2],[8,4],[11,2],[15,3],[20,2],[23,5],[3,12],[6,15],[10,17],[16,16],[21,14],[23,11]];
const TREES_LAGOON = [[2,3],[5,2],[9,3],[14,2],[19,3],[22,5],[3,12],[7,16],[12,17],[17,15],[21,12],[23,16]];
const BUSHES = [[4,5],[6,4],[10,4],[13,3],[21,8],[22,11],[5,13],[7,15],[19,17]];
const PATH_CELLS = [[12,17],[12,16],[12,15],[12,14],[12,13],[12,12],[13,12],[14,12],[15,12],[16,12],[17,12]];
const BED_CELLS = [[7,8],[8,8],[9,8],[7,9],[8,9],[9,9],[15,14],[16,14],[17,14]];
const MUSHROOMS = [[5,7],[13,8],[18,10],[8,13]];
const HOUSE_CELLS = [[17,4],[18,4],[17,5],[18,5]];
const HOUSE_CENTER = { x: 17, y: 4 };
const PORTAL_HAVEN = { x: 23, y: 17 };
const GROTTO_ENTRANCE = { x: 2, y: 9 };
const HAVEN_SPAWN_FROM_GROVE = { x: 22, y: 16 };
const LAGOON_PORTAL = { x: 23, y: 17 };
const LAGOON_SPAWN = { x: 2, y: 9 };
const GROVE_RETURN = { x: 22, y: 15 };
const HAVEN_RETURN = { x: 22, y: 16 };
const LAGOON_RETURN = { x: 3, y: 9 };
const FARM_PORTAL = { x: 2, y: 17 };
const FARM_SPAWN = { x: 3, y: 3 };
const FARM_RETURN = { x: 4, y: 3 };
const HAVEN_FARM_RETURN = { x: 3, y: 17 };
const POND_CELLS = [[20,10],[19,10],[21,10],[20,9],[20,11],[19,9],[21,11]];
const LAGOON_POND_CELLS = [[17,10],[18,10],[16,10],[17,9],[17,11],[18,9],[16,11]];
// Nodi raccoglibili 2D (griglia 25x19): alberi tagliabili, rocce, lucciole. Respawn randomici con limiti per zona.
const TREE_NODES_HAVEN = [{ x: 4, y: 6, wood: 5 }, { x: 11, y: 5, wood: 4 }, { x: 18, y: 6, wood: 5 }, { x: 22, y: 12, wood: 4 }, { x: 15, y: 10, wood: 4 }, { x: 6, y: 16, wood: 5 }];
const TREE_NODES_GROVE = [{ x: 6, y: 8, wood: 5 }, { x: 12, y: 6, wood: 4 }, { x: 18, y: 8, wood: 5 }, { x: 21, y: 12, wood: 4 }, { x: 9, y: 14, wood: 4 }, { x: 16, y: 11, wood: 5 }];
const TREE_NODES_LAGOON = [{ x: 5, y: 6, wood: 5 }, { x: 11, y: 5, wood: 4 }, { x: 19, y: 6, wood: 5 }, { x: 22, y: 12, wood: 4 }, { x: 14, y: 13, wood: 4 }, { x: 8, y: 15, wood: 5 }];
const ROCK_NODES_HAVEN = [{ x: 3, y: 7, type: "stone", yield: 3 }, { x: 13, y: 6, type: "copper", yield: 3 }, { x: 20, y: 7, type: "iron", yield: 3 }, { x: 8, y: 11, type: "gold", yield: 2 }, { x: 17, y: 16, type: "stone", yield: 3 }, { x: 23, y: 10, type: "copper", yield: 3 }, { x: 5, y: 17, type: "iron", yield: 3 }, { x: 14, y: 4, type: "gold", yield: 2 }];
const ROCK_NODES_GROVE = [{ x: 7, y: 7, type: "copper", yield: 3 }, { x: 13, y: 5, type: "iron", yield: 3 }, { x: 19, y: 9, type: "gold", yield: 2 }, { x: 10, y: 12, type: "crystal", yield: 2 }, { x: 17, y: 13, type: "crystal", yield: 2 }, { x: 22, y: 8, type: "copper", yield: 3 }, { x: 5, y: 16, type: "gold", yield: 2 }, { x: 15, y: 17, type: "iron", yield: 3 }, { x: 20, y: 16, type: "stone", yield: 3 }, { x: 4, y: 14, type: "stone", yield: 3 }];
const ROCK_NODES_LAGOON = [{ x: 6, y: 9, type: "crystal", yield: 2 }, { x: 12, y: 10, type: "crystal", yield: 2 }, { x: 20, y: 9, type: "crystal", yield: 2 }, { x: 9, y: 13, type: "stone", yield: 3 }, { x: 15, y: 15, type: "copper", yield: 3 }, { x: 21, y: 16, type: "iron", yield: 3 }, { x: 5, y: 12, type: "gold", yield: 2 }, { x: 13, y: 7, type: "stone", yield: 3 }];
const FIREFLY_NODES_HAVEN = [{ x: 6, y: 10 }, { x: 12, y: 8 }, { x: 19, y: 13 }, { x: 10, y: 16 }, { x: 21, y: 15 }, { x: 4, y: 13 }];
const FIREFLY_NODES_GROVE = [{ x: 6, y: 10 }, { x: 12, y: 11 }, { x: 18, y: 6 }, { x: 9, y: 16 }, { x: 20, y: 15 }, { x: 14, y: 8 }];
const FIREFLY_NODES_LAGOON = [{ x: 6, y: 12 }, { x: 12, y: 14 }, { x: 20, y: 13 }, { x: 9, y: 7 }, { x: 16, y: 16 }, { x: 22, y: 9 }];
const ROCK_SPAWN_CAP = { haven: 8, grove: 10, lagoon: 8 };
const FIREFLY_SPAWN_CAP = { haven: 6, grove: 6, lagoon: 6 };
const STATIC_NODES_SNAPSHOT = JSON.parse(JSON.stringify({ TREE_NODES_HAVEN, TREE_NODES_GROVE, TREE_NODES_LAGOON, ROCK_NODES_HAVEN, ROCK_NODES_GROVE, ROCK_NODES_LAGOON, FIREFLY_NODES_HAVEN, FIREFLY_NODES_GROVE, FIREFLY_NODES_LAGOON }));
function restoreStaticNodes2D() {
  const pairs = [[TREE_NODES_HAVEN, "TREE_NODES_HAVEN"], [TREE_NODES_GROVE, "TREE_NODES_GROVE"], [TREE_NODES_LAGOON, "TREE_NODES_LAGOON"], [ROCK_NODES_HAVEN, "ROCK_NODES_HAVEN"], [ROCK_NODES_GROVE, "ROCK_NODES_GROVE"], [ROCK_NODES_LAGOON, "ROCK_NODES_LAGOON"], [FIREFLY_NODES_HAVEN, "FIREFLY_NODES_HAVEN"], [FIREFLY_NODES_GROVE, "FIREFLY_NODES_GROVE"], [FIREFLY_NODES_LAGOON, "FIREFLY_NODES_LAGOON"]];
  for (const [arr, key] of pairs) arr.splice(0, arr.length, ...JSON.parse(JSON.stringify(STATIC_NODES_SNAPSHOT[key])));
}
function areaNameShort(area) { return area === "lagoon" ? "Laguna" : (area === "grove" ? "Boschetto" : "Rifugio"); }
function isCutTree(area, x, y) { return (state.cutTrees || []).includes(area + ":" + x + "," + y); }
function plantedTreeAt(area, x, y) { return (state.plantedTrees || []).some((c) => c.area === area && c.x === x && c.y === y); }
function treeNodesNow(area) {
  const base = area === "lagoon" ? TREE_NODES_LAGOON : (area === "grove" ? TREE_NODES_GROVE : TREE_NODES_HAVEN);
  const list = base.filter((t) => !isCutTree(area, t.x, t.y) && !spawnBlockedByObject2D(t, area)).map((t) => ({ x: t.x, y: t.y, wood: t.wood, area, planted: false }));
  for (const t of (state.plantedTrees || [])) if (t.area === area && !spawnBlockedByObject2D(t, area, true)) list.push({ x: t.x, y: t.y, wood: area === "haven" ? 4 : 5, area, planted: true });
  return list;
}
function rockNodesNow(area) {
  const a = area || state.area;
  const base = a === "lagoon" ? ROCK_NODES_LAGOON : (a === "grove" ? ROCK_NODES_GROVE : ROCK_NODES_HAVEN);
  return base.map((r) => ({ x: r.x, y: r.y, type: r.type, yield: r.yield, area: a, crystal: r.type === "crystal" })).filter((r) => !spawnBlockedByObject2D(r, a));
}
function crystalNodesNow(area) { return rockNodesNow(area).filter((r) => r.type === "crystal"); }
function fireflySpawnsNow(area) {
  const a = area || state.area;
  const base = a === "lagoon" ? FIREFLY_NODES_LAGOON : (a === "grove" ? FIREFLY_NODES_GROVE : FIREFLY_NODES_HAVEN);
  return base.map((f) => ({ x: f.x, y: f.y, area: a })).filter((f) => !spawnBlockedByObject2D(f, a)
    && !treeNodesNow(a).some((t) => t.x === f.x && t.y === f.y)
    && !rockNodesNow(a).some((r) => r.x === f.x && r.y === f.y)
    && !(a === "lagoon" ? LAGOON_WILD_FLOWERS : (a === "grove" ? GROVE_WILD_FLOWERS : WILD_FLOWERS)).some((w) => w.x === f.x && w.y === f.y));
}
function wildFlowersNow(area) {
  const a = area || state.area;
  const base = a === "lagoon" ? LAGOON_WILD_FLOWERS : (a === "grove" ? GROVE_WILD_FLOWERS : WILD_FLOWERS);
  return base.filter((f) => !wildFlowerGone(f, a));
}
function spawnBlockedByObject2D(cell, area, ignorePlanted) {
  if ((state.blocks || []).some((b) => b.area === area && b.x === cell.x && b.y === cell.y && b.z === 0)) return true;
  if ((state.decorations || []).some((d) => d.area === area && decoCellsFor(d.type, d, d.rot || 0).some((c) => c.x === cell.x && c.y === cell.y))) return true;
  if ((state.plants || []).some((p) => (p.area || "haven") === area && p.x === cell.x && p.y === cell.y)) return true;
  if (!ignorePlanted && (state.plantedTrees || []).some((t) => t.area === area && t.x === cell.x && t.y === cell.y)) return true;
  if ((state.tilledSoil || []).some((t) => t.x === cell.x && t.y === cell.y && (t.area || "haven") === area)) return true;
  return false;
}
function refreshWildRegrowth() {
  if (!Array.isArray(state.wildRegrow)) state.wildRegrow = [];
  const now = Date.now();
  const before = state.wildRegrow.length;
  state.wildRegrow = state.wildRegrow.filter((w) => (w.respawnAt || w.until || 0) > now);
  if (state.wildRegrow.length !== before) markDirty();
}
function wildFlowerGone(f, area) {
  const a = area || f.area || "haven";
  if ((state.wildFlowersCollected || []).includes(wildKey(a, f))) return true;
  if ((state.wildRegrow || []).some((w) => w.area === a && w.id === f.id && w.x === f.x && w.y === f.y)) return true;
  const cell = { x: f.x, y: f.y };
  if (spawnBlockedByObject2D(cell, a)) return true;
  if (treeNodesNow(a).some((t) => t.x === f.x && t.y === f.y)) return true;
  if (rockNodesNow(a).some((r) => r.x === f.x && r.y === f.y)) return true;
  if ((a === "lagoon" ? FIREFLY_NODES_LAGOON : (a === "grove" ? FIREFLY_NODES_GROVE : FIREFLY_NODES_HAVEN)).some((ff) => ff.x === f.x && ff.y === f.y)) return true;
  return false;
}
function wildKey(area, f) { return area + ":" + f.id + ":" + f.x + "," + f.y; }
function blockedGridNow(area) {
  const blocked = new Set();
  const mark = (x, y) => { if (x >= 0 && y >= 0 && x < GRID.width && y < GRID.height) blocked.add(x + "," + y); };
  if (area === "haven") {
    for (const c of HOUSE_CELLS) mark(c[0], c[1]);
    for (const t of treesFor("haven")) mark(t[0], t[1]);
    for (const t of treeNodesNow("haven")) mark(t.x, t.y);
  } else if (area === "grove") { for (const t of treesFor("grove")) mark(t[0], t[1]); for (const t of treeNodesNow("grove")) mark(t.x, t.y); }
  else if (area === "farm") { for (const t of treesFor("haven")) mark(t[0], t[1]); for (const t of treeNodesNow("haven")) mark(t.x, t.y); for (const a of (state.farmAnimals || [])) mark(a.x, a.y); }
  else { for (const t of treesFor("lagoon")) mark(t[0], t[1]); for (const t of treeNodesNow("lagoon")) mark(t.x, t.y); for (const c of LAGOON_POND_CELLS) mark(c[0], c[1]); }
  for (const r of rockNodesNow(area)) mark(r.x, r.y);
  for (const d of (state.decorations || [])) if (d.area === area) for (const c of decoCellsFor(d.type, d, d.rot)) mark(c.x, c.y);
  for (const b of (state.blocks || [])) if (b.area === area && b.z === 0 && !NONSOLID_BLOCKS.has(b.type)) mark(b.x, b.y);
  return blocked;
}
function nearCriticalCell(x, y, area) {
  const cells = area === "haven" ? [PORTAL_HAVEN, FARM_PORTAL, { x: 12, y: 13 }] : (area === "grove" ? [GROTTO_ENTRANCE, LAGOON_PORTAL, GROVE_RETURN] : (area === "farm" ? [FARM_SPAWN, FARM_RETURN] : [LAGOON_SPAWN, LAGOON_RETURN]));
  return cells.some((c) => Math.abs(c.x - x) + Math.abs(c.y - y) <= 1);
}
function pathsReachable(area, from, to) {
  const blocked = blockedGridNow(area);
  blocked.delete(from.x + "," + from.y); blocked.delete(to.x + "," + to.y);
  const seen = new Set([from.x + "," + from.y]);
  const q = [{ x: from.x, y: from.y }];
  while (q.length) {
    const cur = q.shift();
    if (cur.x === to.x && cur.y === to.y) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy, k = nx + "," + ny;
      if (nx < 0 || ny < 0 || nx >= GRID.width || ny >= GRID.height || seen.has(k) || blocked.has(k)) continue;
      seen.add(k); q.push({ x: nx, y: ny });
    }
  }
  return false;
}
function randomFreeCellForSpawn(area, kind) {
  const cap = kind === "rock" ? (ROCK_SPAWN_CAP[area] || 8) : (FIREFLY_SPAWN_CAP[area] || 6);
  const current = kind === "rock" ? rockNodesNow(area).length : fireflySpawnsNow(area).length;
  if (current >= cap) return null;
  const blocked = blockedGridNow(area);
  const portal = area === "farm" ? FARM_SPAWN : (area === "haven" ? PORTAL_HAVEN : (area === "grove" ? GROTTO_ENTRANCE : LAGOON_SPAWN));
  for (let i = 0; i < 120; i++) {
    const x = Math.floor(Math.random() * GRID.width), y = Math.floor(Math.random() * GRID.height);
    const k = x + "," + y;
    if (blocked.has(k) || nearCriticalCell(x, y, area)) continue;
    if (staticSolidAt({ x, y }, area)) continue;
    if ((state.tilledSoil || []).some((t) => t.x === x && t.y === y && (t.area || "haven") === area)) continue;
    if (area === "haven" && BED_CELLS.some((b) => b[0] === x && b[1] === y)) continue;
    if (wildFlowersNow(area).some((f) => f.x === x && f.y === y)) continue;
    if (area === state.area && state.playerCell && Math.max(Math.abs(state.playerCell.x - x), Math.abs(state.playerCell.y - y)) <= 1) continue;
    if ((state.plants || []).some((p) => (p.area || "haven") === area && p.x === x && p.y === y)) continue;
    if (kind === "rock" && rockNodesNow(area).some((r) => r.x === x && r.y === y)) continue;
    if (kind === "firefly" && fireflySpawnsNow(area).some((r) => r.x === x && r.y === y)) continue;
    if (!pathsReachable(area, portal, { x, y })) continue;
    return { x, y };
  }
  return null;
}
function randomRockTypeForArea(area) {
  const pool = area === "haven" ? ["stone", "stone", "copper", "iron", "gold"] : (area === "grove" ? ["crystal", "crystal", "stone", "copper", "iron", "gold"] : ["crystal", "crystal", "crystal", "stone", "copper", "iron", "gold"]);
  return pool[Math.floor(Math.random() * pool.length)];
}
function woodTypeForArea(area) { return area === "lagoon" ? "palewood" : (area === "grove" ? "darkwood" : "wood"); }
function resourceLabel2(k) {
  return { wood: "Legno", darkwood: "Legno scuro", palewood: "Legno pallido", stone: "Pietra", copper: "Rame", iron: "Ferro", gold: "Oro", crystal: "Cristallo", petals: "Petali", fireflies: "Lucciole", sapling: "Alberello", wheat: "Grano", carrot: "Carota", pumpkin: "Zucca", flour: "Farina", egg: "Uovo", milk: "Latte", bread: "Pane", cake: "Torta", cheese: "Formaggio", stew: "Zuppa" }[k] || k;
}
const GROUND_PALETTES = {
  haven: {
    primavera: ["#6a9162", "#7aa368", "#5e8656", "#84ad70"],
    estate: ["#5d8a58", "#6fa065", "#527c4e", "#7fb073"],
    autunno: ["#9a8a55", "#ab975c", "#8a7a4a", "#bda267"],
    inverno: ["#c7d2c4", "#d6dfd2", "#bccbbd", "#e3eae0"]
  },
  grove: {
    primavera: ["#476b50", "#527558", "#3f6247", "#5b8060"],
    estate: ["#3f6247", "#4b7052", "#38593f", "#557a59"],
    autunno: ["#6f6a45", "#7d764c", "#625d3d", "#8a8455"],
    inverno: ["#8fa598", "#9eb2a4", "#84998a", "#adbfae"]
  },
  lagoon: {
    primavera: ["#5f8a74", "#6d9880", "#548068", "#7aa88b"],
    estate: ["#548a74", "#62987e", "#4a7a66", "#72a889"],
    autunno: ["#8f8a5f", "#9d9868", "#807c52", "#aba573"],
    inverno: ["#9db4b4", "#aec3c0", "#92a7a7", "#bccfcb"]
  },
  farm: {
    primavera: ["#7d9a5e", "#8caa6b", "#6f8c54", "#9ab878"],
    estate: ["#86a05c", "#97ad68", "#798f52", "#a5ba76"],
    autunno: ["#a68c58", "#b89a60", "#977c4e", "#c9aa6d"],
    inverno: ["#c2cdb4", "#d0dbc2", "#b4c2a8", "#dde6d0"]
  }
};
const CANOPY_PALETTES = {
  primavera: ["#2f523d", "#3f6849", "#4a7251", "#57805a"],
  estate: ["#284a35", "#38603f", "#44704a", "#528254"],
  autunno: ["#7a4a2b", "#9c5f30", "#b5733a", "#c98a4a"],
  inverno: ["#5a625f", "#68706a", "#757d76", "#828a82"]
};
const BUSH_PALETTES = {
  primavera: ["#3a6042", "#4f7a52", "#659360"],
  estate: ["#33573b", "#48734c", "#5c8a5c"],
  autunno: ["#8a5a33", "#a66f3c", "#bf8a4d"],
  inverno: ["#7d8b80", "#93a296", "#aebbae"]
};
const BOOK_TITALS = ["Storie di piccoli giardini", "Il boschetto sussurra", "Ricette per la pioggia", "Atlante delle farfalle", "Lettere a Mochi", "Poesie per l'inverno"];

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const clone = (o) => JSON.parse(JSON.stringify(o));
const keyOf = (x, y) => x + "," + y;
const inGrid = (c) => !!c && Number.isFinite(c.x) && Number.isFinite(c.y) && c.x >= 0 && c.y >= 0 && c.x < GRID.width && c.y < GRID.height;
const sameCell = (a, b) => a && b && a.x === b.x && a.y === b.y;
const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const distPt = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function hash01(x, y, salt) {
  let h = (Math.imul(x + 1, 374761393) + Math.imul(y + 1, 668265263) + Math.imul(salt + 1, 974611)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) % 1000 / 1000;
}
function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mixHex(a, b, t) {
  const ca = hexRgb(a), cb = hexRgb(b);
  return "rgb(" + Math.round(lerp(ca[0], cb[0], t)) + "," + Math.round(lerp(ca[1], cb[1], t)) + "," + Math.round(lerp(ca[2], cb[2], t)) + ")";
}
function moveTowardPt(p, target, maxDelta) {
  const dx = target.x - p.x, dy = target.y - p.y;
  const d = Math.hypot(dx, dy);
  if (d <= maxDelta || d === 0) { p.x = target.x; p.y = target.y; return p; }
  p.x += dx / d * maxDelta; p.y += dy / d * maxDelta;
  return p;
}
function fmtTime(ms) {
  try { return new Date(ms).toLocaleString("it-IT", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); }
  catch (e) { return ""; }
}
function fmtClock(ms) {
  try { return new Date(ms).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }); }
  catch (e) { return ""; }
}

const storage = window.__LH_SHARED_STORAGE;

function defaultState() {
  return {
    version: 2,
    schemaVersion: 2,
    playerCell: { x: 12, y: 13 },
    area: "haven",
    inHouse: false,
    petals: 0,
    seeds: 3,
    discovered: [],
    plants: [],
    decorations: [],
    nextPlantId: 1,
    nextDecoId: 1,
    bonds: { mochi: 0, clover: 0, bruma: 0, nimo: 0, luna: 0, favilla: 0, onda: 0, stellina: 0 },
    petXP: { mochi: 0, clover: 0, bruma: 0, nimo: 0, luna: 0, favilla: 0, onda: 0, stellina: 0 },
    petLevel: { mochi: 1, clover: 1, bruma: 1, nimo: 1, luna: 1, favilla: 1, onda: 1, stellina: 1 },
    ownedPets: [],
    petSlots: 1,
    sideDone: [],
    craftCosmetics: [],
    activePets: [],
    cosmetics: Object.assign({ form: "human", outfit: "meadow", fur: "cream", petScarf: "none", petAccessory: "none" }, LHChar.DEFAULTS),
    unlockedGrove: false, visitedGrove: false, unlockedZone3: false, visitedLagoon: false, unlockedFarm: false, visitedFarm: false,
    quests: { grove: 0, lagoon: 0, farm: 0, groveDone: false, lagoonDone: false, farmDone: false },
    season: "primavera",
    weather: "sole",
    weatherAuto: false,
    weatherActual: "sole",
    weatherElapsed: 0,
    timeOfDay: 0.35,
    avatar: "warm",
    music: 70,
    effects: 80,
    vibration: true,
    reducedMotion: !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches),
    zoom: 1,
    sens: 1, invertY: false, fov: 68, gfx: "alta", textScale: 1, petMode: "follow", dailyDate: "", dailyBase: null, dailyDone: [], achv: [], chapters: [], checksum: null,
    stats: { harvested: 0, watered: 0, planted: 0, steps: 0, petted: 0, placed: 0, woodGathered: 0, darkwoodGathered: 0, palewoodGathered: 0, crystalGathered: 0, firefliesGathered: 0, placedGrove: 0, tilled: 0, wildHarvested: 0, mineralsGathered: 0, eggsGathered: 0, milkGathered: 0, cropsHarvested: 0, cooked: 0, flourMade: 0, farmPlaced: 0, blocksPlaced: 0, fishCaught: 0, fedAnimals: 0, soldItems: 0 },
    // Risorse/strumentsi/magazzino condivisi con la 3D (stesse chiavi e stessi item)
    resources: { wood: 0, petals: 0, fireflies: 0, stone: 0, copper: 0, iron: 0, gold: 0, darkwood: 0, palewood: 0, crystal: 0, sapling: 0, wheat: 0, carrot: 0, pumpkin: 0, flour: 0, egg: 0, milk: 0, bread: 0, cake: 0, cheese: 0, stew: 0, fish: 0 },
    tools: { axe: true, shears: true, pickaxe: true, hoe: true },
    toolLevel: { axe: 1, shears: 1, pickaxe: 1, hoe: 1 },
    hotbar: ["axe", "shears", "pickaxe", "hoe", "backpack", "hammer", "questbook"],
    hotbarSel: 0,
    emptyHand: false,
    decoStock: Object.fromEntries(Object.keys(DECO_DEFS).map((k) => [k, 0])),
    blocks: [],
    farmAnimals: [],
    nextFarmAnimalId: 1,
    blockStock: Object.fromEntries(Object.keys(BLOCK_DEFS).map((k) => [k, 0])),
    tilledSoil: [],
    wildFlowersCollected: [],
    wildRegrow: [],
    pendingSpawns: [], // respawn programmati dalla 3D (rocce/lucciole): [{kind, area, respawnAt}]
    removedRocks: [], removedFireflies: [], petBondCd: {}, petalsUnified: true, foodBuff: null,
    cutTrees: [],
    plantedTrees: [],
    craftingRecipes: {
      bench: { wood: 10 }, arch: { wood: 8, petals: 15 }, lantern: { wood: 6, fireflies: 5 },
      planter: { wood: 8, stone: 4 }, fence: { wood: 4 }, well: { stone: 15, wood: 5 },
      gazebo: { wood: 20, petals: 10, stone: 10 }, swing: { wood: 12, stone: 4 },
      birdhouse: { wood: 6, petals: 5 }, lampost: { wood: 4, fireflies: 3, stone: 2 }
    },
    savedAt: null
  };
}
function intOr(v, fallback, min) {
  const n = (typeof v === "number" && Number.isFinite(v)) ? Math.floor(v) : fallback;
  return Math.max(min || 0, n);
}
function decoCellsFor(type, cell, rot) {
  const def = DECO_DEFS[type];
  if (!def) return [];
  const size = (rot % 2 === 1) ? { x: def.size.y, y: def.size.x } : def.size;
  const cells = [];
  for (let dy = 0; dy < size.y; dy++) for (let dx = 0; dx < size.x; dx++) cells.push({ x: cell.x + dx, y: cell.y + dy });
  return cells;
}

// ---- X1 · Elementi che la 2D non può rappresentare (griglia 25×19 contro 48×36 del 3D) ----
// La 2D NON deve cancellare né spostare ciò che il 3D ha costruito fuori dalla propria griglia:
// lo conserva in un campo opzionale `offgrid` (copie integrali) e lo riscrive intatto a ogni salvataggio.
// Il 3D, al caricamento, lo reinserisce nelle liste normali e rimuove il campo (nessuna duplicazione).
// I vecchi salvataggi (senza `offgrid`) funzionano come prima.
const OFFGRID_MAX_W = 48, OFFGRID_MAX_H = 36; // limiti della mappa 3D
const OFFGRID_KINDS = ["plants", "decorations", "blocks", "farmAnimals", "tilledSoil", "wildRegrow", "plantedTrees"];
const OFFGRID_CAPS = { plants: 400, decorations: 400, blocks: 5000, farmAnimals: 200, tilledSoil: 2000, wildRegrow: 200, plantedTrees: 1000 };
function ogArea(o) { return (o && (o.area === "lagoon" || o.area === "grove" || o.area === "farm")) ? o.area : "haven"; }
function ogIn3D(o) { return !!o && Number.isFinite(o.x) && Number.isFinite(o.y) && o.x >= 0 && o.y >= 0 && o.x < OFFGRID_MAX_W && o.y < OFFGRID_MAX_H; }
function ogKey(kind, o) {
  const base = ogArea(o) + ":" + (o.x | 0) + "," + (o.y | 0);
  if (kind === "blocks") return base + "," + (o.z | 0);
  if (kind === "decorations") return base + ":" + o.type;
  if (kind === "wildRegrow") return base + ":" + o.id;
  return base;
}
function ogClone(o) { try { return JSON.parse(JSON.stringify(o)); } catch (e) { return null; } }
// L'elemento è valido per il 3D ma non rappresentabile nella griglia 2D?
function ogUnrepresentable(kind, o) {
  if (!o || typeof o !== "object" || !ogIn3D(o)) return false;
  if (kind === "decorations") {
    if (!DECO_DEFS[o.type]) return false;
    if (!inGrid(o)) return true;
    const cells = decoCellsFor(o.type, o, intOr(o.rot, 0) % 4);
    return cells.some((c) => !inGrid(c));
  }
  if (inGrid(o)) return false;
  if (kind === "blocks") return !!BLOCK_DEFS[o.type] && intOr(o.z, 0) <= 12;
  if (kind === "farmAnimals") return (o.kind === "chicken" || o.kind === "cow");
  if (kind === "tilledSoil") return true;
  if (kind === "wildRegrow") { const t = typeof o.respawnAt === "number" ? o.respawnAt : o.until; return typeof t === "number" && t > Date.now(); }
  return true;
}
function collectOffgrid(r, s) {
  const og = {};
  const prev = (r.offgrid && typeof r.offgrid === "object") ? r.offgrid : {};
  let any = false;
  for (const kind of OFFGRID_KINDS) {
    const seen = new Set((s[kind] || []).map((o) => ogKey(kind, o)));
    const list = [];
    const take = (o) => {
      if (list.length >= OFFGRID_CAPS[kind] || !o || typeof o !== "object" || !ogIn3D(o)) return;
      const k = ogKey(kind, o);
      if (seen.has(k)) return;
      const c = ogClone(o); if (!c) return;
      seen.add(k); list.push(c);
    };
    if (Array.isArray(prev[kind])) for (const o of prev[kind]) { if (kind === "wildRegrow" && !ogUnrepresentable(kind, o)) continue; take(o); }
    if (Array.isArray(r[kind])) for (const o of r[kind]) if (ogUnrepresentable(kind, o)) take(o);
    if (list.length) { og[kind] = list; any = true; }
  }
  // posizione del personaggio: la 2D ne usa una sostitutiva, ma ricorda quella vera
  const rc = r.playerCell, po = prev.player;
  if (rc && !inGrid(rc) && ogIn3D(rc)) { og.player = { x: rc.x | 0, y: rc.y | 0, sx: s.playerCell.x, sy: s.playerCell.y, area: s.area }; any = true; }
  else if (rc && inGrid(rc) && po && typeof po === "object" && Number.isFinite(po.x) && Number.isFinite(po.y) && (rc.x | 0) === po.sx && (rc.y | 0) === po.sy && po.area === s.area) { og.player = ogClone(po); any = true; }
  return any ? og : null;
}
function sanitizeState(input) {
  const s = defaultState();
  const r = migrateSaveData(input && typeof input === "object" ? input : {});
  if (inGrid(r.playerCell)) s.playerCell = { x: r.playerCell.x | 0, y: r.playerCell.y | 0 };
  s.petals = intOr(r.petals, 0);
  s.seeds = intOr(r.seeds, 3);
  s.unlockedGrove = !!r.unlockedGrove;
  s.visitedGrove = !!r.visitedGrove;
  s.unlockedZone3 = !!r.unlockedZone3; s.visitedLagoon = !!r.visitedLagoon;
  s.unlockedFarm = !!r.unlockedFarm; s.visitedFarm = !!r.visitedFarm;
  if (r.quests && typeof r.quests === "object") {
    s.quests.grove = clamp(intOr(r.quests.grove, 0), 0, 5);
    s.quests.lagoon = clamp(intOr(r.quests.lagoon, 0), 0, 4);
    s.quests.groveDone = !!r.quests.groveDone;
    s.quests.lagoonDone = !!r.quests.lagoonDone;
    s.quests.farm = clamp(intOr(r.quests.farm, 0), 0, 5);
    s.quests.farmDone = !!r.quests.farmDone;
    if (s.quests.farmDone) { s.unlockedFarm = true; s.quests.farm = 5; }
    if (s.quests.groveDone) { s.unlockedGrove = true; s.quests.grove = 5; }
    if (s.quests.lagoonDone) { s.unlockedZone3 = true; s.unlockedGrove = true; s.quests.lagoon = 4; }
  } else if (s.unlockedGrove) { s.quests.groveDone = true; s.quests.grove = 5; }
  if (s.unlockedZone3) s.unlockedGrove = true;
  if (s.quests.groveDone) s.unlockedFarm = true;
  s.area = (r.area === "farm" && s.unlockedFarm) ? "farm" : ((r.area === "lagoon" && s.unlockedZone3) ? "lagoon" : ((r.area === "grove" && s.unlockedGrove) ? "grove" : "haven"));
  s.inHouse = false;
  if (Array.isArray(r.discovered)) {
    const allWildIds = [...WILD_FLOWERS, ...GROVE_WILD_FLOWERS, ...LAGOON_WILD_FLOWERS];
    for (const id of r.discovered) {
      if (allWildIds.some((f) => f.id === id) && !s.discovered.includes(id)) s.discovered.push(id);
    }
  }
  if (Array.isArray(r.ownedPets)) {
    for (const id of r.ownedPets) if (PET_DEFS.some((d) => d.id === id) && !s.ownedPets.includes(id)) s.ownedPets.push(id);
  } else if (Array.isArray(r.activePets) || (r.stats && (r.stats.steps > 0 || r.stats.harvested > 0)) || (r.bonds && Object.values(r.bonds).some((v) => v > 0))) {
    // Vecchio salvataggio pre-rework pet: Mochi e Clover erano già dei tuoi
    s.ownedPets = ["mochi", "clover"];
  }
  s.petSlots = clamp(intOr(r.petSlots, s.ownedPets.length ? Math.max(1, Math.min(2, (r.activePets || []).length || 1)) : 1), 1, 4);
  if (Array.isArray(r.sideDone)) for (const id of r.sideDone) if (typeof id === "string" && !s.sideDone.includes(id)) s.sideDone.push(id);
  if (Array.isArray(r.craftCosmetics)) for (const id of r.craftCosmetics) if (typeof id === "string" && !s.craftCosmetics.includes(id)) s.craftCosmetics.push(id);
  if (s.sideDone.includes("q_slot2")) s.petSlots = Math.max(s.petSlots, 2);
  if (s.sideDone.includes("q_slot3")) s.petSlots = Math.max(s.petSlots, 3);
  if (s.sideDone.includes("q_slot4")) s.petSlots = 4;
  if (Array.isArray(r.plants)) {
    const used = new Set();
    for (const p of r.plants) {
      if (!p || !inGrid(p)) continue;
      const pa = p.area === "lagoon" ? "lagoon" : (p.area === "grove" ? "grove" : (p.area === "farm" ? "farm" : "haven"));
      const px = p.x | 0, py = p.y | 0;
      const k = pa + ":" + px + "," + py;
      if (used.has(k)) continue;
      used.add(k);
      s.plants.push({
        uid: intOr(p.uid, s.nextPlantId, 1),
        x: p.x | 0, y: p.y | 0,
        type: FLOWER_COLORS[p.type] ? p.type : "common",
        area: p.area === "lagoon" ? "lagoon" : (p.area === "grove" ? "grove" : (p.area === "farm" ? "farm" : "haven")),
        plantedAt: (typeof p.plantedAt === "number" && Number.isFinite(p.plantedAt)) ? Math.min(Date.now(), p.plantedAt) : Date.now(),
        bonusMs: intOr(p.bonusMs, 0), ...(p.ripe ? { ripe: true } : {}),
        watered: !!p.watered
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
      const dArea = ogArea(d); // occupazione PER AREA: aree diverse possono avere oggetti sulla stessa cella
      if (cells.some((c) => !inGrid(c) || occupied.has(dArea + ":" + keyOf(c.x, c.y)))) continue;
      cells.forEach((c) => occupied.add(dArea + ":" + keyOf(c.x, c.y)));
      const dec = {
        uid: intOr(d.uid, s.nextDecoId, 1),
        type: d.type, x: d.x | 0, y: d.y | 0, rot: rot,
        area: d.area === "lagoon" ? "lagoon" : (d.area === "grove" ? "grove" : (d.area === "farm" ? "farm" : "haven"))
      };
      if (d.type === "vase" && FLOWER_COLORS[d.flower]) dec.flower = d.flower;
      s.decorations.push(dec);
    }
  }
  if (Array.isArray(r.farmAnimals)) {
    const usedA = new Set();
    for (const a of r.farmAnimals) {
      if (!a || !Number.isFinite(a.x) || !Number.isFinite(a.y) || (a.kind !== "chicken" && a.kind !== "cow")) continue;
      // Coordinate "vere" (del 3D): se l'animale è già un gemello 2D, sono in ox/oy
      const hasO = Number.isFinite(a.ox) && Number.isFinite(a.oy);
      const tx = (hasO ? a.ox : a.x) | 0, ty = (hasO ? a.oy : a.y) | 0;
      if (!ogIn3D({ x: tx, y: ty })) continue;
      // Fuori dalla griglia 2D: non va in s.farmAnimals, va in offgrid (gestito da collectOffgrid)
      if (!inGrid({ x: tx, y: ty })) continue;
      const ka = a.kind + ":" + tx + "," + ty;
      if (usedA.has(ka)) continue;
      usedA.add(ka);
      const cx = clamp(a.x | 0, 2, GRID.width - 7), cy = clamp(a.y | 0, 2, GRID.height - 3); // posizione nella griglia 2D
      const an = { uid: intOr(a.uid, s.nextFarmAnimalId, 1), kind: a.kind, x: cx, y: cy, readyAt: (typeof a.readyAt === "number" && Number.isFinite(a.readyAt)) ? a.readyAt : 0, fedAt: (typeof a.fedAt === "number" && Number.isFinite(a.fedAt)) ? a.fedAt : 0 };
      if (tx !== cx || ty !== cy) { an.ox = tx; an.oy = ty; } // gemello: ricorda dove stava nel 3D
      s.farmAnimals.push(an);
    }
    s.nextFarmAnimalId = Math.max(intOr(r.nextFarmAnimalId, 1, 1), 1 + s.farmAnimals.reduce((m, a) => Math.max(m, a.uid), 0));
  }
  s.nextPlantId = Math.max(intOr(r.nextPlantId, 1, 1), 1 + s.plants.reduce((m, p) => Math.max(m, p.uid), 0));
  s.nextDecoId = Math.max(intOr(r.nextDecoId, 1, 1), 1 + s.decorations.reduce((m, d) => Math.max(m, d.uid), 0));
  // Blocchi 3D: preservati intatti
  if (Array.isArray(r.blocks)) {
    const used = new Set();
    for (const b of r.blocks) {
      if (s.blocks.length >= 5000) break;
      if (!b || !BLOCK_DEFS[b.type] || !inGrid(b)) continue;
      const lvl = intOr(b.z, 0);
      if (lvl > 12) continue;
      const k = b.x + "," + b.y + "," + lvl + "," + (b.area === "lagoon" ? "lagoon" : (b.area === "grove" ? "grove" : (b.area === "farm" ? "farm" : "haven")));
      if (used.has(k)) continue;
      used.add(k);
      s.blocks.push({ x: b.x | 0, y: b.y | 0, z: lvl, type: b.type, area: b.area === "lagoon" ? "lagoon" : (b.area === "grove" ? "grove" : (b.area === "farm" ? "farm" : "haven")) });
    }
  }
  if (r.blockStock && typeof r.blockStock === "object") {
    for (const k of Object.keys(BLOCK_DEFS)) s.blockStock[k] = Math.max(0, intOr(r.blockStock[k], 0));
  }
  if (r.bonds && typeof r.bonds === "object") {
    for (const def of PET_DEFS) s.bonds[def.id] = intOr(r.bonds[def.id], 0);
  }
  if (r.petXP && typeof r.petXP === "object") {
    for (const def of PET_DEFS) s.petXP[def.id] = intOr(r.petXP[def.id], 0);
  } else {
    for (const def of PET_DEFS) s.petXP[def.id] = Math.max(s.petXP[def.id] || 0, (s.bonds[def.id] || 0) * 10);
  }
  if (r.petLevel && typeof r.petLevel === "object") {
    for (const def of PET_DEFS) s.petLevel[def.id] = clamp(intOr(r.petLevel[def.id], 1), 1, 10);
  } else {
    for (const def of PET_DEFS) s.petLevel[def.id] = 1;
  }
  if (Array.isArray(r.activePets)) {
    const valid = r.activePets.filter((id) => PET_DEFS.some((p) => p.id === id) && s.ownedPets.includes(id));
    s.activePets = [...new Set(valid)].slice(0, Math.max(1, s.petSlots));
    if (!s.activePets.length && s.ownedPets.length) s.activePets = [s.ownedPets[0]];
  }
  if (r.cosmetics && typeof r.cosmetics === "object") {
    const c = r.cosmetics;
    if (FORMS[c.form]) s.cosmetics.form = c.form;
    if (OUTFITS[c.outfit]) s.cosmetics.outfit = c.outfit;
    if (HATS[c.hat]) s.cosmetics.hat = c.hat;
    if (ACCESSORIES[c.accessory]) s.cosmetics.accessory = c.accessory;
    if (typeof c.petScarf === "string" && PET_SCARVES[c.petScarf]) s.cosmetics.petScarf = c.petScarf;
    if (typeof c.fur === "string" && c.fur) s.cosmetics.fur = c.fur;
    // Cosmetici dell'editor pixel: stessa validazione del 3D (motore condiviso LHChar)
    Object.assign(s.cosmetics, LHChar.sanitize(c, s.cosmetics));
    if ([ "none","scarf","bow","bell" ].includes(c.petAccessory)) s.cosmetics.petAccessory = c.petAccessory;
  }
  if (SEASONS.includes(r.season)) s.season = r.season;
  s.weatherAuto = r.weatherAuto === true || r.weather === "automatico";
  const actualCandidate = (WEATHERS.includes(r.weatherActual) && r.weatherActual !== "automatico")
    ? r.weatherActual
    : ((WEATHERS.includes(r.weather) && r.weather !== "automatico") ? r.weather : "sole");
  s.weatherActual = actualCandidate;
  s.weather = s.weatherAuto ? "automatico" : actualCandidate;
  s.weatherElapsed = clamp(typeof r.weatherElapsed === "number" && Number.isFinite(r.weatherElapsed) ? r.weatherElapsed : 0, 0, 90);
  if (typeof r.timeOfDay === "number" && Number.isFinite(r.timeOfDay)) s.timeOfDay = ((r.timeOfDay % 1) + 1) % 1;
  const avatarMap = { warm: "warm", mint: "mint", violet: "violet", sage: "mint", rose: "warm" };
  s.avatar = avatarMap[r.avatar] || "warm";
  s.music = clamp(intOr(r.music, 70), 0, 100);
  s.effects = clamp(intOr(r.effects, 80), 0, 100);
  s.vibration = r.vibration !== false;
  if (typeof r.reducedMotion === "boolean") s.reducedMotion = r.reducedMotion;
  if (typeof r.zoom === "number" && Number.isFinite(r.zoom)) s.zoom = clamp(r.zoom, 0.6, 1.8);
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
  if (r.stats && typeof r.stats === "object") {
    for (const k of Object.keys(s.stats)) s.stats[k] = intOr(r.stats[k], 0);
  }
  // Campi 3D (risorse/strumenti/magazzino): preservati intatti, la 2D non li usa ma non deve azzerarli
  if (r.resources && typeof r.resources === "object") {
    for (const k of Object.keys(s.resources)) if (typeof r.resources[k] === "number") s.resources[k] = clamp(Math.max(0, intOr(r.resources[k], 0)), 0, 1000000);
  }
  if (r.tools && typeof r.tools === "object") for (const k of Object.keys(s.tools)) s.tools[k] = !!r.tools[k];
  if (r.toolLevel && typeof r.toolLevel === "object") for (const k of Object.keys(s.toolLevel)) s.toolLevel[k] = Math.max(1, intOr(r.toolLevel[k], 1));
  s.hotbar = ["axe", "shears", "pickaxe", "hoe", "backpack", "hammer", "questbook"];
  s.hotbarSel = clamp(intOr(r.hotbarSel, 0), 0, 6);
  if (s.hotbarSel >= 4) s.hotbarSel = 0; // zaino/martello/libro non restano "in mano" dopo reload (niente build-mode fantasma)
  s.emptyHand = !!r.emptyHand;
  if (r.decoStock && typeof r.decoStock === "object") {
    for (const k of Object.keys(DECO_DEFS)) s.decoStock[k] = Math.max(0, intOr(r.decoStock[k], 0));
  }
  if (Array.isArray(r.tilledSoil)) {
    for (const t of r.tilledSoil) if (inGrid(t)) s.tilledSoil.push({ x: t.x | 0, y: t.y | 0, wet: !!t.wet, expires: typeof t.expires === "number" ? t.expires : null, area: t.area === "lagoon" ? "lagoon" : (t.area === "grove" ? "grove" : (t.area === "farm" ? "farm" : "haven")) });
  }
  if (Array.isArray(r.wildFlowersCollected)) {
    const allWild = [...WILD_FLOWERS.map((f) => ({ ...f, area: "haven" })), ...GROVE_WILD_FLOWERS.map((f) => ({ ...f, area: "grove" })), ...LAGOON_WILD_FLOWERS.map((f) => ({ ...f, area: "lagoon" }))];
    for (const id of r.wildFlowersCollected) {
      if (typeof id !== "string") continue;
      if (id.includes(":")) { if (!s.wildFlowersCollected.includes(id)) s.wildFlowersCollected.push(id); continue; }
      for (const f of allWild) if (f.id === id) { const k = f.area + ":" + f.id + ":" + f.x + "," + f.y; if (!s.wildFlowersCollected.includes(k)) s.wildFlowersCollected.push(k); }
    }
  }
  if (Array.isArray(r.wildRegrow)) {
    const wildListsByArea2 = { haven: WILD_FLOWERS, grove: GROVE_WILD_FLOWERS, lagoon: LAGOON_WILD_FLOWERS };
    for (const w of r.wildRegrow) {
      if (!w || !inGrid(w)) continue;
      const area = w.area === "lagoon" ? "lagoon" : (w.area === "grove" ? "grove" : (w.area === "farm" ? "farm" : "haven"));
      let wid = FLOWER_COLORS[w.id] ? w.id : null;
      if (!wid && wildListsByArea2[area]) { const hit = wildListsByArea2[area].find((f) => f.x === (w.x | 0) && f.y === (w.y | 0)); if (hit) wid = hit.id; }
      if (!wid) continue;
      const respawnAt = (typeof w.respawnAt === "number" && Number.isFinite(w.respawnAt)) ? w.respawnAt : ((typeof w.until === "number" && Number.isFinite(w.until)) ? w.until : Date.now());
      if (respawnAt > Date.now()) s.wildRegrow.push({ area, id: wid, x: w.x | 0, y: w.y | 0, respawnAt });
    }
  }
  if (Array.isArray(r.pendingSpawns)) {
    for (const p of r.pendingSpawns) {
      if (!p || (p.kind !== "rock" && p.kind !== "firefly") || typeof p.respawnAt !== "number" || !Number.isFinite(p.respawnAt)) continue;
      s.pendingSpawns.push({ kind: p.kind, area: p.area === "lagoon" ? "lagoon" : (p.area === "grove" ? "grove" : (p.area === "farm" ? "farm" : "haven")), respawnAt: p.respawnAt });
      if (s.pendingSpawns.length >= 32) break;
    }
  }
  for (const field of ["removedRocks", "removedFireflies"]) {
    if (Array.isArray(r[field])) for (const k of r[field]) {
      if (typeof k === "string" && /^(haven|grove|lagoon|farm):\d+,\d+$/.test(k) && !s[field].includes(k)) s[field].push(k);
      if (s[field].length >= 300) break;
    }
  }
  if (r.petBondCd && typeof r.petBondCd === "object") for (const def of PET_DEFS) if (typeof r.petBondCd[def.id] === "number" && Number.isFinite(r.petBondCd[def.id])) s.petBondCd[def.id] = r.petBondCd[def.id];
  if (r.foodBuff && typeof r.foodBuff === "object" && typeof r.foodBuff.until === "number" && r.foodBuff.until > Date.now()) s.foodBuff = { until: r.foodBuff.until, speed: clamp(typeof r.foodBuff.speed === "number" ? r.foodBuff.speed : 1.15, 1, 1.4) };
  if (!r.petalsUnified) s.petals = (s.petals || 0) + intOr(r.resources && r.resources.petals, 0);
  s.petalsUnified = true;
  if (s.resources) s.resources.petals = s.petals;
  s.craftingRecipes = {};
  for (const [k, def] of Object.entries(DECO_DEFS)) if (def.recipe) s.craftingRecipes[k] = { ...def.recipe };
  if (Array.isArray(r.cutTrees)) {
    for (const c of r.cutTrees) {
      if (typeof c === "string" && /^(haven|grove|lagoon|farm):\d+,\d+$/.test(c)) { if (!s.cutTrees.includes(c)) s.cutTrees.push(c); }
      else if (c && typeof c === "object" && ogIn3D(c)) { const kk = (c.area === "lagoon" || c.area === "grove" || c.area === "farm" ? c.area : "haven") + ":" + (c.x | 0) + "," + (c.y | 0); if (!s.cutTrees.includes(kk)) s.cutTrees.push(kk); }
    }
  }
  if (Array.isArray(r.plantedTrees)) {
    for (const c of r.plantedTrees) if (c && inGrid(c)) s.plantedTrees.push({ x: c.x | 0, y: c.y | 0, area: c.area === "lagoon" ? "lagoon" : (c.area === "grove" ? "grove" : (c.area === "farm" ? "farm" : "haven")) });
  }
  s.savedAt = (typeof r.savedAt === "number" && Number.isFinite(r.savedAt)) ? r.savedAt : null;
  if (!s.playerCell) s.playerCell = { x: 12, y: 13 };
  // X1: conserva ciò che la griglia 2D non può rappresentare
  const og = collectOffgrid(r, s);
  if (og) {
    s.offgrid = og;
    s.nextPlantId = Math.max(s.nextPlantId, 1 + (og.plants || []).reduce((m, p) => Math.max(m, intOr(p.uid, 0)), 0));
    s.nextDecoId = Math.max(s.nextDecoId, 1 + (og.decorations || []).reduce((m, d) => Math.max(m, intOr(d.uid, 0)), 0));
    s.nextFarmAnimalId = Math.max(s.nextFarmAnimalId, 1 + (og.farmAnimals || []).reduce((m, a) => Math.max(m, intOr(a.uid, 0)), 0));
  }
  // Con elementi conservati fuori griglia il checksum non è confrontabile tra 2D e 3D: nessun falso allarme
  Object.defineProperty(s, "_checksumOk", { value: !s.checksum || !!s.offgrid || s.checksum === computeSaveChecksum(s), enumerable: false, configurable: true });
  return s;
}
function migrateLegacy(v1) {
  const weatherMap = { sole: "sole", rain: "pioggia", snow: "neve", fog: "nebbia" };
  return sanitizeState({
    playerCell: v1.player || { x: 12, y: 13 },
    area: v1.area, unlockedGrove: !!v1.unlockedGrove,
    petals: v1.petals, seeds: v1.seeds,
    plants: (Array.isArray(v1.plants) ? v1.plants : []).map((p) => ({
      uid: 0, x: p.x, y: p.y, type: "common",
      plantedAt: p.startedAt || Date.now(), bonusMs: 0, watered: false
    })),
    decorations: (Array.isArray(v1.decorations) ? v1.decorations : []).map((d, i) => ({
      uid: i + 1, type: d.type, x: d.x, y: d.y, rot: 0, area: "haven"
    })),
    season: v1.season,
    weather: weatherMap[v1.weather] || v1.weather,
    avatar: v1.avatar, music: v1.music, effects: v1.effects, vibration: v1.vibration,
    savedAt: v1.savedAt || null
  });
}
function tryParseState(raw) {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object") return null;
    return sanitizeState(data);
  } catch (e) { return null; }
}
function existingSaveMeta() {
  const main = tryParseState(storage.get(SAVE_KEY));
  if (main) return { exists: true, savedAt: main.savedAt, recovered: false };
  const backup = tryParseState(storage.get(BACKUP_KEY));
  if (backup) return { exists: true, savedAt: backup.savedAt, recovered: true };
  try {
    const legacyRaw = storage.get(LEGACY_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (legacy && typeof legacy === "object") return { exists: true, savedAt: legacy.savedAt || null, recovered: false };
    }
  } catch (e) { /* legacy non leggibile */ }
  return { exists: false, savedAt: null, recovered: false };
}
function loadState() {
  const meta = readSlotsMeta();
  if (meta) {
    const raw = storage.get(slotKey(activeSlot));
    const parsed = tryParseState(raw);
    const canonRaw = storage.get(SAVE_KEY);
    const canonParsed = tryParseState(canonRaw);
    if (parsed || canonParsed) {
      if (parsed && canonParsed && canonRaw !== raw) {
        if ((canonParsed.savedAt || 0) > (parsed.savedAt || 0)) {
          storage.set(slotKey(activeSlot), canonRaw);
          return { state: canonParsed, recovered: false };
        }
        storage.set(SAVE_KEY, raw);
        return { state: parsed, recovered: false };
      }
      if (parsed) {
        if (canonRaw !== raw) storage.set(SAVE_KEY, raw);
        return { state: parsed, recovered: false };
      }
      storage.set(slotKey(activeSlot), canonRaw);
      return { state: canonParsed, recovered: false };
    }
    const backupRaw = storage.get(BACKUP_KEY);
    const backup = tryParseState(backupRaw);
    if (backup) {
      storage.set(slotKey(activeSlot), backupRaw);
      storage.set(SAVE_KEY, backupRaw);
      return { state: backup, recovered: true };
    }
    storage.remove(SAVE_KEY); storage.remove(TEMP_KEY);
    return { state: defaultState(), recovered: false };
  }
  const main = tryParseState(storage.get(SAVE_KEY));
  if (main) {
    activeSlot = 1;
    storage.set(slotKey(1), storage.get(SAVE_KEY));
    writeSlotsMeta();
    return { state: main, recovered: false };
  }
  const backup = tryParseState(storage.get(BACKUP_KEY));
  if (backup) {
    activeSlot = 1;
    storage.set(slotKey(1), storage.get(BACKUP_KEY));
    writeSlotsMeta();
    return { state: backup, recovered: true };
  }
  try {
    const legacyRaw = storage.get(LEGACY_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (legacy && typeof legacy === "object") {
        activeSlot = 1; writeSlotsMeta();
        return { state: migrateLegacy(legacy), recovered: false, migrated: true };
      }
    }
  } catch (e) { /* legacy non leggibile: si parte da zero */ }
  activeSlot = 1; writeSlotsMeta();
  return { state: defaultState(), recovered: false };
}

let state = defaultState();
let saveDirty = false;
let suppressSaveUntilReload = false; // durante switch/delete slot: beforeunload/pagehide/autosave non devono risalvare lo stato vecchio dopo il reload
let recoveredNotice = false;
function markDirty() { saveDirty = true; }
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
let _lastSaveFailAt = 0;
let _lastSaveAt2D = 0;
function notifySaveFailure2D() {
  const now = Date.now();
  if (now - _lastSaveFailAt < 30000) return;
  _lastSaveFailAt = now;
  showToast("⚠️ Salvataggio non riuscito: il progresso è solo in memoria. Esportalo dalle Impostazioni.", 5000);
}
function saveGame(show, force) { // force: salva subito (chiusura/sospensione) senza toast e senza cooldown
  if (suppressSaveUntilReload) return;
  const nowSave = Date.now();
  if (!show && !force && nowSave - _lastSaveAt2D < 2500) { saveDirty = true; return; }
  _lastSaveAt2D = nowSave;
  state.savedAt = Date.now();
  const _cleanSave = sanitizeState(state);
  state.checksum = computeSaveChecksum(_cleanSave);
  // X1: riscrive `offgrid` ripulito (es. se il personaggio si è mosso, la vecchia posizione 3D non va più ripristinata)
  if (_cleanSave.offgrid) state.offgrid = _cleanSave.offgrid; else delete state.offgrid;
  const payload = JSON.stringify(state);
  let saveOk = true;
  try {
    const currentRaw = storage.get(SAVE_KEY);
    if (currentRaw && tryParseState(currentRaw)) storage.set(BACKUP_KEY, currentRaw);
    storage.set(TEMP_KEY, payload);
    const verified = tryParseState(storage.get(TEMP_KEY));
    if (!verified) throw new Error("Verifica salvataggio fallita");
    storage.set(SAVE_KEY, payload);
    storage.remove(TEMP_KEY);
  } catch (e) {
    saveOk = false;
    try { storage.set(SAVE_KEY, payload); } catch (e2) { /* storage non disponibile */ }
    notifySaveFailure2D();
  }
  try { storage.set(slotKey(activeSlot), payload); writeSlotsMeta(); } catch (e) { /* slot non disponibile */ }
  if (storage.failed) notifySaveFailure2D();
  saveDirty = false;
  updateSaveInfo();
  if (show && saveOk && !storage.failed) { showToast("Giardino salvato · " + fmtClock(state.savedAt)); playSfx("save"); }
  else if (show) notifySaveFailure2D();
}
function listSlots2D() {
  const out = [];
  for (let n = 1; n <= 3; n++) {
    const parsed = tryParseState(storage.get(slotKey(n)));
    if (parsed) {
      out.push({
        n, exists: true, active: n === activeSlot, savedAt: parsed.savedAt || null,
        petals: parsed.petals, harvested: parsed.stats.harvested, placed: parsed.decorations.length,
        area: parsed.area, unlockedGrove: parsed.unlockedGrove, unlockedZone3: parsed.unlockedZone3
      });
    } else {
      out.push({ n, exists: false, active: n === activeSlot, savedAt: null });
    }
  }
  return out;
}
function syncCanonToSlot2D(n) {
  const raw = storage.get(slotKey(n));
  if (raw && tryParseState(raw)) {
    storage.set(SAVE_KEY, raw);
  } else {
    storage.remove(SAVE_KEY); storage.remove(BACKUP_KEY); storage.remove(TEMP_KEY);
  }
}
function switchSlot2D(n, fresh) {
  saveGame(false);
  saveDirty = false;
  if (fresh) {
    // "Nuovo": cancella OGNI traccia del salvataggio sostituito (slot + canonica + backup + temp)
    // così al riavvio si parte da defaultState(): Rifugio, consumabili a 0, nessuna decorazione/pet.
    restoreStaticNodes2D();
    storage.remove(slotKey(n));
    storage.remove(SAVE_KEY); storage.remove(BACKUP_KEY); storage.remove(TEMP_KEY);
  }
  activeSlot = n; writeSlotsMeta();
  if (!fresh) syncCanonToSlot2D(n);
  suppressSaveUntilReload = true; // resta attivo finche la pagina non si ricarica (vedi pageshow)
  location.reload();
}
function deleteSlot2D(n) {
  const wasActive = (n === activeSlot);
  storage.remove(slotKey(n));
  if (wasActive) {
    const next = listSlots2D().find((s) => s.exists && s.n !== n);
    activeSlot = next ? next.n : 1;
    writeSlotsMeta();
    syncCanonToSlot2D(activeSlot);
  }
  suppressSaveUntilReload = true; // resta attivo finche la pagina non si ricarica (vedi pageshow)
  location.reload();
}
function renderSlots2D() {
  const box = $("lh2-slotsBox");
  if (!box) return;
  const slots = listSlots2D();
  let html = '<div class="section-label">Salvataggi (slot ' + activeSlot + " attivo)</div>";
  for (const s of slots) {
    const areaLbl = s.area === "farm" ? "Fattoria" : (s.area === "lagoon" ? "Laguna" : (s.area === "grove" ? "Boschetto" : "Rifugio"));
    html += '<div class="craft-row"><span class="tx"><b>Slot ' + s.n + (s.active ? " · attivo ✦" : "") + "</b><small>" +
      (s.exists ? areaLbl + (s.unlockedZone3 ? " · Laguna aperta" : (s.unlockedGrove ? " · Boschetto aperto" : "")) + " · " + fmtTime(s.savedAt) + " · 🌸 " + s.petals + " · ✿ " + s.harvested : "Vuoto — premi Nuovo per iniziare") +
      "</small></span>" +
      (s.exists && !s.active ? '<button class="small-button" type="button" data-slot-load="' + s.n + '">Carica</button>' : "") +
      '<button class="small-button" type="button" data-slot-new="' + s.n + '">Nuovo</button>' +
      (s.exists ? '<button class="small-button ghost" type="button" data-slot-del="' + s.n + '">Elimina</button>' : "") +
      "</div>";
  }
  box.innerHTML = html;
  box.querySelectorAll("[data-slot-load]").forEach((b) => b.addEventListener("click", () => switchSlot2D(+b.dataset.slotLoad, false)));
  box.querySelectorAll("[data-slot-new]").forEach((b) => b.addEventListener("click", () => {
    const n = +b.dataset.slotNew;
    openConfirm("Nuovo giardino nello slot " + n + "?", "Il salvataggio dello slot " + n + " verrà cancellato completamente e si ricomincerà dal Rifugio, senza petali, piante, decorazioni o compagni.", "Nuovo", () => switchSlot2D(n, true));
  }));
  box.querySelectorAll("[data-slot-del]").forEach((b) => b.addEventListener("click", () => {
    const n = +b.dataset.slotDel;
    openConfirm("Elimina lo slot " + n + "?", "Il salvataggio dello slot " + n + " verrà cancellato.", "Elimina", () => deleteSlot2D(n));
  }));
}
function updateSaveInfo() {
  const el = $("lh2-exportInfo");
  if (el) el.textContent = state.savedAt ? ("Ultimo salvataggio: " + fmtTime(state.savedAt)) : "Scarica o importa il tuo giardino";
  const info = $("lh2-welcomeSaveInfo");
  if (info && state.savedAt) {
    info.innerHTML = "Salvataggio locale · Ultimo salvataggio: " + fmtTime(state.savedAt) + "<br>Tocca per camminare · Trascina per guardare intorno · Rotella/pizzico per zoom · WASD per muoverti";
  }
}

const R = {
  started: false,
  pos: { x: 0, y: 0 },
  cam: { x: 0, y: 0 },
  pan: { x: 0, y: 0 },
  path: [],
  pendingFlower: "",
  manualDir: { x: 0, y: 0 },
  walkPhase: 0,
  moving: false,
  lastStepCell: "",
  trail: [],
  lastTrailPoint: { x: 0, y: 0 },
  petPos: [{ x: 0, y: 0 }, { x: 0, y: 0 }],
  petPosById: {},
  abilityCd: {},
  speedBurstUntil: 0,
  beacon: null,
  fishing: null,
  removePlacing: false,
  petHasMoved: false,
  particles: [],
  hoverCell: null,
  buildType: null,
  previewCell: null,
  previewRot: 0,
  movingDecoUid: 0,
  selectedDecoUid: 0,
  plantType: "common",
  mode: null,
  groundCache: null,
  groundKey: "",
  groundMin: { x: 0, y: 0 },
  flash: 0,
  flashTimer: 4,
  thunderTimer: 0,
  autoSaveTimer: 0,
  stepSoundTimer: 0,
  time: 0,
  keys: new Set(),
  keyBinds: { up: "w", down: "s", left: "a", right: "d" },
  _readyPinged2D: new Set(),
  _rainWaterAt2D: 0,
  _readyCheckAt2D: 0,
  foodBuffUntil: 0,
  foodSpeed: 1
};
let canvas = null, ctx = null;
let viewW = 0, viewH = 0, dpr = 1;

const ISO_ORIGIN = { x: -(GRID.width - GRID.height) * (TILE_W / 4), y: 20 };
function cellCenter(c) {
  return {
    x: ISO_ORIGIN.x + (c.x - c.y) * (TILE_W / 2),
    y: ISO_ORIGIN.y + (c.x + c.y) * (TILE_H / 2)
  };
}
function cellFloatFromWorld(w) {
  const rx = w.x - ISO_ORIGIN.x, ry = w.y - ISO_ORIGIN.y;
  const a = rx / (TILE_W / 2), b = ry / (TILE_H / 2);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}
function worldToCell(w) {
  const f = cellFloatFromWorld(w);
  return { x: Math.round(f.x), y: Math.round(f.y) };
}
function baseZoom() { return clamp(Math.min(viewW || 800, viewH || 600) / 470, 0.62, 1.15); }
function zoomNow() { return baseZoom() * (state.zoom || 1); }
function worldToScreen(w) {
  const z = zoomNow();
  return { x: viewW / 2 + (w.x - R.cam.x) * z, y: viewH / 2 + (w.y - R.cam.y) * z };
}
function screenToWorld(sx, sy) {
  const z = zoomNow();
  return { x: R.cam.x + (sx - viewW / 2) / z, y: R.cam.y + (sy - viewH / 2) / z };
}
function cellToScreen(c) { return worldToScreen(cellCenter(c)); }
function screenToCell(sx, sy) { return worldToCell(screenToWorld(sx, sy)); }

function treesFor(area) { return area === "lagoon" ? TREES_LAGOON : (area === "grove" ? TREES_GROVE : TREES_HAVEN); }
function decoOccupiedMap(area, ignoreUid) {
  const map = new Map();
  for (const d of state.decorations) {
    if (d.area !== area || d.uid === ignoreUid) continue;
    for (const c of decoCellsFor(d.type, d, d.rot)) map.set(keyOf(c.x, c.y), d.uid);
  }
  return map;
}
function staticSolidAt(cell, area) {
  if (!inGrid(cell)) return true;
  const trees = treesFor(area);
  for (const t of trees) if (t[0] === cell.x && t[1] === cell.y) return true;
  if (area === "haven") {
    for (const h of HOUSE_CELLS) if (h[0] === cell.x && h[1] === cell.y) return true;
    for (const p of POND_CELLS) if (p[0] === cell.x && p[1] === cell.y) return true;
  }
  if (area === "lagoon") { for (const p of LAGOON_POND_CELLS) if (p[0] === cell.x && p[1] === cell.y) return true; }
  if (area === "farm" && (state.farmAnimals || []).some((an) => an.x === cell.x && an.y === cell.y)) return true;
  return false;
}
function isSolid(cell, area, ignoreDecoUid) {
  if (!inGrid(cell)) return true;
  const a = area || state.area;
  if (staticSolidAt(cell, a)) return true;
  if (treeNodesNow(a).some((t) => t.x === cell.x && t.y === cell.y)) return true;
  if (rockNodesNow(a).some((r) => r.x === cell.x && r.y === cell.y)) return true;
  if ((state.blocks || []).some((b) => b.area === a && b.z === 0 && b.x === cell.x && b.y === cell.y && !NONSOLID_BLOCKS.has(b.type))) return true;
  return decoOccupiedMap(a, ignoreDecoUid || 0).has(keyOf(cell.x, cell.y));
}
function isWalkable(cell, area, ignoreDecoUid) { return !isSolid(cell, area, ignoreDecoUid); }
function placementValid(type, cell, rot, ignoreUid) {
  const area = state.area;
  const cells = decoCellsFor(type, cell, rot);
  const occupied = decoOccupiedMap(area, ignoreUid || 0);
  for (const c of cells) {
    if (!inGrid(c)) return false;
    if (staticSolidAt(c, area)) return false;
    if (occupied.has(keyOf(c.x, c.y))) return false;
    if (area === "haven") {
      if (BED_CELLS.some((b) => b[0] === c.x && b[1] === c.y)) return false;
    }
    if (wildFlowersNow(area).some((f) => f.x === c.x && f.y === c.y)) return false;
    if (state.plants.some((p) => (p.area || "haven") === area && p.x === c.x && p.y === c.y)) return false;
    if (treeNodesNow(area).some((t) => t.x === c.x && t.y === c.y)) return false;
    if (rockNodesNow(area).some((r) => r.x === c.x && r.y === c.y)) return false;
    if (fireflySpawnsNow(area).some((f) => f.x === c.x && f.y === c.y)) return false;
    if ((state.blocks || []).some((b) => b.area === area && b.x === c.x && b.y === c.y && b.z === 0)) return false;
    const crit = [PORTAL_HAVEN, GROTTO_ENTRANCE, LAGOON_PORTAL, LAGOON_SPAWN, GROVE_RETURN, HAVEN_RETURN, LAGOON_RETURN, FARM_PORTAL, FARM_SPAWN, FARM_RETURN, HAVEN_FARM_RETURN];
    if (crit.some((cc) => sameCell(c, cc))) return false;
  }
  return true;
}
function findPath(from, to, area, ignoreDecoUid) {
  if (!inGrid(to) || isSolid(to, area, ignoreDecoUid)) return [];
  if (sameCell(from, to)) return [];
  const startKey = keyOf(from.x, from.y);
  const goalKey = keyOf(to.x, to.y);
  const open = [{ x: from.x, y: from.y, f: manhattan(from, to) }];
  const came = new Map();
  const gScore = new Map([[startKey, 0]]);
  const inOpen = new Set([startKey]);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let guard = 0;
  while (open.length && guard++ < 5000) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bestIdx].f) bestIdx = i;
    const cur = open.splice(bestIdx, 1)[0];
    const curKey = keyOf(cur.x, cur.y);
    inOpen.delete(curKey);
    if (curKey === goalKey) {
      const route = [];
      let k = goalKey;
      const cellFromKey = (kk) => { const parts = kk.split(","); return { x: +parts[0], y: +parts[1] }; };
      while (k !== startKey) {
        route.push(cellFromKey(k));
        k = came.get(k);
        if (!k) break;
      }
      route.reverse();
      return route;
    }
    const curG = gScore.get(curKey) || 0;
    for (const d of dirs) {
      const nx = cur.x + d[0], ny = cur.y + d[1];
      const ncell = { x: nx, y: ny };
      if (isSolid(ncell, area, ignoreDecoUid)) continue;
      const nk = keyOf(nx, ny);
      const tentative = curG + 1;
      if (tentative < (gScore.has(nk) ? gScore.get(nk) : Infinity)) {
        came.set(nk, curKey);
        gScore.set(nk, tentative);
        if (!inOpen.has(nk)) { open.push({ x: nx, y: ny, f: tentative + manhattan(ncell, to) }); inOpen.add(nk); }
      }
    }
  }
  return [];
}
function resetFollowers(pos) {
  R.trail = [];
  for (let i = 0; i < 24; i++) R.trail.push({ x: pos.x, y: pos.y });
  R.lastTrailPoint = { x: pos.x, y: pos.y };
  R.petHasMoved = false;
  R.petPosById = {};
  R.petPos = [];
  activePetIds().forEach((id, i) => {
    const pp = { x: pos.x + (i === 0 ? -14 : 14), y: pos.y + (i === 0 ? 10 : 14) };
    R.petPosById[id] = pp;
    R.petPos.push(pp);
  });
  while (R.petPos.length < 2) R.petPos.push({ x: pos.x, y: pos.y });
}
function updatePets(dt) {
  if (!R.trail.length) resetFollowers(R.pos);
  let guard = 0;
  while (distPt(R.lastTrailPoint, R.pos) >= 8 && guard++ < 40) {
    moveTowardPt(R.lastTrailPoint, R.pos, 8);
    R.trail.push({ x: R.lastTrailPoint.x, y: R.lastTrailPoint.y });
    R.petHasMoved = true;
    if (R.trail.length > 64) R.trail.shift();
  }
  if (!R.petHasMoved) return;
  const active = activePetIds();
  for (let i = 0; i < active.length; i++) {
    const pp = R.petPosById[active[i]];
    if (!pp) continue;
    const pm = state.petMode || "follow";
    if (pm === "stay") continue;
    let txp = null, typ = null;
    if (pm === "search") {
      let bestD = 170;
      for (const p of (state.plants || [])) {
        if ((p.area || "haven") !== state.area || plantGrowth(p) < 1) continue;
        const c = cellCenter(p);
        const d = Math.hypot(c.x - pp.x, c.y - pp.y);
        if (d < bestD) { bestD = d; txp = c.x; typ = c.y; }
      }
      if (txp === null) for (const f of wildFlowersNow(state.area)) {
        const c = cellCenter(f);
        const d = Math.hypot(c.x - pp.x, c.y - pp.y);
        if (d < bestD) { bestD = d; txp = c.x; typ = c.y; }
      }
    }
    if (txp !== null) moveTowardPt(pp, { x: txp, y: typ }, 135 * dt);
    else {
      const idx = Math.max(0, R.trail.length - 1 - (i + 1) * 7);
      moveTowardPt(pp, R.trail[idx], 135 * dt);
    }
  }
}
function syncPlayerCellFromPos() {
  const c = worldToCell(R.pos);
  if (inGrid(c)) state.playerCell = c;
  const k = keyOf(state.playerCell.x, state.playerCell.y);
  if (k !== R.lastStepCell) {
    if (R.lastStepCell) { state.stats.steps++; markDirty(); }
    R.lastStepCell = k;
  }
}

function vibrate(ms) {
  if (state.vibration && navigator.vibrate) { try { navigator.vibrate(ms || 12); } catch (e) { /* non supportato */ } }
}
function adjacent(a, b) { return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 1; }

function spawnParticle(p) {
  if (R.particles.length > 220) R.particles.splice(0, R.particles.length - 220);
  R.particles.push(p);
}
// Come fxGate nel 3D: emissioni particellari in eventi/secondo, non probabilità per frame (indipendenti dagli FPS).
const _fxLast2 = {};
function fxGate2D(key, perSec) {
  const now = performance.now();
  const interval = 1000 / Math.max(0.05, perSec || 1);
  if (now - (_fxLast2[key] || 0) >= interval) { _fxLast2[key] = now; return true; }
  return false;
}
function burstHearts(worldPos, count, color) {
  const n = state.reducedMotion ? Math.ceil(count / 2) : count;
  for (let i = 0; i < n; i++) {
    spawnParticle({
      type: "heart", x: worldPos.x + (Math.random() - 0.5) * 18, y: worldPos.y - 6 + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 14, vy: -22 - Math.random() * 18,
      life: 0, maxLife: 1 + Math.random() * 0.7, color: color || "#e58aa0", phase: Math.random() * 6.28
    });
  }
}
function burstSparkles(worldPos, count, color) {
  const n = state.reducedMotion ? Math.ceil(count / 2) : count;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 12 + Math.random() * 38;
    spawnParticle({
      type: "spark", x: worldPos.x, y: worldPos.y - 4,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6 - 14,
      life: 0, maxLife: 0.7 + Math.random() * 0.8, color: color || "#f2dfa2", phase: Math.random() * 6.28
    });
  }
}
function burstDrops(worldPos, count) {
  const n = state.reducedMotion ? Math.ceil(count / 2) : count;
  for (let i = 0; i < n; i++) {
    spawnParticle({
      type: "drop", x: worldPos.x + (Math.random() - 0.5) * 16, y: worldPos.y - 22 - Math.random() * 10,
      vx: (Math.random() - 0.5) * 8, vy: 6,
      life: 0, maxLife: 0.9, color: "#8fd0e8", phase: Math.random() * 6.28
    });
  }
}
function updateParticles(dt) {
  for (let i = R.particles.length - 1; i >= 0; i--) {
    const p = R.particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) { R.particles.splice(i, 1); continue; }
    if (p.type === "drop") p.vy += 300 * dt;
    else if (p.type === "spark") { p.vx *= (1 - dt * 1.6); p.vy += 26 * dt; }
    else p.vy -= 6 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
}
function drawParticles() {
  for (const p of R.particles) {
    const s = worldToScreen(p);
    if (s.x < -30 || s.y < -30 || s.x > viewW + 30 || s.y > viewH + 30) continue;
    const alpha = clamp(1 - p.life / p.maxLife, 0, 1);
    const z = zoomNow();
    ctx.globalAlpha = alpha;
    if (p.type === "heart") {
      const w = 7 * z, h = 6 * z;
      ctx.fillStyle = p.color;
      ctx.fillRect(s.x - w / 2, s.y, w * 0.42, h * 0.7);
      ctx.fillRect(s.x + w * 0.08, s.y, w * 0.42, h * 0.7);
      ctx.beginPath();
      ctx.moveTo(s.x - w / 2, s.y + h * 0.3); ctx.lineTo(s.x + w / 2, s.y + h * 0.3); ctx.lineTo(s.x, s.y + h);
      ctx.closePath(); ctx.fill();
    } else if (p.type === "drop") {
      ctx.fillStyle = p.color;
      ctx.fillRect(s.x - 1.5 * z, s.y, 3 * z, 6 * z);
    } else {
      ctx.fillStyle = p.color;
      const r = (p.type === "spark" ? 2.4 : 2) * z * (0.6 + alpha * 0.6);
      ctx.fillRect(s.x - r / 2, s.y - r / 2, r, r);
    }
  }
  ctx.globalAlpha = 1;
}

function cancelMovement() {
  if (R.path.length) {
    const next = R.path[0];
    if (distPt(R.pos, cellCenter(next)) < distPt(R.pos, cellCenter(state.playerCell))) {
      state.playerCell = { x: next.x, y: next.y };
    }
    R.pos = cellCenter(state.playerCell);
  }
  R.path = [];
  R.pendingFlower = "";
}
function startMoveTo(dest, pendingFlowerId) {
  if (!isWalkable(dest)) return false;
  if (sameCell(state.playerCell, dest) && !R.path.length) {
    R.pos = cellCenter(dest);
    if (pendingFlowerId) { R.pendingFlower = pendingFlowerId; finishMovement(); }
    return true;
  }
  const route = findPath(state.playerCell, dest, state.area);
  if (!route.length) return false;
  R.path = route;
  R.pendingFlower = pendingFlowerId || "";
  R.pan = { x: 0, y: 0 };
  return true;
}
function finishMovement() {
  markDirty();
  if (R.pendingFlower) {
    const id = R.pendingFlower;
    R.pendingFlower = "";
    const flower = wildFlowersNow(state.area).find((f) => f.id === id);
    if (flower && adjacent(state.playerCell, flower)) harvestWildFlower2D(flower, state.area);
  }
}
function updateMovement(dt) {
  R.moving = false;
  if (state.inHouse) { syncPlayerCellFromPos(); return; }
  const manual = R.manualDir.x !== 0 || R.manualDir.y !== 0;
  if (manual) {
    if (R.path.length || R.pendingFlower) cancelMovement();
    const len = Math.hypot(R.manualDir.x, R.manualDir.y) || 1;
    const spd = WALK_SPEED * playerSpeedFactor();
    const vx = R.manualDir.x / len * spd * dt;
    const vy = R.manualDir.y / len * spd * dt;
    const tryNx = R.pos.x + vx;
    if (isWalkable(worldToCell({ x: tryNx, y: R.pos.y }))) R.pos.x = tryNx;
    const tryNy = R.pos.y + vy;
    if (isWalkable(worldToCell({ x: R.pos.x, y: tryNy }))) R.pos.y = tryNy;
    if (vx || vy) { R.moving = true; R.walkPhase += dt * 9; R.pan = { x: 0, y: 0 }; }
  } else if (R.path.length) {
    const target = cellCenter(R.path[0]);
    moveTowardPt(R.pos, target, WALK_SPEED * playerSpeedFactor() * dt);
    R.moving = true;
    R.walkPhase += dt * 9;
    if (distPt(R.pos, target) <= 1.6) {
      R.pos = { x: target.x, y: target.y };
      state.playerCell = { x: R.path[0].x, y: R.path[0].y };
      R.path.shift();
      if (!R.path.length) finishMovement();
    }
  }
  syncPlayerCellFromPos();
  if (R.moving) {
    R.stepSoundTimer -= dt;
    if (R.stepSoundTimer <= 0) { R.stepSoundTimer = state.reducedMotion ? 0.34 : 0.21; playSfx("step"); }
  }
}

function plantGrowth(p, now) { return window.LH_growth(p, now, PLANT_GROWTH_MS, CROP_TYPES, state.season); }
function plantAtCell(cell) {
  return state.plants.find((p) => (p.area || "haven") === state.area && p.x === cell.x && p.y === cell.y) || null;
}
function consumeSeed2(type) {
  if (CROP_TYPES.includes(type)) {
    if ((state.resources[type] || 0) <= 0) { showToast("Ti serve " + resourceLabel2(type) + " come seme per piantarlo 🌱 (raccoglilo alla Fattoria)."); return false; }
    state.resources[type]--; return true;
  }
  if (state.seeds <= 0) { showToast("Non hai semi disponibili. Raccogli un fiore maturo per ottenerne uno."); return false; }
  state.seeds--; return true;
}
function cookRecipe2D(id) {
  const r = COOK_RECIPES.find((x) => x.id === id);
  if (!r) return false;
  if (!Object.entries(r.cost).every(([res, q]) => (state.resources[res] || 0) >= q)) { showToast("Per " + r.label + " servono: " + Object.entries(r.cost).map(([res, q]) => q + " " + resourceLabel2(res)).join(" · ") + "."); return false; }
  for (const [res, q] of Object.entries(r.cost)) state.resources[res] -= q;
  state.resources[r.out] = (state.resources[r.out] || 0) + 1;
  state.stats.cooked = (state.stats.cooked || 0) + 1;
  if (r.out === "flour") state.stats.flourMade = (state.stats.flourMade || 0) + 1;
  showToast("🍞 Hai cucinato: +1 " + resourceLabel2(r.out) + "!");
  markDirty(); saveGame(false); updateHud(); advanceQuests(false);
  if (R.mode === "backpack") renderPanelContent();
  return true;
}
function cookAtOven2D() {
  const start = clamp(R.cookIdx || 0, 0, COOK_RECIPES.length - 1);
  for (let k = 0; k < COOK_RECIPES.length; k++) {
    const r = COOK_RECIPES[(start + k) % COOK_RECIPES.length];
    if (Object.entries(r.cost).every(([res, q]) => (state.resources[res] || 0) >= q)) {
      R.cookIdx = (start + k + 1) % COOK_RECIPES.length;
      return cookRecipe2D(r.id);
    }
  }
  showToast("Nel forno: Farina (2 Grano) · Pane (2 Farina) · Formaggio (2 Latte) · Torta (2 Farina + Uovo + Latte) · Zuppa (Carota + Zucca).");
  return false;
}
function eatFood2D(k) {
  if ((state.resources[k] || 0) <= 0) return false;
  state.resources[k]--;
  const table = { bread: { sec: 120, speed: 1.15, cdMul: 0.85 }, cheese: { sec: 180, speed: 1.1, cdMul: 0.85 }, cake: { sec: 180, speed: 1.25, cdMul: 0.6, bond: true }, stew: { sec: 240, speed: 1.2, cdMul: 0.75, stamina: true } };
  const fx = table[k] || table.bread;
  const until = Date.now() + fx.sec * 1000;
  R.foodBuffUntil = until;
  R.foodSpeed = fx.speed;
  state.foodBuff = { until, speed: fx.speed };
  for (const pid of Object.keys(R.abilityCd)) R.abilityCd[pid] = Math.max(0, (R.abilityCd[pid] || 0) * fx.cdMul);
  let bondNote = "";
  if (fx.bond) {
    let granted = 0;
    for (const pid of activePetIds()) granted += bondGain(pid, 1);
    if (granted) bondNote = " I tuoi compagni attivi si sentono coccolati: +1 legame ♥ ciascuno!";
  }
  burstHearts(R.pos, 7, "#f2a8c8");
  playSfx("pet");
  showToast("😋 Mangi " + resourceLabel2(k).toLowerCase() + ": velocità ×" + fx.speed + ", +1 resa colture e abilità più pronte per " + fx.sec + "s!" + bondNote);
  markDirty(); saveGame(false); updateHud();
  return true;
}
function foodBuffActive2D() { return !!(R.foodBuffUntil && R.foodBuffUntil > Date.now()); }
function plantSeedAt(cell) {
  const plantType2 = CROP_TYPES.includes(R.plantType) ? R.plantType : ((R.plantType === "common" || state.discovered.includes(R.plantType)) ? R.plantType : "common");
  if (!consumeSeed2(plantType2)) return false;
  const isBed = BED_CELLS.some((b) => b[0] === cell.x && b[1] === cell.y);
  if (state.area === "haven" && !isBed) {
    // Nel Rifugio si semina nelle aiuole; altrove su prato libero
    if (isSolid(cell, state.area) || plantAtCell(cell) || wildFlowersNow(state.area).some((f) => f.x === cell.x && f.y === cell.y)) { showToast("Scegli un'aiuola libera per piantare."); return false; }
  }
  if (!isBed) {
    if (staticSolidAt(cell, state.area) || plantAtCell(cell) || wildFlowersNow(state.area).some((f) => f.x === cell.x && f.y === cell.y) || treeNodesNow(state.area).some((t) => t.x === cell.x && t.y === cell.y)) { showToast("Qui non puoi piantare: scegli un punto libero."); return false; }
  }
  if (plantAtCell(cell)) { showToast("Questa aiuola è già occupata."); return false; }
  const p = {
    uid: state.nextPlantId++, x: cell.x, y: cell.y, type: plantType2, area: state.area,
    plantedAt: Date.now(), bonusMs: 0, watered: false
  };
  state.plants.push(p);
  state.stats.planted++;
  const c = cellCenter(cell);
  burstSparkles(c, 10, "#a8d18a");
  playSfx("plant");
  vibrate(16);
  showToast("Hai piantato un seme. Crescerà da solo, senza fretta.");
  markDirty(); saveGame(false); updateHud();
  setMode(null);
  return true;
}
function interactWithPlant(p) {
  const c = cellCenter(p);
  if (plantGrowth(p) >= 1) { harvestPlant(p); return; }
  if (p.watered) { showToast("Sta crescendo serenamente; non ha bisogno di altre cure."); return; }
  p.watered = true;
  const bonus = activePetIds().includes("bruma") ? WATERING_BONUS_MS * 2 : WATERING_BONUS_MS;
  p.bonusMs = (p.bonusMs || 0) + bonus;
  state.stats.watered++;
  burstDrops(c, 16);
  playSfx("water");
  showToast(activePetIds().includes("bruma")
    ? "Bruma porta altra acqua: la pianta cresce molto prima. Anche senza acqua fiorirà."
    : "Un po' d'acqua la aiuta a crescere prima. Anche senza acqua fiorirà.");
  markDirty(); saveGame(false);
}
function harvestPlant(p) {
  p.plantedAt = Date.now();
  p.bonusMs = 0; delete p.ripe;
  p.watered = false;
  const c = cellCenter(p);
  if (CROP_TYPES.includes(p.type)) {
    const amt = ((state.toolLevel && state.toolLevel.hoe >= 3) ? 2 : 1) + (foodBuffActive2D() ? 1 : 0);
    state.resources[p.type] = (state.resources[p.type] || 0) + amt;
    state.seeds++; state.stats.harvested++; state.stats.cropsHarvested = (state.stats.cropsHarvested || 0) + 1;
    burstSparkles(c, 12, FLOWER_COLORS[p.type] || "#a8d18a");
    playSfx("harvest");
    vibrate(18);
    showToast("Raccolto! +" + amt + " " + resourceLabel2(p.type) + " 🌾 e +1 seme. La pianta ricrescerà.");
    markDirty(); saveGame(false); updateHud(); evaluateProgression();
    return;
  }
  state.petals += (foodBuffActive2D() ? 2 : 1); state.seeds++; state.stats.harvested++;
  burstHearts(c, 7, FLOWER_COLORS[p.type] || "#f3c7c0");
  burstSparkles(c, 12, "#f2dfa2");
  playSfx("harvest");
  vibrate(18);
  showToast("Fiore raccolto! Hai ottenuto un petalo e un seme. La pianta rifiorirà con calma.");
  markDirty(); saveGame(false); updateHud(); evaluateProgression();
}
function currentHeld2D() {
  if (state.emptyHand) return "hand";
  const id = (state.hotbar || [])[state.hotbarSel || 0];
  return ["axe", "shears", "pickaxe", "hoe"].includes(id) ? id : "hand";
}
function heldTool2D() { const h = currentHeld2D(); return h === "hand" ? null : h; }
const TOOL_DEFS2D = {
  axe: { label: "Ascia", icon: "🪓" },
  shears: { label: "Cesoie", icon: "✂️" },
  pickaxe: { label: "Piccone", icon: "⛏️" },
  hoe: { label: "Zappa", icon: "🔨" },
  backpack: { label: "Zaino", icon: "🎒" },
  hammer: { label: "Martello", icon: "🔨" },
  questbook: { label: "Libro quest", icon: "📖" }
};
function ensureHotbar2D() {
  if (!Array.isArray(state.hotbar) || state.hotbar.length !== 7) {
    state.hotbar = ["axe", "shears", "pickaxe", "hoe", "backpack", "hammer", "questbook"];
  }
  state.hotbarSel = clamp(state.hotbarSel || 0, 0, 6);
  if (!state.toolLevel || typeof state.toolLevel !== "object") state.toolLevel = { axe: 1, shears: 1, pickaxe: 1, hoe: 1 };
  if (!state.resources || typeof state.resources !== "object") state.resources = { wood: 0, petals: 0, fireflies: 0, stone: 0, copper: 0, iron: 0, gold: 0, darkwood: 0, palewood: 0, crystal: 0, sapling: 0 };
  if (!state.decoStock || typeof state.decoStock !== "object") state.decoStock = Object.fromEntries(Object.keys(DECO_DEFS).map((k) => [k, 0]));
  for (const k of Object.keys(DECO_DEFS)) if (typeof state.decoStock[k] !== "number") state.decoStock[k] = 0;
  if (!state.blockStock || typeof state.blockStock !== "object") state.blockStock = Object.fromEntries(Object.keys(BLOCK_DEFS).map((k) => [k, 0]));
  for (const k of Object.keys(BLOCK_DEFS)) if (typeof state.blockStock[k] !== "number") state.blockStock[k] = 0;
  if (!Array.isArray(state.blocks)) state.blocks = [];
}
function canAfford2D(cost) {
  ensureHotbar2D();
  return Object.entries(cost || {}).every(([k, v]) => (state.resources[k] || 0) >= v);
}
function payCost2D(cost) {
  for (const [k, v] of Object.entries(cost || {})) state.resources[k] = Math.max(0, (state.resources[k] || 0) - v);
  markDirty(); saveGame(false); updateHud();
}
function costText2D(cost) {
  return Object.entries(cost || {}).map(([k, v]) => {
    const have = state.resources[k] || 0;
    return (have >= v ? "✓" : "○") + " " + v + " " + resourceLabel2(k) + " (" + have + ")";
  }).join(" · ");
}
function renderHotbar2D() {
  ensureHotbar2D();
  const bar = $("lh2-hotbar");
  if (!bar) return;
  const held = currentHeld2D();
  bar.innerHTML = state.hotbar.map((id, i) => {
    const def = TOOL_DEFS2D[id] || { label: id, icon: "?" };
    const lvl = ["axe", "shears", "pickaxe", "hoe"].includes(id) ? (state.toolLevel[id] || 1) : 0;
    const active = !state.emptyHand && state.hotbarSel === i;
    return '<button type="button" data-slot="' + i + '" class="' + (active ? "active" : "") + '" title="' + def.label + (lvl ? " Liv." + lvl : "") + '"><span class="n">' + (i + 1) + '</span>' + def.icon +
      (lvl ? '<span class="lbl">Liv.' + lvl + "</span>" : "") + "</button>";
  }).join("") + '<span class="held-chip">' + (held === "hand" ? "🖐️ Mano vuota" : TOOL_DEFS2D[held].icon + " " + TOOL_DEFS2D[held].label) + "</span>";
  bar.querySelectorAll("[data-slot]").forEach((b) => b.addEventListener("click", () => selectHotbar2D(+b.dataset.slot)));
}
function selectHotbar2D(i) {
  ensureHotbar2D();
  i = clamp(i, 0, 6);
  const id = state.hotbar[i];
  if (["axe", "shears", "pickaxe", "hoe"].includes(id)) {
    if (!state.emptyHand && state.hotbarSel === i) {
      state.emptyHand = true;
      showToast("Mano vuota 🖐️ — premi di nuovo lo slot per tornare allo strumento. Tocca i fiori selvatici a mano.");
    } else {
      state.emptyHand = false;
      state.hotbarSel = i;
      if (R.mode === "build") setMode(null); // strumento dalla hotbar = esci dalla costruzione
    }
    playSfx("click");
  } else if (id === "backpack") {
    state.hotbarSel = i; state.emptyHand = false;
    setMode("backpack");
  } else if (id === "hammer") {
    state.hotbarSel = i; state.emptyHand = false;
    if (R.mode === "build") setMode(null);
    else setMode("build");
  } else if (id === "questbook") {
    state.hotbarSel = i; state.emptyHand = false;
    setMode("questbook");
  }
  markDirty(); saveGame(false);
  renderHotbar2D();
}
function craftDeco2D(id) {
  ensureHotbar2D();
  const def = DECO_DEFS[id];
  if (!def || !canAfford2D(def.recipe)) { showToast("Risorse insufficienti per " + (def ? def.label : id) + "."); playSfx("error"); return; }
  payCost2D(def.recipe);
  state.decoStock[id] = (state.decoStock[id] || 0) + 1;
  state.stats.placed = state.stats.placed || 0;
  showToast(def.label + " creato 🎒 — posizionalo da Arreda (slot 6) o qui sotto.");
  playSfx("place");
  if (R.mode === "backpack" || R.mode === "build") renderPanelContent();
  renderHotbar2D();
}
function craftBlock2D(id) {
  ensureHotbar2D();
  const def = BLOCK_DEFS[id];
  if (!def || !canAfford2D(def.recipe)) { showToast("Risorse insufficienti per " + (def ? def.label : id) + "."); playSfx("error"); return; }
  payCost2D(def.recipe);
  state.blockStock[id] = (state.blockStock[id] || 0) + (def.yield || 1);
  showToast("+" + (def.yield || 1) + " " + def.label + " " + def.icon);
  playSfx("place");
  if (R.mode === "backpack") renderPanelContent();
}
function buildSnapshot2D() {
  return JSON.parse(JSON.stringify({
    blocks: state.blocks || [], decorations: state.decorations || [], plantedTrees: state.plantedTrees || [],
    decoStock: state.decoStock || {}, blockStock: state.blockStock || {},
    nextDecoId: state.nextDecoId || 1, sapling: (state.resources && state.resources.sapling) || 0
  }));
}
function pushBuildUndo2D() {
  if (!R.buildUndo) R.buildUndo = [];
  if (!R.buildRedo) R.buildRedo = [];
  R.buildUndo.push(buildSnapshot2D());
  if (R.buildUndo.length > 50) R.buildUndo.shift();
  R.buildRedo = [];
}
function applyBuildSnapshot2D(snap) {
  state.blocks = snap.blocks; state.decorations = snap.decorations; state.plantedTrees = snap.plantedTrees;
  state.decoStock = snap.decoStock; state.blockStock = snap.blockStock;
  state.nextDecoId = snap.nextDecoId;
  if (!state.resources) state.resources = {};
  state.resources.sapling = snap.sapling;
  markDirty(); saveGame(false); updateHud(); renderHotbar2D(); renderBuildPicker2D();
  if (R.mode === "build" || R.mode === "backpack") renderPanelContent();
}
function undoBuild2D() {
  if (!R.buildUndo || !R.buildUndo.length) { showToast("Niente da annullare nelle costruzioni."); playSfx("error"); return; }
  if (!R.buildRedo) R.buildRedo = [];
  R.buildRedo.push(buildSnapshot2D());
  applyBuildSnapshot2D(R.buildUndo.pop());
  showToast("↩️ Costruzione annullata.");
  playSfx("click");
}
function redoBuild2D() {
  if (!R.buildRedo || !R.buildRedo.length) { showToast("Niente da rifare nelle costruzioni."); playSfx("error"); return; }
  if (!R.buildUndo) R.buildUndo = [];
  R.buildUndo.push(buildSnapshot2D());
  applyBuildSnapshot2D(R.buildRedo.pop());
  showToast("↪️ Costruzione ripristinata.");
  playSfx("click");
}
function placeBlockAt2D(cell) {
  ensureHotbar2D();
  const id = R.blockType;
  if (!id || (state.blockStock[id] || 0) < 1) { showToast("Nessun blocco " + (BLOCK_DEFS[id] ? BLOCK_DEFS[id].label : "") + " nello zaino."); return false; }
  if (!inGrid(cell) || state.inHouse || staticSolidAt(cell, state.area)) { showToast("Qui non puoi costruire."); return false; }
  const stackHere = (state.blocks || []).filter((b) => b.area === state.area && b.x === cell.x && b.y === cell.y);
  if (!stackHere.length) {
    const bad = decoOccupiedMap(state.area, 0).has(keyOf(cell.x, cell.y))
      || (state.plants || []).some((p) => (p.area || "haven") === state.area && p.x === cell.x && p.y === cell.y)
      || wildFlowersNow(state.area).some((f) => f.x === cell.x && f.y === cell.y)
      || treeNodesNow(state.area).some((t) => t.x === cell.x && t.y === cell.y)
      || rockNodesNow(state.area).some((r) => r.x === cell.x && r.y === cell.y)
      || fireflySpawnsNow(state.area).some((f) => f.x === cell.x && f.y === cell.y)
      || BED_CELLS.some((bb) => bb[0] === cell.x && bb[1] === cell.y)
      || [PORTAL_HAVEN, GROTTO_ENTRANCE, LAGOON_PORTAL, LAGOON_SPAWN, GROVE_RETURN, HAVEN_RETURN, LAGOON_RETURN, FARM_PORTAL, FARM_SPAWN, FARM_RETURN, HAVEN_FARM_RETURN, { x: 12, y: 13 }].some((c) => c.x === cell.x && c.y === cell.y)
      || (state.area === "farm" && (state.farmAnimals || []).some((a) => a.x === cell.x && a.y === cell.y));
    if (bad) { showToast("Qui non puoi costruire: la casella è occupata."); playSfx("error"); return false; }
  }
  const z = stackHere.length ? Math.max(...stackHere.map((b) => b.z)) + 1 : 0;
  if (z > 12) { showToast("Colonna troppo alta."); return false; }
  pushBuildUndo2D();
  state.blocks.push({ x: cell.x, y: cell.y, z, type: id, area: state.area });
  state.blockStock[id]--;
  state.stats.blocksPlaced = (state.stats.blocksPlaced || 0) + 1;
  if (state.area === "grove") state.stats.placedGrove = (state.stats.placedGrove || 0) + 1;
  burstSparkles(cellCenter(cell), 10, "#cbbfa8");
  playSfx("place");
  markDirty(); saveGame(false); evaluateProgression(); updateHud();
  return true;
}
function removeTopBlock2D(cell) {
  const bs = (state.blocks || []).filter((b) => b.area === state.area && b.x === cell.x && b.y === cell.y);
  if (!bs.length) return false;
  const top = bs.reduce((a, b) => (b.z > a.z ? b : a), bs[0]);
  pushBuildUndo2D();
  state.blocks = state.blocks.filter((b) => b !== top);
  state.blockStock[top.type] = (state.blockStock[top.type] || 0) + 1;
  burstSparkles(cellCenter(cell), 10, "#cbb693");
  playSfx("harvest"); vibrate(12);
  showToast(BLOCK_DEFS[top.type].label + " recuperato nello zaino 🧱.");
  markDirty(); saveGame(false); updateHud(); evaluateProgression();
  return true;
}
function upgradeTool2D(tool) {
  ensureQuestState(); ensureHotbar2D();
  const def = TOOL_UPG_DEFS[tool];
  if (!def) return;
  const lvl = state.toolLevel[tool] || 1;
  if (lvl >= 3) { showToast(TOOL_DEFS2D[tool].label + " è già al massimo (Liv.3)."); return; }
  if (!state.sideDone.includes(def.quest)) {
    const q = SIDE_QUESTS.find((s) => s.id === def.quest);
    showToast("🔒 Completa prima la quest: " + (q ? q.title + " — " + q.desc : def.quest) + " (Libro quest 📖, tasto 7).");
    playSfx("error"); return;
  }
  const mult = lvl === 1 ? 1 : 2;
  const cost = {};
  for (const [k, v] of Object.entries(def.cost)) cost[k] = v * mult;
  if (!canAfford2D(cost)) { showToast("Risorse insufficienti: " + costText2D(cost) + "."); playSfx("error"); return; }
  payCost2D(cost);
  state.toolLevel[tool] = lvl + 1;
  showToast(TOOL_DEFS2D[tool].label + " portato al Liv." + (lvl + 1) + " ⬆️");
  playSfx("unlock"); vibrate(20);
  markDirty(); saveGame(false); updateHud(); evaluateProgression();
  if (R.mode === "backpack") renderPanelContent();
  renderHotbar2D();
}
function craftCosmetic2D(id) {
  ensureQuestState();
  const def = COSMETIC_CRAFT_DEFS[id];
  if (!def) return;
  if (!state.sideDone.includes(def.quest)) {
    const q = SIDE_QUESTS.find((s) => s.id === def.quest);
    showToast("🔒 Sbloccabile con la quest: " + (q ? q.title : def.quest) + " (accetta la quest nel Libro quest 📖).");
    playSfx("error"); return;
  }
  if (state.craftCosmetics.includes(id)) { showToast("Già creato: scegli lo stile nel pannello Stile ✦."); return; }
  if (!canAfford2D(def.cost)) { showToast("Risorse insufficienti: " + costText2D(def.cost) + "."); playSfx("error"); return; }
  payCost2D(def.cost);
  state.craftCosmetics.push(id);
  if (def.kind === "scarf") state.cosmetics.petScarf = id;
  else state.cosmetics.petAccessory = "glitter:" + id;
  showToast("Cosmetico creato ✨ — visibile nel pannello Stile.");
  playSfx("unlock");
  markDirty(); saveGame(false); evaluateProgression();
  if (R.mode === "backpack") renderPanelContent();
}
function acceptSideQuest2D(id) {
  ensureQuestState();
  if (state.sideDone.includes(id)) { showToast("Quest già completata ✓"); return; }
  const q = SIDE_QUESTS.find((s) => s.id === id);
  if (!q) return;
  if (q.check()) { advanceQuests(false); }
  else showToast("📖 " + q.title + ": " + q.desc + " Poi torna qui: ti premiamo noi!");
  if (R.mode === "questbook") renderPanelContent();
}
function buildItemData2D(kind, type) {
  if (kind === "deco") {
    const def = DECO_DEFS[type];
    return { kind, type, icon: "🧱", label: def.label, sub: "Creazione: " + costText2D(def.recipe), stock: state.decoStock[type] || 0 };
  }
  if (kind === "block") {
    const def = BLOCK_DEFS[type];
    return { kind, type, icon: def.icon, label: def.label, sub: "Da " + costText2D(def.recipe) + " → ×" + (def.yield || 1), stock: state.blockStock[type] || 0 };
  }
  if (kind === "sapling") return { kind, type: null, icon: "🌱", label: "Alberello", sub: "Taglia un albero per ottenerne da 0 a 3", stock: state.resources.sapling || 0 };
  return { kind: "remove", type: null, icon: "⛏️", label: "Recupera", sub: "Tocca un blocco per demolirlo dall'alto o una decorazione per recuperarla", stock: 999 };
}
function buildItemHTML2D(it) {
  const owned = it.stock > 0;
  const sel = (it.kind === "deco" && R.buildType === it.type) || (it.kind === "block" && R.blockType === it.type);
  const st = it.kind === "remove" ? "∞" : "×" + it.stock;
  const sub = it.kind === "remove" ? it.sub : (owned ? "In magazzino · " + it.sub : "Non posseduto · " + it.sub);
  return '<button type="button" class="choice-button bp-item' + (owned ? "" : " none") + (sel ? " sel" : "") + '" data-bp-kind="' + it.kind + '"' + (it.type ? ' data-bp-type="' + it.type + '"' : "") + '><span class="ic">' + it.icon + '</span><span class="tx"><b>' + it.label + "</b><small>" + sub + '</small></span><span class="st">' + st + "</span></button>";
}
function renderBuildPicker2D() {
  ensureHotbar2D();
  const picker = $("lh2-buildPicker2d");
  const list = $("lh2-buildPickerList2d");
  if (!picker || !list) return;
  const show = R.mode === "build";
  picker.classList.toggle("open", show);
  if (!show) return;
  const items = [];
  for (const t of Object.keys(DECO_DEFS)) items.push(buildItemData2D("deco", t));
  for (const t of Object.keys(BLOCK_DEFS)) items.push(buildItemData2D("block", t));
  items.push(buildItemData2D("sapling", null));
  items.push(buildItemData2D("remove", null));
  const ownedItems = items.filter((it) => it.stock > 0);
  let html = '<div class="bp-undo-row"><button class="small-button ghost" type="button" data-build-undo2d="1">↩️ Annulla</button><button class="small-button ghost" type="button" data-build-redo2d="1">↪️ Rifai</button></div>';
  html += '<div class="section-label">🎒 Posseduti (' + ownedItems.length + ")</div>";
  html += ownedItems.length ? ownedItems.map(buildItemHTML2D).join("") : '<div class="bp-empty">Niente in magazzino: crea oggetti nello zaino 🎒 (slot 5 della hotbar in basso), poi tornano qui in cima.</div>';
  html += '<div class="section-label">🧱 Tutti gli oggetti</div>' + items.map(buildItemHTML2D).join("");
  const keepScroll = list.scrollTop;
  list.innerHTML = html;
  list.scrollTop = keepScroll;
  list.querySelectorAll("[data-bp-kind]").forEach((el) => {
    el.addEventListener("click", () => selectBuildItem2D(el.dataset.bpKind, el.dataset.bpType || null));
  });
  list.querySelectorAll("[data-build-undo2d]").forEach((el) => el.addEventListener("click", () => undoBuild2D()));
  list.querySelectorAll("[data-build-redo2d]").forEach((el) => el.addEventListener("click", () => redoBuild2D()));
}
function selectBuildItem2D(kind, type) {
  ensureHotbar2D();
  if (kind === "deco") {
    if ((state.decoStock[type] || 0) <= 0) { showToast(DECO_DEFS[type].label + ": creala prima nello zaino 🎒 (hotbar, slot 5)."); playSfx("error"); return; }
    R.blockType = null; R.removePlacing = false;
    R.buildType = type;
    R.previewRot = 0;
    R.previewCell = findPlacementNearPlayer(type, 0);
    playSfx("click");
    setHint("Tocca il prato per spostare l'anteprima di <b>" + DECO_DEFS[type].label + "</b> · Conferma nel pannello a sinistra");
  } else if (kind === "block") {
    if ((state.blockStock[type] || 0) <= 0) { showToast("Trasforma le risorse in " + BLOCK_DEFS[type].label + " dallo zaino 🎒 (hotbar, slot 5)."); playSfx("error"); return; }
    R.buildType = null; R.previewCell = null; R.removePlacing = false;
    R.blockType = type;
    playSfx("click");
    setHint("Tocca una casella libera per impilare <b>" + BLOCK_DEFS[type].label + "</b> 🧱 · ✕ Esci nel picker a destra per finire");
  } else if (kind === "sapling") {
    if ((state.resources.sapling || 0) <= 0) { showToast("Non hai alberelli: taglia un albero con l'ascia per ottenerne da 0 a 3."); playSfx("error"); return; }
    R.buildType = null; R.blockType = null; R.removePlacing = false;
    R.saplingPlacing = true;
    playSfx("click");
    setHint("Tocca terra libera per piantare un <b>alberello 🌱</b>");
  } else if (kind === "remove") {
    R.buildType = null; R.blockType = null; R.saplingPlacing = false;
    R.removePlacing = true;
    ensureHotbar2D();
    playSfx("click");
    showToast("Tocca un <b>blocco</b> per demolirlo dal livello più alto, o una <b>decorazione</b> per selezionarla e recuperarla.");
    setHint("Modalità Recupera: tocca un blocco per rimuoverlo (dall'alto) · una decorazione per selezionarla");
  }
  renderBuildPicker2D();
  if (R.mode === "build") renderPanelContent();
}
function harvestWildFlower2D(f, area) {
  function shearsRegrowChance2D() { return Math.min(1, 0.8 + Math.max(0, (state.toolLevel.shears || 1) - 1) * 0.1); }
  const a = area || f.area || state.area;
  const flower = f.id ? f : wildFlowersNow(a).find((x) => x.x === f.x && x.y === f.y);
  if (!flower) return false;
  const useShears = heldTool2D() === "shears";
  const cell = cellCenter(flower);
  const petalAmt = 2 + (state.toolLevel.shears || 1);
  state.petals += petalAmt;
  state.resources.petals = (state.resources.petals || 0) + petalAmt;
  state.stats.wildHarvested = (state.stats.wildHarvested || 0) + 1;
  if (!state.discovered.includes(flower.id)) state.discovered.push(flower.id);
  if (!Array.isArray(state.wildFlowersCollected)) state.wildFlowersCollected = [];
  if (!Array.isArray(state.wildRegrow)) state.wildRegrow = [];
  if (useShears && Math.random() < shearsRegrowChance2D()) {
    state.wildRegrow.push({ area: a, id: flower.id, x: flower.x, y: flower.y, respawnAt: Date.now() + 120000 });
    burstSparkles(cell, 16, "#f2dfa2");
    showToast(FLOWER_NAMES[flower.id] + " raccolto con le cesoie ✂️ (+" + petalAmt + " petali). Ricrescerà qui tra poco.");
  } else {
    { const wk = wildKey(a, flower); if (!state.wildFlowersCollected.includes(wk)) state.wildFlowersCollected.push(wk); }
    burstHearts(cell, 8, FLOWER_COLORS[flower.id] || "#f3c7c0");
    showToast(FLOWER_NAMES[flower.id] + " raccolto a mano (+" + petalAmt + " petali). Non ricrescerà più qui.");
  }
  playSfx("flower"); vibrate(18);
  markDirty(); saveGame(false); updateHud(); evaluateProgression();
  return true;
}
function harvestTree2D(t) {
  if (heldTool2D() !== "axe") { showToast(state.emptyHand ? "Hai la mano vuota: seleziona l'ascia (slot 1) per tagliare." : "Per tagliare serve l'ascia in mano 🪓 (slot 1)."); return false; }
  const a = t.area || state.area;
  const wtype = woodTypeForArea(a);
  const amount = (t.wood || 4) * (state.toolLevel.axe || 1);
  state.resources[wtype] = (state.resources[wtype] || 0) + amount;
  state.stats.woodGathered = (state.stats.woodGathered || 0) + amount;
  if (wtype === "darkwood") state.stats.darkwoodGathered = (state.stats.darkwoodGathered || 0) + amount;
  if (wtype === "palewood") state.stats.palewoodGathered = (state.stats.palewoodGathered || 0) + amount;
  const saplings = Math.floor(Math.random() * 4);
  if (saplings > 0) state.resources.sapling = (state.resources.sapling || 0) + saplings;
  if (t.planted) {
    state.plantedTrees = (state.plantedTrees || []).filter((c) => !(c.area === a && c.x === t.x && c.y === t.y));
  } else {
    if (!Array.isArray(state.cutTrees)) state.cutTrees = [];
    if (!isCutTree(a, t.x, t.y)) state.cutTrees.push(a + ":" + t.x + "," + t.y);
  }
  burstSparkles(cellCenter(t), 14, "#a8d18a");
  playSfx("harvest");
  showToast("+" + amount + " " + resourceLabel2(wtype) + (saplings ? " · +" + saplings + " Alberello 🌱" : "") + " — l'albero non ricresce qui; piantalo con un alberello!");
  markDirty(); saveGame(false); updateHud(); evaluateProgression();
  return true;
}
function harvestRock2D(r) {
  if (heldTool2D() !== "pickaxe") { showToast(state.emptyHand ? "Hai la mano vuota: seleziona il piccone (slot 3) per rompere le rocce." : "Per rompere le rocce serve il piccone in mano ⛏️ (slot 3)."); return false; }
  const a = r.area || state.area;
  const type = r.type || "stone";
  const amount = r.yield || (type === "crystal" || type === "gold" ? 2 : 3);
  state.resources[type] = (state.resources[type] || 0) + amount;
  state.stats.mineralsGathered = (state.stats.mineralsGathered || 0) + amount;
  if (type === "crystal") state.stats.crystalGathered = (state.stats.crystalGathered || 0) + amount;
  const arr = a === "lagoon" ? ROCK_NODES_LAGOON : (a === "grove" ? ROCK_NODES_GROVE : ROCK_NODES_HAVEN);
  const idx = arr.findIndex((n) => n.x === r.x && n.y === r.y);
  if (idx >= 0) arr.splice(idx, 1);
  const spawn = randomFreeCellForSpawn(a, "rock");
  if (spawn) arr.push({ x: spawn.x, y: spawn.y, type: randomRockTypeForArea(a), yield: 2 });
  burstSparkles(cellCenter(r), 12, type === "crystal" ? "#9adcf0" : "#cbbfa8");
  playSfx("harvest");
  showToast("+" + amount + " " + resourceLabel2(type) + (type === "crystal" ? " 💎" : ""));
  markDirty(); saveGame(false); updateHud(); evaluateProgression();
  return true;
}
function collectFirefly2D(f) {
  const a = f.area || state.area;
  state.resources.fireflies = (state.resources.fireflies || 0) + 1;
  state.stats.firefliesGathered = (state.stats.firefliesGathered || 0) + 1;
  const arr = a === "lagoon" ? FIREFLY_NODES_LAGOON : (a === "grove" ? FIREFLY_NODES_GROVE : FIREFLY_NODES_HAVEN);
  const idx = arr.findIndex((n) => n.x === f.x && n.y === f.y);
  if (idx >= 0) arr.splice(idx, 1);
  const spawn = randomFreeCellForSpawn(a, "firefly");
  if (spawn) arr.push({ x: spawn.x, y: spawn.y });
  burstSparkles(cellCenter(f), 12, "#f2dfa2");
  playSfx("flower");
  showToast("Lucciola catturata ✨ (" + state.resources.fireflies + ")");
  markDirty(); saveGame(false); updateHud(); evaluateProgression();
  return true;
}
// Respawn ereditati dalla 3D (timestamp salvati): processati qui nel loop, mai persi nel salvataggio condiviso.
function processPendingSpawns2D() {
  if (!Array.isArray(state.pendingSpawns) || !state.pendingSpawns.length) return;
  const now = Date.now();
  let changed = false;
  state.pendingSpawns = state.pendingSpawns.filter((p) => {
    if (!p || typeof p.respawnAt !== "number") return false;
    if (p.respawnAt > now) return true;
    const arr = p.kind === "rock" ? (p.area === "lagoon" ? ROCK_NODES_LAGOON : (p.area === "grove" ? ROCK_NODES_GROVE : ROCK_NODES_HAVEN)) : (p.area === "lagoon" ? FIREFLY_NODES_LAGOON : (p.area === "grove" ? FIREFLY_NODES_GROVE : FIREFLY_NODES_HAVEN));
    const cap = p.kind === "rock" ? (ROCK_SPAWN_CAP[p.area] || 8) : (FIREFLY_SPAWN_CAP[p.area] || 6);
    if (arr.length >= cap) { changed = true; return false; }
    const cell = randomFreeCellForSpawn(p.area, p.kind);
    if (!cell) { p.respawnAt = now + 15000; return true; }
    if (p.kind === "rock") arr.push({ x: cell.x, y: cell.y, type: randomRockTypeForArea(p.area), yield: 2 });
    else arr.push({ x: cell.x, y: cell.y });
    changed = true;
    return false;
  });
  if (changed) { markDirty(); saveGame(false); }
}
function saplingPlacementValid2D(cell, area) {
  const a = area || state.area;
  if (!inGrid(cell) || staticSolidAt(cell, a) || isCutTree(a, cell.x, cell.y)) return false;
  if (treeNodesNow(a).some((t) => t.x === cell.x && t.y === cell.y)) return false;
  if (rockNodesNow(a).some((r) => r.x === cell.x && r.y === cell.y)) return false;
  if (fireflySpawnsNow(a).some((f) => f.x === cell.x && f.y === cell.y)) return false;
  if ((state.blocks || []).some((b) => b.area === a && b.x === cell.x && b.y === cell.y && b.z === 0)) return false;
  if (wildFlowersNow(a).some((f) => f.x === cell.x && f.y === cell.y)) return false;
  if (state.plants.some((p) => (p.area || "haven") === a && p.x === cell.x && p.y === cell.y)) return false;
  if (state.decorations.some((d) => d.area === a && decoCellsFor(d.type, d, d.rot).some((c) => c.x === cell.x && c.y === cell.y))) return false;
  const crit = [PORTAL_HAVEN, GROTTO_ENTRANCE, LAGOON_PORTAL, LAGOON_SPAWN, GROVE_RETURN, HAVEN_RETURN, LAGOON_RETURN, FARM_PORTAL, FARM_SPAWN, FARM_RETURN, HAVEN_FARM_RETURN];
  if (crit.some((c) => c.x === cell.x && c.y === cell.y)) return false;
  return true;
}
function plantSaplingAt2D(cell) {
  const a = state.area;
  if ((state.resources.sapling || 0) < 1) { showToast("Non hai Alberelli 🌱: taglia un albero con l'ascia per ottenerli."); return false; }
  if (!saplingPlacementValid2D(cell, a)) { showToast("Qui non puoi piantare un alberello: scegli un punto libero."); return false; }
  pushBuildUndo2D();
  state.resources.sapling--;
  if (!Array.isArray(state.plantedTrees)) state.plantedTrees = [];
  state.plantedTrees.push({ x: cell.x, y: cell.y, area: a });
  burstSparkles(cellCenter(cell), 12, "#a8d18a");
  playSfx("plant");
  showToast("Alberello piantato 🌱 — crescerà e potrai tagliarlo con l'ascia.");
  markDirty(); saveGame(false); updateHud();
  return true;
}
function collectFlower(id) {
  // Ricerca nelle wild della zona corrente (gestisce mano/cesoie in harvestWildFlower2D)
  const f = [...wildFlowersNow("haven"), ...wildFlowersNow("grove"), ...wildFlowersNow("lagoon")].find((x) => x.id === id);
  const area = state.area;
  const local = wildFlowersNow(area).find((x) => x.id === id);
  return harvestWildFlower2D(local || f, area);
}
function startFlowerInteraction(flower) {
  const cell = { x: flower.x, y: flower.y };
  cancelMovement();
  if (adjacent(state.playerCell, cell)) { harvestWildFlower2D(flower, state.area); return; }
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  let best = null;
  for (const d of dirs) {
    const cand = { x: cell.x + d[0], y: cell.y + d[1] };
    if (!isWalkable(cand)) continue;
    const route = findPath(state.playerCell, cand, state.area);
    if (route.length && (!best || route.length < best.length)) best = route;
  }
  if (!best) { showToast("Non riesco ad avvicinarmi a questo fiore."); return; }
  R.path = best;
  R.pendingFlower = flower.id;
  R.pan = { x: 0, y: 0 };
  setHint("Verso la <b>" + FLOWER_NAMES[flower.id] + "</b>…");
}
function interactWithPet(petId) {
  const def = petDef(petId);
  state.bonds[def.id] = (state.bonds[def.id] || 0) + 1;
  state.stats.petted++;
  burstHearts(R.petPosById[def.id] || R.pos, 7, "#e58aa0");
  playSfx("pet");
  vibrate(14);
  showToast(def.name + " è felice di stare con te. Legame: " + state.bonds[def.id] + " ♥");
  markDirty(); saveGame(false);
  if (R.mode === "journal" || R.mode === "style") renderPanelContent();
}
function petIdAtScreen(sx, sy, maxDist) {
  for (const id of activePetIds()) {
    const pp = R.petPosById[id];
    if (!pp) continue;
    const sp = worldToScreen(pp);
    if (Math.hypot(sp.x - sx, sp.y - sy) <= (maxDist || 28)) return id;
  }
  return "";
}
function abilityReadyId() {
  return activePetIds().find((id) => !R.abilityCd[id] || R.abilityCd[id] <= 0) || "";
}
function compassHint(from, to) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const parts = [];
  if (dy <= -2) parts.push("a nord");
  else if (dy >= 2) parts.push("a sud");
  if (dx >= 2) parts.push("est");
  else if (dx <= -2) parts.push("ovest");
  if (!parts.length) return "qui vicino";
  return parts.join("-");
}
function useAbility(preferredId) {
  const active = activePetIds();
  if (!active.length) { showToast("Nessun compagno attivo: ottieni un pet con le quest nel Libro quest 📖 (tasto 7), poi attivalo nello Stile ✦."); playSfx("error"); return false; }
  let id = "";
  if (preferredId && active.includes(preferredId) && (!R.abilityCd[preferredId] || R.abilityCd[preferredId] <= 0)) id = preferredId;
  else id = abilityReadyId();
  if (!id) {
    const soonest = Math.min(...active.map((a) => Math.ceil(R.abilityCd[a] || 0)));
    showToast("Nessuna abilità pronta: riprova tra " + soonest + " secondi.");
    playSfx("error");
    return false;
  }
  const def = petDef(id);
  R.abilityCd[id] = def.ability.cd;
  if (id === "mochi") {
    playSfx("flower");
    let best = null, bestD = Infinity;
    for (const f of WILD_FLOWERS) {
      if (state.discovered.includes(f.id)) continue;
      const d = manhattan(state.playerCell, f);
      if (d < bestD) { bestD = d; best = { x: f.x, y: f.y, label: FLOWER_NAMES[f.id], area: "haven" }; }
    }
    if (!best) {
      for (const p of state.plants) {
        if (plantGrowth(p) < 1) continue;
        const cell = { x: p.x, y: p.y };
        const d = manhattan(state.playerCell, cell);
        if (d < bestD) { bestD = d; best = { x: p.x, y: p.y, label: "un fiore maturo piantato", area: "haven" }; }
      }
    }
    if (best) {
      R.beacon = { x: best.x, y: best.y, area: best.area, until: Date.now() + 14000 };
      if (state.area === best.area) burstSparkles(cellCenter(best), 16, "#f2dfa2");
      burstHearts(R.petPosById.mochi || R.pos, 5, "#e58aa0");
      showToast("Mochi fiuta " + best.label + " " + compassHint(state.playerCell, best) + (best.area === "haven" ? " nel Rifugio" : " nel Boschetto") + ". Segui le scintille!");
    } else {
      showToast("Mochi annusa in giro: ora nessun fiore nascosto o maturo da segnalare.");
    }
  } else if (id === "clover") {
    playSfx("pet");
    R.speedBurstUntil = Date.now() + 3000;
    burstHearts(R.pos, 7, "#d8a37e");
    showToast("Scatto di Clover: per 3 secondi corri più veloce!");
  } else if (id === "bruma") {
    playSfx("water");
    let count = 0;
    for (const p of state.plants) {
      if (p.watered || plantGrowth(p) >= 1) continue;
      p.watered = true;
      p.bonusMs = (p.bonusMs || 0) + 15000;
      state.stats.watered++;
      count++;
      if (state.area === "haven") burstDrops(cellCenter(p), 7);
    }
    if (count) showToast("Bruma invita una pioggerella gentile: " + count + (count === 1 ? " pianta aiutata." : " piante aiutate."));
    else showToast("Bruma chiama la pioggia, ma tutte le piante sono già a posto.");
    markDirty(); saveGame(false);
  } else if (id === "nimo") {
    playSfx("pet");
    for (const pid of ownedPetIds()) {
      state.bonds[pid] = (state.bonds[pid] || 0) + 1;
      if (R.petPosById[pid]) burstHearts(R.petPosById[pid], 6, "#e58aa0");
    }
    burstHearts(R.pos, 6, "#c3cbd2");
    vibrate(16);
    showToast("Le fusa di Nimo riscaldano tutti: +1 legame per ogni compagno ♥");
    markDirty(); saveGame(false);
  } else if (id === "luna") {
    playSfx("flower");
    let best = null, bestD = Infinity;
    const nodes = [...rockNodesNow(), ...crystalNodesNow()];
    for (const n of nodes) {
      const d = manhattan(state.playerCell, n);
      if (d < bestD) { bestD = d; best = n; }
    }
    if (best) {
      R.beacon = { x: best.x, y: best.y, until: Date.now() + 14000 };
      burstSparkles(cellCenter(best), 18, "#cfe6ff");
      showToast("Chiaro di luna: " + (best.crystal ? "un cristallo" : "una roccia") + " " + compassHint(state.playerCell, best) + ". Segui il faro!");
    } else showToast("Chiaro di luna: nessuna roccia o cristallo da segnalare ora.");
  } else if (id === "favilla") {
    playSfx("flower");
    let best = null, bestD = Infinity;
    for (const p of state.plants) {
      if ((p.area || "haven") !== state.area) continue;
      if (plantGrowth(p) >= 1) continue;
      const d = manhattan(state.playerCell, p);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best) {
      best.bonusMs = (best.bonusMs || 0) + Math.max(0, Date.now() - best.plantedAt);
      burstSparkles(cellCenter(best), 16, "#ffb27a");
      showToast("Braci gentili: la pianta più vicina fiorisce subito! 🌸");
      markDirty(); saveGame(false);
    } else showToast("Braci gentili: nessuna pianta in crescita da far fiorire ora.");
  } else if (id === "onda") {
    playSfx("harvest");
    const ripe = state.plants.filter((p) => (p.area || "haven") === state.area && plantGrowth(p) >= 1);
    if (!ripe.length) { showToast("Marea di petali: nessun fiore maturo da raccogliere in questa zona."); }
    else {
      for (const p of ripe) {
        state.plants = state.plants.filter((x) => x !== p);
        state.petals++; state.resources.petals = (state.resources.petals || 0) + 1;
        state.stats.harvested++;
        if (!state.discovered.includes(p.type)) state.discovered.push(p.type);
      }
      showToast("Marea di petali 🌸: raccolti " + ripe.length + " fiori maturi!");
      markDirty(); saveGame(false); evaluateProgression();
    }
  } else if (id === "stellina") {
    playSfx("unlock");
    let count = 0;
    for (const p of state.plants) {
      if ((p.area || "haven") !== state.area) continue;
      if (plantGrowth(p) < 1) { p.bonusMs = (p.bonusMs || 0) + Math.max(0, Date.now() - p.plantedAt); count++; }
      burstSparkles(cellCenter(p), 8, "#f7e3a0");
    }
    for (const pid of ownedPetIds()) state.bonds[pid] = (state.bonds[pid] || 0) + 1;
    burstSparkles(R.pos, 24, "#f7e3a0");
    showToast("Pioggia di stelle ⭐: " + count + (count === 1 ? " pianta fiorita" : " piante fiorite") + " e +1♥ per tutti i compagni!");
    markDirty(); saveGame(false);
  }
  refreshAbilityBtn();
  if (R.mode === "style" || R.mode === "journal") renderPanelContent();
  return true;
}
function refreshAbilityBtn() {
  const btn = $("lh2-abilityBtn");
  if (!btn) return;
  const ready = abilityReadyId();
  if (ready) {
    btn.disabled = false;
    btn.textContent = "✦ " + petDef(ready).name;
    btn.title = petDef(ready).ability.name + ": " + petDef(ready).ability.desc;
  } else {
    const active = activePetIds();
    const soonest = active.length ? Math.min(...active.map((a) => Math.ceil(R.abilityCd[a] || 0))) : 0;
    btn.disabled = true;
    btn.textContent = "✦ " + soonest + "s";
    btn.title = "Abilità in ricarica";
  }
}
function evaluateProgression() {
  advanceQuests(false);
  updateHud();
}
function groveRequirementText() {
  const q = currentQuest("grove");
  if (!q) return "Boschetto completato 🌲";
  return "Missione Boschetto: " + q.label + " (" + q.progress() + ") — " + q.desc;
}
function lagoonRequirementText() {
  const q = currentQuest("lagoon");
  if (!q) return "Laguna completata 🌴";
  return "Missione Laguna: " + q.label + " (" + q.progress() + ") — " + q.desc;
}
function portalInteract() {
  if (state.unlockedGrove) changeArea("grove", GROTTO_ENTRANCE);
  else showToast(groveRequirementText(), 3600);
}
function lagoonPortalInteract() {
  if (state.unlockedZone3) changeArea("lagoon", LAGOON_SPAWN);
  else showToast(lagoonRequirementText(), 3600);
}
function mobReturnInteract() {
  changeArea("grove", GROVE_RETURN);
}
function returnPortalInteract() {
  changeArea("haven", HAVEN_RETURN);
}
function farmPortalInteract() {
  if (state.unlockedFarm) changeArea("farm", FARM_SPAWN);
  else showToast("🔒 Portale della Fattoria chiuso. Completa la missione del Boschetto: " + groveRequirementText(), 4200);
}
function farmReturnInteract() {
  changeArea("haven", HAVEN_FARM_RETURN);
}
function ensureFarmAnimals2D() {
  if (!Array.isArray(state.farmAnimals)) state.farmAnimals = [];
  if (state.farmAnimals.length) return;
  const blocked = blockedGridNow("farm");
  const taken = new Set(state.farmAnimals.map((a) => a.x + "," + a.y));
  function freeNear(cx, cy) {
    for (let r = 0; r < 7; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx, y = cy + dy, k = x + "," + y;
      if (!inGrid({ x, y }) || blocked.has(k) || taken.has(k)) continue;
      if ((x === FARM_SPAWN.x && y === FARM_SPAWN.y) || (x === FARM_RETURN.x && y === FARM_RETURN.y)) continue;
      if ((state.plants || []).some((p) => (p.area || "haven") === "farm" && p.x === x && p.y === y)) continue;
      taken.add(k);
      return { x, y };
    }
    return null;
  }
  const plan = [["chicken", 18, 13], ["chicken", 20, 15], ["chicken", 21, 12], ["chicken", 19, 16], ["cow", 14, 15], ["cow", 16, 17]];
  for (const [kind, cx, cy] of plan) {
    const c = freeNear(cx, cy);
    if (c) state.farmAnimals.push({ uid: state.nextFarmAnimalId++, kind, x: c.x, y: c.y, readyAt: 0, fedAt: 0 });
  }
  markDirty(); saveGame(false);
}
function farmAnimalAt(cell) {
  if (state.area !== "farm") return null;
  return (state.farmAnimals || []).find((a) => a.x === cell.x && a.y === cell.y) || null;
}
function canFeedAnimal2D(a) {
  const now = Date.now();
  if (a.fedAt && now - a.fedAt < 20000) return false;
  if (a.readyAt && now >= a.readyAt) return false;
  return (state.resources.wheat || 0) > 0 || (state.resources.carrot || 0) > 0;
}
function feedAnimal2D(a) {
  let food = null;
  if ((state.resources.wheat || 0) > 0) { state.resources.wheat--; food = "🌾 Grano"; }
  else if ((state.resources.carrot || 0) > 0) { state.resources.carrot--; food = "🥕 Carota"; }
  else { showToast("Ti serve 🌾 Grano o 🥕 Carote per nutrire gli animali."); playSfx("error"); return false; }
  a.fedAt = Date.now();
  a.readyAt = 0;
  state.stats.fedAnimals = (state.stats.fedAnimals || 0) + 1;
  burstHearts(cellCenter(a), 8, "#e58aa0");
  playSfx("flower");
  showToast(food + " dato a " + (a.kind === "chicken" ? "la gallina 🐔" : "la mucca 🐄") + "! Ora produrrà subito: interagisci per raccogliere.");
  markDirty(); saveGame(false); updateHud(); advanceQuests(false);
  return true;
}
function feedTargetedAnimal2D() {
  if (state.area !== "farm") { showToast("Gli animali sono nella Fattoria 🐄."); return; }
  const nearA = (state.farmAnimals || []).filter((x) => adjacent(state.playerCell, x));
  const a = nearest2D(nearA, state.playerCell);
  if (!a) { showToast("Avvicinati a una gallina o una mucca per nutrirla."); return; }
  if (!canFeedAnimal2D(a)) { showToast("Questo animale non ha fame ora (o non hai Grano/Carote)."); return; }
  feedAnimal2D(a);
}
function collectFarmAnimal2D(a) {
  const now = Date.now();
  const waitS = a.kind === "chicken" ? 60 : 90;
  if (canFeedAnimal2D(a)) { feedAnimal2D(a); return; }
  if (a.readyAt && now < a.readyAt) {
    showToast(a.kind === "chicken" ? "La gallina non ha ancora deposto 🥚 (" + Math.ceil((a.readyAt - now) / 1000) + "s)." : "La mucca si riposa 🐄 (" + Math.ceil((a.readyAt - now) / 1000) + "s per il latte).");
    return;
  }
  if (a.kind === "chicken") {
    state.resources.egg = (state.resources.egg || 0) + 1;
    state.stats.eggsGathered = (state.stats.eggsGathered || 0) + 1;
    showToast("🥚 Hai raccolto un Uovo! Il prossimo tra 60 secondi.");
  } else {
    state.resources.milk = (state.resources.milk || 0) + 1;
    state.stats.milkGathered = (state.stats.milkGathered || 0) + 1;
    showToast("🥛 Hai munto la mucca: +1 Latte! Il prossimo tra 90 secondi.");
  }
  a.readyAt = now + waitS * 1000;
  burstHearts(cellCenter(a), 8, a.kind === "chicken" ? "#ffffff" : "#f2d8b0");
  playSfx("collect");
  markDirty(); saveGame(false); updateHud(); advanceQuests(false);
}
function changeArea(area, spawn) {
  if (!spawn || typeof spawn.x !== "number" || typeof spawn.y !== "number") spawn = area === "farm" ? FARM_SPAWN : (area === "lagoon" ? LAGOON_SPAWN : (area === "grove" ? GROTTO_ENTRANCE : { x: 12, y: 13 }));
  cancelMovement();
  state.area = area;
  if (area === "farm") ensureFarmAnimals2D();
  if (area === "grove") state.visitedGrove = true;
  if (area === "lagoon") state.visitedLagoon = true;
  if (area === "farm") state.visitedFarm = true;
  state.playerCell = { x: spawn.x, y: spawn.y };
  R.pos = cellCenter(state.playerCell);
  R.cam = { x: R.pos.x, y: R.pos.y };
  R.pan = { x: 0, y: 0 };
  R.lastStepCell = keyOf(spawn.x, spawn.y);
  R.beacon = null;
  R.fishing = null;
  resetFollowers(R.pos);
  R.selectedDecoUid = 0;
  if (R.mode === "build") renderPanelContent();
  playSfx("travel");
  updateHud();
  if (area === "grove") { setHint("Tocca l'ingresso verde per tornare al <b>Rifugio</b>"); showToast("Benvenuta nel Boschetto."); }
  else if (area === "lagoon") { setHint("Tocca l'ingresso per tornare al <b>Boschetto</b>"); showToast("Benvenuta nella Laguna 🌴"); }
  else if (area === "farm") { setHint("Tocca galline e mucche 🐄 per uova e latte · zappa e semina nel prato"); showToast("Benvenuta alla Fattoria 🐄: galline, mucche e campi!"); }
  else { setHint("Tocca il prato per camminare"); showToast("Bentornata al Rifugio."); }
  markDirty(); saveGame(false);
}
function enterHouse() {
  if (state.area !== "haven") { showToast("La casetta si trova nel Rifugio."); return; }
  cancelMovement();
  state.inHouse = true;
  playSfx("click"); vibrate(18);
  setMode("house");
  showToast("Sei nella stanza del rifugio.");
  updateHud();
}
function exitHouse() {
  state.inHouse = false;
  playSfx("click");
  setMode(null);
  showToast("Sei tornata nel giardino.");
  updateHud();
}
function decoAtCell(cell) {
  for (const d of state.decorations) {
    if (d.area !== state.area) continue;
    if (decoCellsFor(d.type, d, d.rot).some((c) => sameCell(c, cell))) return d;
  }
  return null;
}
function confirmPreview() {
  if (!R.buildType) return;
  ensureHotbar2D();
  if ((state.decoStock[R.buildType] || 0) <= 0) {
    showToast(DECO_DEFS[R.buildType].label + ": prima creala nello zaino 🎒 (hotbar, slot 5).");
    playSfx("error");
    return;
  }
  const cell = R.previewCell || state.playerCell;
  if (!placementValid(R.buildType, cell, R.previewRot, 0)) {
    showToast("La posizione selezionata è occupata o non valida. Prova un altro punto libero.");
    playSfx("error");
    return;
  }
  pushBuildUndo2D();
  state.decoStock[R.buildType]--;
  const deco = { uid: state.nextDecoId++, type: R.buildType, x: cell.x, y: cell.y, rot: R.previewRot, area: state.area };
  state.decorations.push(deco);
  state.stats.placed++;
  if (state.area === "grove") state.stats.placedGrove = (state.stats.placedGrove || 0) + 1;
  burstSparkles(cellCenter(cell), 12, "#f2dfa2");
  playSfx("place"); vibrate(16);
  showToast(DECO_DEFS[R.buildType].label + " posizionata.");
  R.buildType = null; R.previewCell = null; R.previewRot = 0;
  markDirty(); saveGame(false); updateHud(); evaluateProgression();
  renderPanelContent();
  renderBuildPicker2D();
}
function rotatePreview() {
  R.previewRot = (R.previewRot + 1) % 4;
  playSfx("click");
  renderPanelContent();
}
function cancelBuild() {
  R.buildType = null; R.previewCell = null; R.previewRot = 0;
  R.movingDecoUid = 0; R.selectedDecoUid = 0;
  if (R.mode === "build") renderPanelContent();
}
function moveDecoTo(uid, cell) {
  const deco = state.decorations.find((d) => d.uid === uid);
  if (!deco) return;
  if (!placementValid(deco.type, cell, deco.rot, uid)) {
    showToast("La nuova posizione è occupata o non valida.");
    playSfx("error");
    return;
  }
  pushBuildUndo2D();
  deco.x = cell.x; deco.y = cell.y;
  R.movingDecoUid = 0;
  R.selectedDecoUid = uid;
  burstSparkles(cellCenter(cell), 10, "#a8d18a");
  playSfx("place");
  showToast("Decorazione spostata.");
  markDirty(); saveGame(false);
  renderPanelContent();
}
function retrieveDeco(uid) {
  const idx = state.decorations.findIndex((d) => d.uid === uid);
  if (idx < 0) return;
  const rec = state.decorations[idx];
  pushBuildUndo2D();
  state.decorations.splice(idx, 1);
  ensureHotbar2D();
  state.decoStock[rec.type] = (state.decoStock[rec.type] || 0) + 1;
  R.selectedDecoUid = 0; R.movingDecoUid = 0;
  playSfx("click"); vibrate(12);
  showToast("Decorazione recuperata.");
  markDirty(); saveGame(false); updateHud();
  renderPanelContent();
}
function daylight() {
  const t = state.timeOfDay;
  if (t < 0.22 || t >= 0.84) return 0.28;
  if (t < 0.34) return lerp(0.28, 1, (t - 0.22) / 0.12);
  if (t < 0.72) return 1;
  return lerp(1, 0.28, (t - 0.72) / 0.12);
}
function periodName() {
  const t = state.timeOfDay;
  if (t < 0.22) return "Notte";
  if (t < 0.34) return "Alba";
  if (t < 0.72) return "Giorno";
  if (t < 0.84) return "Tramonto";
  return "Notte";
}
function updateTime(dt) {
  state.timeOfDay = (state.timeOfDay + dt / DAY_SECONDS) % 1;
  if (state.weatherAuto) {
    state.weatherElapsed += dt;
    if (state.weatherElapsed >= 90) {
      state.weatherElapsed = 0;
      const pool = WEATHERS.slice(0, -1).filter((w) => w !== state.weatherActual);
      state.weatherActual = pool[Math.floor(Math.random() * pool.length)];
      setHint("Atmosfera: <b>" + WEATHER_LABELS[state.weatherActual] + "</b> · " + periodName());
      updateHud();
      applyAudioAtmosphere();
      markDirty();
    }
  }
}
function effectiveWeather() {
  return state.weatherAuto ? (state.weatherActual || "sole") : state.weather;
}
function setSeason(season) {
  if (!SEASONS.includes(season)) return;
  state.season = season;
  R.groundKey = "";
  playSfx("click");
  markDirty(); saveGame(false); updateHud(); applyAudioAtmosphere();
  if (R.mode === "weather") renderPanelContent();
}
function setWeather(weather) {
  if (!WEATHERS.includes(weather)) return;
  if (weather === "automatico") {
    state.weatherAuto = true;
    state.weather = "automatico";
  } else {
    state.weatherAuto = false;
    state.weather = weather;
    state.weatherActual = weather;
  }
  state.weatherElapsed = 0;
  playSfx("click");
  markDirty(); saveGame(false); updateHud(); applyAudioAtmosphere();
  if (R.mode === "weather") renderPanelContent();
}
function setTimeOfDay(t) {
  state.timeOfDay = t;
  playSfx("click");
  markDirty(); saveGame(false); updateHud();
  if (R.mode === "weather") renderPanelContent();
}
function pondCellsFor2D(area) { return area === "lagoon" ? LAGOON_POND_CELLS : (area === "haven" ? POND_CELLS : []); }
function adjacentPondCell2D() {
  if (state.inHouse) return null;
  for (const c of pondCellsFor2D(state.area)) { const cell = { x: c[0], y: c[1] }; if (adjacent(state.playerCell, cell)) return cell; }
  return null;
}
function startFishing2D(cell) {
  const now = Date.now();
  const rainy = effectiveWeather() === "pioggia" || effectiveWeather() === "temporale";
  R.fishing = { cell: { x: cell.x, y: cell.y }, stage: "wait", biteAt: now + (3500 + Math.random() * 5000) * (rainy ? 0.6 : 1), windowEnd: 0 };
  burstSparkles(cellCenter(cell), 8, "#a8d8f0");
  showToast("🎣 Hai lanciato la lenza… aspetta che abbocchi!");
  playSfx("click");
}
function reelFishing2D() {
  const f = R.fishing;
  if (!f) return;
  if (f.stage !== "bite") {
    R.fishing = null;
    showToast("Ancora niente… lenza ritirata 🎣");
    return;
  }
  R.fishing = null;
  state.resources.fish = (state.resources.fish || 0) + 1;
  state.stats.fishCaught = (state.stats.fishCaught || 0) + 1;
  burstSparkles(cellCenter(f.cell), 14, "#a8d8f0");
  playSfx("collect");
  let extra = "";
  if (daylight() < 0.35 && Math.random() < 0.12) {
    state.petals += 3;
    extra = " · ✨ Pesce dorato notturno! +3 petali ❀";
  }
  showToast("🐟 Pescato! +1 Pesce" + extra);
  markDirty(); saveGame(false); updateHud(); evaluateProgression();
}
function updateFishingTick2D() {
  const f = R.fishing;
  if (!f) return;
  const now = Date.now();
  if (state.inHouse || Math.abs(state.playerCell.x - f.cell.x) + Math.abs(state.playerCell.y - f.cell.y) > 6) { R.fishing = null; return; }
  if (f.stage === "wait" && now >= f.biteAt) {
    f.stage = "bite";
    f.windowEnd = now + 1300;
    burstSparkles(cellCenter(f.cell), 10, "#f7d654");
    playSfx("flower");
    showToast("🐟 Ha abboccato! Interagisci (Spazio/E) per tirare su!");
  } else if (f.stage === "bite" && now >= f.windowEnd) {
    R.fishing = null;
    showToast("Il pesce è scappato… ritenta 🎣");
  }
}
function interactNearby() {
  if (state.inHouse) {
    burstHearts(screenToWorld(viewW * 0.52, viewH * 0.58), 6, "#e58aa0");
    playSfx("pet");
    showToast("Un momento tranquillo nella tua stanza. " + activePetIds().map((pid) => petDef(pid).name).join(" e ") + " sono venuti a tenerti compagnia.");
    return;
  }
  for (const f of wildFlowersNow(state.area)) {
    if (adjacent(state.playerCell, { x: f.x, y: f.y })) { harvestWildFlower2D(f, state.area); return; }
  }
  const treeT = treeNodesNow(state.area).find((t) => adjacent(state.playerCell, t));
  if (treeT) { if (heldTool2D() === "axe") harvestTree2D(treeT); else showToast("Seleziona l'ascia 🪓 (slot 1) per tagliare."); return; }
  const rockT = rockNodesNow(state.area).find((r) => adjacent(state.playerCell, r));
  if (rockT) { if (heldTool2D() === "pickaxe") harvestRock2D(rockT); else showToast("Seleziona il piccone ⛏️ (slot 3) per estrarre."); return; }
  const ffT = fireflySpawnsNow(state.area).find((f) => adjacent(state.playerCell, f));
  if (ffT) { collectFirefly2D(ffT); return; }
  let mature = null, anyPlant = null;
  for (const p of state.plants) {
    if ((p.area || "haven") !== state.area) continue;
    if (adjacent(state.playerCell, p)) {
      anyPlant = p;
      if (plantGrowth(p) >= 1) { mature = p; break; }
    }
  }
  if (mature) { interactWithPlant(mature); return; }
  if (anyPlant) { interactWithPlant(anyPlant); return; }
  const ps = worldToScreen(R.pos);
  const nearPet = petIdAtScreen(ps.x, ps.y, 80);
  if (nearPet) { interactWithPet(nearPet); return; }
  if (R.fishing) { reelFishing2D(); return; }
  const pondC = adjacentPondCell2D();
  if (pondC) { startFishing2D(pondC); return; }
  const faNear = state.area === "farm" ? (state.farmAnimals || []).find((a) => adjacent(state.playerCell, a)) : null;
  if (faNear) { collectFarmAnimal2D(faNear); return; }
  if (state.area === "haven" && adjacent(state.playerCell, FARM_PORTAL)) { farmPortalInteract(); return; }
  if (state.area === "farm" && adjacent(state.playerCell, FARM_RETURN)) { farmReturnInteract(); return; }
  const ovenD = state.decorations.find((d) => d.type === "oven" && d.area === state.area && decoCellsFor(d.type, d, d.rot || 0).some((c) => adjacent(state.playerCell, c)));
  if (ovenD) { cookAtOven2D(); return; }
  if (state.area === "haven" && adjacent(state.playerCell, PORTAL_HAVEN)) { portalInteract(); return; }
  if (state.area === "grove" && adjacent(state.playerCell, GROTTO_ENTRANCE)) { returnPortalInteract(); return; }
  if (state.area === "grove" && adjacent(state.playerCell, LAGOON_PORTAL)) { lagoonPortalInteract(); return; }
  if (state.area === "lagoon" && adjacent(state.playerCell, LAGOON_SPAWN)) { mobReturnInteract(); return; }
  showToast("Fai una passeggiata e scopri il giardino.");
}
function objectiveSteps() {
  return GROVE_QUEST_STEPS.map((s) => ({ label: s.label, done: s.check(), count: s.progress() }));
}
function objectiveText() {
  if (state.inHouse) return "La tua stanza: cambia stile, riposa sul letto, poi esci quando vuoi.";
  if (state.area === "farm") {
    const q = currentQuest("farm");
    return q ? ("<b>Obiettivo Fattoria:</b> " + q.label + " · " + q.progress() + " — " + q.desc) : "<b>Obiettivo Fattoria:</b> completo! La fattoria è tua 🐄";
  }
  if (!state.unlockedGrove) {
    const q = currentQuest("grove");
    return q ? ("<b>Obiettivo Boschetto:</b> " + q.label + " · " + q.progress() + " — " + q.desc) : "<b>Obiettivo Boschetto:</b> completo!";
  }
  if (!state.unlockedZone3) {
    const q = currentQuest("lagoon");
    return q ? ("<b>Obiettivo Laguna:</b> " + q.label + " · " + q.progress() + " — " + q.desc) : "<b>Obiettivo Laguna:</b> completo!";
  }
  if (state.area === "haven" && !state.visitedGrove) return "<b>Obiettivo:</b> entra nel Boschetto dal portale a sud-est.";
  if (state.area === "haven" && state.unlockedFarm && !state.visitedFarm) return "<b>Suggerimento:</b> la Fattoria 🐄 è aperta! Il suo portale è a sud-ovest del Rifugio.";
  if (state.plants.some((p) => (p.area || "haven") === state.area && plantGrowth(p) >= 1)) return "<b>Suggerimento:</b> un fiore piantato è pronto da raccogliere.";
  const active = activePetIds();
  if (active.length && active.some((id) => (state.bonds[id] || 0) < 3)) return "<b>Suggerimento:</b> tocca " + active.map((id) => petDef(id).name).join(" o ") + " per rafforzare il legame.";
  if (!ownedPetIds().length) return "<b>Suggerimento:</b> scopri 2 fiori selvatici per incontrare il tuo primo compagno 🐾 (📖 = tasto 7).";
  if (state.seeds <= 0) return "<b>Suggerimento:</b> raccogli un fiore maturo per ottenere un nuovo seme.";
  return "<b>Benvenuta:</b> il giardino cresce con calma, anche senza di te.";
}

function lerp3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
function css3(c, alpha) { return "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + (alpha == null ? 1 : alpha) + ")"; }
const STAR_FIELD = [];
for (let i = 0; i < 80; i++) STAR_FIELD.push({ x: hash01(i, 7, 3), y: hash01(i, 13, 5) * 0.55, s: 1 + hash01(i, 3, 9) * 1.6 });
const CLOUD_FIELD = [];
for (let i = 0; i < 6; i++) CLOUD_FIELD.push({ x: hash01(i, 21, 2), y: 0.05 + hash01(i, 5, 4) * 0.22, sp: 6 + hash01(i, 9, 6) * 10, sc: 0.7 + hash01(i, 4, 8) * 0.8 });

function diamondPath(g, cx, cy, hw, hh) {
  g.beginPath();
  g.moveTo(cx, cy - hh); g.lineTo(cx + hw, cy); g.lineTo(cx, cy + hh); g.lineTo(cx - hw, cy);
  g.closePath();
}
function shapePoly(g, points, color) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) g.lineTo(points[i][0], points[i][1]);
  g.closePath(); g.fill();
}
function shapeRect(g, x, y, w, h, color) { g.fillStyle = color; g.fillRect(x, y, w, h); }
function shapeEllipse(g, cx, cy, rx, ry, color) {
  g.fillStyle = color;
  g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();
}

function buildGroundCache() {
  const key = state.area + "|" + state.season;
  if (R.groundCache && R.groundKey === key) return;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let y = 0; y < GRID.height; y++) for (let x = 0; x < GRID.width; x++) {
    const c = cellCenter({ x: x, y: y });
    minX = Math.min(minX, c.x - 30); maxX = Math.max(maxX, c.x + 30);
    minY = Math.min(minY, c.y - 30); maxY = Math.max(maxY, c.y + 40);
  }
  const cache = document.createElement("canvas");
  cache.width = Math.ceil(maxX - minX);
  cache.height = Math.ceil(maxY - minY);
  const g = cache.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.translate(-Math.floor(minX), -Math.floor(minY));
  const pal = GROUND_PALETTES[state.area][state.season];
  for (let y = 0; y < GRID.height; y++) {
    for (let x = 0; x < GRID.width; x++) {
      const c = cellCenter({ x: x, y: y });
      let color = pal[0];
      if ((x + y) % 3 === 0) color = pal[1];
      else if ((x * 3 + y) % 4 === 0) color = pal[2];
      else if ((x + y) % 5 === 0) color = pal[3];
      diamondPath(g, c.x, c.y, TILE_W / 2, TILE_H / 2);
      const tileGradient = g.createLinearGradient(c.x, c.y - TILE_H / 2, c.x, c.y + TILE_H / 2);
      tileGradient.addColorStop(0, mixHex(color, state.season === "inverno" ? "#ffffff" : "#d7e8ba", 0.12));
      tileGradient.addColorStop(1, mixHex(color, state.season === "inverno" ? "#89998a" : "#263f2e", 0.12));
      g.fillStyle = tileGradient; g.fill();
      g.strokeStyle = "rgba(21,49,38,.2)"; g.lineWidth = 1; g.stroke();
      g.strokeStyle = state.season === "inverno" ? "rgba(255,255,255,.24)" : "rgba(235,244,206,.16)";
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(c.x, c.y - TILE_H / 2); g.lineTo(c.x - TILE_W / 2, c.y); g.lineTo(c.x, c.y + TILE_H / 2);
      g.stroke();
      const h1 = hash01(x, y, 1), h2 = hash01(x, y, 2);
      if (h1 < 0.08) {
        g.fillStyle = state.season === "inverno" ? "rgba(255,255,255,.55)" : "rgba(232,220,161,.55)";
        g.fillRect(c.x + 6, c.y - 2, 2, 2);
      }
      if (h2 < 0.14 && state.season !== "inverno") {
        const tuftX = c.x - 3 + hash01(x, y, 4) * 6;
        const tuftY = c.y + 2 + hash01(x, y, 5) * 3;
        g.strokeStyle = state.season === "autunno" ? "rgba(181,154,94,.72)" : "rgba(159,196,138,.72)";
        g.lineWidth = 0.9;
        g.beginPath();
        g.moveTo(tuftX - 2, tuftY); g.lineTo(tuftX - 3, tuftY - 4);
        g.moveTo(tuftX, tuftY); g.lineTo(tuftX, tuftY - 5);
        g.moveTo(tuftX + 2, tuftY); g.lineTo(tuftX + 3, tuftY - 3);
        g.stroke();
      }
    }
  }
  if (state.area === "haven") {
    const pathColor = state.season === "inverno" ? "#b7b09c" : (state.season === "autunno" ? "#bfae82" : "#b5a27c");
    for (const pc of PATH_CELLS) {
      const c = cellCenter({ x: pc[0], y: pc[1] });
      diamondPath(g, c.x, c.y, TILE_W / 2, TILE_H / 2);
      const pathGradient = g.createLinearGradient(c.x, c.y - TILE_H / 2, c.x, c.y + TILE_H / 2);
      pathGradient.addColorStop(0, mixHex(pathColor, "#eee3c5", 0.14));
      pathGradient.addColorStop(1, mixHex(pathColor, "#554a38", 0.1));
      g.fillStyle = pathGradient; g.fill();
      g.strokeStyle = "rgba(54,48,36,.24)"; g.lineWidth = 1; g.stroke();
      g.strokeStyle = "rgba(255,246,218,.22)"; g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(c.x, c.y - TILE_H / 2); g.lineTo(c.x - TILE_W / 2, c.y); g.stroke();
    }
    for (const b of BED_CELLS) {
      const c = cellCenter({ x: b[0], y: b[1] });
      diamondPath(g, c.x, c.y, TILE_W / 2, TILE_H / 2);
      const soilGradient = g.createLinearGradient(c.x, c.y - TILE_H / 2, c.x, c.y + TILE_H / 2);
      soilGradient.addColorStop(0, "#85684b");
      soilGradient.addColorStop(1, "#604832");
      g.fillStyle = soilGradient; g.fill();
      g.strokeStyle = "rgba(35,29,22,.38)"; g.lineWidth = 1; g.stroke();
      g.strokeStyle = "rgba(210,176,129,.5)"; g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(c.x, c.y - TILE_H / 2); g.lineTo(c.x - TILE_W / 2, c.y); g.stroke();
      g.strokeStyle = "rgba(190,151,108,.62)"; g.lineWidth = 1;
      g.beginPath(); g.moveTo(c.x - 20, c.y + 1); g.lineTo(c.x + 20, c.y + 1); g.stroke();
      g.strokeStyle = "rgba(55,40,28,.32)"; g.lineWidth = 1;
      g.beginPath(); g.moveTo(c.x - 16, c.y + 5); g.lineTo(c.x + 16, c.y + 5); g.stroke();
    }
    const pond = cellCenter({ x: 20, y: 10 });
    const frozen = state.season === "inverno";
    shapeEllipse(g, pond.x + 3, pond.y + 10, 74, 27, "rgba(18,36,34,.35)");
    shapeEllipse(g, pond.x, pond.y, 65, 24, frozen ? "#bcd8dd" : "#5b9a9a");
    shapeEllipse(g, pond.x - 14, pond.y - 5, 32, 10, frozen ? "#cfe4e8" : "#74b5b0");
    if (frozen) {
      g.strokeStyle = "rgba(120,160,170,.7)"; g.lineWidth = 1;
      g.beginPath();
      g.moveTo(pond.x - 40, pond.y + 2); g.lineTo(pond.x - 8, pond.y - 3); g.lineTo(pond.x + 26, pond.y + 4);
      g.moveTo(pond.x - 6, pond.y - 8); g.lineTo(pond.x + 10, pond.y + 8);
      g.stroke();
    } else {
      shapeRect(g, pond.x - 22, pond.y - 3, 18, 2, "#bfe3d6");
      shapeRect(g, pond.x + 13, pond.y + 4, 24, 2, "#a9d8ca");
      shapeEllipse(g, pond.x - 26, pond.y + 2, 8, 4, "#68925e");
      shapeEllipse(g, pond.x - 30, pond.y - 2, 4.5, 3, "#96bd86");
      shapeEllipse(g, pond.x + 27, pond.y - 6, 7, 4, "#d9d8a8");
    }
    shapeEllipse(g, pond.x + 30, pond.y - 10, 3, 2, "#f3e09a");
  } else {
    for (const m of MUSHROOMS) {
      const c = cellCenter({ x: m[0], y: m[1] });
      shapeRect(g, c.x - 2, c.y - 7, 4, 9, "#e8dcc1");
      shapeRect(g, c.x - 8, c.y - 11, 16, 6, "#b97468");
      shapeRect(g, c.x - 5, c.y - 14, 10, 4, "#cf8f78");
    }
  }
  const portalCell = state.area === "grove" ? GROTTO_ENTRANCE : PORTAL_HAVEN;
  const pc = cellCenter(portalCell);
  shapeEllipse(g, pc.x, pc.y + 8, 24, 10, "rgba(18,36,34,.32)");
  R.groundCache = cache;
  R.groundKey = key;
  R.groundMin = { x: Math.floor(minX), y: Math.floor(minY) };
}

function drawSky() {
  const d = daylight();
  let top = lerp3(hexRgb("#0b1a2b"), hexRgb("#6fb0e8"), d);
  let bottom = lerp3(hexRgb("#1d332b"), hexRgb("#8fafd1"), d);
  if (state.season === "autunno") { top = lerp3(top, hexRgb("#c99a6b"), 0.18); bottom = lerp3(bottom, hexRgb("#b88a63"), 0.22); }
  else if (state.season === "inverno") { top = lerp3(top, hexRgb("#dfe9f0"), 0.25); bottom = lerp3(bottom, hexRgb("#d7e3e5"), 0.3); }
  const grad = ctx.createLinearGradient(0, 0, 0, viewH);
  grad.addColorStop(0, css3(top));
  grad.addColorStop(1, css3(bottom));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, viewW, viewH);
  if (d < 0.55) {
    const starAlpha = clamp((0.55 - d) / 0.45, 0, 1) * 0.9;
    for (let i = 0; i < STAR_FIELD.length; i++) {
      const s = STAR_FIELD[i];
      const tw = state.reducedMotion ? 0.8 : (0.65 + 0.35 * Math.sin(R.time * 1.7 + i * 1.3));
      ctx.fillStyle = "rgba(241,238,203," + (starAlpha * tw).toFixed(3) + ")";
      ctx.fillRect(s.x * viewW, s.y * viewH, s.s, s.s);
    }
  }
  const t = state.timeOfDay;
  const sunX = viewW * (0.08 + 0.84 * t);
  const sunY = Math.max(44, viewH * (0.55 - Math.sin(Math.PI * t) * 0.42));
  if (d > 0.4) {
    ctx.fillStyle = "rgba(246,227,176," + (0.08 + d * 0.12).toFixed(3) + ")";
    ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f6e3b0";
    ctx.beginPath(); ctx.arc(sunX, sunY, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff2cc";
    ctx.beginPath(); ctx.arc(sunX, sunY, 11, 0, Math.PI * 2); ctx.fill();
  } else {
    const mt = (t + 0.5) % 1;
    const mx = viewW * (0.08 + 0.84 * mt);
    const my = Math.max(44, viewH * (0.55 - Math.sin(Math.PI * mt) * 0.42));
    ctx.fillStyle = "rgba(217,221,193,.14)";
    ctx.beginPath(); ctx.arc(mx, my, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#d9ddc1";
    ctx.beginPath(); ctx.arc(mx, my, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(150,155,140,.6)";
    ctx.fillRect(mx - 6, my - 3, 4, 4); ctx.fillRect(mx + 3, my + 4, 3, 3);
  }
  const effW = effectiveWeather(); const stormy = effW === "pioggia" || effW === "temporale";
  const cloudAlpha = (0.16 + d * 0.22) * (stormy ? 1.5 : 1);
  const speedMul = state.reducedMotion ? 0 : (effW === "vento" ? 3 : 1);
  for (const c of CLOUD_FIELD) {
    const span = viewW + 340;
    let cx = (c.x * span + R.time * c.sp * speedMul) % span - 170;
    const cy = c.y * viewH;
    const s = c.sc;
    ctx.fillStyle = stormy ? "rgba(110,125,135," + Math.min(0.75, cloudAlpha + 0.2) + ")" : "rgba(244,248,240," + cloudAlpha.toFixed(3) + ")";
    ctx.fillRect(cx, cy, 74 * s, 16 * s);
    ctx.fillRect(cx + 14 * s, cy - 10 * s, 42 * s, 12 * s);
    ctx.fillRect(cx + 34 * s, cy - 16 * s, 26 * s, 10 * s);
  }
}

function drawWeatherFx() {
  const w = effectiveWeather();
  if (w === "arcobaleno") {
    const cx = viewW * 0.72, cy = viewH * 0.88;
    const colors = ["#df7d82", "#e4c078", "#91bd83", "#72a8bd", "#9b86bd"];
    ctx.lineWidth = 6;
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = colors[i];
      ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.arc(cx, cy, 110 + i * 8, Math.PI, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (w === "pioggia" || w === "temporale") {
    const count = w === "temporale" ? 70 : 46;
    ctx.strokeStyle = "rgba(211,235,237,.42)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const fall = state.reducedMotion ? 0 : R.time * (w === "temporale" ? 760 : 560);
      const x = ((i * 61 + R.time * 90) % (viewW + 40) + viewW + 40) % (viewW + 40) - 20;
      const y = ((i * 97 + fall) % (viewH + 40) + viewH + 40) % (viewH + 40) - 20;
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 13);
    }
    ctx.stroke();
    if (w === "temporale" && R.flash > 0) {
      ctx.fillStyle = "rgba(230,235,255," + (R.flash * 0.32).toFixed(3) + ")";
      ctx.fillRect(0, 0, viewW, viewH);
    }
  } else if (w === "neve") {
    ctx.fillStyle = "rgba(244,248,235,.78)";
    for (let i = 0; i < 42; i++) {
      const fall = state.reducedMotion ? 0 : R.time * 48;
      const x = ((i * 67 + Math.sin((state.reducedMotion ? 0 : R.time) + i) * 12) % (viewW + 10) + viewW + 10) % (viewW + 10) - 5;
      const y = ((i * 47 + fall) % (viewH + 10) + viewH + 10) % (viewH + 10) - 5;
      ctx.fillRect(x, y, 3, 3);
    }
  } else if (w === "nebbia") {
    for (let i = 0; i < 4; i++) {
      const yy = viewH * (0.3 + i * 0.14) + (state.reducedMotion ? 0 : Math.sin(R.time * 0.4 + i) * 4);
      ctx.fillStyle = "rgba(218,229,216,.12)";
      ctx.fillRect(0, yy, viewW, 26);
    }
  } else if (w === "vento") {
    ctx.strokeStyle = "rgba(215,232,200,.4)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const sp = state.reducedMotion ? 0 : R.time * 320;
      const x = ((i * 113 + sp) % (viewW + 60) + viewW + 60) % (viewW + 60) - 30;
      const y = viewH * (0.18 + hash01(i, 4, 2) * 0.5);
      ctx.moveTo(x, y); ctx.lineTo(x + 26, y - 3);
    }
    ctx.stroke();
  }
}

function swayFor(index) {
  const amp = effectiveWeather() === "vento" ? 3.2 : (effectiveWeather() === "temporale" ? 2.2 : 1.3);
  return Math.sin(R.time * (state.reducedMotion ? 0.25 : 0.9) + index * 1.7) * amp;
}
function drawTreeAt(p, index) {
  const sway = swayFor(index);
  const winter = state.season === "inverno";
  const pal = CANOPY_PALETTES[state.season];
  shapeEllipse(ctx, p.x, p.y + 8, 25, 9, "rgba(14,31,24,.3)");
  shapeRect(ctx, p.x - 6, p.y - 24, 12, 32, "#76523f");
  shapeRect(ctx, p.x - 18 + sway, p.y - 50, 36, 30, pal[0]);
  shapeRect(ctx, p.x - 25 + sway, p.y - 43, 18, 24, pal[1]);
  shapeRect(ctx, p.x + 7 + sway, p.y - 46, 18, 24, pal[2]);
  if (!winter) shapeRect(ctx, p.x - 8 + sway, p.y - 56, 16, 12, pal[3]);
  else {
    ctx.strokeStyle = pal[0]; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 22); ctx.lineTo(p.x - 16 + sway, p.y - 44);
    ctx.moveTo(p.x, p.y - 22); ctx.lineTo(p.x + 15 + sway, p.y - 42);
    ctx.stroke();
    shapeRect(ctx, p.x - 10 + sway, p.y - 54, 20, 4, "rgba(240,245,240,.85)");
  }
  shapeRect(ctx, p.x - 8 + sway, p.y - 54, 5, 5, state.season === "autunno" ? "#e0a55e" : "rgba(158,183,122,.8)");
}
function drawBushAt(p, index) {
  const sway = swayFor(index + 20) * 0.6;
  const pal = BUSH_PALETTES[state.season];
  shapeEllipse(ctx, p.x, p.y + 7, 17, 6, "rgba(14,31,24,.28)");
  shapePoly(ctx, [[p.x - 13, p.y + sway], [p.x, p.y - 14 + sway], [p.x + 13, p.y + sway]], pal[0]);
  shapePoly(ctx, [[p.x - 9, p.y - 2 + sway], [p.x, p.y - 17 + sway], [p.x + 9, p.y - 2 + sway]], pal[1]);
  shapePoly(ctx, [[p.x - 5, p.y - 5 + sway], [p.x, p.y - 20 + sway], [p.x + 5, p.y - 5 + sway]], pal[2]);
  if (state.season === "inverno") shapePoly(ctx, [[p.x - 4, p.y - 9 + sway], [p.x, p.y - 21 + sway], [p.x + 4, p.y - 9 + sway]], "rgba(245,248,244,.9)");
  shapeRect(ctx, p.x - 3 + sway, p.y - 8, 3, 3, state.season === "autunno" ? "#e8b06a" : "#9aba72");
}
function drawHouseShape() {
  const base = cellCenter(HOUSE_CENTER);
  const by = base.y + 12;
  const left = { x: base.x - 58, y: by - 28 }, right = { x: base.x + 58, y: by - 28 };
  const front = { x: base.x, y: by + 10 }, ridge = { x: base.x, y: by - 108 };
  shapeEllipse(ctx, base.x + 2, by + 10, 76, 22, "rgba(14,31,24,.34)");
  shapePoly(ctx, [[left.x, left.y], [front.x, front.y], [front.x, front.y + 56], [left.x, left.y + 56]], "#c6a47d");
  shapePoly(ctx, [[front.x, front.y], [right.x, right.y], [right.x, right.y + 56], [front.x, front.y + 56]], "#e2c99d");
  shapePoly(ctx, [[left.x, left.y], [ridge.x, ridge.y], [base.x, by - 66], [front.x, front.y]], "#a65f52");
  shapePoly(ctx, [[ridge.x, ridge.y], [right.x, right.y], [front.x, front.y], [base.x, by - 66]], "#c87963");
  ctx.strokeStyle = "#7d4641"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(left.x, left.y); ctx.lineTo(ridge.x, ridge.y); ctx.lineTo(right.x, right.y); ctx.stroke();
  const doorX = front.x + 20, doorY = front.y + 34;
  shapePoly(ctx, [[doorX - 10, doorY - 19], [doorX + 10, doorY - 19], [doorX + 10, doorY + 21], [doorX - 10, doorY + 21]], "#79523f");
  shapeRect(ctx, doorX + 5, doorY - 2, 3, 3, "#efd9a3");
  const winColor = daylight() < 0.55 ? "#f2cd7e" : "#86b5b1";
  shapeRect(ctx, left.x + 16, left.y + 16, 18, 16, winColor);
  shapeRect(ctx, right.x - 39, right.y + 16, 18, 16, winColor);
  ctx.strokeStyle = "#dce6c7"; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left.x + 16, left.y + 24); ctx.lineTo(left.x + 34, left.y + 24);
  ctx.moveTo(right.x - 39, right.y + 24); ctx.lineTo(right.x - 21, right.y + 24);
  ctx.stroke();
  shapeRect(ctx, base.x - 64, base.y + 56, 128, 5, "#788b55");
  shapeRect(ctx, base.x - 58, base.y + 61, 116, 4, "#91a764");
  shapeRect(ctx, base.x - 8, by + 50, 16, 5, "#d6bb8e");
}
function drawPortalAt(p, unlocked, entrance) {
  const pulse = state.reducedMotion ? 0 : Math.sin(R.time * 2) * 1.5;
  const main = unlocked ? "#98bd91" : "#6b7768";
  shapeEllipse(ctx, p.x, p.y + 8, 21, 9, "rgba(18,36,34,.32)");
  shapeRect(ctx, p.x - 12, p.y - 23 + pulse * 0.3, 24, 27, main);
  shapeRect(ctx, p.x - 8, p.y - 19 + pulse * 0.3, 16, 21, entrance ? "#d2ddae" : "#d1d9ad");
  shapeRect(ctx, p.x - 4, p.y - 15 + pulse * 0.3, 8, 13, "#f1e4b6");
  if (unlocked && !state.reducedMotion && fxGate2D("ripe", 1.2)) {
    spawnParticle({ type: "spark", x: p.x + (Math.random() - 0.5) * 20, y: p.y - 10, vx: 0, vy: -8, life: 0, maxLife: 1.4, color: "#f6e7b8", phase: 0 });
  }
}
function drawWildFlower(f) {
  const p = cellCenter(f);
  const got = state.discovered.includes(f.id);
  if (got) {
    ctx.strokeStyle = "#79a16b"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x, p.y + 3); ctx.lineTo(p.x, p.y - 8); ctx.stroke();
    shapeEllipse(ctx, p.x - 4, p.y - 6, 3, 2, "#87a967");
    return;
  }
  if (!state.reducedMotion) {
    ctx.globalAlpha = (0.22 + (activePetIds().includes("mochi") ? 0.2 : 0) + 0.12 * Math.sin(R.time * 2 + f.x)) ;
    ctx.strokeStyle = "#f2dfa2"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, 15, 7, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  drawFlowerHead(p.x, p.y, FLOWER_COLORS[f.id], f.x + f.y);
}
function drawFlowerHead(cx, baseY, color, seedIdx) {
  shapeRect(ctx, cx - 1, baseY - 9, 2, 13, "#739c69");
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5 + (state.reducedMotion ? 0 : R.time * 0.12);
    shapeRect(ctx, cx + Math.cos(a) * 5 - 2, baseY - 10 + Math.sin(a) * 5 - 2, 4, 4, color);
  }
  shapeRect(ctx, cx - 2, baseY - 12, 4, 4, "#d69b58");
}
function drawRockNode2D(p, type) {
  const cols = { stone: "#9a958c", copper: "#c97a4a", iron: "#b9c4cc", gold: "#e4c35a", crystal: "#9adcf0" };
  const c = cols[type] || cols.stone;
  ctx.fillStyle = "rgba(0,0,0,.18)";
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 3, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(p.x - 12, p.y + 2); ctx.lineTo(p.x - 5, p.y - 9); ctx.lineTo(p.x + 4, p.y - 12); ctx.lineTo(p.x + 12, p.y - 2); ctx.lineTo(p.x + 8, p.y + 4); ctx.lineTo(p.x - 8, p.y + 5);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.45)";
  if (type === "crystal") {
    ctx.beginPath();
    ctx.moveTo(p.x - 3, p.y - 4); ctx.lineTo(p.x, p.y - 16); ctx.lineTo(p.x + 3, p.y - 4);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(p.x - 4, p.y - 5, 2.2, 0, Math.PI * 2); ctx.arc(p.x + 4, p.y - 3, 1.8, 0, Math.PI * 2); ctx.fill();
  }
}
function drawBlock2D(p, type, z) {
  const def = BLOCK_DEFS[type];
  const col = def ? def.color : "#8a6240";
  const lift = (z || 0) * 10;
  const y = p.y - lift;
  const hw = TILE_W / 2, hh = TILE_H / 2;
  ctx.fillStyle = "rgba(0,0,0,.2)";
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, hw - 2, hh / 2 + 1, 0, 0, Math.PI * 2); ctx.fill();
  function cube(hgt, topOff, wScale, colL, colR, colT, alpha) {
    const w2 = hw * (wScale || 1), topY = y - topOff;
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = colL || col;
    ctx.beginPath();
    ctx.moveTo(p.x - w2, topY); ctx.lineTo(p.x, topY + hh); ctx.lineTo(p.x, topY + hh + hgt); ctx.lineTo(p.x - w2, topY + hgt);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = colR || shadeHex(col, -18);
    ctx.beginPath();
    ctx.moveTo(p.x, topY + hh); ctx.lineTo(p.x + w2, topY); ctx.lineTo(p.x + w2, topY + hgt); ctx.lineTo(p.x, topY + hh + hgt);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = colT || shadeHex(col, 22);
    diamondPath(ctx, p.x, topY, w2, hh * (wScale || 1));
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 1; ctx.stroke();
    ctx.globalAlpha = 1;
    return topY;
  }
  if (type.endsWith("Slab")) { cube(5, 4, 1); return; }
  if (type.endsWith("Stairs")) {
    cube(9, 8, 1);
    for (let i = 1; i <= 2; i++) {
      const ty = y - 8 - i * 4, ws = 1 - i * 0.16;
      ctx.fillStyle = shadeHex(col, 28);
      diamondPath(ctx, p.x, ty, hw * ws, hh * ws);
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 1; ctx.stroke();
    }
    return;
  }
  if (type.endsWith("Roof")) {
    cube(5, 4, 1, shadeHex(col, -30), shadeHex(col, -42), shadeHex(col, -10));
    shapePoly(ctx, [[p.x - hw, y - 3], [p.x, y - 22], [p.x, y - 3]], shadeHex(col, 6));
    shapePoly(ctx, [[p.x, y - 22], [p.x + hw, y - 3], [p.x, y - 3]], shadeHex(col, -14));
    ctx.strokeStyle = "rgba(0,0,0,.3)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(p.x - hw, y - 3); ctx.lineTo(p.x, y - 22); ctx.lineTo(p.x + hw, y - 3); ctx.stroke();
    return;
  }
  if (type === "glass") {
    cube(9, 8, 1, col, shadeHex(col, -14), shadeHex(col, 26), 0.45);
    ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 1.5;
    diamondPath(ctx, p.x, y - 8, hw, hh); ctx.stroke();
    return;
  }
  if (type === "window") {
    const topY = cube(9, 8, 1, col, shadeHex(col, -14), shadeHex(col, 26), 0.6);
    ctx.strokeStyle = "#8a6240"; ctx.lineWidth = 2.5;
    diamondPath(ctx, p.x, topY, hw, hh); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - hw, topY); ctx.lineTo(p.x - hw, topY + 9);
    ctx.moveTo(p.x + hw, topY); ctx.lineTo(p.x + hw, topY + 9);
    ctx.moveTo(p.x, topY + hh); ctx.lineTo(p.x, topY + hh + 9);
    ctx.moveTo(p.x, topY + hh); ctx.lineTo(p.x + hw, topY + 4.5);
    ctx.moveTo(p.x, topY + hh + 4.5); ctx.lineTo(p.x + hw, topY + 9);
    ctx.stroke();
    return;
  }
  if (type === "door") {
    const topY = cube(9, 8, 1);
    shapePoly(ctx, [[p.x + 4, topY + hh + 2], [p.x + hw - 4, topY + 4], [p.x + hw - 4, topY + 13], [p.x + 4, topY + hh + 11]], shadeHex(col, -28));
    ctx.fillStyle = "#e8c35a";
    ctx.beginPath(); ctx.arc(p.x + hw - 9, topY + hh + 6, 1.8, 0, Math.PI * 2); ctx.fill();
    return;
  }
  if (type === "chimney") {
    const topY = cube(18, 16, 0.62);
    ctx.fillStyle = "#6f6f6f";
    diamondPath(ctx, p.x, topY, hw * 0.78, hh * 0.78);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,.3)"; ctx.lineWidth = 1; ctx.stroke();
    if (!state.reducedMotion && fxGate2D("oven", 2.4)) spawnParticle({ type: "smoke", x: p.x + (Math.random() - 0.5) * 6, y: y - 20, vx: 3, vy: -14, life: 0, maxLife: 1.6, color: "#cfcfcf", phase: 0 });
    return;
  }
  if (type === "grassBlock") { cube(9, 8, 1, "#8a6240", shadeHex("#8a6240", -18), "#6fa45e"); return; }
  if (type === "flowerBlock") {
    cube(9, 8, 1, col, shadeHex(col, -18), "#8a6240");
    const cols = ["#ff8fb5", "#f7d654", "#ffffff", "#ffaaa6"];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = cols[i];
      ctx.beginPath(); ctx.arc(p.x - 10 + i * 7, y - 11 + (i % 2) * 4, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    return;
  }
  if (type === "crystalBlock") {
    const topY = cube(9, 8, 1);
    ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x - hw + 4, topY + 8); ctx.lineTo(p.x, topY + hh + 4);
    ctx.moveTo(p.x + 4, topY + hh + 2); ctx.lineTo(p.x + hw - 4, topY + 6);
    ctx.stroke();
    return;
  }
  const topY2 = cube(9, 8, 1);
  if (type === "log") {
    ctx.strokeStyle = "rgba(90,64,40,.6)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(p.x, topY2, hw * 0.55, hh * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(p.x, topY2, hw * 0.28, hh * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
  }
}
function shadeHex(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const cl = (v) => Math.max(0, Math.min(255, v + amt));
  return "rgb(" + cl(n >> 16) + "," + cl((n >> 8) & 255) + "," + cl(n & 255) + ")";
}
function drawPlant(p) {
  const c = cellCenter(p);
  const growth = plantGrowth(p);
  const stem = 5 + growth * 10;
  shapeEllipse(ctx, c.x, c.y + 5, 8, 3, "rgba(20,38,28,.25)");
  shapeRect(ctx, c.x - 1, c.y - stem, 2, stem + 4, "#739c69");
  if (growth >= 1) {
    const color = FLOWER_COLORS[p.type] || "#f3c7c0";
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5 + (state.reducedMotion ? 0 : R.time * 0.12);
      shapeRect(ctx, c.x + Math.cos(a) * 5 - 2, c.y - stem + Math.sin(a) * 5 - 2, 4, 4, color);
    }
    shapeRect(ctx, c.x - 2, c.y - stem - 2, 4, 4, "#d69b58");
    if (!state.reducedMotion && fxGate2D("plantRipe", 3)) {
      spawnParticle({ type: "spark", x: c.x + (Math.random() - 0.5) * 12, y: c.y - stem, vx: 0, vy: -6, life: 0, maxLife: 1, color: "#f2dfa2", phase: 0 });
    }
  } else if (growth < 0.3) {
    shapeEllipse(ctx, c.x - 3, c.y - stem + 1, 4, 2, "#8bad71");
    shapeEllipse(ctx, c.x + 3, c.y - stem + 2, 3, 2, "#96b77b");
  } else {
    shapeEllipse(ctx, c.x - 4, c.y - stem + 2, 5, 2.5, "#8bad71");
    shapeEllipse(ctx, c.x + 4, c.y - stem + 4, 4, 2, "#96b77b");
    shapeEllipse(ctx, c.x, c.y - stem, 3, 3, "#d9c97f");
  }
  if (p.watered && growth < 1) {
    shapeRect(ctx, c.x + 5, c.y - stem - 8, 3, 5, "#7cc7e8");
    shapeRect(ctx, c.x + 6, c.y - stem - 10, 1, 2, "#7cc7e8");
  }
}
function drawPetScarfAt(p, y) {
  const col = PET_SCARVES[state.cosmetics.petScarf];
  if (!col || state.cosmetics.petScarf === "none") return;
  shapeRect(ctx, p.x - 7, y - 3, 14, 3, col);
  shapeRect(ctx, p.x + 4, y, 4, 6, col);
}
function drawPetAt(p, def, hop) {
  const bob = hop && !state.reducedMotion ? Math.abs(Math.sin(R.time * 7 + p.x * 0.1)) * 2.5 : 0;
  const y = p.y - bob;
  shapeEllipse(ctx, p.x, p.y + 7, 11, 4.5, "rgba(16,30,24,.32)");
  if (def.species === "fox") {
    shapePoly(ctx, [[p.x - 8, y + 4], [p.x - 17, y - 3], [p.x - 12, y - 8], [p.x - 5, y - 4]], def.coat);
    shapePoly(ctx, [[p.x - 10, y + 1], [p.x - 16, y - 3], [p.x - 12, y - 6]], def.coatLight);
    shapePoly(ctx, [[p.x - 9, y + 4], [p.x - 7, y - 6], [p.x, y - 10], [p.x + 7, y - 6], [p.x + 9, y + 4]], def.coat);
    shapeRect(ctx, p.x - 6, y - 11, 13, 9, def.coat);
    shapePoly(ctx, [[p.x - 5, y - 10], [p.x - 4, y - 16], [p.x - 1, y - 11]], def.coat);
    shapePoly(ctx, [[p.x + 3, y - 11], [p.x + 6, y - 16], [p.x + 7, y - 10]], def.coat);
    shapeRect(ctx, p.x + 6, y - 6, 6, 4, def.coatLight);
    shapeRect(ctx, p.x + 11, y - 5, 2, 2, "#4a3430");
    shapeRect(ctx, p.x + 3, y - 8, 2, 2, "#4a3430");
    drawPetScarfAt(p, y);
    return;
  }
  if (def.species === "cat") {
    shapeRect(ctx, p.x - 11, y - 12, 3, 13, def.coat);
    shapeRect(ctx, p.x - 12, y - 14, 4, 4, def.coatLight);
    shapePoly(ctx, [[p.x - 9, y + 4], [p.x - 7, y - 6], [p.x, y - 9], [p.x + 7, y - 6], [p.x + 9, y + 4]], def.coat);
    shapeRect(ctx, p.x - 6, y - 11, 13, 9, def.coat);
    shapePoly(ctx, [[p.x - 6, y - 10], [p.x - 5, y - 15], [p.x - 1, y - 11]], def.coat);
    shapePoly(ctx, [[p.x + 3, y - 11], [p.x + 6, y - 15], [p.x + 7, y - 10]], def.coat);
    shapeRect(ctx, p.x - 1, y - 4, 3, 2, "#d69083");
    shapeRect(ctx, p.x + 3, y - 8, 2, 2, "#3c3a3a");
    ctx.strokeStyle = "rgba(60,58,58,.75)"; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x + 5, y - 4); ctx.lineTo(p.x + 11, y - 5);
    ctx.moveTo(p.x + 5, y - 3); ctx.lineTo(p.x + 11, y - 2);
    ctx.stroke();
    drawPetScarfAt(p, y);
    return;
  }
  shapePoly(ctx, [[p.x - 9, y + 4], [p.x - 7, y - 6], [p.x, y - 10], [p.x + 7, y - 6], [p.x + 9, y + 4]], def.coat);
  shapePoly(ctx, [[p.x - 6, y + 4], [p.x - 5, y - 4], [p.x, y - 8], [p.x + 5, y - 4], [p.x + 6, y + 4]], def.coatLight);
  if (def.longEars) {
    shapePoly(ctx, [[p.x - 7, y - 3], [p.x - 6, y - 16], [p.x - 2, y - 7]], def.coat);
    shapePoly(ctx, [[p.x + 2, y - 7], [p.x + 6, y - 17], [p.x + 7, y - 3]], def.coat);
  } else {
    shapePoly(ctx, [[p.x - 7, y - 3], [p.x - 6, y - 12], [p.x, y - 7]], def.coat);
    shapePoly(ctx, [[p.x, y - 7], [p.x + 6, y - 12], [p.x + 7, y - 2]], def.coat);
  }
  shapeRect(ctx, p.x + 2, y - 3, 2, 2, "#54433c");
  shapeRect(ctx, p.x + 5, y + 1, 3, 2, "#d69083");
  drawPetScarfAt(p, y);
}
function drawHatIso(cx, topY) {
  const hat = state.cosmetics.hat;
  if (hat === "flowers") {
    const cols = ["#ffaaa6", "#fff1a8", "#b5c8ff", "#f3c7c0", "#ffffff"];
    for (let i = 0; i < 5; i++) {
      const fx = cx - 8 + i * 4;
      shapeRect(ctx, fx - 2, topY + (i % 2) * 2, 4, 4, cols[i]);
    }
  } else if (hat === "cap") {
    shapeRect(ctx, cx - 8, topY - 3, 16, 6, "#c95f6a");
    shapeRect(ctx, cx - 9, topY + 2, 19, 3, "#a34a56");
  } else if (hat === "sun") {
    shapeEllipse(ctx, cx, topY + 3, 14, 3.5, "#e8cf9a");
    shapeRect(ctx, cx - 7, topY - 4, 14, 7, "#f0dcab");
    shapeRect(ctx, cx - 7, topY, 14, 2, "#c95f6a");
  } else if (hat === "ears") {
    shapePoly(ctx, [[cx - 8, topY + 3], [cx - 7, topY - 6], [cx - 2, topY + 1]], "#e8b4bd");
    shapePoly(ctx, [[cx + 2, topY + 1], [cx + 7, topY - 6], [cx + 8, topY + 3]], "#e8b4bd");
  } else if (hat === "bow") {
    shapePoly(ctx, [[cx + 3, topY + 2], [cx + 9, topY - 3], [cx + 10, topY + 4]], "#e57aa0");
    shapePoly(ctx, [[cx + 3, topY + 2], [cx + 8, topY + 6], [cx + 4, topY + 6]], "#e57aa0");
    shapeRect(ctx, cx + 3, topY, 3, 4, "#c95f84");
  }
}
function drawAccessoryIso(cx, neckY, withGlasses, eyeY) {
  const acc = state.cosmetics.accessory;
  if (acc === "scarf") {
    shapeRect(ctx, cx - 8, neckY, 16, 4, "#c95f6a");
    shapeRect(ctx, cx + 4, neckY + 3, 5, 9, "#b34a58");
  } else if (acc === "bell") {
    shapeRect(ctx, cx - 7, neckY, 14, 3, "#b34a56");
    shapeRect(ctx, cx - 2, neckY + 3, 5, 5, "#e8cf7e");
    shapeRect(ctx, cx, neckY + 6, 2, 2, "#8a6d2f");
  } else if (acc === "backpack") {
    shapeRect(ctx, cx + 8, neckY + 1, 7, 11, "#a97c50");
    shapeRect(ctx, cx + 8, neckY + 1, 7, 4, "#8a6240");
  }
  if (withGlasses && acc === "glasses") {
    ctx.strokeStyle = "#4a3a34"; ctx.lineWidth = 1.4;
    ctx.strokeRect(cx - 7, eyeY - 2, 6, 5);
    ctx.strokeRect(cx + 2, eyeY - 2, 6, 5);
    ctx.beginPath(); ctx.moveTo(cx - 1, eyeY); ctx.lineTo(cx + 2, eyeY); ctx.stroke();
  }
}
function drawPlayerAt(p) {
  const form = state.cosmetics.form;
  if (form !== "human") { drawAnimalAvatar(p, form); return; }
  const moving = R.moving && !state.reducedMotion;
  const bob = moving ? Math.abs(Math.sin(R.walkPhase)) * 1.8 : (state.reducedMotion ? 0 : Math.sin(R.time * 1.4) * 0.4);
  const y = p.y - bob;
  shapeEllipse(ctx, p.x, p.y + 9, 13, 5, "rgba(16,30,24,.4)");
  const frame = moving ? (Math.sin(R.walkPhase) > 0.35 ? 1 : (Math.sin(R.walkPhase) < -0.35 ? 2 : 0)) : 0;
  const spr = humanSprite2D(frame);
  const sc = 1.5, dw = spr.width * sc, dh = spr.height * sc;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(spr, Math.round(p.x - dw / 2), Math.round(y + 19 - dh), dw, dh);
}
const _humanSprites2D = new Map();
function humanSprite2D(frame) {
  const k = LHChar.key(state.cosmetics, "front", frame);
  let sp = _humanSprites2D.get(k);
  if (!sp) { if (_humanSprites2D.size > 60) _humanSprites2D.clear(); sp = LHChar.build(state.cosmetics, "front", frame); _humanSprites2D.set(k, sp); }
  return sp;
}
function drawAnimalAvatar(p, form) {
  const fur = furFor(form, state.cosmetics.fur);
  const moving = R.moving && !state.reducedMotion;
  const hop = form === "rabbit" && moving ? Math.abs(Math.sin(R.walkPhase)) * 3 : 0;
  const bob = hop || (state.reducedMotion ? 0 : Math.sin(R.time * 1.6) * 0.5);
  const y = p.y - bob;
  shapeEllipse(ctx, p.x, p.y + 9, 14, 5, "rgba(16,30,24,.4)");
  if (form === "rabbit") {
    const sway = state.reducedMotion ? 0 : Math.sin(R.time * 2 + (moving ? R.walkPhase : 0)) * 1.5;
    shapeEllipse(ctx, p.x - 11, y + 3, 5, 5, fur.light);
    shapeRect(ctx, p.x - 11, y - 3, 22, 17, fur.main);
    shapeRect(ctx, p.x - 5, y + 1, 12, 11, fur.light);
    shapeRect(ctx, p.x - 8, y - 18, 16, 15, fur.main);
    shapePoly(ctx, [[p.x - 7, y - 16], [p.x - 8 + sway, y - 34], [p.x - 2, y - 18]], fur.main);
    shapePoly(ctx, [[p.x + 2, y - 18], [p.x + 6 - sway, y - 33], [p.x + 8, y - 16]], fur.main);
    shapeRect(ctx, p.x - 5 + sway, y - 30, 2, 9, "#e8b4bd");
    shapeRect(ctx, p.x + 4 - sway, y - 29, 2, 9, "#e8b4bd");
    shapeRect(ctx, p.x - 5, y - 12, 2, 2, "#3c2f2c");
    shapeRect(ctx, p.x + 3, y - 12, 2, 2, "#3c2f2c");
    shapeRect(ctx, p.x - 1, y - 8, 3, 2, "#d69083");
    shapeRect(ctx, p.x - 9, y + 13, 7, 3, fur.light);
    shapeRect(ctx, p.x + 2, y + 13, 7, 3, fur.light);
    drawHatIso(p.x, y - 20);
    drawAccessoryIso(p.x, y - 3, false, y - 12);
  } else if (form === "fox") {
    const wag = state.reducedMotion ? 0 : Math.sin(R.time * 2.2) * 2;
    shapePoly(ctx, [[p.x - 6, y + 6], [p.x - 20, y - 2 + wag], [p.x - 13, y - 10 + wag], [p.x - 4, y - 4]], fur.main);
    shapePoly(ctx, [[p.x - 17, y - 1 + wag], [p.x - 20, y - 2 + wag], [p.x - 13, y - 10 + wag]], fur.light);
    shapeRect(ctx, p.x - 3, y + 11, 5, 5, "#5a4632");
    shapeRect(ctx, p.x + 6, y + 11, 5, 5, "#5a4632");
    shapeRect(ctx, p.x - 12, y - 5, 24, 17, fur.main);
    shapeRect(ctx, p.x - 4, y + 2, 12, 9, fur.light);
    shapeRect(ctx, p.x - 8, y - 19, 16, 14, fur.main);
    shapePoly(ctx, [[p.x - 8, y - 17], [p.x - 7, y - 27], [p.x - 1, y - 19]], fur.main);
    shapePoly(ctx, [[p.x + 2, y - 19], [p.x + 8, y - 27], [p.x + 9, y - 17]], fur.main);
    shapeRect(ctx, p.x + 6, y - 11, 9, 6, fur.light);
    shapeRect(ctx, p.x + 13, y - 10, 3, 3, "#4a3430");
    shapeRect(ctx, p.x + 2, y - 14, 2, 2, "#3a2a26");
    drawHatIso(p.x, y - 21);
    drawAccessoryIso(p.x, y - 5, false, y - 14);
  } else {
    const swayTail = state.reducedMotion ? 0 : Math.sin(R.time * 1.8) * 2;
    shapeRect(ctx, p.x - 14, y - 14, 4, 18, fur.main);
    shapeRect(ctx, p.x - 15 + swayTail, y - 17, 5, 5, fur.light);
    shapeRect(ctx, p.x - 3, y + 11, 5, 5, fur.main);
    shapeRect(ctx, p.x + 6, y + 11, 5, 5, fur.main);
    shapeRect(ctx, p.x - 11, y - 5, 22, 17, fur.main);
    shapeRect(ctx, p.x - 8, y - 18, 16, 14, fur.main);
    shapePoly(ctx, [[p.x - 8, y - 16], [p.x - 7, y - 25], [p.x - 1, y - 18]], fur.main);
    shapePoly(ctx, [[p.x + 2, y - 18], [p.x + 8, y - 25], [p.x + 9, y - 16]], fur.main);
    shapeRect(ctx, p.x - 5, y - 21, 2, 3, "#e8b4bd");
    shapeRect(ctx, p.x + 4, y - 21, 2, 3, "#e8b4bd");
    shapeRect(ctx, p.x - 5, y - 12, 2, 2, "#2f2d2d");
    shapeRect(ctx, p.x + 3, y - 12, 2, 2, "#2f2d2d");
    shapeRect(ctx, p.x - 1, y - 8, 3, 2, "#d69083");
    shapeRect(ctx, p.x - 3, y - 7, 10, 3, fur.light);
    ctx.strokeStyle = "rgba(47,45,45,.8)"; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x + 6, y - 9); ctx.lineTo(p.x + 13, y - 10);
    ctx.moveTo(p.x + 6, y - 7); ctx.lineTo(p.x + 13, y - 6);
    ctx.moveTo(p.x - 6, y - 9); ctx.lineTo(p.x - 13, y - 10);
    ctx.moveTo(p.x - 6, y - 7); ctx.lineTo(p.x - 13, y - 6);
    ctx.stroke();
    drawHatIso(p.x, y - 20);
    drawAccessoryIso(p.x, y - 4, false, y - 12);
  }
}
function decoAnchor(deco) {
  const cells = decoCellsFor(deco.type, deco, deco.rot);
  const first = cellCenter(cells[0]);
  if (cells.length === 1) return first;
  const last = cellCenter(cells[cells.length - 1]);
  return { x: (first.x + last.x) / 2, y: (first.y + last.y) / 2 };
}
function drawDecoAt(p, type, rot, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha == null ? 1 : alpha;
  const def = DECO_DEFS[type];
  if (type === "bench") {
    if (rot % 2 === 1) {
      shapeRect(ctx, p.x - 4, p.y - 20, 8, 40, def.color);
      shapeRect(ctx, p.x - 11, p.y - 16, 5, 32, "#8a5f43");
      shapeRect(ctx, p.x - 13, p.y - 13, 5, 6, "#80543f");
      shapeRect(ctx, p.x - 13, p.y + 8, 5, 6, "#80543f");
    } else {
      shapeRect(ctx, p.x - 20, p.y - 11, 40, 8, def.color);
      shapeRect(ctx, p.x - 17, p.y - 3, 34, 5, "#8a5f43");
      shapeRect(ctx, p.x - 14, p.y + 2, 5, 12, "#80543f");
      shapeRect(ctx, p.x + 9, p.y + 2, 5, 12, "#80543f");
    }
  } else if (type === "lantern") {
    shapeRect(ctx, p.x - 2, p.y - 20, 4, 24, "#8a6b4a");
    shapeRect(ctx, p.x - 9, p.y - 27, 18, 14, def.color);
    shapeRect(ctx, p.x - 5, p.y - 23, 10, 7, "#f1d58f");
    const glow = clamp(0.62 - daylight(), 0, 0.5);
    if (glow > 0.02) {
      ctx.globalAlpha = (alpha == null ? 1 : alpha) * glow;
      shapeEllipse(ctx, p.x, p.y - 19, 20, 13, "rgba(241,213,143,.8)");
      ctx.globalAlpha = alpha == null ? 1 : alpha;
    }
  } else if (type === "fountain") {
    shapePoly(ctx, [[p.x, p.y - 11], [p.x + 26, p.y], [p.x, p.y + 11], [p.x - 26, p.y]], def.color);
    shapePoly(ctx, [[p.x, p.y - 6], [p.x + 15, p.y], [p.x, p.y + 6], [p.x - 15, p.y]], "#70a7aa");
    shapeRect(ctx, p.x - 2, p.y - 16, 4, 10, "#9fc6bc");
    const tw = state.reducedMotion ? 0 : Math.sin(R.time * 3 + p.x) * 2;
    shapeRect(ctx, p.x - 6 + tw, p.y - 19, 3, 3, "#cfeae4");
    shapeRect(ctx, p.x + 4 - tw, p.y - 17, 3, 3, "#cfeae4");
  } else if (type === "arch") {
    shapeRect(ctx, p.x - 17, p.y - 26, 5, 30, "#8a6b4f");
    shapeRect(ctx, p.x + 12, p.y - 26, 5, 30, "#8a6b4f");
    shapeRect(ctx, p.x - 19, p.y - 30, 38, 6, "#a97c50");
    const cols = ["#f2b9c3", "#fff1a8", "#b5c8ff", "#f3c7c0", "#ffffff"];
    for (let i = 0; i < 5; i++) shapeRect(ctx, p.x - 16 + i * 8, p.y - 34, 5, 5, cols[i % cols.length]);
    shapeRect(ctx, p.x - 15, p.y - 18, 3, 7, "#6f9867");
    shapeRect(ctx, p.x + 13, p.y - 14, 3, 7, "#6f9867");
  } else if (type === "planter") {
    shapeRect(ctx, p.x - 16, p.y - 4, 32, 12, def.color);
    shapeRect(ctx, p.x - 16, p.y - 7, 32, 4, "#6e4f36");
    const cols = ["#ffaaa6", "#fff1a8", "#b5c8ff"];
    for (let i = 0; i < 3; i++) {
      const fx = p.x - 10 + i * 10;
      shapeRect(ctx, fx - 1, p.y - 13, 2, 7, "#739c69");
      shapeRect(ctx, fx - 3, p.y - 17, 6, 6, cols[i]);
      shapeRect(ctx, fx - 1, p.y - 15, 2, 2, "#d69b58");
    }
  } else if (type === "oven") {
    shapeRect(ctx, p.x - 16, p.y - 14, 32, 20, "#8f8f8f");
    shapeRect(ctx, p.x - 18, p.y - 18, 36, 6, "#6f6f6f");
    shapeRect(ctx, p.x - 7, p.y - 4, 14, 9, "#2b2118");
    shapeRect(ctx, p.x - 3, p.y - 2, 6, 4, "#ff9a4a");
    shapeRect(ctx, p.x + 8, p.y - 26, 7, 10, "#777777");
    if (!state.reducedMotion && fxGate2D("houseChimney", 3)) spawnParticle({ type: "smoke", x: p.x + 11, y: p.y - 27, vx: 3, vy: -13, life: 0, maxLife: 1.5, color: "#cfcfcf", phase: 0 });
  } else if (type === "fireplace") {
    shapeRect(ctx, p.x - 15, p.y - 18, 30, 24, "#9a8a7a");
    shapeRect(ctx, p.x - 17, p.y - 22, 34, 6, "#7d7466");
    shapeRect(ctx, p.x - 7, p.y - 2, 14, 8, "#2b2118");
    shapeEllipse(ctx, p.x, p.y + 1, 7, 4, "rgba(255,150,70,.9)");
    shapeRect(ctx, p.x + 9, p.y - 30, 6, 10, "#8a7f70");
    if (!state.reducedMotion && fxGate2D("chimney2", 2.4)) spawnParticle({ type: "smoke", x: p.x + 12, y: p.y - 31, vx: 3, vy: -13, life: 0, maxLife: 1.5, color: "#cfcfcf", phase: 0 });
  } else {
    shapePoly(ctx, [[p.x - 16, p.y - 12], [p.x, p.y - 4], [p.x, p.y + 8], [p.x - 16, p.y]], shadeHex(def.color, -14));
    shapePoly(ctx, [[p.x, p.y - 4], [p.x + 16, p.y - 12], [p.x + 16, p.y], [p.x, p.y + 8]], def.color);
    shapePoly(ctx, [[p.x - 16, p.y - 12], [p.x, p.y - 20], [p.x + 16, p.y - 12], [p.x, p.y - 4]], shadeHex(def.color, 24));
    ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(p.x - 16, p.y - 12); ctx.lineTo(p.x, p.y - 4); ctx.lineTo(p.x + 16, p.y - 12); ctx.stroke();
  }
  ctx.restore();
}
function visibleWorld(p, margin) {
  const s = worldToScreen(p);
  const m = margin || 90;
  return s.x > -m && s.y > -m - 80 && s.x < viewW + m && s.y < viewH + m;
}
function drawFarmAnimal2D(p, a) {
  const bob = state.reducedMotion ? 0 : Math.abs(Math.sin(R.time * 3 + a.uid * 1.7)) * 1.5;
  shapeEllipse(ctx, p.x, p.y + 3, 15, 5, "rgba(0,0,0,.22)");
  if (a.kind === "chicken") {
    shapeEllipse(ctx, p.x, p.y - 8 - bob, 13, 9, "#f7f3e8");
    shapePoly(ctx, [[p.x + 9, p.y - 12 - bob], [p.x + 16, p.y - 19 - bob], [p.x + 13, p.y - 7 - bob]], "#e8e0cc");
    shapeEllipse(ctx, p.x - 8, p.y - 16 - bob, 6, 6, "#fffaf0");
    shapePoly(ctx, [[p.x - 13, p.y - 15 - bob], [p.x - 20, p.y - 13 - bob], [p.x - 12, p.y - 11 - bob]], "#ff9a3a");
    shapeRect(ctx, p.x - 10, p.y - 24 - bob, 5, 4, "#e05555");
    shapeRect(ctx, p.x - 10, p.y - 18 - bob, 2, 2, "#333333");
  } else {
    for (let i = 0; i < 4; i++) shapeRect(ctx, p.x - 13 + i * 8, p.y - 2, 4, 6, "#6f4f36");
    shapeRect(ctx, p.x - 16, p.y - 18 - bob, 32, 17, "#a9714b");
    shapeEllipse(ctx, p.x - 5, p.y - 10 - bob, 7, 5, "#f3e8d0");
    shapeRect(ctx, p.x + 14, p.y - 21 - bob, 12, 13, "#b57f56");
    shapeRect(ctx, p.x + 21, p.y - 12 - bob, 7, 6, "#e8b8a8");
    shapeRect(ctx, p.x + 13, p.y - 25 - bob, 4, 4, "#f0e0c0");
    shapeRect(ctx, p.x + 24, p.y - 25 - bob, 4, 4, "#f0e0c0");
    shapeRect(ctx, p.x + 18, p.y - 17 - bob, 2, 2, "#333333");
  }
  if (!a.readyAt || Date.now() >= a.readyAt) shapeEllipse(ctx, p.x, a.kind === "chicken" ? p.y - 27 - bob : p.y - 30 - bob, 5, 3, "rgba(255,242,176,.55)");
}
function drawWorld() {
  buildGroundCache();
  const z = zoomNow();
  ctx.save();
  ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (viewW / 2 - R.cam.x * z), dpr * (viewH / 2 - R.cam.y * z));
  if (R.groundCache) ctx.drawImage(R.groundCache, R.groundMin.x, R.groundMin.y);
  if (state.area === "haven" && state.season !== "inverno") {
    const pond = cellCenter({ x: 20, y: 10 });
    const shimmer = state.reducedMotion ? 0 : Math.sin(R.time * 1.6) * 5;
    shapeRect(ctx, pond.x - 24 + shimmer, pond.y + 2, 17, 2, "rgba(180,211,195,.8)");
    shapeRect(ctx, pond.x + 12 - shimmer, pond.y + 7, 24, 2, "rgba(159,198,188,.8)");
  }
  if (R.mode === "garden" && state.area === "haven") {
    ctx.strokeStyle = state.reducedMotion ? "rgba(228,201,143,.8)" : "rgba(228,201,143," + (0.55 + 0.3 * Math.sin(R.time * 3)).toFixed(3) + ")";
    ctx.lineWidth = 1.6;
    for (const b of BED_CELLS) {
      if (plantAtCell({ x: b[0], y: b[1] })) continue;
      const c = cellCenter({ x: b[0], y: b[1] });
      diamondPath(ctx, c.x, c.y, TILE_W / 2, TILE_H / 2);
      ctx.stroke();
    }
  }
  if (R.hoverCell && inGrid(R.hoverCell) && (R.mode === "garden" || R.mode === "build")) {
    const c = cellCenter(R.hoverCell);
    let ok = true;
    if (R.mode === "build" && R.buildType) ok = placementValid(R.buildType, R.hoverCell, R.previewRot, R.movingDecoUid || 0);
    diamondPath(ctx, c.x, c.y, TILE_W / 2, TILE_H / 2);
    ctx.fillStyle = ok ? "rgba(242,223,162,.28)" : "rgba(220,120,110,.3)";
    ctx.fill();
    ctx.strokeStyle = ok ? "#f2dfa2" : "#e08a80";
    ctx.lineWidth = 1.4; ctx.stroke();
  }
  const entries = [];
  const add = (depth, fn) => entries.push({ depth: depth, fn: fn });
  const trees = treesFor(state.area);
  trees.forEach((t, i) => {
    const p = cellCenter({ x: t[0], y: t[1] });
    if (visibleWorld(p, 110)) add(t[0] + t[1], () => drawTreeAt(p, i));
  });
  if (state.area === "haven") {
    BUSHES.forEach((b, i) => {
      const p = cellCenter({ x: b[0], y: b[1] });
      if (visibleWorld(p, 80)) add(b[0] + b[1] + 0.2, () => drawBushAt(p, i));
    });
    add(HOUSE_CELLS[3][0] + HOUSE_CELLS[3][1] - 0.5, () => drawHouseShape());
    const pp = cellCenter(PORTAL_HAVEN);
    add(PORTAL_HAVEN.x + PORTAL_HAVEN.y + 0.3, () => drawPortalAt(pp, state.unlockedGrove, false));
    const fp = cellCenter(FARM_PORTAL);
    add(FARM_PORTAL.x + FARM_PORTAL.y + 0.3, () => drawPortalAt(fp, state.unlockedFarm, false));
  } else if (state.area === "grove") {
    const ep = cellCenter(GROTTO_ENTRANCE);
    add(GROTTO_ENTRANCE.x + GROTTO_ENTRANCE.y + 0.3, () => drawPortalAt(ep, true, true));
    const lp = cellCenter(LAGOON_PORTAL);
    add(LAGOON_PORTAL.x + LAGOON_PORTAL.y + 0.3, () => drawPortalAt(lp, state.unlockedZone3, false));
  } else if (state.area === "farm") {
    const rp2 = cellCenter(FARM_RETURN);
    add(FARM_RETURN.x + FARM_RETURN.y + 0.3, () => drawPortalAt(rp2, true, true));
    for (const a of (state.farmAnimals || [])) {
      const p = cellCenter(a);
      if (visibleWorld(p, 80)) add(a.x + a.y + 0.6, () => drawFarmAnimal2D(p, a));
    }
  } else {
    const rp = cellCenter(LAGOON_SPAWN);
    add(LAGOON_SPAWN.x + LAGOON_SPAWN.y + 0.3, () => drawPortalAt(rp, true, true));
  }
  for (const f of wildFlowersNow(state.area)) {
    const p = cellCenter(f);
    if (visibleWorld(p, 60)) add(f.x + f.y + 0.25, () => drawWildFlower(f));
  }
  for (const p of state.plants) {
    if ((p.area || "haven") !== state.area) continue;
    const c = cellCenter(p);
    if (visibleWorld(c, 60)) add(p.x + p.y + 0.3, () => drawPlant(p));
  }
  treeNodesNow(state.area).forEach((t, i) => {
    const p = cellCenter(t);
    if (visibleWorld(p, 110)) add(t.x + t.y + 0.05, () => drawTreeAt(p, i + 3));
  });
  rockNodesNow(state.area).forEach((r) => {
    const p = cellCenter(r);
    if (visibleWorld(p, 80)) add(r.x + r.y + 0.2, () => drawRockNode2D(p, r.type));
  });
  fireflySpawnsNow(state.area).forEach((f) => {
    const p = cellCenter(f);
    if (visibleWorld(p, 70)) add(f.x + f.y + 0.28, () => {
      const bob = state.reducedMotion ? 0 : Math.sin(R.time * 3 + f.x) * 2;
      ctx.fillStyle = "rgba(242,223,162,.95)";
      ctx.beginPath(); ctx.arc(p.x, p.y - 10 + bob, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(242,223,162,.3)";
      ctx.beginPath(); ctx.arc(p.x, p.y - 10 + bob, 7, 0, Math.PI * 2); ctx.fill();
    });
  });
  (state.blocks || []).filter((b) => b.area === state.area).forEach((b) => {
    const p = cellCenter(b);
    if (visibleWorld(p, 90)) add(b.x + b.y + 0.32 + b.z * 0.01, () => drawBlock2D(p, b.type, b.z));
  });
  for (const t of state.tilledSoil) {
    if ((t.area || "haven") !== state.area) continue;
    const p = cellCenter(t);
    if (visibleWorld(p, 60)) add(t.x + t.y + 0.1, () => {
      const col = t.wet ? "#5a4a3a" : "#7a5a3a";
      ctx.fillStyle = col;
      diamondPath(ctx, p.x, p.y, TILE_W / 2 - 2, TILE_H / 2 - 2);
      ctx.fill();
      if (t.wet) {
        ctx.fillStyle = "rgba(100,180,220,0.35)";
        ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
      }
    });
  }
  for (const d of state.decorations) {
    if (d.area !== state.area) continue;
    const anchor = decoAnchor(d);
    if (!visibleWorld(anchor, 110)) continue;
    const depth = d.x + d.y + 0.35;
    add(depth, () => {
      if (d.uid === R.selectedDecoUid || d.uid === R.movingDecoUid) {
        for (const cell of decoCellsFor(d.type, d, d.rot)) {
          const c = cellCenter(cell);
          diamondPath(ctx, c.x, c.y, TILE_W / 2, TILE_H / 2);
          ctx.fillStyle = "rgba(242,223,162,.3)"; ctx.fill();
          ctx.strokeStyle = "#f2dfa2"; ctx.lineWidth = 1.5; ctx.stroke();
        }
      }
      drawDecoAt(anchor, d.type, d.rot, 1);
    });
  }
  if (R.buildType && R.previewCell && inGrid(R.previewCell)) {
    const ghost = { type: R.buildType, x: R.previewCell.x, y: R.previewCell.y, rot: R.previewRot };
    const anchor = decoAnchor(ghost);
    const valid = placementValid(R.buildType, R.previewCell, R.previewRot, R.movingDecoUid || 0);
    add(R.previewCell.x + R.previewCell.y + 0.9, () => drawDecoAt(anchor, R.buildType, R.previewRot, valid ? 0.62 : 0.3));
  }
  const pf = cellFloatFromWorld(R.pos);
  if (R.beacon && R.beacon.area === state.area && Date.now() < R.beacon.until) {
    const bc = cellCenter(R.beacon);
    const pulse = state.reducedMotion ? 0.7 : (0.55 + 0.35 * Math.sin(R.time * 4));
    add(R.beacon.x + R.beacon.y + 1.2, () => {
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = "#f2dfa2"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(bc.x, bc.y + 2, 17, 8, 0, 0, Math.PI * 2); ctx.stroke();
      shapeRect(ctx, bc.x - 2, bc.y - 26 - (state.reducedMotion ? 0 : Math.sin(R.time * 3) * 3), 4, 16, "#f2dfa2");
      ctx.globalAlpha = 1;
    });
  } else if (R.beacon && Date.now() >= R.beacon.until) R.beacon = null;
  add(pf.x + pf.y + 0.45, () => drawPlayerAt(R.pos));
  for (const petId of activePetIds()) {
    const def = petDef(petId);
    const pp2 = R.petPosById[petId];
    if (!pp2) continue;
    const f2 = cellFloatFromWorld(pp2);
    if (visibleWorld(pp2, 70)) add(f2.x + f2.y + 0.4, () => drawPetAt(pp2, def, R.moving));
  }
  entries.sort((a, b) => a.depth - b.depth);
  for (const e of entries) e.fn();
  drawButterfliesAndFireflies();
  ctx.restore();
}
function drawButterfliesAndFireflies() {
  const d = daylight();
  if (!state.reducedMotion && d > 0.4 && state.season !== "inverno" && effectiveWeather() !== "pioggia" && effectiveWeather() !== "temporale" && effectiveWeather() !== "neve" && effectiveWeather() !== "nebbia") {
    const origins = state.area === "grove" ? [[8, 9], [15, 12]] : [[8, 11], [14, 8], [19, 15], [5, 16]];
    origins.forEach((o, i) => {
      const base = cellCenter({ x: o[0], y: o[1] });
      const phase = R.time * 1.7 + i * 1.2;
      const px = base.x + Math.sin(phase) * 13, py = base.y - 14 + Math.cos(phase * 0.7) * 7;
      if (!visibleWorld({ x: px, y: py }, 60)) return;
      const wing = 2 + Math.abs(Math.sin(phase * 3)) * 2.5;
      shapeRect(ctx, px - wing - 1, py - 2, wing, 4, "#f2b9c3");
      shapeRect(ctx, px + 1, py - 2, wing, 4, "#f1d4a5");
      shapeRect(ctx, px - 1, py - 2, 2, 4, "#624d57");
    });
  }
  if (d < 0.38) {
    const count = state.area === "grove" ? 14 : 6;
    for (let i = 0; i < count; i++) {
      const cell = treesFor(state.area)[i % treesFor(state.area).length];
      const base = cellCenter({ x: cell[0], y: cell[1] });
      const wander = state.reducedMotion ? 0 : R.time * 0.6;
      const px = base.x + Math.sin(wander + i * 2.1) * 20;
      const py = base.y - 24 + Math.cos(wander * 0.8 + i) * 9;
      const blink = state.reducedMotion ? 0.7 : (0.35 + 0.65 * Math.abs(Math.sin(R.time * 1.4 + i * 1.7)));
      ctx.fillStyle = "rgba(240,230,160," + (blink * 0.85).toFixed(3) + ")";
      ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
    }
  }
}
function interiorLayout() {
  const u = clamp(Math.min(viewW, viewH) / 640, 0.55, 1.1);
  const mx = 24, my = 24;
  const rw = viewW - mx * 2, rh = viewH - my * 2;
  return {
    u: u, ox: mx, oy: my, rw: rw, rh: rh,
    bed: { x: mx + rw * 0.19, y: my + rh * 0.48 },
    shelf: { x: mx + rw * 0.82, y: my + rh * 0.4 },
    rug: { x: mx + rw * 0.52, y: my + rh * 0.68 },
    avatar: { x: mx + rw * 0.52, y: my + rh * 0.58 },
    window: { x: mx + rw * 0.4, y: my + rh * 0.16, w: 84 * u, h: 64 * u }
  };
}
function drawInterior() {
  const L = interiorLayout();
  const u = L.u;
  ctx.fillStyle = "#4f3d45";
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.fillStyle = "#c5a77f";
  ctx.fillRect(L.ox, L.oy, L.rw, L.rh);
  ctx.fillStyle = "#9b7d66";
  ctx.fillRect(L.ox, L.oy, L.rw, 34 * u);
  ctx.fillStyle = "#80634f";
  ctx.fillRect(L.ox, L.oy + L.rh - 38 * u, L.rw, 38 * u);
  const floorY = L.oy + L.rh * 0.69;
  ctx.strokeStyle = "#7d604c"; ctx.lineWidth = 3 * u;
  ctx.beginPath(); ctx.moveTo(L.ox, floorY); ctx.lineTo(L.ox + L.rw, floorY); ctx.stroke();
  ctx.strokeStyle = "#b19070"; ctx.lineWidth = 2 * u;
  ctx.beginPath();
  for (let x = L.ox; x < L.ox + L.rw; x += 54 * u) { ctx.moveTo(x, floorY); ctx.lineTo(x + 24 * u, L.oy + L.rh); }
  ctx.stroke();
  const win = L.window;
  const skyC = mixHex("#22354c", "#8fb8d8", daylight());
  shapeRect(ctx, win.x, win.y, win.w, win.h, skyC);
  ctx.fillStyle = daylight() > 0.45 ? "#f6e3b0" : "#d9ddc1";
  ctx.beginPath(); ctx.arc(win.x + win.w * 0.68, win.y + win.h * 0.32, 9 * u, 0, Math.PI * 2); ctx.fill();
  shapeRect(ctx, win.x - 4 * u, win.y - 4 * u, win.w + 8 * u, 5 * u, "#6e5138");
  shapeRect(ctx, win.x + win.w / 2 - 2 * u, win.y, 4 * u, win.h, "#6e5138");
  shapeRect(ctx, win.x, win.y + win.h / 2 - 2 * u, win.w, 4 * u, "#6e5138");
  shapeEllipse(ctx, L.rug.x, L.rug.y, 74 * u, 28 * u, "#8f6b83");
  shapeEllipse(ctx, L.rug.x, L.rug.y, 58 * u, 20 * u, "#b48ca1");
  shapeRect(ctx, L.rug.x - 34 * u, L.rug.y - 3 * u, 68 * u, 6 * u, "#d1b0bd");
  const b = L.bed;
  shapeRect(ctx, b.x - 58 * u, b.y - 20 * u, 116 * u, 52 * u, "#715849");
  shapeRect(ctx, b.x - 52 * u, b.y - 14 * u, 104 * u, 38 * u, "#91a88e");
  shapeRect(ctx, b.x - 48 * u, b.y - 10 * u, 38 * u, 22 * u, "#e0d6bd");
  shapeRect(ctx, b.x - 58 * u, b.y + 32 * u, 116 * u, 8 * u, "#5e463b");
  const s = L.shelf;
  shapeRect(ctx, s.x - 42 * u, s.y - 54 * u, 84 * u, 92 * u, "#70533f");
  shapeRect(ctx, s.x - 34 * u, s.y - 46 * u, 68 * u, 76 * u, "#a67b58");
  const bookCols = ["#9eb986", "#d7aa87", "#8e9db7"];
  for (let row = 0; row < 3; row++) {
    const by2 = s.y - 34 * u + row * 24 * u;
    shapeRect(ctx, s.x - 34 * u, by2 + 18 * u, 68 * u, 5 * u, "#5f4436");
    shapeRect(ctx, s.x - 26 * u, by2, 9 * u, 18 * u, bookCols[row % 3]);
    shapeRect(ctx, s.x - 10 * u, by2, 12 * u, 15 * u, bookCols[(row + 1) % 3]);
    shapeRect(ctx, s.x + 10 * u, by2 - 2 * u, 8 * u, 20 * u, bookCols[(row + 2) % 3]);
  }
  const lampGlow = clamp(0.62 - daylight(), 0, 0.5);
  if (lampGlow > 0.02) {
    ctx.fillStyle = "rgba(241,213,143," + (lampGlow * 0.55).toFixed(3) + ")";
    ctx.beginPath(); ctx.arc(b.x + 74 * u, b.y - 16 * u, 30 * u, 0, Math.PI * 2); ctx.fill();
  }
  shapeRect(ctx, b.x + 66 * u, b.y - 6 * u, 4 * u, 30 * u, "#6e5138");
  shapeRect(ctx, b.x + 58 * u, b.y - 22 * u, 20 * u, 16 * u, "#f2cd7e");
  const a = L.avatar;
  if (state.cosmetics.form !== "human") {
    ctx.save();
    ctx.translate(a.x, a.y + 20 * u);
    ctx.scale(2.1 * u, 2.1 * u);
    drawAnimalAvatar({ x: 0, y: 0 }, state.cosmetics.form);
    ctx.restore();
  } else {
    shapeEllipse(ctx, a.x, a.y + 34 * u, 18 * u, 7 * u, "rgba(32,20,16,.28)");
    const hs = humanSprite2D(0), k2 = 2.6 * u;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(hs, Math.round(a.x - hs.width * k2 / 2), Math.round(a.y + 36 * u - hs.height * k2), hs.width * k2, hs.height * k2);
  }
  const petSpots = [{ x: a.x - 52 * u, y: a.y + 26 * u }, { x: a.x + 54 * u, y: a.y + 30 * u }];
  activePetIds().forEach((petId, i) => {
    const def = petDef(petId);
    ctx.save();
    ctx.translate(petSpots[Math.min(i, 1)].x, petSpots[Math.min(i, 1)].y);
    ctx.scale(1.7 * u, 1.7 * u);
    drawPetAt({ x: 0, y: 0 }, def, false);
    ctx.restore();
  });
}
function interiorHitAt(sx, sy) {
  const L = interiorLayout();
  const u = L.u;
  const inRect = (cx, cy, hw, hh) => Math.abs(sx - cx) <= hw && Math.abs(sy - cy) <= hh;
  if (inRect(L.bed.x, L.bed.y, 62 * u, 36 * u)) return "bed";
  if (inRect(L.shelf.x, L.shelf.y, 48 * u, 58 * u)) return "shelf";
  if (inRect(L.avatar.x, L.avatar.y, 26 * u, 36 * u)) return "avatar";
  if (Math.hypot((sx - L.rug.x) / (80 * u), (sy - L.rug.y) / (34 * u)) <= 1) return "rug";
  return "";
}
function drawLabelPill(sx, sy, text) {
  ctx.font = "800 11px Trebuchet MS, sans-serif";
  const tw = ctx.measureText(text).width;
  const w = tw + 20, h = 22;
  ctx.fillStyle = "rgba(17,41,34,.92)";
  ctx.strokeStyle = "rgba(211,224,176,.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(sx - w / 2, sy - h, w, h, 8); else ctx.rect(sx - w / 2, sy - h, w, h);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#f4eed6";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, sx, sy - h / 2 + 1);
  ctx.textBaseline = "alphabetic";
}
function drawAnnotations() {
  if (state.inHouse || state.area !== "haven") return;
  const houseCellPos = cellCenter(HOUSE_CENTER);
  if (manhattan(state.playerCell, HOUSE_CENTER) <= 4) {
    const s = worldToScreen({ x: houseCellPos.x, y: houseCellPos.y - 118 });
    if (s.x > -80 && s.x < viewW + 80 && s.y > 30 && s.y < viewH - 110) drawLabelPill(s.x, s.y, "⌂ Casa — entra nella stanza");
  }
  if (adjacent(state.playerCell, PORTAL_HAVEN) || manhattan(state.playerCell, PORTAL_HAVEN) <= 2) {
    const s = worldToScreen(cellCenter(PORTAL_HAVEN));
    if (s.x > -80 && s.x < viewW + 80 && s.y > 30) {
      drawLabelPill(s.x, s.y - 34, state.unlockedGrove ? "❦ Boschetto — tocca il portale" : "❦ Boschetto: " + groveRequirementText());
    }
  }
}
function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (state.inHouse) { drawInterior(); drawParticles(); return; }
  drawSky();
  drawWorld();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawParticles();
  drawWeatherFx();
  drawAnnotations();
}

const AudioEngine = {
  ctx: null, musicGain: null, musicFilter: null, sfxGain: null, noiseBuffer: null,
  pitchFactor: 1, chordIndex: 0, nextChordAt: 0, schedulerId: 0
};
function audioPitchFactor() {
  let f = 1;
  if (state.season === "estate") f = 1.12;
  else if (state.season === "autunno") f = 0.92;
  else if (state.season === "inverno") f = 0.84;
  if (effectiveWeather() === "pioggia" || effectiveWeather() === "temporale") f *= 0.94;
  else if (effectiveWeather() === "nebbia") f *= 0.88;
  return f;
}
function ensureAudio() {
  if (AudioEngine.ctx) {
    if (AudioEngine.ctx.state === "suspended") AudioEngine.ctx.resume().catch(() => {});
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    const ac = new AC();
    AudioEngine.ctx = ac;
    AudioEngine.musicFilter = ac.createBiquadFilter();
    AudioEngine.musicFilter.type = "lowpass";
    AudioEngine.musicFilter.frequency.value = 900;
    AudioEngine.musicGain = ac.createGain();
    AudioEngine.musicGain.gain.value = 0;
    AudioEngine.musicFilter.connect(AudioEngine.musicGain);
    AudioEngine.musicGain.connect(ac.destination);
    AudioEngine.sfxGain = ac.createGain();
    AudioEngine.sfxGain.gain.value = state.effects / 100 * 0.9;
    AudioEngine.sfxGain.connect(ac.destination);
    const len = Math.floor(ac.sampleRate * 1.2);
    AudioEngine.noiseBuffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = AudioEngine.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    applyAudioAtmosphere();
    AudioEngine.nextChordAt = ac.currentTime + 0.15;
    if (!AudioEngine.schedulerId) {
      AudioEngine.schedulerId = window.setInterval(audioSchedulerTick, 350);
    }
  } catch (e) { AudioEngine.ctx = null; }
}
function applyAudioAtmosphere() {
  AudioEngine.pitchFactor = audioPitchFactor();
  const ac = AudioEngine.ctx;
  if (!ac || !AudioEngine.musicGain) return;
  const target = state.music / 100 * 0.16;
  AudioEngine.musicGain.gain.setTargetAtTime(target, ac.currentTime, 0.35);
  if (AudioEngine.sfxGain) AudioEngine.sfxGain.gain.setTargetAtTime(state.effects / 100 * 0.9, ac.currentTime, 0.1);
}
function scheduleChord(atTime) {
  const ac = AudioEngine.ctx;
  if (!ac) return;
  const roots = [196, 174.61, 146.83, 164.81];
  const root = roots[AudioEngine.chordIndex % roots.length] * AudioEngine.pitchFactor;
  AudioEngine.chordIndex++;
  const ratios = [1, 1.25, 1.5, 2];
  const dur = 4.6;
  for (const ratio of ratios) {
    const osc = ac.createOscillator();
    osc.type = "sine";
    osc.frequency.value = root * ratio;
    osc.detune.value = (Math.random() - 0.5) * 7;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, atTime);
    g.gain.exponentialRampToValueAtTime(0.11, atTime + 1.4);
    g.gain.exponentialRampToValueAtTime(0.0001, atTime + dur);
    osc.connect(g); g.connect(AudioEngine.musicFilter);
    osc.start(atTime); osc.stop(atTime + dur + 0.1);
  }
}
function audioSchedulerTick() {
  const ac = AudioEngine.ctx;
  if (!ac || document.hidden) return;
  const now = ac.currentTime;
  if (now >= AudioEngine.nextChordAt - 0.2) {
    scheduleChord(Math.max(now, AudioEngine.nextChordAt));
    AudioEngine.nextChordAt = Math.max(now, AudioEngine.nextChordAt) + 4.2;
  }
  if (state.music > 0 && daylight() > 0.5 && state.season !== "inverno" &&
      (effectiveWeather() === "sole" || effectiveWeather() === "arcobaleno") && Math.random() < 0.05) {
    birdChirp();
  }
}
function toneFreq(freq, dur, opts) {
  const ac = AudioEngine.ctx;
  if (!ac || !AudioEngine.sfxGain) return;
  const o = opts || {};
  const start = ac.currentTime + (o.delay || 0);
  const osc = ac.createOscillator();
  osc.type = o.type || "sine";
  osc.frequency.setValueAtTime(freq, start);
  if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slideTo), start + dur);
  const g = ac.createGain();
  const vol = o.vol == null ? 0.15 : o.vol;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), start + Math.min(0.03, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g); g.connect(AudioEngine.sfxGain);
  osc.start(start); osc.stop(start + dur + 0.05);
}
function noiseBurst(dur, fromFreq, toFreq, vol, delay) {
  const ac = AudioEngine.ctx;
  if (!ac || !AudioEngine.sfxGain || !AudioEngine.noiseBuffer) return;
  const start = ac.currentTime + (delay || 0);
  const src = ac.createBufferSource();
  src.buffer = AudioEngine.noiseBuffer;
  src.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(fromFreq, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, toFreq), start + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.06);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(filter); filter.connect(g); g.connect(AudioEngine.sfxGain);
  src.start(start); src.stop(start + dur + 0.05);
}
function birdChirp() {
  const base = 2200 + Math.random() * 600;
  toneFreq(base, 0.09, { vol: 0.035, slideTo: base * 1.35 });
  toneFreq(base * 1.2, 0.08, { vol: 0.03, delay: 0.13, slideTo: base * 0.95 });
  toneFreq(base * 1.05, 0.1, { vol: 0.028, delay: 0.26, slideTo: base * 1.4 });
}
function playSfx(name) {
  if (!AudioEngine.ctx || state.effects <= 0) return;
  if (document.hidden) return;
  switch (name) {
    case "click": toneFreq(660, 0.07, { type: "triangle", vol: 0.1 }); break;
    case "step": toneFreq(150 + Math.random() * 50, 0.045, { vol: 0.035 }); break;
    case "plant":
      toneFreq(420, 0.16, { vol: 0.16, slideTo: 640 });
      toneFreq(840, 0.12, { vol: 0.09, delay: 0.08 });
      break;
    case "water":
      toneFreq(920, 0.13, { vol: 0.1, slideTo: 700 });
      toneFreq(760, 0.13, { vol: 0.1, delay: 0.1, slideTo: 560 });
      toneFreq(620, 0.16, { vol: 0.09, delay: 0.2, slideTo: 430 });
      break;
    case "harvest":
    case "flower":
      toneFreq(523.25, 0.16, { vol: 0.13 });
      toneFreq(659.25, 0.16, { vol: 0.13, delay: 0.08 });
      toneFreq(783.99, 0.22, { vol: 0.13, delay: 0.16 });
      if (name === "flower") toneFreq(1046.5, 0.3, { vol: 0.07, delay: 0.24 });
      break;
    case "pet":
      toneFreq(880, 0.11, { vol: 0.14, slideTo: 1240 });
      toneFreq(1180, 0.14, { vol: 0.1, delay: 0.1, slideTo: 990 });
      break;
    case "place":
      toneFreq(330, 0.1, { type: "triangle", vol: 0.16 });
      toneFreq(495, 0.14, { type: "triangle", vol: 0.13, delay: 0.06 });
      break;
    case "error": toneFreq(215, 0.14, { type: "triangle", vol: 0.08 }); break;
    case "save":
      toneFreq(783.99, 0.09, { vol: 0.09 });
      toneFreq(1046.5, 0.14, { vol: 0.09, delay: 0.08 });
      break;
    case "travel": toneFreq(392, 0.32, { vol: 0.1, slideTo: 587.33 }); break;
    case "unlock":
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => toneFreq(f, 0.34, { vol: 0.13, delay: i * 0.11 }));
      toneFreq(261.63, 1.1, { vol: 0.06, delay: 0.05 });
      break;
    case "thunder": noiseBurst(1.7, 420, 70, 0.4, 0.3); break;
  }
}
function maybeUpdateStorm(dt) {
  if (effectiveWeather() !== "temporale" || !R.started) return;
  R.flash = Math.max(0, R.flash - dt * 3.2);
  R.flashTimer -= dt;
  if (R.flashTimer <= 0) {
    R.flashTimer = 3.5 + Math.random() * 6;
    R.flash = 1;
    window.setTimeout(() => playSfx("thunder"), 320);
  }
}

const toastQueue = [];
let toastBusy = false;
let toastTimer = 0;
function showToast(message, duration) {
  toastQueue.push({ msg: String(message), dur: duration || 2600 });
  if (toastQueue.length > 4) toastQueue.splice(0, toastQueue.length - 4);
  processToast();
}
function processToast() {
  if (toastBusy) return;
  const item = toastQueue.shift();
  if (!item) return;
  toastBusy = true;
  const el = $("lh2-toast");
  if (!el) return;
  el.textContent = item.msg;
  el.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el.classList.remove("show");
    window.setTimeout(() => { toastBusy = false; processToast(); }, 180);
  }, item.dur);
}
function setHint(html) {
  const el = $("lh2-contextHint");
  if (el) el.innerHTML = html;
}
function defaultHint() {
  if (state.inHouse) return "Tocca <b>letto</b>, <b>libreria</b> o <b>tappeto</b> · Esci dal pannello Casa";
  if (state.area === "grove") return "Tocca il prato per camminare · portale verde per tornare";
  return "Tocca il prato per camminare · tocca Mochi o Clover per giocare";
}
function capitalize(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function updateHud() {
  const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
  set("petalCount", state.petals);
  set("seedCount", state.seeds);
  set("flowerCount", state.discovered.length + "/3");
  set("areaLabel", state.inHouse ? "La tua stanza" : (state.area === "lagoon" ? "Laguna" : (state.area === "grove" ? "Boschetto" : "Rifugio")));
  if ($("lh2-gameCanvas")) $("lh2-gameCanvas").setAttribute("aria-label", "Giardino Little Haven in " + (state.inHouse ? "casa" : (state.area === "lagoon" ? "Laguna" : (state.area === "grove" ? "Boschetto" : "Rifugio"))) + ". " + state.petals + " petali, " + state.plants.length + " piante, " + state.decorations.length + " decorazioni.");
  const wLabel = WEATHER_LABELS[effectiveWeather()] + (state.weatherAuto ? " · auto" : "");
  set("clockLabel", periodName() + " · " + capitalize(state.season) + " · " + wLabel);
  refreshAbilityBtn();
  renderHotbar2D();
}
function updateObjective() {
  const el = $("lh2-objectiveBar");
  if (el) el.innerHTML = objectiveText();
}
function togglePanel(panel, button, open) {
  if (!panel) return;
  panel.classList.toggle("open", open);
  panel.setAttribute("aria-hidden", String(!open));
  if (button) button.setAttribute("aria-expanded", String(open));
}
function closeSettings() {
  togglePanel($("lh2-settingsPanel"), $("lh2-settingsBtn"), false);
}
function setMode(mode) {
  const prev = R.mode;
  R.mode = mode;
  document.querySelectorAll(".action-button").forEach((b) => {
    b.classList.toggle("active", b.dataset.action === mode);
  });
  const panel = $("lh2-actionPanel");
  if (!mode) {
    togglePanel(panel, null, false);
    if (prev === "build") cancelBuildSelectionOnly();
    renderBuildPicker2D();
    setHint(defaultHint());
    return;
  }
  closeSettings();
  togglePanel(panel, null, true);
  renderPanelContent();
  renderBuildPicker2D();
}
function cancelBuildSelectionOnly() {
  R.buildType = null; R.previewCell = null; R.previewRot = 0;
  R.blockType = null; R.saplingPlacing = false; R.removePlacing = false;
  R.movingDecoUid = 0; R.selectedDecoUid = 0;
}
function panelHead(eyebrow, title) {
  $("lh2-actionEyebrow").textContent = eyebrow;
  $("lh2-actionTitle").textContent = title;
}
function findPlacementNearPlayer(type, rot) {
  const c = state.playerCell;
  for (let r = 0; r <= 7; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const cell = { x: c.x + dx, y: c.y + dy };
        if (placementValid(type, cell, rot, 0)) return cell;
      }
    }
  }
  return { x: c.x, y: c.y };
}
const SELL_PRICES = { wheat: 2, carrot: 3, pumpkin: 4, flour: 3, egg: 2, milk: 3, bread: 6, cake: 12, cheese: 9, stew: 10, fish: 6, wood: 1, stone: 1, petals: 0 };
function sellPriceFor2D(k) {
  let p = SELL_PRICES[k] || 0;
  if (!p) return 0;
  if (state.season === "estate" && ["wheat", "carrot"].includes(k)) p = Math.round(p * 1.2);
  if (state.season === "autunno" && k === "pumpkin") p = Math.round(p * 1.5);
  if (state.season === "inverno" && ["wheat", "flour", "bread"].includes(k)) p = Math.round(p * 1.3);
  if (state.season === "primavera" && k === "egg") p = Math.round(p * 1.3);
  return p;
}
function sellItem2D(k) {
  return sellItems2D(k, 1);
}
function sellItems2D(k, amount) {
  if ((state.resources[k] || 0) <= 0) { showToast("Non hai " + resourceLabel2(k) + " da vendere."); playSfx("error"); return false; }
  amount = Math.max(1, Math.min(amount || 1, state.resources[k] || 0));
  const price = sellPriceFor2D(k);
  if (!price) { showToast("Non si vende: " + resourceLabel2(k) + "."); playSfx("error"); return false; }
  const total = price * amount;
  state.resources[k] -= amount;
  state.petals += total;
  state.stats.soldItems = (state.stats.soldItems || 0) + amount;
  showToast("Venduti " + amount + " " + resourceLabel2(k) + ": +" + total + " petali ❀");
  playSfx("collect");
  markDirty(); saveGame(false); updateHud(); advanceQuests(false);
  return true;
}
function buySeed2D(id) {
  const cost = id === "common" ? 3 : 8;
  if (state.petals < cost) { showToast("Servono " + cost + " petali ❀ per questo seme (ne hai " + state.petals + ")."); playSfx("error"); return false; }
  state.petals -= cost;
  state.seeds++;
  if (id !== "common" && !state.discovered.includes(id)) state.discovered.push(id);
  showToast("Comprato: seme di " + (FLOWER_NAMES[id] || id) + " 🌱");
  playSfx("collect");
  markDirty(); saveGame(false); updateHud();
  return true;
}
function buySapling2D() {
  if (state.petals < 10) { showToast("Un alberello costa 10 petali ❀ (ne hai " + state.petals + ")."); playSfx("error"); return false; }
  state.petals -= 10;
  state.resources.sapling = (state.resources.sapling || 0) + 1;
  showToast("Comprato 1 alberello 🌱 · ne hai ×" + state.resources.sapling);
  playSfx("collect");
  markDirty(); saveGame(false); updateHud();
  return true;
}
function renderPanelContent() {
  const mode = R.mode;
  const box = $("lh2-actionContent");
  if (!box || !mode) return;
  if (mode === "garden") {
    panelHead("Giardinaggio", "Piantare");
    const seedBtns = SEED_TYPES.map((t) => {
      const locked = t.id !== "common" && !CROP_TYPES.includes(t.id) && !state.discovered.includes(t.id);
      return '<button class="choice-button' + (R.plantType === t.id ? " active" : "") + '" type="button" data-seed="' + t.id + '"' + (locked ? " disabled" : "") + '>' +
        '<span class="dot" style="background:' + FLOWER_COLORS[t.id] + '"></span>' + t.label +
        "<small>" + (locked ? "Scopri prima questo fiore" : t.desc) + "</small></button>";
    }).join("");
    box.innerHTML =
      '<p class="action-copy">Scegli un\'aiuola libera: il fiore cresce da solo in circa <b>2 minuti</b>, anche quando non giochi. Tocca una pianta per <b>annaffiarla</b> (cresce prima) o raccoglierla da fiorita: rifiorirà, e riceverai un petalo e un seme. Semi disponibili: <b>' + state.seeds + "</b>.</p>" +
      '<div class="section-label">Tipo di seme</div><div class="action-grid">' + seedBtns + "</div>";
    box.querySelectorAll("[data-seed]").forEach((b) => b.addEventListener("click", () => {
      R.plantType = b.dataset.seed;
      playSfx("click");
      renderPanelContent();
    }));
    setHint("Tocca un'<b>aiuola</b> libera per piantare <b>" + FLOWER_NAMES[R.plantType] + "</b>");
  } else if (mode === "build") {
    panelHead("Decorazione", "Arreda");
    if (R.movingDecoUid) {
      const deco = state.decorations.find((d) => d.uid === R.movingDecoUid);
      box.innerHTML =
        '<p class="action-copy">Stai spostando <b>' + (deco ? DECO_DEFS[deco.type].label : "" ) + "</b>. Tocca la nuova posizione sul prato.</p>" +
        '<button class="wide-button ghost" type="button" id="lh2-cancelMoveBtn">Annulla spostamento</button>';
      const cb = $("lh2-cancelMoveBtn");
      if (cb) cb.addEventListener("click", () => { R.movingDecoUid = 0; R.selectedDecoUid = deco ? deco.uid : 0; playSfx("click"); renderPanelContent(); setHint(defaultHint()); });
      setHint("Tocca la <b>nuova posizione</b> per la decorazione");
    } else if (R.selectedDecoUid) {
      const deco = state.decorations.find((d) => d.uid === R.selectedDecoUid);
      if (!deco) { R.selectedDecoUid = 0; renderPanelContent(); return; }
      box.innerHTML =
        '<p class="action-copy"><b>' + DECO_DEFS[deco.type].label + "</b> — " + DECO_DEFS[deco.type].desc + ".</p>" +
        '<div class="action-grid"><button class="choice-button" type="button" id="lh2-moveDecoBtn">Sposta<small>Tocca poi il nuovo punto</small></button>' +
        '<button class="choice-button" type="button" id="lh2-retrieveDecoBtn">Recupera<small>Rimuovi dal giardino</small></button></div>' +
        '<button class="wide-button ghost" type="button" id="lh2-decoCloseBtn">Chiudi</button>';
      $("lh2-moveDecoBtn").addEventListener("click", () => { R.movingDecoUid = deco.uid; R.selectedDecoUid = 0; playSfx("click"); renderPanelContent(); });
      $("lh2-retrieveDecoBtn").addEventListener("click", () => retrieveDeco(deco.uid));
      $("lh2-decoCloseBtn").addEventListener("click", () => { R.selectedDecoUid = 0; playSfx("click"); renderPanelContent(); });
      setHint("Scegli <b>Sposta</b> o <b>Recupera</b> per questa decorazione");
    } else {
      ensureHotbar2D();
      const areaLbl = state.area === "farm" ? "Fattoria" : (state.area === "lagoon" ? "Laguna" : (state.area === "grove" ? "Boschetto" :
           "Rifugio"));
      let previewHtml = "";
      if (R.buildType) {
        const valid = R.previewCell ? placementValid(R.buildType, R.previewCell, R.previewRot, 0) : false;
        previewHtml =
          '<div class="section-label">Anteprima · ' + DECO_DEFS[R.buildType].label + " · rotazione " + (R.previewRot * 90) + "° · magazzino ×" + (state.decoStock[R.buildType] || 0) + "</div>" +
          '<p class="action-copy">' + (R.previewCell ? (valid ? "Posizione valida: premi <b>Conferma</b>." : "Posizione occupata: tocca un punto libero o ruota.") : "Tocca il prato per scegliere la posizione.") + "</p>" +
          '<div class="action-grid"><button class="choice-button" type="button" id="lh2-rotatePreviewBtn">Ruota ⟳<small>Ruota di 90° (tasto R)</small></button>' +
          '<button class="choice-button" type="button" id="lh2-confirmPreviewBtn">Conferma<small>Posiziona davvero</small></button></div>' +
          '<button class="wide-button ghost" type="button" id="lh2-cancelPreviewBtn">Annulla</button>';
      } else if (R.blockType) {
        previewHtml =
          '<div class="section-label">Blocco · ' + BLOCK_DEFS[R.blockType].label + " · magazzino ×" + (state.blockStock[R.blockType] || 0) + "</div>" +
          '<p class="action-copy">Tocca una casella libera per impilare il blocco 🧱. Tocca un altro oggetto nel picker a destra per cambiare, oppure <b>✕ Esci</b>.</p>' +
          '<button class="wide-button ghost" type="button" id="lh2-cancelPreviewBtn">Annulla</button>';
      }
      box.innerHTML =
        '<p class="action-copy">Gli oggetti si scelgono nella <b>finestra a destra</b> (posseduti in cima, poi l\'intero catalogo: scorri con la rotella o col dito). La <b>hotbar in basso</b> resta sempre visibile: tocca uno strumento per uscire dalla costruzione, 🎒 per craftare, 📖 per le quest. Area attuale: <b>' + areaLbl + "</b>.</p>" +
        previewHtml +
        '<button class="wide-button" type="button" id="lh2-exitBuildPanelBtn">✕ Esci dalla costruzione</button>';
      $("lh2-exitBuildPanelBtn").addEventListener("click", () => setMode(null));
      if (R.buildType) {
        $("lh2-rotatePreviewBtn").addEventListener("click", rotatePreview);
        $("lh2-confirmPreviewBtn").addEventListener("click", confirmPreview);
        $("lh2-cancelPreviewBtn").addEventListener("click", () => { R.buildType = null; R.previewCell = null; R.previewRot = 0; playSfx("click"); renderPanelContent(); renderBuildPicker2D(); setHint(defaultHint()); });
        setHint("Tocca il prato per spostare l'anteprima · <b>Conferma</b> nel pannello");
      } else if (R.blockType) {
        const cb2 = $("lh2-cancelPreviewBtn");
        if (cb2) cb2.addEventListener("click", () => { R.blockType = null; playSfx("click"); renderPanelContent(); renderBuildPicker2D(); setHint(defaultHint()); });
        setHint("Tocca una casella per impilare <b>" + BLOCK_DEFS[R.blockType].label + "</b> · <b>✕ Esci</b> a destra per finire");
      } else {
        setHint("Scegli un oggetto nel <b>picker a destra</b> · scorri per vedere tutto");
      }
      renderBuildPicker2D();
    }
  } else if (mode === "backpack") {
    panelHead("Zaino", "🎒 Zaino & crafting");
    ensureHotbar2D(); ensureQuestState();
    const resKeys = ["wood", "darkwood", "palewood", "stone", "copper", "iron", "gold", "crystal", "petals", "fireflies", "sapling", "fish", "wheat", "carrot", "pumpkin", "flour", "egg", "milk", "bread", "cake", "cheese", "stew"];
    const resIcons = { wood: "🪵", darkwood: "🌰", palewood: "🥥", stone: "🪨", copper: "🟤", iron: "⚙️", gold: "💰", crystal: "💎", petals: "🌸", fireflies: "✨", sapling: "🌱", fish: "🐟", wheat: "🌾", carrot: "🥕", pumpkin: "🎃", flour: "🍚", egg: "🥚", milk: "🥛", bread: "🍞", cake: "🍰", cheese: "🧀", stew: "🍲" };
    let html = '<div class="section-label">Materiali</div><div class="res-grid">' +
      resKeys.map((k) => '<div class="res-cell"><b>' + (state.resources[k] || 0) + "</b>" + resIcons[k] + " " + resourceLabel2(k) + "</div>").join("") + "</div>";
    html += '<div class="craft-row" style="margin-top:8px"><span class="tx"><b>🌱 Alberello ×' + (state.resources.sapling || 0) + "</b><small>Pianta un nuovo albero su terra libera (lo taglierai con l'ascia).</small></span>" +
      '<button class="small-button" type="button" data-plant-sapling="1"' + ((state.resources.sapling || 0) > 0 ? "" : " disabled") + ">Pianta</button></div>";
    html += '<div class="section-label">🍞 Cibo e cucina</div>';
    for (const fk of FOOD_TYPES) {
      html += '<div class="craft-row"><span class="tx"><b>' + resIcons[fk] + " " + resourceLabel2(fk) + " ×" + (state.resources[fk] || 0) + '</b><small>Cucinato al forno: mangialo per un momento goloso.</small></span>' +
        '<button class="small-button" type="button" data-eat="' + fk + '"' + ((state.resources[fk] || 0) > 0 ? "" : " disabled") + ">Mangia</button></div>";
    }
    {
      const hasOven = state.decorations.some((d) => d.type === "oven" && d.area === state.area);
      for (const r of COOK_RECIPES) {
        const canR = hasOven && Object.entries(r.cost).every(([res, q]) => (state.resources[res] || 0) >= q);
        html += '<div class="craft-row"><span class="tx"><b>' + resIcons[r.out] + " " + r.label + '</b><small>Da: ' + costText2D(r.cost) + (hasOven ? "" : " · 🔒 piazza un Forno qui") + '</small></span>' +
          '<button class="small-button" type="button" data-cook2d="' + r.id + '"' + (canR ? "" : " disabled") + ">Cuoci</button></div>";
      }
    }
    html += '<div class="section-label">Strumenti (Liv.2 richiede la sua quest nel 📖)</div>';
    for (const tool of ["axe", "shears", "pickaxe", "hoe"]) {
      const lvl = state.toolLevel[tool] || 1;
      const def = TOOL_UPG_DEFS[tool];
      const questDone = state.sideDone.includes(def.quest);
      const locked = lvl < 3 && !questDone;
      const mult = lvl === 1 ? 1 : 2;
      const cost = {};
      for (const [k, v] of Object.entries(def.cost)) cost[k] = v * mult;
      html += '<div class="craft-row"><span class="tx"><b>' + TOOL_DEFS2D[tool].icon + " " + TOOL_DEFS2D[tool].label + " · Liv." + lvl + "</b><small>" +
        (lvl >= 3 ? "Al massimo ✦" : (locked ? "🔒 Quest: " + (SIDE_QUESTS.find((s) => s.id === def.quest) || {}).title + " — " + (SIDE_QUESTS.find((s) => s.id === def.quest) || {}).desc : "Costo Liv." + (lvl + 1) + ": " + costText2D(cost))) +
        "</small></span>" + (lvl < 3 ? '<button class="small-button" type="button" data-upg="' + tool + '"' + (locked ? " disabled" : "") + ">Migliora</button>" : "") + "</div>";
    }
    html += '<div class="section-label">Decorazioni da creare e piazzare (magazzino)</div>';
    for (const id of Object.keys(DECO_DEFS)) {
      const d = DECO_DEFS[id];
      html += '<div class="craft-row"><span class="tx"><b>' + d.label + " ×" + (state.decoStock[id] || 0) + "</b><small>" + d.desc + " · Costo: " + costText2D(d.recipe) + "</small></span>" +
        '<button class="small-button" type="button" data-craft-deco="' + id + '">Crea</button>' +
        '<button class="small-button ghost" type="button" data-place-deco="' + id + '"' + ((state.decoStock[id] || 0) > 0 ? "" : " disabled") + ">Piazza</button></div>";
    }
    html += '<div class="section-label">Blocchi da costruzione</div>';
    for (const id of Object.keys(BLOCK_DEFS)) {
      const d = BLOCK_DEFS[id];
      html += '<div class="craft-row"><span class="tx"><b>' + d.icon + " " + d.label + " ×" + (state.blockStock[id] || 0) + "</b><small>" + costText2D(d.recipe) + " → ×" + (d.yield || 1) + "</small></span>" +
        '<button class="small-button" type="button" data-craft-block="' + id + '">Crea</button>' +
        '<button class="small-button ghost" type="button" data-place-block="' + id + '"' + ((state.blockStock[id] || 0) > 0 ? "" : " disabled") + ">Piazza</button></div>";
    }
    html += '<div class="section-label">🏪 Mercato — vendi e compra</div>';
    for (const k of Object.keys(SELL_PRICES)) {
      const price = sellPriceFor2D(k);
      if (!price) continue;
      const cnt = state.resources[k] || 0;
      html += '<div class="craft-row"><span class="tx"><b>' + (resIcons[k] || "") + " " + resourceLabel2(k) + " ×" + cnt + '</b><small>Prezzo unitario: ' + price + ' petali ❀ (stagione ' + state.season + ')</small></span>' +
        '<button class="small-button" type="button" data-sell2d="' + k + '"' + (cnt > 0 ? "" : " disabled") + ">1</button>" +
        '<button class="small-button" type="button" data-sellten2d="' + k + '"' + (cnt >= 10 ? "" : " disabled") + ">×10</button>" +
        '<button class="small-button" type="button" data-sellall2d="' + k + '"' + (cnt > 0 ? "" : " disabled") + ">Tutto</button></div>";
    }
    html += '<div class="craft-row"><span class="tx"><b>🌱 Seme comune ×' + state.seeds + '</b><small>Seme generico da seminare nelle aiuole; i fiori tipizzati si scoprano in natura.</small></span>' +
      '<button class="small-button" type="button" data-buyseed2d="common">Compra · 3 ❀</button></div>';
    for (const sid of Object.keys(FLOWER_COLORS)) {
      if (sid === "common" || CROP_TYPES.includes(sid) || !state.discovered.includes(sid)) continue;
      html += '<div class="craft-row"><span class="tx"><b>🌱 Seme di ' + (FLOWER_NAMES[sid] || sid) + '</b><small>Specie scoperta ✓</small></span>' +
        '<button class="small-button" type="button" data-buyseed2d="' + sid + '">Compra · 8 ❀</button></div>';
    }
    html += '<div class="craft-row"><span class="tx"><b>🌱 Alberello ×' + (state.resources.sapling || 0) + '</b><small>Si pianta su terra libera e cresce in un albero.</small></span>' +
      '<button class="small-button ghost" type="button" data-buysapling2d="1">Compra · 10 ❀</button></div>';
    html += '<div class="section-label">Cosmetici da creare (sblocchi nel 📖)</div>';
    const cosNames = { honey: "🧣 Sciarpa miele (pet)", berry: "🧣 Sciarpa bacca (pet)", mint: "🧣 Sciarpa menta (pet)", crown: "👑 Corona glitter", star: "⭐ Stella glitter" };
    for (const id of Object.keys(COSMETIC_CRAFT_DEFS)) {
      const cd = COSMETIC_CRAFT_DEFS[id];
      const unlocked = state.sideDone.includes(cd.quest);
      const ownedCos = state.craftCosmetics.includes(id);
      html += '<div class="craft-row"><span class="tx"><b>' + cosNames[id] + "</b><small>" + (ownedCos ? "Creato ✓ — scegli in Stile ✦" : (unlocked ? "Costo: " + costText2D(cd.cost) : "🔒 Accetta prima la quest nel Libro quest 📖")) + "</small></span>" +
        '<button class="small-button" type="button" data-craft-cos="' + id + '"' + (ownedCos || !unlocked ? " disabled" : "") + ">Crea</button></div>";
    }
    html += '<button class="wide-button" type="button" id="lh2-openQuestbookBtn">📖 Apri il Libro quest (slot 7)</button>';
    box.innerHTML = html;
    box.querySelectorAll("[data-upg]").forEach((b) => b.addEventListener("click", () => upgradeTool2D(b.dataset.upg)));
    box.querySelectorAll("[data-craft-deco]").forEach((b) => b.addEventListener("click", () => craftDeco2D(b.dataset.craftDeco)));
    box.querySelectorAll("[data-craft-block]").forEach((b) => b.addEventListener("click", () => craftBlock2D(b.dataset.craftBlock)));
    box.querySelectorAll("[data-craft-cos]").forEach((b) => b.addEventListener("click", () => craftCosmetic2D(b.dataset.craftCos)));
    box.querySelectorAll("[data-place-deco]").forEach((b) => b.addEventListener("click", () => { setMode("build"); selectBuildItem2D("deco", b.dataset.placeDeco); }));
    box.querySelectorAll("[data-place-block]").forEach((b) => b.addEventListener("click", () => { setMode("build"); selectBuildItem2D("block", b.dataset.placeBlock); }));
    box.querySelectorAll("[data-plant-sapling]").forEach((b) => b.addEventListener("click", () => {
      setMode(null);
      R.saplingPlacing = true;
      setHint("Tocca terra libera per piantare un <b>alberello 🌱</b>");
      showToast("Ora tocca un punto libero del giardino per piantare l'alberello 🌱");
    }));
    box.querySelectorAll("[data-eat]").forEach((b) => b.addEventListener("click", () => { if (eatFood2D(b.dataset.eat)) renderPanelContent(); }));
    box.querySelectorAll("[data-cook2d]").forEach((b) => b.addEventListener("click", () => { if (cookRecipe2D(b.dataset.cook2d)) renderPanelContent(); }));
    box.querySelectorAll("[data-sell2d]").forEach((b) => b.addEventListener("click", () => { if (sellItem2D(b.dataset.sell2d)) renderPanelContent(); }));
    box.querySelectorAll("[data-sellten2d]").forEach((b) => b.addEventListener("click", () => { if (sellItems2D(b.dataset.sellten2d, 10)) renderPanelContent(); }));
    box.querySelectorAll("[data-sellall2d]").forEach((b) => b.addEventListener("click", () => { const k = b.dataset.sellall2d; if (sellItems2D(k, state.resources[k] || 0)) renderPanelContent(); }));
    box.querySelectorAll("[data-buyseed2d]").forEach((b) => b.addEventListener("click", () => { if (buySeed2D(b.dataset["buySeed2d".toLowerCase()])) renderPanelContent(); }));
    box.querySelectorAll("[data-buysapling2d]").forEach((b) => b.addEventListener("click", () => { if (buySapling2D()) renderPanelContent(); }));
    const qb = $("lh2-openQuestbookBtn");
    if (qb) qb.addEventListener("click", () => setMode("questbook"));
    setHint("🎒 Zaino: crea oggetti, poi piazzali con <b>🔨 (slot 6)</b>");
  } else if (mode === "questbook") {
    panelHead("Libro quest", "📖 Libro quest");
    ensureQuestState();
    advanceQuests(true);
    const chainRows = (chain) => {
      ensureQuestState();
      const steps = questSteps(chain);
      const cur = state.quests[chain] || 0;
      return steps.map((s, i) => {
        const done = i < cur;
        const isCur = i === cur;
        return '<div class="quest-row' + (done ? " done" : "") + '"><b>' + (done ? "✓ " : isCur ? "▸ " : "○ ") + s.label + '</b><span class="prog">' + s.progress() + '</span><span>' + s.desc + "</span></div>";
      }).join("");
    };
    const sideRow = (q) => {
      const done = state.sideDone.includes(q.id);
      return '<div class="quest-row' + (done ? " done" : "") + '"><b>' + (done ? "✓ " : "○ ") + q.title + '</b><span>' + q.desc + "</span>" +
        (done ? '<span class="prog">Completata ✓</span>' : '<button class="small-button" type="button" data-sidequest="' + q.id + '">Accetta / controlla</button>') + "</div>";
    };
    const petQuestIds = ["q_mochi", "q_clover", "q_bruma", "q_nimo", "q_luna", "q_favilla", "q_onda", "q_stellina"];
    const owned = ownedPetIds();
    let html = '<p class="action-copy">Qui trovi <b>missioni di zona</b>, <b>compagni da incontrare</b> (con le loro abilità!), <b>migliorie</b> e <b>cosmetici da creare</b>. Le quest si completano da sole quando fai le cose: torna qui per vedere le ricompense.</p>';
    html += '<div class="section-label">🌲 Missione Boschetto</div>' + chainRows("grove");
    html += '<div class="section-label">🌴 Missione Laguna</div>' + chainRows("lagoon");
    html += '<div class="section-label">🐄 Missione Fattoria</div>' + (state.unlockedFarm ? chainRows("farm") : '<div class="quest-row"><b>🔒 Fattoria</b><span>Completa la missione del Boschetto: il portale è a sud-ovest del Rifugio.</span></div>');
    html += '<div class="section-label">🐾 Compagni e abilità speciali</div>';
    for (const def of PET_DEFS) {
      const isOwned = owned.includes(def.id);
      const qid = petQuestIds.find((id) => SIDE_QUESTS.find((s) => s.id === id && s.title.includes(def.name)));
      html += '<div class="quest-row' + (isOwned ? " done" : "") + '"><b>' + (isOwned ? "✓ " : "🔒 ") + def.name + " · " + (def.rarity || "") + " · " + def.ability.name + '</b><span>' +
        (isOwned ? "Tuo compagno! Abilità: " + def.ability.desc + " (ogni " + def.ability.cd + 's, tasto F o pulsante ✦)' : (PET_UNLOCKS[def.id] || "") + " · Abilità: " + def.ability.desc) + "</span>" +
        (!isOwned && qid ? '<button class="small-button" type="button" data-sidequest="' + qid + '">Accetta quest</button>' : "") + "</div>";
    }
    html += '<div class="section-label">🧺 Slot compagni e migliorie strumenti</div>';
    for (const q of SIDE_QUESTS.filter((s) => ["q_slot2", "q_slot3", "q_slot4", "q_upg_axe", "q_upg_pick", "q_upg_hoe", "q_upg_shears"].includes(s.id))) html += sideRow(q);
    html += '<div class="section-label">✨ Cosmetici da creare nello zaino 🎒</div>';
    for (const q of SIDE_QUESTS.filter((s) => ["q_cos_scarf", "q_cos_glitter"].includes(s.id))) html += sideRow(q);
    ensureDailyState();
    html += '<div class="section-label">☀️ Obiettivi giornalieri</div>';
    for (const g of DAILY_GOALS) {
      const doneG = state.dailyDone.includes(g.id);
      html += '<div class="quest-row' + (doneG ? " done" : "") + '"><b>' + (doneG ? "✓ " : "○ ") + g.label + '</b><span class="prog">' + Math.min(g.target, dailyProgress(g)) + "/" + g.target + '</span><span>' + (doneG ? ("Completato ✓ · +" + g.reward + " petali ❀") : ("Ricompensa: +" + g.reward + " petali ❀")) + "</span></div>";
    }
    html += '<div class="section-label">🏆 Trofei</div>';
    for (const av of ACHIEV_DEFS) {
      const gotA = state.achv.includes(av.id);
      html += '<div class="quest-row' + (gotA ? " done" : "") + '"><b>' + (gotA ? "🏆 " : "") + av.label + '</b><span></span><span class="prog">' + (gotA ? ("Sbloccato ✓ · +" + av.reward + " ❀") : (av.reward + " petali ❀")) + "</span></div>";
    }
    html += '<div class="section-label">📖 Capitoli</div>';
    for (const chp of CHAPTER_DEFS) {
      const gotC = state.chapters.includes(chp.id);
      html += '<div class="quest-row' + (gotC ? " done" : "") + '"><b>' + (gotC ? "✓ " : "○ ") + chp.title + '</b><span>' + chp.desc + '</span><span class="prog">' + (gotC ? ("Completato ✓ · +" + chp.reward + " ❀") : (chp.reward + " petali ❀")) + "</span></div>";
    }
    html += '<button class="wide-button" type="button" id="lh2-openBackpackBtn">🎒 Vai allo zaino per creare/migliorare</button>';
    box.innerHTML = html;
    box.querySelectorAll("[data-sidequest]").forEach((b) => b.addEventListener("click", () => acceptSideQuest2D(b.dataset.sidequest)));
    const bp = $("lh2-openBackpackBtn");
    if (bp) bp.addEventListener("click", () => setMode("backpack"));
    setHint("📖 Libro quest · slot <b>7</b> della hotbar");
  } else if (mode === "house") {
    panelHead("Avatar", "La tua stanza");
    const styleBtns = Object.keys(AVATAR_STYLES).map((id) => {
      const st = AVATAR_STYLES[id];
      return '<button class="choice-button' + (state.avatar === id ? " active" : "") + '" type="button" data-avatar="' + id + '">' +
        '<span class="swatches"><i style="background:' + st.hair + '"></i><i style="background:' + st.shirt + '"></i></span>' + st.label + "<small>Capelli e maglia</small></button>";
    }).join("");
    box.innerHTML =
      '<p class="action-copy">La casetta contiene una stanza con letto, libreria e tappeto. Scegli i colori del tuo avatar: i tuoi compagni, se ne hai, verranno a trovarti.</p>' +
      '<div class="section-label">Stile dell\'avatar</div><div class="action-grid cols3">' + styleBtns + "</div>" +
      '<button class="wide-button" type="button" id="lh2-houseToggleBtn">' + (state.inHouse ? "Esci dalla casa" : "Entra nella stanza") + "</button>";
    box.querySelectorAll("[data-avatar]").forEach((b) => b.addEventListener("click", () => {
      state.avatar = b.dataset.avatar;
      playSfx("click");
      showToast("Avatar aggiornato.");
      markDirty(); saveGame(false);
      renderPanelContent();
    }));
    $("lh2-houseToggleBtn").addEventListener("click", () => { if (state.inHouse) exitHouse(); else enterHouse(); });
    setHint(state.inHouse ? "Tocca <b>letto</b>, <b>libreria</b> o <b>tappeto</b>" : "Tocca la casetta nel giardino o usa <b>Entra nella stanza</b>");
  } else if (mode === "style") {
    panelHead("Personalizza", "Stile");
    const owned = ownedPetIds();
    const active = activePetIds();
    const petBtns = PET_DEFS.map((def) => {
      const isOwned = owned.includes(def.id);
      const locked = !isOwned;
      const sub = locked
        ? (PET_UNLOCKS[def.id] || "Bloccato") + " · " + def.ability.name + ": " + def.ability.desc
        : def.ability.name + ": " + def.ability.desc + (active.includes(def.id) ? " · ti segue ✦" : " · tocca per seguire");
      return '<button class="choice-button' + (active.includes(def.id) ? " active" : "") + '" type="button" data-pet="' + def.id + '"' + (locked ? " disabled" : "") + '>' +
        '<span class="dot" style="background:' + (locked ? "#5a6a60" : def.coat) + '"></span>' + def.name +
        "<small>" + (locked ? "🔒 " : "") + sub + "</small></button>";
    }).join("");
    const formBtns = Object.keys(FORMS).map((id) =>
      '<button class="choice-button' + (state.cosmetics.form === id ? " active" : "") + '" type="button" data-form="' + id + '">' + FORMS[id].label + "<small>" + FORMS[id].desc + "</small></button>"
    ).join("");
    let furHtml = "";
    if (state.cosmetics.form !== "human") {
      const opts = FUR_OPTIONS[state.cosmetics.form] || FUR_OPTIONS.rabbit;
      furHtml = '<div class="section-label">Pelliccia · ' + FORMS[state.cosmetics.form].label + '</div><div class="action-grid">' +
        opts.map((f) => '<button class="choice-button' + (state.cosmetics.fur === f.id ? " active" : "") + '" type="button" data-fur="' + f.id + '"><span class="dot" style="background:' + f.main + '"></span>' + f.label + "</button>").join("") + "</div>";
    }
    let outfitHtml = "";
    if (state.cosmetics.form === "human") {
      outfitHtml = '<div class="section-label">Vestito</div><div class="action-grid">' +
        Object.keys(OUTFITS).map((id) => {
          const o = OUTFITS[id];
          return '<button class="choice-button' + (state.cosmetics.outfit === id ? " active" : "") + '" type="button" data-outfit="' + id + '"><span class="swatches"><i style="background:' + o.shirt + '"></i><i style="background:' + o.pants + '"></i></span>' + o.label + "</button>";
        }).join("") + "</div>";
    }
    const hatBtns = Object.keys(HATS).map((id) =>
      '<button class="choice-button' + (state.cosmetics.hat === id ? " active" : "") + '" type="button" data-hat="' + id + '">' + HATS[id] + "</button>"
    ).join("");
    const accBtns = Object.keys(ACCESSORIES).map((id) =>
      '<button class="choice-button' + (state.cosmetics.accessory === id ? " active" : "") + '" type="button" data-acc="' + id + '">' + ACCESSORIES[id] + "</button>"
    ).join("");
    const petScarfBtns = Object.keys(PET_SCARVES).map((id) => {
      const v = PET_SCARVES[id];
      const label = id === "none" ? "Nessuna" : ({ red: "Rosso", sky: "Cielo", honey: "Miele", berry: "Bacca", mint: "Menta" }[id] || id);
      return '<button class="choice-button' + ((state.cosmetics.petScarf || "none") === id ? " active" : "") + '" type="button" data-pet-scarf="' + id + '">' +
        (id === "none" ? "" : '<span class="dot" style="background:' + v + '"></span>') + label + "</button>";
    }).join("");
    const abilityInfo = active.map((id) => {
      const d = petDef(id);
      const cd = R.abilityCd[id] || 0;
      return "<b>" + d.name + "</b> — " + d.ability.name + ": " + d.ability.desc + " (ogni " + d.ability.cd + "s" + (cd > 0 ? ", ricarica " + Math.ceil(cd) + "s" : ", pronta") + ")";
    }).join("<br>");
    box.innerHTML =
      '<p class="action-copy">Scegli fino a <b>' + Math.max(1, state.petSlots || 1) + ' compagn' + ((state.petSlots || 1) === 1 ? "o" : "i") + "</b> che ti seguono (slot sbloccabili completando quest nel 📖 Libro quest), cambia forma e vestiti. Le abilità speciali si usano con il pulsante <b>✦</b> in basso a destra o con il tasto <b>F</b>.</p>" +
      '<div class="section-label">Compagni attivi (' + active.length + "/" + Math.max(1, state.petSlots || 1) + ')</div><div class="action-grid">' + petBtns + "</div>" +
      '<div class="section-label">Forma</div><div class="action-grid">' + formBtns + "</div>" + furHtml + outfitHtml +
      '<div class="section-label">Cappello</div><div class="action-grid">' + hatBtns + "</div>" +
      '<div class="section-label">Accessorio</div><div class="action-grid">' + accBtns + "</div>" +
      '<div class="section-label">Sciarpa dei compagni</div><div class="action-grid">' + petScarfBtns + "</div>" +
      '<div class="section-label">Abilità dei compagni attivi</div><p class="action-copy">' + abilityInfo + "</p>" +
      '<button class="wide-button" type="button" id="lh2-useAbilityBtn">Usa abilità ✦</button>';
    const setCosmetic = (keyName, value, toastMsg) => {
      state.cosmetics[keyName] = value;
      playSfx("click");
      markDirty(); saveGame(false);
      if (toastMsg) showToast(toastMsg);
      renderPanelContent();
    };
    box.querySelectorAll("[data-pet]").forEach((b) => b.addEventListener("click", () => {
      const id = b.dataset.pet;
      const cur = activePetIds().slice();
      const idx = cur.indexOf(id);
      if (idx >= 0) {
        if (cur.length <= 1) { showToast("Almeno un compagno deve seguirti ✦"); playSfx("error"); return; }
        cur.splice(idx, 1);
      } else {
        if (cur.length >= Math.max(1, state.petSlots || 1)) { showToast("Massimo " + Math.max(1, state.petSlots || 1) + " compagn" + ((state.petSlots || 1) === 1 ? "o" : "i") + " attivi: disattivane uno prima, o sblocca più slot nel 📖 Libro quest."); playSfx("error"); return; }
        cur.push(id);
      }
      state.activePets = cur;
      if (cur.includes(id)) { playSfx("pet"); vibrate(10); } else { playSfx("click"); }
      resetFollowers(R.pos);
      markDirty(); saveGame(false); refreshAbilityBtn();
      renderPanelContent();
    }));
    box.querySelectorAll("[data-form]").forEach((b) => b.addEventListener("click", () => {
      const id = b.dataset.form;
      state.cosmetics.form = id;
      if (id !== "human") {
        const cur = furFor(id, state.cosmetics.fur);
        state.cosmetics.fur = cur.id;
      }
      playSfx("pet"); vibrate(12);
      markDirty(); saveGame(false);
      showToast(id === "human" ? "Forma umana riassunta ✦" : "Ti sei trasformato in " + FORMS[id].label.toLowerCase() + "! ✦");
      renderPanelContent();
    }));
    box.querySelectorAll("[data-fur]").forEach((b) => b.addEventListener("click", () => setCosmetic("fur", b.dataset.fur, "")));
    box.querySelectorAll("[data-outfit]").forEach((b) => b.addEventListener("click", () => {
      const o = OUTFITS[b.dataset.outfit];
      if (o) { state.cosmetics.topColor = o.shirt; state.cosmetics.bottomColor = o.pants; state.cosmetics.shoesColor = o.shoes; }
      setCosmetic("outfit", b.dataset.outfit, "");
    }));
    box.querySelectorAll("[data-hat]").forEach((b) => b.addEventListener("click", () => setCosmetic("hat", b.dataset.hat, "")));
    box.querySelectorAll("[data-acc]").forEach((b) => b.addEventListener("click", () => setCosmetic("accessory", b.dataset.acc, "")));
    box.querySelectorAll("[data-pet-scarf]").forEach((b) => b.addEventListener("click", () => setCosmetic("petScarf", b.dataset.petScarf, "")));
    const ua = $("lh2-useAbilityBtn");
    if (ua) ua.addEventListener("click", () => useAbility());
    setHint("Compagni, forme e cosmetici · abilità con <b>F</b> o pulsante ✦");
  } else if (mode === "journal") {
    panelHead("Progressi", "Diario");
    let html = "";
    if (state.unlockedGrove) {
      html += '<div class="progress-row done"><span class="mark">✓</span><span>Boschetto sbloccato</span><span class="count">Aperto</span></div>';
    } else {
      html += '<div class="section-label">Obiettivo: il Boschetto</div>';
      for (const s of objectiveSteps()) {
        html += '<div class="progress-row' + (s.done ? " done" : "") + '"><span class="mark">' + (s.done ? "✓" : "○") + "</span><span>" + s.label + '</span><span class="count">' + s.count + "</span></div>";
      }
    }
    html += '<div class="section-label">Fiori scoperti</div>';
    for (const f of [...WILD_FLOWERS, ...GROVE_WILD_FLOWERS, ...LAGOON_WILD_FLOWERS]) {
      const got = state.discovered.includes(f.id);
      html += '<div class="journal-item"><span class="dot" style="background:' + (got ? FLOWER_COLORS[f.id] : "#3c4a42") + '"></span><div><b>' + (got ? FLOWER_NAMES[f.id] : "Fiore misterioso") + "</b><span>" + (got ? f.desc : "Esplora le tre zone: Rifugio, Boschetto e Laguna nascondono fiori selvatici.") + '</span></div><span class="right">' + (got ? "Trovato ✓" : "Da scoprire") + "</span></div>";
    }
    html += '<div class="section-label">Compagni</div>';
    {
      const owned = ownedPetIds();
      const active = activePetIds();
      for (const def of PET_DEFS) {
        const isOwned = owned.includes(def.id);
        const isActive = active.includes(def.id);
        const speciesLabel = def.species === "fox" ? "Volpe" : (def.species === "cat" ? "Gatto" : "Coniglio");
        let sub;
        if (!isOwned) sub = "🔒 " + (PET_UNLOCKS[def.id] || "Da sbloccare") + " · Abilità: " + def.ability.name;
        else sub = speciesLabel + " · " + def.ability.desc + (isActive ? " · Ti sta seguendo ✦" : " · Nel pannello Stile puoi farlo seguire");
        html += '<div class="journal-item"><span class="dot" style="background:' + (isOwned ? def.coat : "#5a6a60") + '"></span><div><b>' + def.name + "</b><span>" + sub + '</span></div><span class="right">' + (isOwned ? "♥ ×" + state.bonds[def.id] : "🔒") + "</span></div>";
      }
      html += '<div class="section-label">Il tuo aspetto</div>';
      const c = state.cosmetics;
      const lookBits = [];
      lookBits.push("Forma: " + (FORMS[c.form] ? FORMS[c.form].label : "Umano"));
      if (c.form === "human") lookBits.push("Vestito: " + ((OUTFITS[c.outfit] || {}).label || ""));
      else lookBits.push("Pelliccia: " + furFor(c.form, c.fur).label);
      if (c.hat !== "none") lookBits.push(HATS[c.hat]);
      if (c.accessory !== "none") lookBits.push(ACCESSORIES[c.accessory]);
      html += '<p class="action-copy">' + lookBits.join(" · ") + ". Cambia aspetto nel pannello <b>Stile ✦</b>.</p>";
    }
    html += '<div class="section-label">Statistiche del giardino</div><div class="stat-grid">' +
      '<div class="stat-cell"><b>' + state.petals + "</b><span>Petali</span></div>" +
      '<div class="stat-cell"><b>' + state.seeds + "</b><span>Semi</span></div>" +
      '<div class="stat-cell"><b>' + state.stats.harvested + "</b><span>Fiori raccolti</span></div>" +
      '<div class="stat-cell"><b>' + state.stats.watered + "</b><span>Innaffiature</span></div>" +
      '<div class="stat-cell"><b>' + state.decorations.length + "</b><span>Decorazioni</span></div>" +
      '<div class="stat-cell"><b>' + state.stats.petted + "</b><span>Coccole</span></div>" +
      "</div>" +
      '<p class="action-copy" style="margin-top:12px">Passi compiuti: <b>' + state.stats.steps + "</b> · Legame totale dei compagni: <b>♥ " + PET_DEFS.reduce((s2, d) => s2 + (state.bonds[d.id] || 0), 0) + "</b>. Il legame non diminuisce mai con il tempo.</p>";
    box.innerHTML = html;
    setHint("Il tuo giardino, pagina dopo pagina");
  } else if (mode === "weather") {
    panelHead("Ambiente", "Atmosfera");
    const seasonBtns = SEASONS.map((s) => '<button class="choice-button' + (state.season === s ? " active" : "") + '" type="button" data-season="' + s + '">' + capitalize(s) + "</button>").join("");
    const weatherBtns = WEATHERS.map((w) => '<button class="choice-button' + (effectiveWeatherChoice() === w ? " active" : "") + '" type="button" data-weather="' + w + '">' + WEATHER_LABELS[w] + (w === "automatico" ? "<small>cambia da solo</small>" : "") + "</button>").join("");
    const moments = [["Notte", 0.08], ["Alba", 0.28], ["Giorno", 0.5], ["Tramonto", 0.78]];
    const momentBtns = moments.map((m) => '<button class="choice-button' + (periodName() === m[0] ? " active" : "") + '" type="button" data-moment="' + m[1] + '">' + m[0] + "</button>").join("");
    box.innerHTML =
      '<p class="action-copy">Modifica stagione, meteo e momento della giornata. Le piante e i compagni non vengono mai penalizzati: in <b>inverno</b> il laghetto gela e gli alberi si spogliano, in <b>autunno</b> il giardino diventa ambrato.</p>' +
      '<div class="section-label">Stagione</div><div class="action-grid">' + seasonBtns + "</div>" +
      '<div class="section-label">Meteo</div><div class="action-grid">' + weatherBtns + "</div>" +
      '<div class="section-label">Momento</div><div class="action-grid">' + momentBtns + "</div>";
    box.querySelectorAll("[data-season]").forEach((b) => b.addEventListener("click", () => setSeason(b.dataset.season)));
    box.querySelectorAll("[data-weather]").forEach((b) => b.addEventListener("click", () => setWeather(b.dataset.weather)));
    box.querySelectorAll("[data-moment]").forEach((b) => b.addEventListener("click", () => setTimeOfDay(parseFloat(b.dataset.moment))));
    setHint("Ora: <b>" + periodName() + "</b> · " + capitalize(state.season) + " · " + WEATHER_LABELS[effectiveWeather()]);
  }
}
function effectiveWeatherChoice() { return state.weatherAuto ? "automatico" : state.weather; }

let confirmCb = null;
function openConfirm(title, text, okLabel, cb) {
  $("lh2-confirmTitle").textContent = title;
  $("lh2-confirmText").textContent = text;
  $("lh2-confirmOkBtn").textContent = okLabel || "Conferma";
  confirmCb = cb || null;
  const modal = $("lh2-confirmModal");
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  $("lh2-confirmCancelBtn").focus();
}
function closeConfirm() {
  const modal = $("lh2-confirmModal");
  if (modal) { modal.classList.remove("open"); modal.setAttribute("aria-hidden", "true"); }
  confirmCb = null;
}
function resetRuntimeAfterLoad() {
  cancelMovement();
  R.particles = [];
  R.buildType = null; R.previewCell = null; R.previewRot = 0;
  R.movingDecoUid = 0; R.selectedDecoUid = 0;
  R.hoverCell = null;
  state.inHouse = false;
  if (isSolid(state.playerCell, state.area)) {
    const near = findNearestWalkable(state.playerCell, state.area);
    if (near) state.playerCell = near;
  }
  R.pos = cellCenter(state.playerCell);
  R.cam = { x: R.pos.x, y: R.pos.y };
  R.pan = { x: 0, y: 0 };
  R.lastStepCell = keyOf(state.playerCell.x, state.playerCell.y);
  resetFollowers(R.pos);
  if (state.foodBuff && state.foodBuff.until > Date.now()) { R.foodBuffUntil = state.foodBuff.until; R.foodSpeed = state.foodBuff.speed || 1.15; } else { R.foodBuffUntil = 0; R.foodSpeed = 1; }
  R.groundKey = "";
  R.flash = 0; R.flashTimer = 4;
  syncSettingsUI();
  updateHud(); updateObjective();
}
function findNearestWalkable(cell, area) {
  for (let r = 0; r <= 8; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const c = { x: cell.x + dx, y: cell.y + dy };
      if (isWalkable(c, area)) return c;
    }
  }
  return { x: 12, y: 13 };
}
function syncSettingsUI() {
  const musicRange = $("lh2-musicRange"), effectsRange = $("lh2-effectsRange"), zoomRange = $("lh2-zoomRange");
  if (musicRange) { musicRange.value = state.music; $("lh2-musicOutput").textContent = state.music + "%"; }
  if (effectsRange) { effectsRange.value = state.effects; $("lh2-effectsOutput").textContent = state.effects + "%"; }
  if (zoomRange) { zoomRange.value = Math.round(state.zoom * 100); $("lh2-zoomOutput").textContent = Math.round(state.zoom * 100) + "%"; }
  const vib = $("lh2-vibrationToggle"); if (vib) vib.checked = state.vibration;
  const pms = $("lh2-petModeSelect"); if (pms) pms.value = state.petMode || "follow";
  const mot = $("lh2-motionToggle"); if (mot) mot.checked = state.reducedMotion;
  updateSaveInfo();
  applyAudioAtmosphere();
}
function doReset() {
  restoreStaticNodes2D();
  storage.remove(SAVE_KEY); storage.remove(BACKUP_KEY); storage.remove(TEMP_KEY); storage.remove(LEGACY_KEY);
  storage.remove(slotKey(activeSlot));
  state = defaultState();
  saveDirty = false;
  toastQueue.length = 0; toastBusy = false;
  const toastEl = $("lh2-toast"); if (toastEl) toastEl.classList.remove("show");
  resetRuntimeAfterLoad();
  setMode(null);
  closeSettings();
  evaluateProgression();
  saveGame(false);
  updateHud(); updateObjective();
}
function bindSettings() {
  const musicRange = $("lh2-musicRange"), effectsRange = $("lh2-effectsRange"), zoomRange = $("lh2-zoomRange");
  musicRange.addEventListener("input", () => {
    state.music = Number(musicRange.value);
    $("lh2-musicOutput").textContent = state.music + "%";
    applyAudioAtmosphere();
  });
  musicRange.addEventListener("change", () => { markDirty(); saveGame(false); });
  effectsRange.addEventListener("input", () => {
    state.effects = Number(effectsRange.value);
    $("lh2-effectsOutput").textContent = state.effects + "%";
    applyAudioAtmosphere();
  });
  effectsRange.addEventListener("change", () => { markDirty(); saveGame(false); });
  zoomRange.addEventListener("input", () => {
    state.zoom = Number(zoomRange.value) / 100;
    $("lh2-zoomOutput").textContent = zoomRange.value + "%";
    markDirty();
  });
  zoomRange.addEventListener("change", () => saveGame(false));
  $("lh2-vibrationToggle").addEventListener("change", (e) => { state.vibration = e.target.checked; markDirty(); saveGame(false); vibrate(12); });
  const petModeSel = $("lh2-petModeSelect");
  if (petModeSel) petModeSel.addEventListener("change", () => { state.petMode = petModeSel.value; markDirty(); saveGame(false); showToast("Compagni: " + petModeSel.options[petModeSel.selectedIndex].text); });
  const viewSw = $("lh2-lhViewSwitch2d");
  if (viewSw) viewSw.addEventListener("click", () => { if (window.__LH_SET_VIEW) window.__LH_SET_VIEW("3d"); else showToast("Passaggio di vista disponibile nella pagina unificata."); });
  const view3dWelcome = $("lh2-view3dWelcome");
  if (view3dWelcome) view3dWelcome.addEventListener("click", () => { if (window.__LH_SET_VIEW) window.__LH_SET_VIEW("3d"); });
  $("lh2-motionToggle").addEventListener("change", (e) => { state.reducedMotion = e.target.checked; markDirty(); saveGame(false); showToast(state.reducedMotion ? "Animazioni ridotte: il giardino sarà più calmo." : "Animazioni complete."); });
  $("lh2-fullscreenBtn").addEventListener("click", async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch (e) { showToast("Schermo intero non disponibile su questo dispositivo."); }
  });
  document.addEventListener("fullscreenchange", () => {
    $("lh2-fullscreenBtn").textContent = document.fullscreenElement ? "Esci" : "Attiva";
    resize();
  });
  $("lh2-exportBtn").addEventListener("click", () => {
    try {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "little-haven-save.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast("Copia del giardino scaricata.");
    } catch (e) { showToast("Esportazione non riuscita su questo dispositivo."); }
  });
  const fileInput = $("lh2-importFile");
  $("lh2-importBtn").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { showToast("File troppo grande: limite 5 MB."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || ""));
        if (!data || typeof data !== "object") throw new Error("formato");
        const imported = (data.player && !data.playerCell && !data.version) ? migrateLegacy(data) : sanitizeState(data);
        const plants = Array.isArray(imported.plants) ? imported.plants.length : 0;
        const petals = imported.petals != null ? imported.petals : (imported.resources && imported.resources.petals) || 0;
        openConfirm("Importa salvataggio?", "Anteprima: " + (imported.area || "haven") + ", " + petals + " petali, " + plants + " piante. Il file sostituirà il giardino nello slot attivo " + activeSlot + ".", "Importa", () => {
          const currentRaw = storage.get(SAVE_KEY);
          if (currentRaw) storage.set(BACKUP_KEY, currentRaw);
          const payload = JSON.stringify(imported);
          const canonOk = storage.set(SAVE_KEY, payload);
          const slotOk = storage.set(slotKey(activeSlot), payload);
          if (!canonOk || !slotOk || storage.failed) {
            showToast("Importazione non salvata: la partita corrente resta invariata.");
            return;
          }
          state = imported;
          resetRuntimeAfterLoad();
          setMode(null);
          closeSettings();
          evaluateProgression();
          saveGame(false);
          showToast("Giardino importato. Bentornata nel Rifugio!");
        });
      } catch (e) { showToast("File non valido: impossibile importare il giardino."); }
    };
    reader.onerror = () => showToast("Impossibile leggere il file selezionato.");
    reader.readAsText(file);
  });
  $("lh2-resetBtn").addEventListener("click", () => {
    openConfirm("Reimposta il rifugio?", "Cancellerai petali, semi, piante, decorazioni, legami e impostazioni salvati su questo dispositivo. L'azione non si può annullare.", "Reimposta tutto", () => {
      doReset();
      showToast("Il rifugio è stato reimpostato. Un nuovo inizio, con calma.");
    });
  });
}
function setupWelcome(meta) {
  const startLabel = $("lh2-startBtnLabel");
  const newBtn = $("lh2-newBtn");
  if (meta && meta.exists) {
    if (startLabel) startLabel.textContent = "Continua il giardino";
    if (newBtn) newBtn.hidden = false;
    if (meta.savedAt) {
      state.savedAt = state.savedAt || meta.savedAt;
      updateSaveInfo();
    }
  } else {
    if (startLabel) startLabel.textContent = "Entra nel giardino";
    if (newBtn) newBtn.hidden = true;
  }
}
function startGame() {
  const welcome = $("lh2-welcome"), game = $("lh2-game");
  if (welcome) welcome.hidden = true;
  if (game) game.hidden = false;
  R.started = true;
  resize();
  ensureAudio();
  playSfx("click");
  try { if (canvas) canvas.focus({ preventScroll: true }); } catch (e) { /* focus non disponibile */ }
  updateHud(); updateObjective();
  setHint(defaultHint());
  if (recoveredNotice) {
    showToast("Il salvataggio principale non era leggibile: è stata caricata la copia di sicurezza.", 4200);
    recoveredNotice = false;
  } else if (!state.unlockedGrove && state.petals === 0 && state.discovered.length === 0 && state.decorations.length === 0 && state.stats.steps === 0) {
    showToast("Benvenuta in Little Haven. Tocca un fiore selvatico per avvicinarti e scoprirlo.", 3800);
  }
}
function bindUI() {
  $("lh2-startBtn").addEventListener("click", startGame);
  $("lh2-newBtn").addEventListener("click", () => {
    openConfirm("Nuovo giardino?", "Cancellerai il salvataggio attuale (petali, piante, decorazioni e legami) e ricomincerai da capo. Non potrai annullare.", "Ricominicia", () => {
      doReset();
      const nb = $("lh2-newBtn"); if (nb) nb.hidden = true;
      const sl = $("lh2-startBtnLabel"); if (sl) sl.textContent = "Entra nel giardino";
      startGame();
    });
  });
  $("lh2-settingsBtn").addEventListener("click", () => {
    const panel = $("lh2-settingsPanel");
    const isOpen = panel.classList.contains("open");
    if (!isOpen) { saveGame(false); renderSlots2D(); setMode(null); }
    togglePanel(panel, $("lh2-settingsBtn"), !isOpen);
    playSfx("click");
  });
  $("lh2-closeSettingsBtn").addEventListener("click", () => { closeSettings(); playSfx("click"); });
  $("lh2-closeActionBtn").addEventListener("click", () => { setMode(null); playSfx("click"); });
  document.querySelectorAll(".action-button").forEach((b) => {
    b.addEventListener("click", () => {
      const action = b.dataset.action;
      if (action === "save") {
        if (state.inHouse) exitHouse();
        saveGame(true);
        return;
      }
      if (state.inHouse && action !== "house") {
        showToast("Sei nella stanza: esci dalla casa o chiudi i pannelli per tornare in giardino.");
        return;
      }
      playSfx("click");
      setMode(R.mode === action ? null : action);
    });
  });
  const setZoomBy = (delta) => {
    state.zoom = clamp(Math.round((state.zoom + delta) * 100) / 100, 0.6, 1.8);
    const zr = $("lh2-zoomRange");
    if (zr) { zr.value = Math.round(state.zoom * 100); $("lh2-zoomOutput").textContent = Math.round(state.zoom * 100) + "%"; }
    markDirty(); saveGame(false);
    playSfx("click");
  };
  $("lh2-zoomInBtn").addEventListener("click", () => setZoomBy(0.15));
  $("lh2-zoomOutBtn").addEventListener("click", () => setZoomBy(-0.15));
  const abilityBtn = $("lh2-abilityBtn");
  if (abilityBtn) abilityBtn.addEventListener("click", () => useAbility());
  const exitBuildBtn = $("lh2-btnExitBuild2d");
  if (exitBuildBtn) exitBuildBtn.addEventListener("click", () => setMode(null));
  $("lh2-confirmOkBtn").addEventListener("click", () => {
    const cb = confirmCb;
    closeConfirm();
    if (cb) cb();
  });
  $("lh2-confirmCancelBtn").addEventListener("click", () => { closeConfirm(); playSfx("click"); });
  const modal = $("lh2-confirmModal");
  modal.addEventListener("pointerdown", (e) => { if (e.target === modal) closeConfirm(); });
}

function nearestPlant(worldPos, maxDist) {
  let best = null, bestD = maxDist;
  for (const p of state.plants) {
    if ((p.area || "haven") !== state.area) continue;
    const d = distPt(worldPos, cellCenter(p));
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
function nearestNodeAtScreen(list, sx, sy, radius) {
  let best = null, bestD = radius || 34;
  for (const n of list || []) {
    const p = cellToScreen(n);
    const d = Math.hypot(p.x - sx, p.y - sy);
    if (d <= bestD) { bestD = d; best = n; }
  }
  return best;
}
function spriteHit2D(list, sx, sy, kind) {
  const dims = {
    tree: { w: 54, h: 66, up: 58 }, rock: { w: 28, h: 22, up: 16 }, firefly: { w: 20, h: 20, up: 20 },
    wild: { w: 24, h: 26, up: 18 }, plant: { w: 22, h: 26, up: 20 }, chicken: { w: 26, h: 22, up: 20 }, cow: { w: 44, h: 34, up: 32 }
  }[kind] || { w: 28, h: 24, up: 16 };
  const z = zoomNow();
  let bestIn = null, bestNear = null;
  for (const n of list || []) {
    const p = cellToScreen(n);
    const wPx = dims.w * z, hPx = dims.h * z;
    const left = p.x - wPx / 2, right = p.x + wPx / 2;
    const top = p.y - dims.up * z, bottom = top + hPx;
    const dxr = sx < left ? left - sx : (sx > right ? sx - right : 0);
    const dyr = sy < top ? top - sy : (sy > bottom ? sy - bottom : 0);
    const d = Math.hypot(dxr, dyr);
    const cd = Math.hypot(p.x - sx, p.y - (top + hPx / 2));
    if (d === 0) { if (!bestIn || cd < bestIn.cd) bestIn = { n, cd }; }
    else if (d <= 8) { if (!bestNear || d < bestNear.d) bestNear = { n, d }; }
  }
  return bestIn ? bestIn.n : (bestNear ? bestNear.n : null);
}
function handleTap(sx, sy) {
  if (state.inHouse) {
    const hit = interiorHitAt(sx, sy);
    const L = interiorLayout();
    if (hit === "bed") {
      burstHearts(screenToWorld(L.bed.x, L.bed.y), 6, "#e58aa0");
      playSfx("pet");
      state.timeOfDay = 0.3;
      showToast("Un pisolino tranquillo. Ti svegli all'alba, rigenerata.");
      markDirty(); saveGame(false); updateHud();
    } else if (hit === "shelf") {
      const title = BOOK_TITALS[Math.floor(Math.random() * BOOK_TITALS.length)];
      playSfx("click");
      showToast('Prendi dalla libreria: “' + title + "”.");
    } else if (hit === "avatar") {
      burstHearts(screenToWorld(L.avatar.x, L.avatar.y), 8, "#e58aa0");
      playSfx("pet");
      showToast(ownedPetIds().length ? ownedPetIds().map((pid) => petDef(pid).name).join(" e ") + " ti stanno vicini. Legame totale: ♥ " + totalBonds() : "Sei sola per ora: scopri 2 fiori selvatici per incontrare il tuo primo compagno 🐾.");
    } else if (hit === "rug") {
      burstHearts(screenToWorld(L.rug.x - 40, L.rug.y), 5, "#e58aa0");
      burstHearts(screenToWorld(L.rug.x + 40, L.rug.y), 5, "#a8d18a");
      playSfx("pet");
      showToast(ownedPetIds().length ? ownedPetIds().map((pid) => petDef(pid).name).join(" e ") + " si rotolano sul tappeto." : "Il tappeto è morbido e tranquillo.");
    }
    return;
  }
  const world = screenToWorld(sx, sy);
  const cell = worldToCell(world);
  if (state.area === "grove") {
    const ep = cellToScreen(GROTTO_ENTRANCE);
    if (Math.hypot(ep.x - sx, ep.y - sy) <= 32) { returnPortalInteract(); return; }
    const lp = cellToScreen(LAGOON_PORTAL);
    if (Math.hypot(lp.x - sx, lp.y - sy) <= 32) { lagoonPortalInteract(); return; }
  } else if (state.area === "haven") {
    const pp = cellToScreen(PORTAL_HAVEN);
    if (Math.hypot(pp.x - sx, pp.y - sy) <= 32) { portalInteract(); return; }
  } else if (state.area === "lagoon") {
    const rp = cellToScreen(LAGOON_SPAWN);
    if (Math.hypot(rp.x - sx, rp.y - sy) <= 32) { mobReturnInteract(); return; }
  }
  const petId = petIdAtScreen(sx, sy, 30);
  if (petId) { interactWithPet(petId); return; }
  if (R.movingDecoUid) { moveDecoTo(R.movingDecoUid, cell); return; }
  if (R.saplingPlacing) { R.saplingPlacing = false; plantSaplingAt2D(cell); renderBuildPicker2D(); return; }
  if (R.removePlacing) {
    const bsHere = (state.blocks || []).some((b) => b.area === state.area && b.x === cell.x && b.y === cell.y);
    if (bsHere) { removeTopBlock2D(cell); renderBuildPicker2D(); return; }
    const decoR = decoAtCell(cell);
    if (decoR) { R.removePlacing = false; R.selectedDecoUid = decoR.uid; R.movingDecoUid = 0; playSfx("click"); setMode("build"); return; }
    showToast("Tocca un blocco per demolirlo (parte dall'alto) o una decorazione per recuperarla.");
    return;
  }
  if (R.blockType) { placeBlockAt2D(cell); renderBuildPicker2D(); return; }
  if (R.buildType) {
    R.previewCell = { x: cell.x, y: cell.y };
    playSfx("click");
    if (R.mode === "build") renderPanelContent();
    return;
  }
  const deco = decoAtCell(cell);
  if (deco && deco.type === "oven") {
    if (adjacent(state.playerCell, cell)) cookAtOven2D();
    else showToast("Avvicinati al forno 🍞 per cucinare.");
    return;
  }
  if (deco) {
    R.selectedDecoUid = deco.uid;
    R.movingDecoUid = 0;
    playSfx("click");
    setMode("build");
    return;
  }
  if (R.mode === "garden") { plantSeedAt(cell); return; }
  const plant = spriteHit2D((state.plants || []).filter((p) => (p.area || "haven") === state.area), sx, sy, "plant") || plantAtCell(cell) || nearestPlant(world, 27);
  if (plant) { interactWithPlant(plant); return; }
  if (state.area === "haven" && sameCell(cell, FARM_PORTAL)) {
    if (adjacent(state.playerCell, cell)) farmPortalInteract();
    else showToast(state.unlockedFarm ? "Avvicinati al portale della Fattoria 🐄 per entrare." : "🔒 Portale della Fattoria chiuso: completa la missione del Boschetto.");
    return;
  }
  if (state.area === "farm" && sameCell(cell, FARM_RETURN)) {
    if (adjacent(state.playerCell, cell)) farmReturnInteract();
    else showToast("Avvicinati al portale per tornare al Rifugio.");
    return;
  }
  const animalT = state.area === "farm" ? (farmAnimalAt(cell) || spriteHit2D((state.farmAnimals || []).filter((a) => a.kind === "chicken"), sx, sy, "chicken") || spriteHit2D((state.farmAnimals || []).filter((a) => a.kind === "cow"), sx, sy, "cow")) : null;
  if (animalT) {
    if (adjacent(state.playerCell, animalT)) collectFarmAnimal2D(animalT);
    else showToast(animalT.kind === "chicken" ? "Avvicinati alla gallina 🐔 per raccogliere l'uovo." : "Avvicinati alla mucca 🐄 per mungerla.");
    return;
  }
  const treeT = treeNodesNow(state.area).find((t) => t.x === cell.x && t.y === cell.y) || spriteHit2D(treeNodesNow(state.area), sx, sy, "tree");
  if (treeT) {
    if (adjacent(state.playerCell, treeT)) {
      if (heldTool2D() === "axe") harvestTree2D(treeT);
      else showToast("Per tagliare questo albero seleziona l'ascia 🪓 (slot 1 dello zaino).");
    } else showToast("Avvicinati all'albero per tagliarlo con l'ascia 🪓.");
    return;
  }
  const rockT = rockNodesNow(state.area).find((r) => r.x === cell.x && r.y === cell.y) || spriteHit2D(rockNodesNow(state.area), sx, sy, "rock");
  if (rockT) {
    if (adjacent(state.playerCell, rockT)) {
      if (heldTool2D() === "pickaxe") harvestRock2D(rockT);
      else showToast("Per estrarre questo nodo seleziona il piccone ⛏️ (slot 3 dello zaino).");
    } else showToast("Avvicinati al nodo per estrarlo con il piccone ⛏️.");
    return;
  }
  const ffT = fireflySpawnsNow(state.area).find((f) => f.x === cell.x && f.y === cell.y) || spriteHit2D(fireflySpawnsNow(state.area), sx, sy, "firefly");
  if (ffT) { if (adjacent(state.playerCell, ffT)) collectFirefly2D(ffT); else showToast("Avvicinati alla lucciola per catturarla ✨."); return; }
  const flower = spriteHit2D(wildFlowersNow(state.area), sx, sy, "wild");
  if (flower) { startFlowerInteraction(flower); return; }
  if (isWalkable(cell)) {
    if (!startMoveTo(cell)) showToast("Non riesco a trovare un sentiero libero fino a lì.");
  } else {
    showToast("Quel punto non è raggiungibile. Prova con un altro prato libero.");
  }
}

const pointers = new Map();
let pointerDownPos = null;
let pointerLastPos = null;
let pointerDragged = false;
let pinchPrevDist = 0;
let lastPinchEnd = 0;
let wheelSaveTimer = 0;
function syncZoomUI() {
  const zr = $("lh2-zoomRange");
  if (zr) { zr.value = Math.round(state.zoom * 100); $("lh2-zoomOutput").textContent = Math.round(state.zoom * 100) + "%"; }
}
function bindCanvasInput() {
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    ensureAudio();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* già attivo */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      pointerLastPos = { x: e.clientX, y: e.clientY };
      pointerDragged = false;
    } else if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      pinchPrevDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pointerDragged = true;
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchPrevDist > 0 && d > 0) {
        state.zoom = clamp(state.zoom * (d / pinchPrevDist), 0.6, 1.8);
        syncZoomUI();
        markDirty();
      }
      pinchPrevDist = d;
      return;
    }
    if (pointerDownPos && pointers.size === 1) {
      const dx = e.clientX - pointerLastPos.x, dy = e.clientY - pointerLastPos.y;
      const total = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (total > 7) pointerDragged = true;
      if (pointerDragged) {
        canvas.classList.add("dragging");
        const z = zoomNow();
        R.pan.x -= dx / z;
        R.pan.y -= dy / z;
      }
      pointerLastPos = { x: e.clientX, y: e.clientY };
      return;
    }
    if (e.pointerType === "mouse" && R.buildType && R.started && !state.inHouse) {
      const c = screenToCell(e.clientX - rect.left, e.clientY - rect.top);
      if (inGrid(c)) R.hoverCell = c;
    }
  });
  const endPointer = (e, cancelled) => {
    const wasPinch = pointers.size >= 2;
    pointers.delete(e.pointerId);
    if (wasPinch) {
      pinchPrevDist = 0;
      lastPinchEnd = performance.now();
      pointerDownPos = null;
      pointerDragged = false;
      canvas.classList.remove("dragging");
      if (!cancelled) saveGame(false);
      return;
    }
    const start = pointerDownPos;
    const wasDragged = pointerDragged;
    pointerDownPos = null;
    pointerLastPos = null;
    pointerDragged = false;
    canvas.classList.remove("dragging");
    if (cancelled || wasDragged || !start || !R.started) return;
    if (performance.now() - lastPinchEnd < 300) return;
    const rect = canvas.getBoundingClientRect();
    handleTap(e.clientX - rect.left, e.clientY - rect.top);
  };
  canvas.addEventListener("pointerup", (e) => endPointer(e, false));
  canvas.addEventListener("pointercancel", (e) => endPointer(e, true));
  canvas.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") R.hoverCell = null;
  });
  canvas.addEventListener("wheel", (e) => {
    if (!R.started) return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    const before = screenToWorld(mx, my);
    state.zoom = clamp(state.zoom * (e.deltaY < 0 ? 1.1 : 0.9), 0.6, 1.8);
    const after = screenToWorld(mx, my);
    R.cam.x += before.x - after.x;
    R.cam.y += before.y - after.y;
    syncZoomUI();
    markDirty();
    window.clearTimeout(wheelSaveTimer);
    wheelSaveTimer = window.setTimeout(() => saveGame(false), 500);
  }, { passive: false });
  canvas.addEventListener("dblclick", () => {
    state.zoom = 1;
    R.pan = { x: 0, y: 0 };
    syncZoomUI();
    markDirty(); saveGame(false);
    showToast("Vista reimpostata.");
  });
  window.addEventListener("keydown", (e) => {
    if (!R.started) return;
    const target = e.target;
    const tag = target && target.tagName ? target.tagName.toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    const k = (e.key || "").toLowerCase();
    if (k === "escape") {
      const modal = $("lh2-confirmModal");
      if (modal && modal.classList.contains("open")) { closeConfirm(); return; }
      const panel = $("lh2-settingsPanel");
      if (panel && panel.classList.contains("open")) { closeSettings(); return; }
      if (R.mode) { setMode(null); return; }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.repeat) {
      if (k === "z" && !e.shiftKey) { e.preventDefault(); undoBuild2D(); return; }
      if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); redoBuild2D(); return; }
    }
    if (e.repeat && !["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(k)) return;
    if (k === "r" && R.buildType) { rotatePreview(); return; }
    if (/^[1-7]$/.test(k)) { selectHotbar2D(parseInt(k, 10) - 1); return; }
    if (k === "i") { selectHotbar2D(4); return; }
    if (k === "f") { useAbility(); return; }
    if (k === "t") { feedTargetedAnimal2D(); return; }
    if (k === "e") { interactNearby(); return; }
    if (k === "+" || k === "=") { state.zoom = clamp(state.zoom + 0.15, 0.6, 1.8); syncZoomUI(); markDirty(); saveGame(false); return; }
    if (k === "-" || k === "_") { state.zoom = clamp(state.zoom - 0.15, 0.6, 1.8); syncZoomUI(); markDirty(); saveGame(false); return; }
    if (k === " " || k === "enter") {
      if (tag === "button") return;
      e.preventDefault();
      interactNearby();
      return;
    }
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(k)) {
      if (k.startsWith("arrow")) e.preventDefault();
      R.keys.add(k);
    }
  });
  window.addEventListener("keyup", (e) => {
    R.keys.delete((e.key || "").toLowerCase());
  });
  window.addEventListener("blur", () => R.keys.clear());
}
function setKeyBind2D(action, code) {
  if (!R.keyBinds || !["up","down","left","right"].includes(action) || !/^Key[A-Z]$/i.test(code || "")) return false;
  R.keyBinds[action] = (code || "").toLowerCase();
  try { localStorage.setItem("little-haven-keybinds-2d", JSON.stringify(R.keyBinds)); } catch (e) {}
  return true;
}
function computeManualDir() {
  const k = R.keys;
  const b = R.keyBinds || {};
  let gx = 0, gy = 0;
  if (navigator.getGamepads) {
    const gp = navigator.getGamepads()[0];
    if (gp) { gx = gp.axes[0] || 0; gy = gp.axes[1] || 0; }
  }
  R.manualDir = {
    x: (((k.has(b.right || "d") || k.has("arrowright")) ? 1 : 0) - ((k.has(b.left || "a") || k.has("arrowleft")) ? 1 : 0)) || gx,
    y: (((k.has(b.down || "s") || k.has("arrowdown")) ? 1 : 0) - ((k.has(b.up || "w") || k.has("arrowup")) ? 1 : 0)) || gy
  };
}
function updateCamera(dt) {
  const target = { x: R.pos.x + R.pan.x, y: R.pos.y + R.pan.y };
  moveTowardPt(R.cam, target, 340 * dt);
}

function resize() {
  if (!canvas) return;
  const cw = canvas.clientWidth || window.innerWidth || 800;
  const ch = canvas.clientHeight || window.innerHeight || 600;
  viewW = cw; viewH = ch;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const nw = Math.max(1, Math.round(cw * dpr));
  const nh = Math.max(1, Math.round(ch * dpr));
  if (canvas.width !== nw || canvas.height !== nh) {
    canvas.width = nw;
    canvas.height = nh;
  }
  if (ctx) ctx.imageSmoothingEnabled = false;
}

let lastFrameTs = 0;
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
function updateDailyTick2D(dt) {
  R._dailyTimer = (R._dailyTimer || 0) + (dt || 0);
  if (R._dailyTimer < 2) return;
  R._dailyTimer = 0;
  ensureDailyState();
  let changed = false;
  for (const g of DAILY_GOALS) {
    if (state.dailyDone.includes(g.id)) continue;
    if (dailyProgress(g) >= g.target) {
      state.dailyDone.push(g.id);
      state.petals += g.reward;
      showToast("☀️ Obiettivo giornaliero completato: " + g.label + " → +" + g.reward + " petali ❀");
      playSfx("unlock");
      changed = true;
    }
  }
  for (const a of ACHIEV_DEFS) {
    if (state.achv.includes(a.id)) continue;
    if (a.check()) {
      state.achv.push(a.id);
      state.petals += a.reward;
      showToast("🏆 Trofeo sbloccato: " + a.label + " · +" + a.reward + " petali ❀");
      playSfx("unlock");
      changed = true;
    }
  }
  for (const ch of CHAPTER_DEFS) {
    if (state.chapters.includes(ch.id)) continue;
    if (ch.check()) {
      state.chapters.push(ch.id);
      state.petals += ch.reward;
      showToast("📖 Capitolo completato: " + ch.title + " · +" + ch.reward + " petali ❀");
      playSfx("unlock");
      changed = true;
    }
  }
    if (changed) {
    markDirty(); saveGame(false); updateHud(); advanceQuests(false);
    if (R.mode === "questbook") renderPanelContent();
  }
}
function updateRainWaterTick2D() { // la pioggia annaffia le piante e il terreno zappato nella 2D (§5)
  const w = effectiveWeather();
  if (w !== "pioggia" && w !== "temporale") return;
  const now = Date.now();
  if (now - (R._rainWaterAt2D || 0) < 12000) return;
  R._rainWaterAt2D = now;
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
    if ((t.area || "haven") === state.area && !t.wet) { t.wet = true; wetSoil++; }
  }
  if (wetSoil > 0) markDirty();
  if (n > 0) { showToast("🌧️ La pioggia annaffia " + n + (n === 1 ? " pianta" : " piante") + " qui intorno!"); markDirty(); }
}
function updateReadyPingTick2D() { // avviso discreto "pronto" una volta per pianta che matura nella 2D (§5)
  const now = Date.now();
  if (now - (R._readyCheckAt2D || 0) < 1000) return;
  R._readyCheckAt2D = now;
  let pinged = false;
  for (const p of state.plants) {
    if ((p.area || "haven") !== state.area) continue;
    if (p.uid == null || R._readyPinged2D.has(p.uid)) continue;
    if (plantGrowth(p, now) >= 1) {
      R._readyPinged2D.add(p.uid);
      const c = cellCenter(p);
      burstSparkles(c, 6, "#f2dfa2");
      pinged = true;
    }
  }
  if (pinged && now - (_readyToastAt2D || 0) > 10000) { _readyToastAt2D = now; showToast("❀ Una pianta è pronta da raccogliere."); }
}
function frame(ts) {
  requestAnimationFrame(frame);
  if (!lastFrameTs) lastFrameTs = ts;
  const dt = clamp((ts - lastFrameTs) / 1000, 0, 0.05);
  lastFrameTs = ts;
  if (!R.started) return;
  R.time += dt;
  computeManualDir();
  updateTime(dt);
  updateMovement(dt);
  updateCamera(dt);
  updatePets(dt);
  updateParticles(dt);
  maybeUpdateStorm(dt);
  processPendingSpawns2D();
  refreshWildRegrowth();
  updateRainWaterTick2D();
  updateReadyPingTick2D();
  updateFishingTick2D();
  updateDailyTick2D(dt);
  R.flash = Math.max(0, R.flash - dt * 2.2);
  for (const cdId of Object.keys(R.abilityCd)) {
    R.abilityCd[cdId] -= dt;
    if (R.abilityCd[cdId] <= 0) delete R.abilityCd[cdId];
  }
  if (effectiveWeather() === "vento" && !state.reducedMotion && Math.random() < dt * 2) {
    const wp = { x: R.cam.x + (Math.random() - 0.5) * viewW / zoomNow(), y: R.cam.y + (Math.random() - 0.5) * viewH / zoomNow() - 40 };
    spawnParticle({ type: "spark", x: wp.x, y: wp.y, vx: 55 + Math.random() * 30, vy: 8, life: 0, maxLife: 1.6, color: state.season === "autunno" ? "#d99a55" : "#9fc48a", phase: 0 });
  }
  if (saveDirty) {
    R.autoSaveTimer += dt;
    if (R.autoSaveTimer >= AUTOSAVE_SECONDS) { R.autoSaveTimer = 0; saveGame(false); }
  } else {
    R.autoSaveTimer = 0;
  }
  const sec = Math.floor(R.time);
  if (sec !== R._sec) { R._sec = sec; updateHud(); updateObjective(); }
  try { draw(); } catch (e) {
    console.error("2D frame render failed:", e);
    if (window.__LH_REPORT_ERROR) window.__LH_REPORT_ERROR(e);
  }
}

function registerManifestAndIcon() {
  try {
    const faviconHref = "data:image/svg+xml," + encodeURIComponent(FAVICON_SVG);
    const icon = document.createElement("link");
    icon.rel = "icon";
    icon.href = faviconHref;
    icon.type = "image/svg+xml";
    document.head.appendChild(icon);
  } catch (e) {}
  try {
    const link = document.createElement("link");
    link.rel = "manifest";
    link.href = "manifest.json";
    document.head.appendChild(link);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("service-worker.js").catch(() => {});
    }
  } catch (e) { /* PWA opzionale: il gioco funziona senza */ }
}

function init() {
  document.title = "Little Haven";
  try { const saved = JSON.parse(localStorage.getItem("little-haven-keybinds-2d") || "{}"); if (saved && typeof saved === "object") R.keyBinds = { ...R.keyBinds, ...saved }; } catch (e) {}
  window.__LH_SET_KEYBIND_2D = setKeyBind2D;
  if (window.__LH_HIDE_LOADING) window.__LH_HIDE_LOADING();
  const style = document.createElement("style");
  style.id = "lh2-little-haven-css";
  style.textContent = CSS_TEXT;
  document.head.appendChild(style);
  (document.getElementById("lh2dRoot") || document.body).innerHTML = APP_HTML;
  canvas = $("lh2-gameCanvas");
  ctx = canvas.getContext("2d", { alpha: false });
  const loaded = loadState();
  state = loaded.state;
  recoveredNotice = !!loaded.recovered;
  ensureDailyState();
  if (state._checksumOk === false) setTimeout(() => showToast("⚠️ Il salvataggio ha un checksum non valido (file modificato o corrotto): il gioco continua, ma eventuali valori incoerenti saranno corretti.", 6000), 2500);
  if (!storage.persistent) setTimeout(() => showToast("⚠️ Salvataggio solo in memoria: localStorage non disponibile (pagina da file locale o browser in incognito). Il progresso si perde alla chiusura: usa Esporta nelle Impostazioni.", 5000), 4000);
  if (!state.unlockedGrove && state.petals >= 3 && state.discovered.length >= 3 && state.decorations.length >= 1) {
    state.unlockedGrove = true;
  }
  resetRuntimeAfterLoad();
  resize();
  bindUI();
  bindSettings();
  bindCanvasInput();
  renderHotbar2D();
  renderBuildPicker2D();
  setupWelcome(existingSaveMeta());
  /* manifest PWA rimosso nel file unificato */
  if (loaded.migrated) saveGame(false);
  let resizeTimer2D = 0;
  window.addEventListener("resize", () => {
    if (resizeTimer2D) clearTimeout(resizeTimer2D);
    resizeTimer2D = setTimeout(resize, 100);
  });
  window.addEventListener("orientationchange", () => window.setTimeout(resize, 60));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      R.keys.clear();
      if (R.started) saveGame(false, true);
      if (AudioEngine.ctx && AudioEngine.ctx.state === "running") AudioEngine.ctx.suspend().catch(() => {});
    } else if (R.started && AudioEngine.ctx && AudioEngine.ctx.state === "suspended") {
      AudioEngine.ctx.resume().catch(() => {});
    }
  });
  window.addEventListener("pagehide", () => { if (R.started) saveGame(false, true); });
  // Sincronizza anche la vista 2D con la chiave canonica salvata da un'altra scheda.
  window.addEventListener("storage", (e) => {
    if (e.key !== SAVE_KEY || !e.newValue) return;
    const parsed = tryParseState(e.newValue);
    if (!parsed || (parsed.savedAt || 0) <= (state.savedAt || 0) || R._syncPromptOpen) return;
    R._syncPromptOpen = true;
    const askSync = (typeof confirmCustom === "function")
      ? confirmCustom("Un'altra scheda ha aggiornato il salvataggio. Vuoi caricare la versione più recente? Il progresso locale non salvato andrà perso.")
      : Promise.resolve(window.confirm("Un'altra scheda ha aggiornato il salvataggio. Vuoi caricare la versione più recente?"));
    askSync.then((yes) => {
      R._syncPromptOpen = false;
      if (!yes) { showToast("Sincronizzazione annullata."); return; }
      state = sanitizeState(parsed);
      saveDirty = false;
      resetRuntimeAfterLoad();
      showToast("Salvataggio sincronizzato da un'altra scheda.", 3000);
    });
  });
  // Ripristino da bfcache (pageshow persistito): il reload previsto non e avvenuto, riabilita i salvataggi.
  window.addEventListener("pageshow", (e) => { if (e.persisted) { suppressSaveUntilReload = false; if (AudioEngine.ctx && AudioEngine.ctx.state === "suspended") AudioEngine.ctx.resume().catch(() => {}); } });
  if (window.LH_DEBUG || new URLSearchParams(location.search).has("debug") || new URLSearchParams(location.search).has("test") || storage.get("little-haven-debug") === "1") window.LittleHaven = { getState: () => state, version: 3, R, ogUnrepresentable, setMode, selectHotbar2D, renderHotbar2D, renderBuildPicker2D, selectBuildItem2D, currentHeld2D, heldTool2D, harvestWildFlower2D, harvestTree2D, harvestRock2D, collectFirefly2D, processPendingSpawns2D, plantSaplingAt2D, saplingPlacementValid2D, wildFlowersNow, treeNodesNow, rockNodesNow, fireflySpawnsNow, currentQuest, advanceQuests, evaluateProgression, changeArea,            portalInteract, lagoonPortalInteract, farmPortalInteract, farmReturnInteract, ensureFarmAnimals2D, farmAnimalAt, collectFarmAnimal2D, cookRecipe2D, cookAtOven2D, eatFood2D, consumeSeed2, COOK_RECIPES, CROP_TYPES, FOOD_TYPES, FARM_PORTAL, FARM_SPAWN, FARM_RETURN, FARM_QUEST_STEPS, spriteHit2D, useAbility, craftDeco2D, craftBlock2D, placeBlockAt2D, upgradeTool2D, craftCosmetic2D, acceptSideQuest2D, ownedPetIds, activePetIds, totalBonds, listSlots: () => listSlots2D(), activeSlot: () => activeSlot, switchSlot: (n, f) => switchSlot2D(n, f), deleteSlot: (n) => deleteSlot2D(n), resetSave: () => doReset(), saveGame: () => saveGame(false), markDirty: () => markDirty(), renderSlots: () => renderSlots2D(), sanitizeState, startFishing2D, reelFishing2D, feedAnimal2D, canFeedAnimal2D, feedTargetedAnimal2D, sellItem2D, buySeed2D, buySapling2D, sellPriceFor2D, undoBuild2D, redoBuild2D, removeTopBlock2D, updateDailyTick2D, computeSaveChecksum, spawnBlockedByObject2D, DAILY_GOALS, ACHIEV_DEFS, CHAPTER_DEFS };
  viewW = window.innerWidth || 800;
  viewH = window.innerHeight || 600;
  requestAnimationFrame(frame);
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}








})();
