import { readdirSync, writeFileSync } from "node:fs";
const assets = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./192.png",
  "./512.png",
  ...readdirSync("dist/assets").map((file) => "./assets/" + file),
];
writeFileSync(
  "dist/sw.js",
  `
const prefix='boardsnake-'+self.registration.scope
const version=prefix+'-${Date.now()}'
self.oninstall=e=>e.waitUntil(caches.open(version).then(cache=>cache.addAll(${JSON.stringify(assets)})))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix+'-')&&k!==version).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(version).then(async cache=>await cache.match(e.request,{ignoreSearch:true,ignoreVary:true})||fetch(e.request)))}
`,
);
