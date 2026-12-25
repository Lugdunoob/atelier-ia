// Coquille de l'appli, servie d'un seul bloc depuis le cache : jamais deux versions mélangées.
// NOM est rempli par publier.py (empreinte des fichiers). Les données ne passent jamais par ce cache.
const NOM='atelier-6b085f7e4235',F=['./','style.css','app.js','donnees.js','police.woff2','manifest.webmanifest','icone-192.png','icone-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(NOM).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'}))))));
self.addEventListener('message',e=>{if(e.data==='prendre')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('atelier-')&&n!==NOM).map(n=>caches.delete(n))))));
// Partage depuis une autre appli Android : gardé sur l'appareil, jamais envoyé au serveur ni mis dans l'adresse.
const recu=async q=>{const f=await q.formData(),t=['title','text','url'].map(k=>f.get(k)||'');await(await caches.open('partage')).put('partage',new Response(JSON.stringify(t)));return Response.redirect('./#partage',303)};
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method==='POST'&&u.origin===location.origin&&u.pathname.endsWith('/partage'))return e.respondWith(recu(e.request));
 if(e.request.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith(caches.open(NOM).then(c=>c.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
