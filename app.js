'use strict';
const $=s=>document.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SB='https://udajruwgcbshupsvoocn.supabase.co/rest/v1',SBK='sb_publishable_8XaJxJGZPLXfbfUGH68E9Q_yWyQzcN2';
const TRIP='korea-dec-2026',TZ='Asia/Seoul',NAME='tripie.name.v1',P=new URLSearchParams(location.search);
const CATS={food:['🍜','Food'],sightseeing:['📸','Sightseeing'],shopping:['🛍️','Shopping'],ski:['⛷️','Ski'],cafe:['☕','Cafe'],transport:['🚆','Transport'],other:['✨','Other']};
const ENRICH='https://tripie-enrich-place.ncheewee.workers.dev';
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
const rowPhotos=r=>r.image_url?[{src:r.image_url,alt:r.title,credit:r.image_credit||'',creditUrl:r.image_credit_url||''}]:(PH[CATPHOTO[r.category||'other']]?[PH[CATPHOTO[r.category||'other']]]:[]);
function cardsFor(d){const base=TRIPD.items.filter(i=>dayKey(i.start,i.tz||TZ)===d).sort((a,b)=>a.start.localeCompare(b.start))
  .map((it,i)=>({key:it.id,kind:it.plan?'plan':'booking',it,pos:(i+1)*10,title:it.title,time:fmtTime(it.start,it.tz||TZ),photos:photosOf(it)}));
 const hidden=new Set(ITEMS.filter(r=>r.base_item_id&&r.status==='removed').map(r=>r.base_item_id));
 const added=ITEMS.filter(r=>!r.base_item_id&&r.day===d&&r.status==='active').map(r=>({key:'u:'+r.id,kind:'added',row:r,pos:+r.position,title:r.title,time:r.time_label||'',photos:rowPhotos(r)}));
 return[...base.filter(c=>!hidden.has(c.key)),...added].sort((a,b)=>a.pos-b.pos||String(a.key).localeCompare(String(b.key)))}
const active=()=>CARDS[idx]||{key:'day:'+day,title:'Free day · '+fmtDay(day).long,free:true};

deck.addEventListener('error',e=>{const im=e.target;if(!im||im.tagName!=='IMG'||im.dataset.fb)return;im.dataset.fb='1';const cd=im.closest('.card'),c=cd?CARDS[+cd.dataset.i]:null;
 const f=c&&c.row?PH[CATPHOTO[c.row.category||'other']]:PH[CITYPHOTO(day)];if(f)im.src=f.src},true);

/* ---------- tabs ---------- */
function renderTabs(){if(window.TripieWeather)TripieWeather.render();$('#tabs').innerHTML=DAYS.map(d=>{const f=fmtDay(d),n=cardsFor(d).length;
 return '<button role="tab" type="button" class="tab'+(d===day?' on':'')+(d<TODAY?' past':'')+(d===TODAY?' today':'')+'" data-day="'+d+'" aria-selected="'+(d===day)+'"><span class="dw">'+f.w+' <b>'+f.n+'</b></span><span class="cty">'+esc(CITY(d).replace(' → ','→'))+'</span><span class="dots" aria-label="'+n+' activities">'+(n?'<i></i>'.repeat(Math.min(n,5)):'<i class="o"></i>')+'</span></button>'}).join('')}
function anchorTabs(){const a=TODAY<DAYS[0]?DAYS[0]:TODAY>DAYS[DAYS.length-1]?DAYS[0]:TODAY;const t=$('#tabs [data-day="'+a+'"]');if(t)$('#tabs').scrollLeft=t.offsetLeft-10}
function ensureTab(){const t=$('#tabs .tab.on'),s=$('#tabs');if(!t)return;if(t.offsetLeft<s.scrollLeft||t.offsetLeft+t.offsetWidth>s.scrollLeft+s.clientWidth)s.scrollTo({left:t.offsetLeft-10,behavior:'smooth'})}

/* ---------- deck ---------- */
const slot=(i,a,b)=>'<div class="slot"><button type="button" class="plus" data-ins="'+i+'" aria-label="Add an activity '+(a&&b?'between '+esc(a.title)+' and '+esc(b.title):a?'after '+esc(a.title):b?'before '+esc(b.title):'on this day')+'">＋</button></div>';
function rowsHTML(c){if(c.kind==='added'){const r=c.row;return[['When',r.time_label||'Any time'],['Vibe',(CATS[r.category]||CATS.other).join(' ')],['Added by',r.author],['Added',ago(r.created_at||new Date().toISOString())]]}
 const it=c.it,rows=[...(it.card||[])];if(it.address)rows.push(['Address',it.address,'map']);return rows}
function detailsHTML(c,ph){const it=c.it||{},rows=rowsHTML(c);
 const cr=[...new Map(ph.filter(p=>p.credit).map(p=>[p.credit,p])).values()].map(p=>p.creditUrl?'<a target="_blank" rel="noopener" href="'+esc(p.creditUrl)+'">'+esc(p.credit)+'</a>':esc(p.credit));
 return '<div class="dp" role="dialog" aria-label="Details: '+esc(c.title)+'"><div class="dg" aria-hidden="true"></div><div class="dph"><b>'+esc(c.title)+'</b><button type="button" class="x" data-undet aria-label="Close details">✕</button></div>'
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
 +(c.kind==='added'?'<button type="button" class="rm sw" data-sw aria-label="Change photo"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-5 4 4 3-3 4 4"/></svg></button>':'')+'<button type="button" class="rm" data-rm aria-label="Remove this card (undo available)">✕</button></div>'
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
function updateActive(){const n=Math.max(CARDS.length,1),di=DAYS.indexOf(day);$('#counter').textContent=(idx+1)+' of '+n+' · '+fmtDay(day).long;
 $$('#deck .card').forEach((c,i)=>c.classList.toggle('act',i===idx));$('#prev').disabled=idx<=0&&di<=0;$('#next').disabled=idx>=n-1&&di>=DAYS.length-1;renderSegs();renderBar()}
function renderSegs(){const s=$('#segs'),n=CARDS.length;s.classList.toggle('free',!n);
 s.innerHTML=!n?'<button type="button" tabindex="-1" aria-hidden="true"></button>':CARDS.map((c,i)=>'<button type="button" data-seg="'+i+'" class="'+(i===idx?'on':i<idx?'done':'')+'" aria-label="Activity '+(i+1)+' of '+n+': '+esc(c.title)+'"'+(i===idx?' aria-current="true"':'')+'></button>').join('')}
$('#segs').addEventListener('click',e=>{const b=e.target.closest('[data-seg]');if(b)go(+b.dataset.seg)});

/* ---------- cross-day navigation ---------- */
const dayIndex=()=>DAYS.indexOf(day);
function swapAnim(cls){deck.classList.remove('swap','swap-prev');void deck.offsetWidth;deck.classList.add(cls)}
function goDay(delta,land){const ni=dayIndex()+delta;if(ni<0||ni>=DAYS.length){nudge(delta);return false}
 day=DAYS[ni];renderTabs();renderDeck(null);
 if(land==='last'){idx=Math.max(0,cardEls().length-1);const el=cardEls()[idx];if(el)deck.scrollLeft=offsetFor(el);updateActive()}
 ensureTab();swapAnim(delta>0?'swap':'swap-prev');return true}
function nudge(delta){deck.style.setProperty('--ex',(delta>0?-1:1)*10+'px');deck.classList.remove('edged');void deck.offsetWidth;deck.classList.add('edged');setTimeout(()=>deck.classList.remove('edged'),340)}
function step(dir){const n=cardEls().length;
 if(dir>0){if(idx>=n-1)goDay(1,'first');else go(idx+1)}
 else{if(idx<=0)goDay(-1,'last');else go(idx-1)}}
const atLeft=()=>deck.scrollLeft<=2, atRight=()=>deck.scrollLeft>=deck.scrollWidth-deck.clientWidth-2;

/* ---------- touch gestures: edge swipe across days, swipe up/down for details ---------- */
let T=null;
const openCard=()=>$('#deck .card.open');
deck.addEventListener('touchstart',e=>{if(e.touches.length!==1){T=null;return}const t=e.touches[0],dp=e.target.closest('.dp');
 T={x:t.clientX,y:t.clientY,lx:t.clientX,ly:t.clientY,left:atLeft(),right:atRight(),idx,dp,dpTop:dp?dp.scrollTop:0,handle:!!e.target.closest('.dg,.dph'),open:!!openCard(),lock:null,moved:false}},{passive:true});
deck.addEventListener('touchmove',e=>{if(!T||e.touches.length!==1)return;const t=e.touches[0];T.lx=t.clientX;T.ly=t.clientY;const dx=T.lx-T.x,dy=T.ly-T.y;
 if(!T.lock&&(Math.abs(dx)>8||Math.abs(dy)>8))T.lock=Math.abs(dy)>Math.abs(dx)*1.2?'y':Math.abs(dx)>Math.abs(dy)*1.2?'x':null;
 if(Math.abs(dx)>10||Math.abs(dy)>10)T.moved=true;
 // vertical drag on the open details sheet (at its top) follows the finger downward
 if(T.lock==='y'&&!T.open&&dy<0){const dp=cardEls()[idx]?.querySelector('.dp');if(dp){dp.style.transition='none';dp.style.transform='translateY(calc(100% - var(--peek) + '+Math.max(dy,-600)+'px))'}}
 if(T.lock==='y'&&T.open&&dy>0&&(!T.dp||T.handle||T.dpTop<=0)){const dp=openCard()?.querySelector('.dp');if(dp&&dp.scrollTop<=0){dp.style.transition='none';dp.style.transform='translateY('+Math.min(dy,400)+'px)'}}}, {passive:true});
function endTouch(cancel){if(!T)return;const g=T;T=null;const dx=g.lx-g.x,dy=g.ly-g.y;
 $$('#deck .dp').forEach(d=>{d.style.transition='';d.style.transform=''});const oc=openCard(),dp=oc&&oc.querySelector('.dp');
 if(cancel)return;
 if(!g.moved){if(!g.open&&g.dp&&CARDS[idx]){suppress=true;setTimeout(()=>suppress=false,350);cardEls()[idx]?.classList.add('open')}return}
 suppress=true;setTimeout(()=>suppress=false,350);
 if(g.lock==='y'||(!g.lock&&Math.abs(dy)>Math.abs(dx)*1.2)){
  if(!g.open&&((dy<=-45)||(g.dp&&dy<=-16))&&Math.abs(dy)>Math.abs(dx)*1.2){const c=cardEls()[idx];if(c&&CARDS[idx])c.classList.add('open')}
  else if(g.open&&oc&&dy>=45&&Math.abs(dy)>Math.abs(dx)*1.2&&(!g.dp||g.handle||(g.dpTop<=0&&dp&&dp.scrollTop<=0)))oc.classList.remove('open');
  return}
 if(Math.abs(dx)>=48&&Math.abs(dx)>Math.abs(dy)){
  const n=cardEls().length;
  // only when the gesture both began and ended at the edge, and the deck stayed on the edge card
  if(dx<0&&g.right&&atRight()&&g.idx>=n-1&&idx>=n-1)goDay(1,'first');
  else if(dx>0&&g.left&&atLeft()&&g.idx<=0&&idx<=0)goDay(-1,'last')}}
deck.addEventListener('touchend',()=>endTouch(false));deck.addEventListener('touchcancel',()=>endTouch(true));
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

/* ---------- best-match photo picker ---------- */
const pickerHTML=()=>'<div class="fld pk"><span>Photo <i class="pkst"></i></span><div class="pks" role="listbox" aria-label="Matching photos"></div></div>';
function photoPicker(el,{getTitle,getCat,getDay,initial,getAlt}){const strip=el.querySelector('.pks'),stat=el.querySelector('.pkst');
 let list=[],sel=initial||null,picked=!!initial,state='idle',seq=0,timer=0,ctrl=null,q0='';
 const gen=()=>PH[CATPHOTO[getCat()]]||PH.seoul;
 const tile=(p,k)=>'<button type="button" class="pkt'+(sel&&sel.src===p.src?' on':'')+'" data-k="'+k+'" role="option" aria-selected="'+(!!sel&&sel.src===p.src)+'" title="'+esc(p.alt||'')+'"><img src="'+esc(p.thumb||p.src)+'" alt="'+esc(p.alt||'')+'" loading="lazy" decoding="async" referrerpolicy="no-referrer"></button>';
 function draw(){let h='';
  if(initial&&!list.some(p=>p.src===initial.src))h+=tile(initial,'cur');
  if(state==='busy'&&!list.length)h+='<span class="pkt sk"></span>'.repeat(4);
  h+=list.map((p,i)=>tile(p,i)).join('');
  h+='<button type="button" class="pkt gen'+(!sel?' on':'')+'" data-k="-1" role="option" aria-selected="'+!sel+'"><img src="'+esc(gen().src)+'" alt=""><span>Generic</span></button>';
  strip.innerHTML=h;
  stat.textContent=state==='busy'?'Finding the best match…':state==='ok'?'Best match for “'+q0+'”':state==='none'?'No exact match · using a generic photo':state==='err'?'Offline · generic photo for now':'';}
 strip.addEventListener('click',e=>{const b=e.target.closest('.pkt[data-k]');if(!b)return;const k=b.dataset.k;sel=k==='-1'?null:k==='cur'?initial:list[+k];picked=true;draw()});
 strip.addEventListener('error',e=>{const im=e.target,b=im.closest&&im.closest('.pkt[data-k]');if(!b||b.classList.contains('gen'))return;const k=b.dataset.k;if(k==='cur')return;const p=list[+k];if(!p)return;
  if(p.thumb&&p.thumb!==p.src&&!im.dataset.x){im.dataset.x='1';im.src=p.src;return}
  list.splice(+k,1);if(sel===p){sel=picked?null:list[0]||null}draw()},true);
 async function run(){const q=getTitle().trim();clearTimeout(timer);if(ctrl)ctrl.abort();
  if(q.length<3||!window.TripiePhotos){list=[];state='idle';if(!picked)sel=initial||null;draw();return}
  const my=++seq;ctrl=new AbortController();state='busy';draw();
  try{const res=await TripiePhotos.find(q,TripiePhotos.cityTerms(CITY(getDay())),{signal:ctrl.signal,max:6});if(my!==seq)return;
   let q1=q;if(!res.length&&getAlt){const a=(getAlt()||'').trim();if(a&&a!==q){const r2=await TripiePhotos.find(a,TripiePhotos.cityTerms(CITY(getDay())),{signal:ctrl.signal,max:6});if(my!==seq)return;if(r2.length){res.push(...r2);q1=a}}}
   list=res;q0=q1;state=res.length?'ok':'none';if(!picked)sel=res[0]||null;draw()}
  catch(e){if(my!==seq)return;list=[];state='err';if(!picked)sel=initial||null;draw()}}
 return{search(now){if(!initial)picked=false;clearTimeout(timer);if(now||getTitle().trim().length<3)run();else timer=setTimeout(run,450)},
  redraw:draw,getSel:()=>sel?{src:sel.src,alt:sel.alt,credit:sel.credit,creditUrl:sel.creditUrl}:null,
  needsAuto:()=>!sel&&!picked&&state!=='none'&&getTitle().trim().length>=3,draw}}
async function autoPhoto(row){try{const r=await TripiePhotos.find(row.title,TripiePhotos.cityTerms(CITY(row.day)),{max:1}),p=r[0];if(!p)return;
 if(row._p)await row._p.catch(()=>{});if(row.image_url)return;
 Object.assign(row,{image_url:p.src,image_credit:p.credit,image_credit_url:p.creditUrl});persist();refresh();
 await sb('/tripie_v2_items?id=eq.'+encodeURIComponent(row.id),{method:'PATCH',body:JSON.stringify({image_url:p.src,image_credit:p.credit,image_credit_url:p.creditUrl})})}catch(e){}}
function photoSheet(row){const cur=row.image_url?{src:row.image_url,thumb:row.image_url,alt:row.title,credit:row.image_credit,creditUrl:row.image_credit_url}:null;
 openSheet('<form id="phf"><h3>Change photo</h3><p class="ctx">📍 '+esc(CITY(row.day))+'</p><label class="fld"><span>Search</span><input name="q" maxlength="160" value="'+esc(row.title)+'" enterkeyhint="search"></label>'+pickerHTML()
 +'<div class="acts"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn pri">Save</button></div></form>',(el,close)=>{
 const f=el.querySelector('form'),pk=photoPicker(el,{getTitle:()=>f.q.value,getCat:()=>row.category||'other',getDay:()=>row.day,initial:cur});pk.draw();pk.search(true);
 f.q.addEventListener('input',()=>pk.search(false));
 f.onsubmit=async e=>{e.preventDefault();const p=pk.getSel(),o={image_url:p?p.src:null,image_credit:p?p.credit:null,image_credit_url:p?p.creditUrl:null};close();
  Object.assign(row,o);persist();refresh();try{if(row._p)await row._p;await sb('/tripie_v2_items?id=eq.'+encodeURIComponent(row.id),{method:'PATCH',body:JSON.stringify(o)})}catch(_){toast('Couldn’t sync photo — will retry when online')}}})}

/* ---------- add / remove / undo ---------- */
function posFor(i){const a=CARDS[i-1],b=CARDS[i];return a&&b?(a.pos+b.pos)/2:a?a.pos+10:b?b.pos-10:10}
/* Smart fill: Gemini (via a Cloudflare Worker) turns a casual idea into title / note / vibe / photo search. On demand only. */
function smartFill(el,form,done,getLast){const btn=el.querySelector('.sfb'),st=el.querySelector('.sfs');let ctrl=null;
 const say=(t,bad)=>{st.textContent=t;st.classList.toggle('bad',!!bad)};
 btn.onclick=async()=>{const q=form.elements.title.value.trim();if(q.length<2){say('Type an idea first, like “pork soup near Haeundae”',1);form.elements.title.focus();return}
  if(navigator.onLine===false){say('Offline · type it in manually',1);return}
  if(ctrl)ctrl.abort();ctrl=new AbortController();const t=setTimeout(()=>ctrl.abort(),12000);btn.disabled=true;btn.classList.add('busy');say('Finding it…');
  try{const r=await fetch(ENRICH,{method:'POST',headers:{'Content-Type':'application/json'},signal:ctrl.signal,body:JSON.stringify({query:q.slice(0,200),city:CITY(day),destination:TRIPD.destination||'',dayLabel:fmtDay(day).long})});
   if(!r.ok)throw new Error(r.status);const j=await r.json();if(!j.title)throw new Error('empty');
   form.elements.title.value=j.title.slice(0,160);
   const c=form.querySelector('input[name=cat][value="'+(CATS[j.category]?j.category:'other')+'"]');if(c)c.checked=true;
   const nt=[j.note,j.area].filter(Boolean).join(' · ').slice(0,500),cur=form.elements.notes.value.trim();
   if(nt&&(!cur||cur===getLast()))form.elements.notes.value=nt;
   form.dispatchEvent(new Event('change',{bubbles:true}));
   done({photo_query:j.photo_query||j.title,title:j.title,notes:nt});say('Filled in · tweak anything')}
  catch(e){say(e.name==='AbortError'?'Took too long · type it in manually':e.message==='429'?'Busy right now · try again in a moment':'Couldn’t reach Smart fill · type it in manually',1)}
  finally{clearTimeout(t);btn.disabled=false;btn.classList.remove('busy')}}}
function insertSheet(i){const a=CARDS[i-1],b=CARDS[i],f=fmtDay(day),pos=posFor(i);
 const ctx=a&&b?'Between “'+a.title+'” and “'+b.title+'”':a?'After “'+a.title+'”':b?'Before “'+b.title+'”':'Free day';
 openSheet('<form id="insf"><h3>Add an activity · '+f.long+'</h3><p class="ctx">📍 '+esc(ctx)+'</p>'
 +'<label class="fld"><span>What</span><input name="title" maxlength="160" required placeholder="e.g. Hotteok at BIFF Square" enterkeyhint="next"></label>'
 +'<div class="sf"><button type="button" class="sfb">✨ Smart fill</button><i class="sfs" role="status" aria-live="polite"></i></div>'
 +pickerHTML()
 +'<div class="fld"><span>Vibe</span><div class="pills">'+Object.entries(CATS).map(([k,[e,l]])=>'<label class="pill"><input type="radio" name="cat" value="'+k+'"'+(k==='sightseeing'?' checked':'')+'><span>'+e+' '+l+'</span></label>').join('')+'</div></div>'
 +'<div class="two"><label class="fld"><span>Time (optional)</span><input name="time" type="time"></label><label class="fld"><span>Your name</span><input name="author" maxlength="40" required autocomplete="given-name" value="'+esc(me())+'"></label></div>'
 +'<label class="fld"><span>Note (optional)</span><input name="notes" maxlength="500" placeholder="Why, cost, booking tip…"></label>'
 +'<div class="acts"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn pri">＋ Add</button></div></form>',(el,close)=>{
 const form=el.querySelector('form');let pq='',alt='',lastNote=null;
 const pk=photoPicker(el,{getTitle:()=>pq||form.elements.title.value,getAlt:()=>alt,getCat:()=>form.querySelector('input[name=cat]:checked').value,getDay:()=>day});pk.draw();
 form.elements.title.addEventListener('input',()=>{pq='';alt='';pk.search(false)});
 smartFill(el,form,r=>{pq=r.photo_query;alt=r.title;lastNote=r.notes;pk.search(true)},()=>lastNote);form.addEventListener('change',e=>{if(e.target.name==='cat')pk.redraw()});
 el.querySelector('form').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target),title=String(fd.get('title')).trim(),author=String(fd.get('author')).trim();if(!title||!author)return;localStorage.setItem(NAME,author);
  const t=String(fd.get('time')||'');const row={id:'tmp-'+Date.now(),trip_id:TRIP,day,position:pos,title,time_label:t?t+' KST':null,notes:String(fd.get('notes')||'').trim()||null,category:fd.get('cat')||'other',author,status:'active',base_item_id:null,created_at:new Date().toISOString()};
  const ph=pk.getSel();if(ph)Object.assign(row,{image_url:ph.src,image_credit:ph.credit||null,image_credit_url:ph.creditUrl||null});const auto=!ph&&pk.needsAuto();
  ITEMS.push(row);close();refresh('u:'+row.id);toast('Added “'+title+'”',()=>setItem(row,'removed'));
  row._p=sb('/tripie_v2_items',{method:'POST',body:JSON.stringify((({id,created_at,_p,...o})=>o)(row))}).then(r=>{const old='u:'+row.id;Object.assign(row,r[0]);persist();const keep=active().key===old?'u:'+row.id:active().key;refresh(keep)}).catch(()=>{ITEMS=ITEMS.filter(x=>x!==row);refresh();toast('Couldn’t add — check connection')});
  if(auto)autoPhoto(row)}})}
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

/* ---------- events ---------- */
$('#tabs').addEventListener('click',e=>{const t=e.target.closest('[data-day]');if(!t||t.dataset.day===day)return;day=t.dataset.day;idx=0;renderTabs();renderDeck(null);ensureTab();swapAnim('swap')});
deck.addEventListener('click',e=>{if(suppress)return;const t=e.target;
 const ins=t.closest('[data-ins]');if(ins)return insertSheet(+ins.dataset.ins);
 const card=t.closest('.card');if(!card)return;const i=+card.dataset.i;
 if(i!==idx&&!card.classList.contains('open')){go(i);return}
 if(t.closest('[data-copy]')){const b=t.closest('[data-copy]');navigator.clipboard?.writeText(b.dataset.copy).then(()=>{b.textContent='Copied ✓';setTimeout(()=>b.textContent='Copy',1400)}).catch(()=>{});return}
 if(t.closest('a'))return;
 if(t.closest('[data-sw]')){const c=CARDS[i];if(c&&c.row)photoSheet(c.row);return}
 if(t.closest('[data-rm]')){const c=CARDS[i];if(c)removeCard(c);return}
 if(t.closest('[data-det]')){card.classList.add('open');return}
 if(t.closest('[data-undet]')){card.classList.remove('open');return}
 if(t.closest('.dp')){if(!card.classList.contains('open')&&CARDS[i])card.classList.add('open');return}
 const pd=t.closest('[data-ph]');const imgs=$$('.pics img',card);if(imgs.length<2)return;let cur=imgs.findIndex(x=>x.classList.contains('on'));let nx=pd?+pd.dataset.ph:(t.closest('[data-pics]')||t.closest('.scrim'))?(cur+1)%imgs.length:-1;if(nx<0)return;
 imgs.forEach((x,j)=>x.classList.toggle('on',j===nx));$$('[data-ph]',card).forEach((x,j)=>x.classList.toggle('on',j===nx))});
$('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1);
$('#like').onclick=toggleLike;$('#talk').onclick=talkSheet;$('#addq').onclick=()=>insertSheet(CARDS.length?Math.min(idx+1,CARDS.length):0);
addEventListener('keydown',e=>{if(document.querySelector('.sh')){if(e.key==='Escape')document.querySelector('.sh')._close();return}if(/INPUT|TEXTAREA/.test(document.activeElement?.tagName||''))return;
 if(e.key==='ArrowRight')step(1);else if(e.key==='ArrowLeft')step(-1);else if(e.key==='ArrowUp'){const c=cardEls()[idx];if(c&&CARDS[idx])c.classList.add('open')}else if(e.key==='ArrowDown')$$('.card.open').forEach(c=>c.classList.remove('open'));else if(e.key==='Escape')$$('.card.open').forEach(c=>c.classList.remove('open'))});
let drag=null;deck.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0||e.target.closest('button,a,input,.dp'))return;drag={x:e.clientX,s:deck.scrollLeft,m:false}});
addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;if(!drag.m&&Math.abs(dx)>6){drag.m=true;deck.classList.add('dragging')}if(drag.m)deck.scrollLeft=drag.s-dx});
addEventListener('pointerup',e=>{if(!drag)return;const d=drag;drag=null;deck.classList.remove('dragging');if(d.m){const dx=e.clientX-d.x;suppress=true;setTimeout(()=>suppress=false,60);const dir=dx<-50&&deck.scrollLeft<=d.s?1:dx>50&&deck.scrollLeft>=d.s?-1:0;if(dir)step(dir);else go(idx)}});
// trackpad / shift+wheel horizontal overscroll at the edges
let wx=0,wt=0,wlock=false;deck.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)<=Math.abs(e.deltaY))return;const now=Date.now();if(now-wt>250)wx=0;wt=now;if(wlock)return;wx+=e.deltaX;
 if(wx>60&&atRight()&&idx>=cardEls().length-1){wlock=true;goDay(1,'first')}else if(wx<-60&&atLeft()&&idx<=0){wlock=true;goDay(-1,'last')}
 if(wlock){wx=0;setTimeout(()=>wlock=false,700)}},{passive:true});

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
 if(window.TripieWeather)TripieWeather.init({city:CITY,days:()=>DAYS,day:()=>day,today:()=>TODAY,tz:TRIPD.timezone||TZ,fmt:d=>fmtDay(d).long,esc,sheet:openSheet,country:()=>/korea/i.test(TRIPD.destination||'')?'KR':''});
 if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{})}
boot();
