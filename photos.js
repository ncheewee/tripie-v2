'use strict';
/* Tripie best-match photo finder: Wikipedia lead image + Wikimedia Commons search (+ category siblings) + Openverse.
   All endpoints are keyless and CORS-open, so this runs straight from the browser. */
(function(g){
const CW='https://commons.wikimedia.org/w/api.php?format=json&formatversion=2&origin=*&action=query&';
const WP='https://en.wikipedia.org/w/api.php?format=json&formatversion=2&origin=*&action=query&';
const STOP=new Set('a an the at in on of to for and or with visit go trip near nearby by from our my we lunch dinner breakfast brunch snack stop check checkin drive walk'.split(' '));
const JUNK=/logo|icon|\bmap\b|maps\b|flag|diagram|chart|coat[_ ]of[_ ]arms|signature|stub|locator|poster|banner|screenshot|\bseal\b|emblem|floor ?plan|timetable|ticket|receipt|menu\b|\.tiff?$|\.pdf$|\.svg$|\.gif$/i;
const GENERIC_CAT=/photograph|uploaded|files|self-published|cc-|license|media|panoram|korea$|south korea|asia|views? of|by (year|country|city|date)/i;
const plain=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#0?39;/g,"'").replace(/&[a-z]+;/g,' ').replace(/\s+/g,' ').trim();
const words=t=>String(t||'').toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const sig=t=>words(t).filter(w=>(w.length>1||/[^\x00-\x7f]/.test(w))&&!STOP.has(w));
function req(url,o){const c=new AbortController(),t=setTimeout(()=>c.abort(),o.timeout||7000);
 if(o.signal){if(o.signal.aborted)c.abort();else o.signal.addEventListener('abort',()=>c.abort(),{once:true})}
 return fetch(url,{signal:c.signal,headers:o.headers||{}}).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).finally(()=>clearTimeout(t))}
const thumbOf=(u,w)=>u?u.replace(/\/\d+px-/,'/'+w+'px-').split('?')[0]:u;
function fromCommons(p,kind,pos){const i=p.imageinfo&&p.imageinfo[0];if(!i||!/^image\/(jpeg|png|webp)$/.test(i.mime||''))return null;
 const m=i.extmetadata||{},name=String(p.title||'').replace(/^File:/,'').replace(/\.[a-z0-9]+$/i,'').replace(/_/g,' ');
 const desc=plain(m.ImageDescription&&m.ImageDescription.value),cats=(p.categories||[]).map(c=>c.title.replace(/^Category:/,''));
 const art=plain(m.Artist&&m.Artist.value),lic=plain(m.LicenseShortName&&m.LicenseShortName.value);
 const src=(i.thumburl||i.url).split('?')[0];
 return{src,thumb:thumbOf(src,330),w:i.width,h:i.height,name,text:(name+' '+desc+' '+cats.join(' ')).toLowerCase(),cats,
  alt:desc||name,credit:[art&&art.slice(0,60),lic].filter(Boolean).join(' · ')||'Wikimedia Commons',creditUrl:i.descriptionurl||'',kind,pos}}
const CPROP='&prop=imageinfo|categories&clshow=!hidden&cllimit=max&iiprop=url|size|mime|extmetadata&iiextmetadatafilter=Artist|LicenseShortName|ImageDescription&iiurlwidth=960';
async function commons(q,o,kind){const j=await req(CW+'generator=search&gsrnamespace=6&gsrlimit=15&gsrsearch='+encodeURIComponent(q+' filetype:bitmap')+CPROP,o);
 return((j.query&&j.query.pages)||[]).map(p=>fromCommons(p,kind||'search',p.index||99)).filter(Boolean)}
async function wikiLead(q,toks,o){const j=await req(WP+'generator=search&gsrlimit=4&gsrsearch='+encodeURIComponent(q)+'&prop=pageimages&piprop=name',o);
 const names=((j.query&&j.query.pages)||[]).filter(p=>p.pageimage&&toks.every(t=>words(p.title).join(' ').includes(t))).sort((a,b)=>a.index-b.index).slice(0,1).map(p=>'File:'+p.pageimage);
 if(!names.length)return[];const k=await req(CW+'titles='+encodeURIComponent(names.join('|'))+CPROP,o);
 const order=n=>names.indexOf((n||'').replace(/ /g,'_'))<0?names.indexOf(n):names.indexOf(n.replace(/ /g,'_'));
 return((k.query&&k.query.pages)||[]).map((p,x)=>fromCommons(p,'wiki',x)).filter(Boolean)}
async function openverse(q,o){const j=await req('https://api.openverse.org/v1/images/?page_size=12&mature=false&category=photograph&q='+encodeURIComponent(q),o);
 return(j.results||[]).filter(r=>r.url&&/^https:/.test(r.url)&&r.thumbnail&&(!r.width||r.width>=600)).map((r,x)=>({src:r.url,thumb:r.thumbnail,w:r.width||0,h:r.height||0,name:r.title||'',
  text:((r.title||'')+' '+(r.tags||[]).map(t=>t.name).join(' ')).toLowerCase(),cats:[],alt:r.title||'',
  credit:[r.creator,(r.license||'').toUpperCase()+(r.license_version?' '+r.license_version:'')].filter(Boolean).join(' · '),creditUrl:r.foreign_landing_url||'',kind:'ov',pos:x}))}
async function siblings(top,toks,cityW,o){const cw=new Set(cityW),ok=w=>w.length>2&&!STOP.has(w)&&!cw.has(w),own=new Set(words(top.name+' '+top.alt).filter(ok));
 let best=null,bs=0;for(const c of top.cats){if(GENERIC_CAT.test(c))continue;const s=words(c).filter(w=>own.has(w)).length;if(s>bs){bs=s;best=c}}
 if(!best)return[];const j=await req(CW+'generator=categorymembers&gcmtype=file&gcmlimit=24&gcmtitle='+encodeURIComponent('Category:'+best)+CPROP,o);
 return((j.query&&j.query.pages)||[]).map((p,x)=>fromCommons(p,'cat',x)).filter(Boolean)}
const CITYQ=c=>({'High1':'High1 Resort','Busan':'Busan','Seoul':'Seoul','Singapore':'Singapore'}[c]||c);
function cityTerms(label){return String(label||'').split('→').map(s=>s.trim()).filter(Boolean).map(CITYQ)}
const GENERIC=new Set('cafe cafes coffee restaurant restaurants food shop shops store bar hotel stay tour show ride view'.split(' '));
async function find(title,cities,o={}){const toks=sig(title);if(!toks.length)return[];
 cities=(cities||[]).slice(0,2);const cityW=words(cities.join(' ')),c0=cities[0]||'Korea',max=o.max||6;
 const seen=new Map(),ok=p=>p.then(l=>l,()=>[]);
 const add=(list,gate,need,mustPlace)=>{for(const c of list||[]){if(!c||!c.w||c.w<600)continue;const ar=c.w/c.h;if(ar<.5||ar>2.6||JUNK.test(c.name))continue;
  const hw=words(c.kind==='ov'?c.name:c.text),has=t=>hw.some(w=>w===t||(t.length>2&&w.startsWith(t))),tm=toks.filter(has).length/toks.length,gm=gate.filter(has).length/gate.length;
  const place=cityW.concat(['korea']).some(w=>w.length>2&&c.text.includes(w))?1:0;
  if(c.kind!=='cat'&&gm<need)continue;if(mustPlace&&!place)continue;
  const bonus={wiki:3,search:2,cat:gm>=need?2:.8,ov:.5}[c.kind]||0;
  c.score=(c.kind==='cat'&&gm<need?0:tm*10)+place+bonus+Math.min(c.w,4000)/4000-(c.pos||0)*.04;
  const k=c.src.replace(/\d+px-/,'');const p=seen.get(k);if(!p||p.score<c.score)seen.set(k,c)}};
 const run=async(gate,need)=>{const base=gate.join(' ');
  const jobs=[ok(commons(base+' '+c0,o)),ok(wikiLead(base+' '+c0,gate,o)),ok(openverse(base+' '+c0,o))];if(cities[1])jobs.push(ok(commons(base+' '+cities[1],o)));
  const[cA,wl,ov,cB]=await Promise.all(jobs);add(wl,gate,need);add(cA,gate,need);add(cB||[],gate,need);add(ov,gate,need);
  if(seen.size<3){const[k,a]=await Promise.all([ok(commons(base+' Korea',o)),ok(commons(base,o))]);add(k,gate,need);add(a,gate,need)}};
 await run(toks,toks.length===1?1:.6);
 if(seen.size===0){ // relax: drop generic words, then try the most distinctive single words
  const d=toks.filter(t=>!GENERIC.has(t));const tries=[];if(d.length&&d.length<toks.length)tries.push(d);
  if(toks.length>1)tries.push(...[...(d.length?d:toks)].filter(t=>t.length>=4).sort((a,b)=>b.length-a.length).slice(0,2).map(t=>[t]));
  for(const g2 of tries){if(seen.size>=3)break;const jobs=[ok(commons(g2.join(' ')+' '+c0,o)),ok(commons(g2.join(' ')+' Korea',o))];const[a,b]=await Promise.all(jobs);add(a,g2,1,true);add(b,g2,1,true)}}
 if(seen.size<max&&seen.size>0){const best=[...seen.values()].filter(c=>c.kind!=='ov').sort((a,b)=>b.score-a.score)[0];
  if(best&&best.cats.length)add(await ok(siblings(best,toks,cityW,o)),toks,.5)}
 const out=[],per={};for(const c of[...seen.values()].sort((a,b)=>b.score-a.score)){const k=c.credit.split(' · ')[0];if((per[k]=(per[k]||0)+1)>2)continue;out.push(c)}
 return out.slice(0,max).map(({src,thumb,alt,credit,creditUrl,w,h,kind,score})=>({src,thumb,alt:String(alt).slice(0,120),credit,creditUrl,w,h,kind,score:+score.toFixed(2)}))}
g.TripiePhotos={find,cityTerms,sig}})(typeof window!=='undefined'?window:globalThis);
