'use strict';
const $=s=>document.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SB='https://udajruwgcbshupsvoocn.supabase.co/rest/v1',SBK='sb_publishable_8XaJxJGZPLXfbfUGH68E9Q_yWyQzcN2';
const TRIP='korea-dec-2026',TZ='Asia/Seoul',NAME='tripie.name.v1',P=new URLSearchParams(location.search);
const CLASSIC='https://ncheewee.github.io/trips/?trip=korea-dec-2026&view=share';
const CATS={food:['🍜','Food'],sightseeing:['📸','Sightseeing'],shopping:['🛍️','Shopping'],ski:['⛷️','Ski'],cafe:['☕','Cafe'],transport:['🚆','Transport'],other:['✨','Other']};
const CATPHOTO={food:'food',sightseeing:'winter',shopping:'shopping',ski:'ski',cafe:'cafe',transport:'ktx',other:'seoul'};
const FALLBACK={'sq616-arr':'haeundae','abnb-busan-out':'haeundae','abnb-mangwon-out':'seoul','drive-high1':'ski','high1-out':'ski','drive-seoul':'winter','abnb-jongno-out':'winter'};
const KIND={booking:'Booking',plan:'Plan',added:'Added'};
const CITY=d=>d<'2026-12-14'?'Singapore':d<'2026-12-18'?'Busan':d==='2026-12-18'?'Busan → Seoul':d<'2026-12-21'?'Seoul':d<'2026-12-24'?'High1':d==='2026-12-24'?'High1 → Seoul':'Seoul';
const CITYPHOTO=d=>{const c=CITY(d);return c.startsWith('High1')?'ski':c.startsWith('Busan')?'haeundae':c==='Singapore'?'seoul':'winter'};
const dayKey=(iso,tz)=>new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(iso));
const fmtDay=d=>{const x=new Date(d+'T12:00:00Z');return{w:x.toLocaleDateString('en-GB',{weekday:'short',timeZone:'UTC'}),n:x.getUTCDate(),long:x.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})}};
const fmtTime=(iso,tz)=>new Date(iso).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:tz})+' '+({'Asia/Seoul':'KST','Asia/Singapore':'SGT'}[tz]||'');
const ago=iso=>{const s=(Date.now()-new Date(iso))/1e3;return s<60?'just now':s<3600?Math.round(s/60)+'m ago':s<86400?Math.round(s/3600)+'h ago':new Date(iso).toLocaleDateString('en-GB',{day:'numeric',month:'short'})};
const me=()=>localStorage.getItem(NAME)||'';
let TRIPD=null,PH={},ITEMS=[],ENG=[],DAYS=[],TODAY='',day='',idx=0,CARDS=[],PENDING=0,suppress=false;
const deck=$('#deck');
try{ITEMS=JSON.parse(localStorage.getItem('tv2.items')||'[]');ENG=JSON.parse(localStorage.getItem('tv2.eng')||'[]')}catch(e){}
const persist=()=>{try{localStorage.setItem('tv2.items',JSON.stringify(ITEMS.map(strip)));localStorage.setItem('tv2.eng',JSON.stringify(ENG))}catch(e){}};
function strip(r){const{_p,...o}=r;return o}
async function sb(path,opt={}){PENDING++;try{const r=await fetch(SB+path,{...opt,cache:'no-store',headers:{apikey:SBK,'Content-Type':'application/json',Prefer:'return=representation',...(opt.headers||{})}});
 if(!r.ok){const e=new Error(r.status+' '+await r.text());e.status=r.status;throw e}return r.status===204?null:r.json()}finally{PENDING--}}

/* ---------- toast with undo ---------- */
let tt;function toast(msg,undo){const t=$('#toast');t.innerHTML='<span>'+esc(msg)+'</span>'+(undo?'<button type="button">Undo</button>':'');t.classList.add('on');clearTimeout(tt);
 if(undo)t.querySelector('button').onclick=()=>{t.classList.remove('on');undo()};tt=setTimeout(()=>t.classList.remove('on'),undo?8000:2200)}

/* ---------- cards ---------- */
function photosOf(it){if(it.photos&&it.photos.length)return it.photos;if(it.id==='car-return'){const p=TRIPD.items.find(x=>x.id==='car-pickup');if(p&&p.photos)return p.photos}
 const f=FALLBACK[it.id];return f&&PH[f]?[PH[f]]:[]}
function cardsFor(d){const base=TRIPD.items.filter(i=>dayKey(i.start,i.tz||TZ)===d).sort((a,b)=>a.start.localeCompare(b.start))
  .map((it,i)=>({key:it.id,kind:it.plan?'plan':'booking',it,pos:(i+1)*10,title:it.title,time:fmtTime(it.start,it.tz||TZ),photos:photosOf(it)}));
 const hidden=new Set(ITEMS.filter(r=>r.base_item_id&&r.status==='removed').map(r=>r.base_item_id));
 const added=ITEMS.filter(r=>!r.base_item_id&&r.day===d&&r.status==='active').map(r=>({key:'u:'+r.id,kind:'added',row:r,pos:+r.position,title:r.title,time:r.time_label||'',photos:PH[CATPHOTO[r.category||'other']]?[PH[CATPHOTO[r.category||'other']]]:[]}));
 return[...base.filter(c=>!hidden.has(c.key)),...added].sort((a,b)=>a.pos-b.pos||String(a.key).localeCompare(String(b.key)))}
const active=()=>CARDS[idx]||{key:'day:'+day,title:'Free day · '+fmtDay(day).long,free:true};

/* ---------- tabs ---------- */
function renderTabs(){$('#tabs').innerHTML=DAYS.map(d=>{const f=fmtDay(d),n=cardsFor(d).length;
 return '<button role="tab" type="button" class="tab'+(d===day?' on':'')+(d<TODAY?' past':'')+(d===TODAY?' today':'')+'" data-day="'+d+'" aria-selected="'+(d===day)+'"><span class="dw">'+f.w+' <b>'+f.n+'</b></span><span class="cty">'+esc(CITY(d).replace(' → ','→'))+'</span><span class="dots" aria-label="'+n+' activities">'+(n?'<i></i>'.repeat(Math.min(n,5)):'<i class="o"></i>')+'</span></button>'}).join('')}
function anchorTabs(){const a=TODAY<DAYS[0]?DAYS[0]:TODAY>DAYS[DAYS.length-1]?DAYS[0]:TODAY;const t=$('#tabs [data-day="'+a+'"]');if(t)$('#tabs').scrollLeft=t.offsetLeft-10}
function ensureTab(){const t=$('#tabs .tab.on'),s=$('#tabs');if(!t)return;if(t.offsetLeft<s.scrollLeft||t.offsetLeft+t.offsetWidth>s.scrollLeft+s.clientWidth)s.scrollTo({left:t.offsetLeft-10,behavior:'smooth'})}

/* ---------- deck ---------- */
const slot=(i,a,b)=>'<div class="slot"><button type="button" class="plus" data-ins="'+i+'" aria-label="Add an activity '+(a&&b?'between '+esc(a.title)+' and '+esc(b.title):a?'after '+esc(a.title):b?'before '+esc(b.title):'on this day')+'">＋</button></div>';
function rowsHTML(c){if(c.kind==='added'){const r=c.row;return[['When',r.time_label||'Any time'],['Vibe',(CATS[r.category]||CATS.other).join(' ')],['Added by',r.author],['Added',ago(r.created_at||new Date().toISOString())]]}
 const it=c.it,rows=[...(it.card||[])];if(it.address)rows.push(['Address',it.address,'map']);return rows}
function detailsHTML(c,ph){const it=c.it||{},rows=rowsHTML(c);
 const cr=[...new Map(ph.filter(p=>p.credit).map(p=>[p.credit,p])).values()].map(p=>p.creditUrl?'<a target="_blank" rel="noopener" href="'+esc(p.creditUrl)+'">'+esc(p.credit)+'</a>':esc(p.credit));
 return '<div class="dp" role="dialog" aria-label="Details: '+esc(c.title)+'"><div class="dph"><b>'+esc(c.title)+'</b><button type="button" class="x" data-undet aria-label="Close details">✕</button></div>'
 +(it.subtitle?'<p class="dsub">'+esc(it.subtitle)+'</p>':'')+(c.row&&c.row.notes?'<p class="dsub">'+esc(c.row.notes)+'</p>':'')
 +(rows.length?'<div class="rows">'+rows.map(([k,v,m])=>'<div class="r"><span class="k">'+esc(k)+'</span><span class="v">'+(m==='map'?'<a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(v)+'">'+esc(v)+'</a>':esc(v))+'</span><button type="button" class="cp" data-copy="'+esc(v)+'">Copy</button></div>').join('')+'</div>':'')
 +((it.links||[]).length||it.address?'<div class="lks">'+(it.links||[]).map(l=>'<a class="chip lk" target="_blank" rel="noopener" href="'+esc(l.url)+'">'+esc(l.label)+' ↗</a>').join('')+(it.address?'<a class="chip lk" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(it.address)+'">Map ↗</a>':'')+'</div>':'')
 +(it.note?'<p class="dnote">'+esc(it.note)+'</p>':'')+(cr.length?'<p class="cred">📷 '+cr.join(' · ')+'</p>':'')+'</div>'}
function cardHTML(c,i,n){const ph=c.photos.length?c.photos:[PH[CITYPHOTO(day)]].filter(Boolean);
 const sub=c.kind==='added'?(c.row.notes||''):(c.it.subtitle||'');
 const chips=c.kind==='added'?[(CATS[c.row.category]||CATS.other).join(' '),'by '+c.row.author]:[CITY(day),c.it.provider].filter(Boolean);
 return '<article class="card k-'+c.kind+'" data-i="'+i+'" data-key="'+esc(c.key)+'" aria-roledescription="slide" aria-label="'+(i+1)+' of '+n+': '+esc(c.title)+'">'
 +'<div class="pics" data-pics>'+ph.map((p,j)=>'<img src="'+esc(p.src)+'" alt="'+esc(p.alt||c.title)+'" decoding="async"'+(j?' loading="lazy"':'')+' class="'+(j?'':'on')+'">').join('')+'</div>'
 +'<div class="scrim t"></div><div class="scrim b"></div>'
 +'<div class="ov top">'+(c.time?'<span class="tb">'+esc(c.time)+'</span>':'')+'<span class="tp '+c.kind+'">'+KIND[c.kind]+'</span><span class="sp"></span>'
 +(ph.length>1?'<span class="pd">'+ph.map((_,j)=>'<button type="button" class="'+(j?'':'on')+'" data-ph="'+j+'" aria-label="Photo '+(j+1)+'"></button>').join('')+'</span>':'')
 +'<button type="button" class="rm" data-rm aria-label="Remove this card (undo available)">✕</button></div>'
 +'<div class="ov bot"><h2>'+esc(c.title)+'</h2>'+(sub?'<p class="sub">'+esc(sub)+'</p>':'')+'<div class="chips">'+chips.map(x=>'<span class="chip">'+esc(x)+'</span>').join('')+'<button type="button" class="chip det" data-det>Details ↑</button></div></div>'
 +detailsHTML(c,ph)+'</article>'}
function freeHTML(){const ph=PH[CITYPHOTO(day)],f=fmtDay(day);
 return '<article class="card free" data-i="0" aria-roledescription="slide" aria-label="Free day"><div class="pics"><img class="on" src="'+esc(ph.src)+'" alt="'+esc(ph.alt)+'"></div><div class="scrim t"></div><div class="scrim b"></div>'
 +'<div class="ov top"><span class="tb">'+f.long+'</span><span class="tp free">Free day</span></div>'
 +'<div class="fc"><div class="fcity">'+esc(CITY(day))+'</div><h2>Nothing planned yet</h2><p>A blank page in Korea. Add a food stop, a sight or a cosy cafe for everyone to 👍.</p><button type="button" class="bigplus" data-ins="0">＋ Add an activity for this day</button><p class="cred">📷 '+esc(ph.credit||'')+'</p></div></article>'}
function cardEls(){return $$('#deck .card')}
function offsetFor(el){return el.offsetLeft-(deck.clientWidth-el.offsetWidth)/2}
function renderDeck(keepKey){CARDS=cardsFor(day);const n=CARDS.length;let h='';
 if(!n)h=slot(0,null,null)+freeHTML()+slot(1,null,null);
 else{h=slot(0,null,CARDS[0]);CARDS.forEach((c,i)=>{h+=cardHTML(c,i,n)+slot(i+1,c,CARDS[i+1]||null)})}
 deck.innerHTML=h;let k=keepKey?CARDS.findIndex(c=>c.key===keepKey):0;if(k<0)k=Math.min(idx,Math.max(0,n-1));idx=k;
 const el=cardEls()[idx];if(el)deck.scrollLeft=offsetFor(el);updateActive()}
function go(i){const els=cardEls();i=Math.max(0,Math.min(els.length-1,i));if(els[i])deck.scrollTo({left:offsetFor(els[i]),behavior:'smooth'})}
function updateActive(){const n=Math.max(CARDS.length,1);$('#counter').innerHTML='<span>'+(idx+1)+' / '+n+'</span>'+(n>1?'<span class="cd">'+Array.from({length:n},(_,i)=>'<i class="'+(i===idx?'on':'')+'"></i>').join('')+'</span>':'');
 $$('#deck .card').forEach((c,i)=>c.classList.toggle('act',i===idx));$('#prev').disabled=idx<=0;$('#next').disabled=idx>=n-1;renderBar()}
let raf=0;deck.addEventListener('scroll',()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{const mid=deck.scrollLeft+deck.clientWidth/2;let b=0,bd=1e9;cardEls().forEach((c,i)=>{const d=Math.abs(c.offsetLeft+c.offsetWidth/2-mid);if(d<bd){bd=d;b=i}});if(b!==idx){idx=b;updateActive()}})},{passive:true});

/* ---------- engagement bar ---------- */
function engFor(k){return ENG.filter(e=>e.card_key===k)}
function renderBar(){const k=active().key,e=engFor(k),likes=e.filter(x=>x.kind==='like'),talk=e.filter(x=>x.kind!=='like'),mine=!!me()&&likes.some(l=>l.author.toLowerCase()===me().toLowerCase());
 const lb=$('#like');lb.innerHTML='👍 <b>'+likes.length+'</b>';lb.classList.toggle('on',mine);lb.setAttribute('aria-pressed',mine);lb.title=likes.map(l=>l.author).join(', ')||'Be the first to like';
 $('#talk').innerHTML='💬 <b>'+talk.length+'</b><span>· '+(talk.length?esc(talk[talk.length-1].author)+': '+esc(talk[talk.length-1].body):'Ask or comment…')+'</span>'}

/* ---------- sheets ---------- */
function openSheet(html,bind){const el=document.createElement('div');el.className='sh';el.innerHTML='<div class="panel" role="dialog" aria-modal="true"><div class="grab"></div>'+html+'</div>';document.body.appendChild(el);
 const close=()=>{el.classList.add('out');setTimeout(()=>el.remove(),180)};el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-close]'))close()});el._close=close;bind&&bind(el,close);
 setTimeout(()=>el.querySelector('input:not([type=radio]):not([type=hidden]),textarea')?.focus({preventScroll:true}),80);return el}
function askName(){return new Promise(res=>{let done=false;openSheet('<form><h3>Hi! What’s your first name?</h3><p class="muted">So the family knows who added, liked or asked. Asked once on this phone.</p><label class="fld"><span>First name</span><input name="n" maxlength="40" required autocomplete="given-name"></label><div class="acts"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn pri">Save</button></div></form>',
 (el,close)=>{el.querySelector('form').onsubmit=e=>{e.preventDefault();const n=new FormData(e.target).get('n').trim();if(!n)return;localStorage.setItem(NAME,n);done=true;res(n);close()};new MutationObserver((m,o)=>{if(!el.isConnected){o.disconnect();if(!done)res('')}}).observe(document.body,{childList:true})})})}
async function needName(){return me()||await askName()}

/* ---------- add / remove / undo ---------- */
function posFor(i){const a=CARDS[i-1],b=CARDS[i];return a&&b?(a.pos+b.pos)/2:a?a.pos+10:b?b.pos-10:10}
function insertSheet(i){const a=CARDS[i-1],b=CARDS[i],f=fmtDay(day),pos=posFor(i);
 const ctx=a&&b?'Between “'+a.title+'” and “'+b.title+'”':a?'After “'+a.title+'”':b?'Before “'+b.title+'”':'Free day';
 openSheet('<form id="insf"><h3>Add an activity · '+f.long+'</h3><p class="ctx">📍 '+esc(ctx)+'</p>'
 +'<label class="fld"><span>What</span><input name="title" maxlength="160" required placeholder="e.g. Hotteok at BIFF Square"></label>'
 +'<div class="fld"><span>Vibe · picks the photo</span><div class="pills">'+Object.entries(CATS).map(([k,[e,l]])=>'<label class="pill"><input type="radio" name="cat" value="'+k+'"'+(k==='sightseeing'?' checked':'')+'><span>'+e+' '+l+'</span></label>').join('')+'</div></div>'
 +'<div class="two"><label class="fld"><span>Time (optional)</span><input name="time" type="time"></label><label class="fld"><span>Your name</span><input name="author" maxlength="40" required autocomplete="given-name" value="'+esc(me())+'"></label></div>'
 +'<label class="fld"><span>Note (optional)</span><input name="notes" maxlength="500" placeholder="Why, cost, booking tip…"></label>'
 +'<div class="acts"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn pri">＋ Add</button></div></form>',(el,close)=>{
 el.querySelector('form').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target),title=String(fd.get('title')).trim(),author=String(fd.get('author')).trim();if(!title||!author)return;localStorage.setItem(NAME,author);
  const t=String(fd.get('time')||'');const row={id:'tmp-'+Date.now(),trip_id:TRIP,day,position:pos,title,time_label:t?t+' KST':null,notes:String(fd.get('notes')||'').trim()||null,category:fd.get('cat')||'other',author,status:'active',base_item_id:null,created_at:new Date().toISOString()};
  ITEMS.push(row);close();refresh('u:'+row.id);toast('Added “'+title+'”',()=>setItem(row,'removed'));
  row._p=sb('/tripie_v2_items',{method:'POST',body:JSON.stringify((({id,created_at,_p,...o})=>o)(row))}).then(r=>{const old='u:'+row.id;Object.assign(row,r[0]);persist();const keep=active().key===old?'u:'+row.id:active().key;refresh(keep)}).catch(()=>{ITEMS=ITEMS.filter(x=>x!==row);refresh();toast('Couldn’t add — check connection')})}})}
async function setItem(row,status){row.status=status;persist();refresh(status==='active'?(row.base_item_id||'u:'+row.id):null);
 try{if(row._p)await row._p;await sb('/tripie_v2_items?id=eq.'+encodeURIComponent(row.id),{method:'PATCH',body:JSON.stringify({status})})}catch(e){toast('Couldn’t sync — will retry when online')}}
function removeCard(c){if(c.kind==='added'){setItem(c.row,'removed');toast('Removed “'+c.title+'”',()=>setItem(c.row,'active'));return}
 let row=ITEMS.find(r=>r.base_item_id===c.key);
 if(row)setItem(row,'removed');else{row={id:'tmp-'+Date.now(),trip_id:TRIP,day,position:0,title:null,author:me()||'Family',status:'removed',base_item_id:c.key};ITEMS.push(row);persist();refresh();
  row._p=sb('/tripie_v2_items',{method:'POST',body:JSON.stringify((({id,_p,...o})=>o)(row))}).then(r=>{Object.assign(row,r[0],{status:row.status});persist();if(row.status!=='removed')return sb('/tripie_v2_items?id=eq.'+row.id,{method:'PATCH',body:JSON.stringify({status:row.status})})}).catch(()=>loadAll())}
 toast('Removed “'+c.title+'”',()=>setItem(row,'active'))}
function refresh(keep){renderTabs();renderDeck(keep===undefined?active().key:keep)}

/* ---------- likes & talk ---------- */
async function toggleLike(){const k=active().key,n=await needName();if(!n)return;const mine=ENG.find(e=>e.card_key===k&&e.kind==='like'&&e.author.toLowerCase()===n.toLowerCase());
 if(mine){ENG=ENG.filter(e=>e!==mine);persist();renderBar();try{await sb('/tripie_v2_engagement?trip_id=eq.'+TRIP+'&card_key=eq.'+encodeURIComponent(k)+'&kind=eq.like&author=eq.'+encodeURIComponent(mine.author),{method:'DELETE'})}catch(e){}}
 else{const row={id:'tmp-'+Date.now(),trip_id:TRIP,card_key:k,kind:'like',body:null,author:n,created_at:new Date().toISOString()};ENG.push(row);persist();renderBar();
  try{const r=await sb('/tripie_v2_engagement',{method:'POST',body:JSON.stringify({trip_id:TRIP,card_key:k,kind:'like',author:n})});Object.assign(row,r[0]);persist()}catch(e){if(e.status!==409)toast('Couldn’t save like')}}}
const KINDS={comment:['💬','Comment'],question:['❓','Question'],suggestion:['💡','Suggestion']};
function talkHTML(k){const list=engFor(k).filter(e=>e.kind!=='like').sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at))),m=me().toLowerCase();
 return list.length?list.map(e=>'<li class="msg k-'+e.kind+'"><div class="mh"><span class="kb">'+KINDS[e.kind][0]+' '+KINDS[e.kind][1]+'</span><b>'+esc(e.author)+'</b><span class="muted"> · '+ago(e.created_at)+'</span>'+(m&&e.author.toLowerCase()===m?'<button type="button" class="del" data-del="'+esc(e.id)+'">Delete</button>':'')+'</div><p>'+esc(e.body)+'</p></li>').join(''):'<li class="empty">No messages yet. Ask a question, suggest a tweak or just say this looks fun.</li>'}
function talkSheet(){const c=active(),k=c.key;
 const el=openSheet('<div class="tk"><h3>'+esc(c.title)+'</h3><p class="muted">Family chat for this card · everyone sees it</p><ul class="msgs">'+talkHTML(k)+'</ul>'
 +'<form id="tkf"><div class="pills kinds">'+Object.entries(KINDS).map(([v,[e,l]],i)=>'<label class="pill"><input type="radio" name="kind" value="'+v+'"'+(i?'':' checked')+'><span>'+e+' '+l+'</span></label>').join('')+'</div>'
 +'<textarea name="body" maxlength="500" rows="2" required placeholder="Ask, comment or suggest…"></textarea>'+(me()?'':'<input name="author" maxlength="40" required placeholder="Your first name" autocomplete="given-name">')
 +'<div class="acts"><button type="button" class="btn ghost" data-close>Close</button><button class="btn pri">Post</button></div></form></div>',(el,close)=>{
 const redraw=()=>{el.querySelector('.msgs').innerHTML=talkHTML(k);const ul=el.querySelector('.msgs');ul.scrollTop=ul.scrollHeight};el._redraw=redraw;
 el.querySelector('.msgs').addEventListener('click',async e=>{const b=e.target.closest('[data-del]');if(!b)return;const row=ENG.find(x=>String(x.id)===b.dataset.del);if(!row)return;
  ENG=ENG.filter(x=>x!==row);persist();redraw();renderBar();try{await sb('/tripie_v2_engagement?id=eq.'+encodeURIComponent(row.id),{method:'DELETE'})}catch(_){}
  toast('Deleted your '+row.kind,async()=>{try{const r=await sb('/tripie_v2_engagement',{method:'POST',body:JSON.stringify({trip_id:row.trip_id,card_key:row.card_key,kind:row.kind,body:row.body,author:row.author})});ENG.push(r[0]);persist();redraw();renderBar()}catch(_){toast('Couldn’t restore')}})});
 el.querySelector('form').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target),body=String(fd.get('body')).trim();let author=me()||String(fd.get('author')||'').trim();if(!body||!author)return;localStorage.setItem(NAME,author);
  const row={id:'tmp-'+Date.now(),trip_id:TRIP,card_key:k,kind:fd.get('kind'),body,author,created_at:new Date().toISOString()};ENG.push(row);persist();e.target.body.value='';redraw();renderBar();
  try{const r=await sb('/tripie_v2_engagement',{method:'POST',body:JSON.stringify({trip_id:TRIP,card_key:k,kind:row.kind,body,author})});Object.assign(row,r[0]);persist();redraw()}catch(_){ENG=ENG.filter(x=>x!==row);redraw();renderBar();toast('Couldn’t post — check connection')}}
 setTimeout(redraw,0)})}
function menuSheet(){const rem=ITEMS.filter(r=>r.status==='removed');const titleOf=r=>r.title||(TRIPD.items.find(i=>i.id===r.base_item_id)||{}).title||'Card';
 openSheet('<h3>Tripie</h3><p class="muted">Korea · 13–27 Dec 2026 · '+(me()?'You’re '+esc(me()):'Not signed in')+'</p>'
 +'<div class="mlist"><div class="mh2">Removed cards · tap to restore</div>'+(rem.length?rem.map(r=>'<button type="button" class="mrow" data-restore="'+esc(r.id)+'"><span>↩︎ '+esc(titleOf(r))+'</span><span class="muted">'+fmtDay(r.day).long+'</span></button>').join(''):'<p class="muted">Nothing removed.</p>')+'</div>'
 +'<div class="acts col"><a class="btn ghost" href="'+CLASSIC+'" target="_blank" rel="noopener">Classic list view ↗</a><button type="button" class="btn ghost" data-name>Change my name</button><button type="button" class="btn ghost" data-sync>↻ Sync now</button><button type="button" class="btn pri" data-close>Done</button></div>',(el,close)=>{
 el.addEventListener('click',e=>{const r=e.target.closest('[data-restore]');if(r){const row=ITEMS.find(x=>String(x.id)===r.dataset.restore);if(row){day=row.day;setItem(row,'active');ensureTab();toast('Restored “'+titleOf(row)+'”')}close();return}
  if(e.target.closest('[data-name]')){localStorage.removeItem(NAME);close();askName().then(()=>renderBar())}
  if(e.target.closest('[data-sync]')){loadAll(true);close()}})})}

/* ---------- events ---------- */
$('#tabs').addEventListener('click',e=>{const t=e.target.closest('[data-day]');if(!t||t.dataset.day===day)return;day=t.dataset.day;idx=0;renderTabs();renderDeck(null);ensureTab();deck.classList.remove('swap');void deck.offsetWidth;deck.classList.add('swap')});
deck.addEventListener('click',e=>{if(suppress)return;const t=e.target;
 const ins=t.closest('[data-ins]');if(ins)return insertSheet(+ins.dataset.ins);
 const card=t.closest('.card');if(!card)return;const i=+card.dataset.i;
 if(i!==idx&&!card.classList.contains('open')){go(i);return}
 if(t.closest('[data-copy]')){const b=t.closest('[data-copy]');navigator.clipboard?.writeText(b.dataset.copy).then(()=>{b.textContent='Copied ✓';setTimeout(()=>b.textContent='Copy',1400)}).catch(()=>{});return}
 if(t.closest('a'))return;
 if(t.closest('[data-rm]')){const c=CARDS[i];if(c)removeCard(c);return}
 if(t.closest('[data-det]')){card.classList.add('open');return}
 if(t.closest('[data-undet]')){card.classList.remove('open');return}
 if(t.closest('.dp'))return;
 const pd=t.closest('[data-ph]');const imgs=$$('.pics img',card);if(imgs.length<2)return;let cur=imgs.findIndex(x=>x.classList.contains('on'));let nx=pd?+pd.dataset.ph:(t.closest('[data-pics]')||t.closest('.scrim'))?(cur+1)%imgs.length:-1;if(nx<0)return;
 imgs.forEach((x,j)=>x.classList.toggle('on',j===nx));$$('[data-ph]',card).forEach((x,j)=>x.classList.toggle('on',j===nx))});
$('#prev').onclick=()=>go(idx-1);$('#next').onclick=()=>go(idx+1);
$('#like').onclick=toggleLike;$('#talk').onclick=talkSheet;$('#addq').onclick=()=>insertSheet(CARDS.length?Math.min(idx+1,CARDS.length):0);$('#menu').onclick=menuSheet;
addEventListener('keydown',e=>{if(document.querySelector('.sh')){if(e.key==='Escape')document.querySelector('.sh')._close();return}if(/INPUT|TEXTAREA/.test(document.activeElement?.tagName||''))return;
 if(e.key==='ArrowRight')go(idx+1);else if(e.key==='ArrowLeft')go(idx-1);else if(e.key==='Escape')$$('.card.open').forEach(c=>c.classList.remove('open'))});
let drag=null;deck.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0||e.target.closest('button,a,input,.dp'))return;drag={x:e.clientX,s:deck.scrollLeft,m:false}});
addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;if(!drag.m&&Math.abs(dx)>6){drag.m=true;deck.classList.add('dragging')}if(drag.m)deck.scrollLeft=drag.s-dx});
addEventListener('pointerup',e=>{if(!drag)return;const d=drag;drag=null;deck.classList.remove('dragging');if(d.m){const dx=e.clientX-d.x;suppress=true;setTimeout(()=>suppress=false,60);go(idx+(dx<-50&&deck.scrollLeft<=d.s?1:dx>50&&deck.scrollLeft>=d.s?-1:0))}});

/* ---------- sync ---------- */
async function loadAll(manual){try{const[it,en]=await Promise.all([sb('/tripie_v2_items?trip_id=eq.'+TRIP+'&order=position.asc,created_at.asc&select=*'),sb('/tripie_v2_engagement?trip_id=eq.'+TRIP+'&order=created_at.asc&select=*')]);
 if(PENDING>0)return;const a=JSON.stringify(it)!==JSON.stringify(ITEMS.map(strip)),b=JSON.stringify(en)!==JSON.stringify(ENG);ITEMS=it;ENG=en;persist();
 if(a&&!document.querySelector('.card.open'))refresh();else if(b)renderBar();const s=document.querySelector('.sh');if(b&&s&&s._redraw)s._redraw();if(manual)toast('Synced ✓')}catch(e){if(manual)toast('Offline — showing saved data')}}
addEventListener('focus',()=>loadAll());document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadAll()});addEventListener('online',()=>loadAll());setInterval(()=>{if(!document.hidden)loadAll()},15000);

/* ---------- boot ---------- */
async function boot(){const[d,p]=await Promise.all([fetch('data/trips.json',{cache:'no-cache'}).then(r=>r.json()),fetch('data/photos.json',{cache:'no-cache'}).then(r=>r.json())]);
 TRIPD=d.trips.find(t=>t.id===TRIP);PH=p;
 for(let x=new Date(TRIPD.start+'T00:00:00Z');x<=new Date(TRIPD.end+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+1))DAYS.push(x.toISOString().slice(0,10));
 const q=P.get('today');TODAY=/^\d{4}-\d{2}-\d{2}$/.test(q||'')?q:dayKey(new Date().toISOString(),TZ);
 day=TODAY<DAYS[0]||TODAY>DAYS[DAYS.length-1]?DAYS[0]:TODAY;
 renderTabs();renderDeck(null);requestAnimationFrame(anchorTabs);loadAll();
 if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{})}
boot();
