// Données : copie locale d'abord, puis échange avec le dépôt privé GitHub.
// content/*.json : écrit par Claude, lu ici. user/etat.json : écrit ici, lu par Claude.
const Donnees=(()=>{
const h=location.hostname,proprio=/\.github\.io$/.test(h)?h.split('.')[0]:'test';
const depot=proprio+'/atelier-ia-donnees',API='https://api.github.com/repos/'+depot+'/contents/';
const COLS=['progress','days','checkups','notes','scores','liens'];
const lire=(k,d)=>{try{return JSON.parse(localStorage.getItem('atelier-'+k))??d}catch{return d}};
const ecrire=(k,v)=>{try{localStorage.setItem('atelier-'+k,JSON.stringify(v));return true}catch{return false}};
let U=lire('etat',{}),C=lire('contenu',{}),cle=lire('cle',''),attente=lire('attente',0),derniere=lire('synchro','');
let serie=0,erreur=null,encours=null,timer,suivre=()=>{};const ecoute={};

const docs=c=>c==='content'?Object.entries(C).map(([id,x])=>({id,data:()=>x.data})):Object.entries(U[c]||{}).filter(([,d])=>!d._x).map(([id,{_t,...d}])=>({id,data:()=>d}));
const prevenir=c=>(ecoute[c]||[]).forEach(f=>f({docs:docs(c)}));
const tout=()=>['content',...COLS].forEach(prevenir);
// Fusion document par document : la modification la plus récente gagne.
const fusion=(a,b)=>{const r={};for(const c of COLS){r[c]={...a?.[c]};for(const[i,d]of Object.entries(b?.[c]||{})){const o=r[c][i],n=!o||(d._t||0)>(o._t||0)?d:o;
 // Journée : deux appareils ont pu cocher des activités différentes.
 r[c][i]=c==='days'&&o&&n.kinds?{...n,kinds:{...(n===d?o:d).kinds,...n.kinds}}:n}}return r};
const programmer=()=>{clearTimeout(timer);timer=setTimeout(sync,4000)};
const poser=(chemin,d)=>{const[c,i]=chemin.split('/');U=lire('etat',U);const V={...U,[c]:{...U[c],[i]:{...d,_t:Math.max(Date.now(),(U[c]?.[i]?._t||0)+1)}}};
 if(!ecrire('etat',V))throw new Error('Stockage plein');U=V;ecrire('attente',attente=lire('attente',0)+1);prevenir(c);suivre();programmer()};

async function api(chemin,opt={}){const r=await fetch(API+chemin,{cache:'no-store',signal:AbortSignal.timeout(20000),...opt,headers:{Authorization:'Bearer '+cle,Accept:'application/vnd.github+json'}});
 if(!r.ok)throw Object.assign(new Error('GitHub '+r.status),{status:r.status});return r.json()}
const decoder=x=>{try{return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(x.content.replace(/\s/g,'')),c=>c.charCodeAt(0))))}catch{throw Object.assign(new Error('Illisible'),{status:'illisible'})}};
const encoder=o=>{let s='';new TextEncoder().encode(JSON.stringify(o,null,1)).forEach(b=>s+=String.fromCharCode(b));return btoa(s)};

const meme=n=>{if(n!==serie)throw Object.assign(new Error('Délié'),{delie:true})};
async function descendre(n){const L=(await api('content')).filter(f=>/\.json$/.test(f.name)),N={};let casse=null;
 // Un fichier illisible garde son ancienne version et ne bloque pas les autres.
 for(const f of L){const id=f.name.slice(0,-5);if(C[id]?.sha===f.sha){N[id]=C[id];continue}
  try{N[id]={sha:f.sha,data:decoder(await api('content/'+f.name))}}catch(e){if(e.status!=='illisible')throw e;casse=e;if(C[id])N[id]=C[id]}}
 meme(n);if(Object.keys({...N,...C}).some(k=>N[k]?.sha!==C[k]?.sha)){C=N;ecrire('contenu',C);prevenir('content')}
 if(casse)throw casse}
async function monter(n){for(let essai=0;;essai++){
 let d={},sha;try{const f=await api('user/etat.json');sha=f.sha;d=decoder(f)}catch(e){if(e.status!==404)throw e}
 meme(n);const a=lire('attente',attente),avant=JSON.stringify(U);U=fusion(d,lire('etat',U));if(JSON.stringify(U)!==avant){ecrire('etat',U);COLS.forEach(prevenir)}
 if(!a)return;
 try{await api('user/etat.json',{method:'PUT',body:JSON.stringify({message:'Progression',content:encoder(U),...(sha?{sha}:{})})})}
 catch(e){if((e.status===409||e.status===422)&&essai<3)continue;throw e}
 meme(n);if(lire('attente',0)===a)ecrire('attente',attente=0);else programmer();return}}
// Les actes partent d'abord : un souci de contenu ne doit pas les retenir.
function sync(){if(!cle)return Promise.resolve(false);if(encours)return encours;clearTimeout(timer);const n=serie;
 const p=(async()=>{try{await monter(n);await descendre(n);erreur=null;derniere=new Date().toISOString();ecrire('synchro',derniere);return true}
 catch(e){if(!e.delie)erreur=e;return false}finally{if(encours===p)encours=null;suivre()}})();encours=p;suivre();return p}

document.addEventListener('visibilitychange',()=>{if(!document.hidden||attente)sync()});addEventListener('online',sync);
// Un autre onglet a écrit : reprendre sa version.
addEventListener('storage',e=>{if(!/^atelier-/.test(e.key||''))return;U=lire('etat',{});C=lire('contenu',{});cle=lire('cle','');attente=lire('attente',0);derniere=lire('synchro','');tout();suivre()});

return{depot,sync,
 collection:c=>({onSnapshot(f){(ecoute[c]??=[]).push(f);f({docs:docs(c)})}}),
 doc:p=>({set:async d=>poser(p,d),delete:async()=>poser(p,{_x:1})}),
 etat:()=>({relie:!!cle,attente:!!attente,erreur,encours:!!encours,derniere}),
 onEtat(f){suivre=f},
 // Changer de clé garde les actions en attente ; en cas d'échec, l'ancienne clé reste.
 async relier(k){const ancienne=cle,avant=erreur;if(encours)await encours;cle=k;ecrire('attente',attente=lire('attente',0)+1);
  if(await sync()||erreur?.status==='illisible'){ecrire('cle',cle);suivre();return}
  const e=erreur;cle=ancienne;erreur=ancienne?avant:null;suivre();throw e},
 delier(){serie++;encours=null;clearTimeout(timer);for(const k of['etat','contenu','cle','attente','synchro','seance'])localStorage.removeItem('atelier-'+k);U={};C={};cle='';attente=0;derniere='';erreur=null;tout();suivre()}}
})();
