const V='movehub-1.2.0';
const ASSETS=['./','index.html','manifest.webmanifest','css/style.css','js/app.js','js/apps.js','js/training.js','js/history.js','js/chatgpt.js','js/personal.js','js/home.js','js/domain/home.js','fonts/Montserrat-VF.woff','fonts/DMSans-VF.woff','js/domain/habits.js','js/domain/report.js','js/domain/progression.js','js/domain/dates.js','js/domain/calendar.js','js/domain/validate.js','js/data/db.js','js/data/backup.js','icons/icon.svg','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(ASSETS))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).catch(()=>e.request.mode==='navigate'?caches.match('index.html'):Response.error())));
});
