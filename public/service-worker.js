const CACHE="little-haven-v3";
const ASSETS=["./", "index.html", "manifest.json", "css/style.css", "js/part01.js", "js/part02.js", "js/part03.js", "js/part04.js", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));self.skipWaiting();});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("little-haven")&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",e=>{if(e.request.method==="GET")e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(c=>c||fetch(e.request)));});
