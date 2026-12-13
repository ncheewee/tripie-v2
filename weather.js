'use strict';
/* Tripie daily weather: Open-Meteo (free, keyless, CORS-open). Cached in localStorage, refreshed on load,
   on return to the app when older than 20 min, and every 30 min while open. */
(function(g){
const API='https://api.open-meteo.com/v1/forecast',GEO='https://geocoding-api.open-meteo.com/v1/search';
const KEY='tv2.wx.v1',GKEY='tv2.wxgeo.v1',STALE=20*60e3,EVERY=30*60e3,KEEP=3*86400e3;
// Known places (neighbourhood / resort level). Keys are matched as whole words in the day's city label.
const PLACES=[
 [/\b(high ?1|sabuk|jeongseon|kangwonland)\b/i,{k:'high1',name:'High1',lat:37.2070,lon:128.8330}],
 [/\b(busan|gimhae|gwangalli|haeundae|suyeong)\b/i,{k:'busan',name:'Busan',lat:35.1532,lon:129.1186}],
 [/\b(seoul|incheon|gimpo)\b/i,{k:'seoul',name:'Seoul',lat:37.5660,lon:126.9784}],
 [/\b(singapore|changi)\b/i,{k:'sg',name:'Singapore',lat:1.3521,lon:103.8198}]];
const WMO={0:['☀️','Clear'],1:['🌤️','Mostly clear'],2:['⛅','Partly cloudy'],3:['☁️','Cloudy'],45:['🌫️','Fog'],48:['🌫️','Fog'],
 51:['🌦️','Light drizzle'],53:['🌦️','Drizzle'],55:['🌧️','Drizzle'],56:['🌧️','Freezing drizzle'],57:['🌧️','Freezing drizzle'],
 61:['🌧️','Light rain'],63:['🌧️','Rain'],65:['🌧️','Heavy rain'],66:['🌧️','Freezing rain'],67:['🌧️','Freezing rain'],
 71:['🌨️','Light snow'],73:['🌨️','Snow'],75:['❄️','Heavy snow'],77:['🌨️','Snow grains'],
 80:['🌦️','Showers'],81:['🌧️','Showers'],82:['🌧️','Heavy showers'],85:['🌨️','Snow showers'],86:['❄️','Heavy snow'],
 95:['⛈️','Thunderstorm'],96:['⛈️','Thunderstorm'],99:['⛈️','Thunderstorm']};
const wmo=c=>WMO[c]||['🌡️','—'];
let O=null,CACHE={},GEO_C={},DAYS=[],busy=null,lastTry=0,sheetDay=null,sheetEl=null;
const esc=s=>O.esc(s),$=s=>document.querySelector(s);
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const rnd=n=>n==null||isNaN(n)?'–':Math.round(n)+'°';
const today=()=>O.today();

async function getJSON(url){const c=new AbortController(),t=setTimeout(()=>c.abort(),10000);
 try{const r=await fetch(url,{signal:c.signal,cache:'no-store'});if(!r.ok)throw new Error(r.status);return await r.json()}finally{clearTimeout(t)}}

/* ---------- places ---------- */
function labelsFor(d){return String(O.city(d)||'').split(/\s*(?:→|->)\s*/).map(s=>s.trim()).filter(Boolean)}
function known(label){for(const [re,p] of PLACES)if(re.test(label))return p;return null}
async function geocode(label){const key=label.toLowerCase()+'|'+(O.country&&O.country()||'');
 if(GEO_C[key])return GEO_C[key];
 const cc=O.country&&O.country();
 const j=await getJSON(GEO+'?name='+encodeURIComponent(label)+'&count=5&language=en&format=json'+(cc?'&countryCode='+cc:''));
 const r=(j.results||[])[0];if(!r)return null;
 const p={k:'g:'+key,name:r.name,lat:r.latitude,lon:r.longitude};GEO_C[key]=p;save(GKEY,GEO_C);return p}
async function placesForDay(d){const out=[];for(const l of labelsFor(d)){let p=known(l);if(!p){try{p=await geocode(l)}catch(e){}}
  if(p&&!out.some(x=>x.k===p.k))out.push(p)}return out}
async function needed(){const m=new Map();for(const d of DAYS)for(const p of await placesForDay(d))m.set(p.k,p);return[...m.values()]}

/* ---------- fetch ---------- */
function dayDiff(a,b){return Math.round((Date.parse(a+'T00:00:00Z')-Date.parse(b+'T00:00:00Z'))/86400e3)}
async function fetchPlace(p){const t=today(),past=Math.max(0,Math.min(92,dayDiff(t,DAYS[0]))),fwd=Math.max(0,dayDiff(DAYS[DAYS.length-1],t));
 const u=API+'?latitude='+p.lat+'&longitude='+p.lon+'&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
  +'&hourly=temperature_2m,weather_code,precipitation_probability&current=temperature_2m,weather_code&timezone='+encodeURIComponent(O.tz||'auto')
  +'&past_days='+past+'&forecast_days='+Math.max(1,Math.min(16,fwd+1));
 const j=await getJSON(u);if(!j.daily)throw new Error('no daily');
 const D=j.daily,days={};D.time.forEach((d,i)=>{days[d]={c:D.weather_code[i],lo:D.temperature_2m_min[i],hi:D.temperature_2m_max[i],p:D.precipitation_probability_max[i]}});
 const H=j.hourly||{time:[]},hours={};H.time.forEach((ts,i)=>{const d=ts.slice(0,10);(hours[d]=hours[d]||[]).push([+ts.slice(11,13),H.temperature_2m[i],H.weather_code[i],H.precipitation_probability?H.precipitation_probability[i]:null])});
 return{name:p.name,at:Date.now(),cur:j.current?{t:j.current.temperature_2m,c:j.current.weather_code,time:j.current.time}:null,days,hours}}
async function refresh(force){if(busy)return busy;if(!DAYS.length)return;
 const ps=await needed();const stale=ps.filter(p=>force||!CACHE[p.k]||Date.now()-CACHE[p.k].at>STALE);
 if(!stale.length){render();return}
 lastTry=Date.now();
 busy=Promise.allSettled(stale.map(async p=>{CACHE[p.k]=await fetchPlace(p)})).then(rs=>{
  for(const k in CACHE)if(Date.now()-CACHE[k].at>KEEP)delete CACHE[k];
  save(KEY,CACHE);render();if(sheetEl&&sheetEl.isConnected)drawSheet();return rs.some(r=>r.status==='fulfilled')}).finally(()=>{busy=null});
 return busy}
function maybeRefresh(){if(document.hidden||!navigator.onLine)return;refresh(false)}

/* ---------- render ---------- */
const popOK=p=>p!=null&&p>15;
function part(p,d,multi){const w=CACHE[p.k],x=w&&w.days[d];if(!x)return'';const[ic,lab]=wmo(x.c);
 const isToday=d===today()&&w.cur&&w.cur.t!=null;
 return '<span class="wxp">'+(multi?'<span class="wxc">'+esc(p.name)+'</span>':'')+'<span class="wxi" aria-hidden="true">'+ic+'</span>'
  +(multi?'':'<span class="wxl">'+esc(lab)+'</span>')
  +(isToday?'<b class="wxn">'+rnd(w.cur.t)+'</b><span class="sl">·</span>':'')
  +'<span class="wxt"><span class="lo">'+rnd(x.lo)+'</span><span class="sl">/</span>'+rnd(x.hi)+'</span>'
  +(!multi&&popOK(x.p)?'<span class="wxr">💧'+Math.round(x.p)+'%</span>':'')+'</span>'}
const resolved=new Map();
async function render(){const el=$('#wx');if(!el||!O)return;const d=O.day();if(!d)return;
 let ps=resolved.get(d);if(!ps){ps=await placesForDay(d);if(ps.length)resolved.set(d,ps)}
 if(O.day()!==d)return;
 const multi=ps.length>1,h=ps.map((p,i)=>(i?'<span class="wxa" aria-hidden="true">→</span>':'')+part(p,d,multi)).join('');
 const has=ps.some(p=>CACHE[p.k]&&CACHE[p.k].days[d]);
 el.hidden=!has;if(!has){el.innerHTML='';return}
 el.classList.toggle('multi',multi);el.innerHTML=h;
 el.setAttribute('aria-label','Weather for '+O.fmt(d)+': '+el.textContent.replace(/\s+/g,' ').trim()+'. Tap for hourly.')}
function updatedAgo(ps){const at=Math.min(...ps.map(p=>CACHE[p.k]?CACHE[p.k].at:Infinity));if(!isFinite(at))return'';
 const m=Math.round((Date.now()-at)/60e3);return m<1?'Updated just now':'Updated '+m+'m ago'}

/* ---------- hourly sheet ---------- */
function hoursHTML(p,d){const w=CACHE[p.k];if(!w)return'';const hs=(w.hours[d]||[]).filter(h=>h[0]%3===0);
 if(!hs.length)return'';
 return '<div class="wxh">'+hs.map(([h,t,c,pp])=>'<div class="wxhh"><span>'+String(h).padStart(2,'0')+'</span><i aria-hidden="true">'+wmo(c)[0]+'</i><b>'+rnd(t)+'</b>'+(popOK(pp)?'<em>'+Math.round(pp)+'%</em>':'<em></em>')+'</div>').join('')+'</div>'}
function sheetHTML(){const d=sheetDay,ps=resolved.get(d)||[];
 return '<div class="wxs"><h3>'+esc(O.fmt(d))+' · Weather</h3>'
 +ps.map(p=>{const w=CACHE[p.k],x=w&&w.days[d];if(!x)return'';const[ic,lab]=wmo(x.c);
  return '<div class="wxb"><div class="wxbh"><span class="wxi">'+ic+'</span><b>'+esc(p.name)+'</b><span>'+esc(lab)+'</span><span class="sp"></span>'
   +(d===today()&&w.cur?'<span class="wxn">'+rnd(w.cur.t)+' now</span>':'')+'<span class="wxt"><span class="lo">'+rnd(x.lo)+'</span><span class="sl">/</span>'+rnd(x.hi)+'</span></div>'+hoursHTML(p,d)+'</div>'}).join('')
 +'<div class="wxf"><span class="muted" id="wxu">'+esc(updatedAgo(ps))+'</span><button type="button" class="btn" id="wxrf">↻ Refresh</button></div>'
 +'<p class="cred">Forecast by Open-Meteo</p></div>'}
function drawSheet(){if(sheetEl&&sheetEl.isConnected)sheetEl.querySelector('.panel').innerHTML='<div class="grab"></div>'+sheetHTML()}
async function openWx(){const d=O.day();sheetDay=d;if(!resolved.get(d))resolved.set(d,await placesForDay(d));
 sheetEl=O.sheet(sheetHTML(),el=>{el.addEventListener('click',async e=>{const b=e.target.closest('#wxrf');if(!b)return;b.disabled=true;b.textContent='Refreshing…';
  await refresh(true);drawSheet()})})}

/* ---------- init ---------- */
function init(opts){O=opts;CACHE=load(KEY,{});GEO_C=load(GKEY,{});DAYS=O.days();
 const main=$('#main'),segs=$('#segs');if(!main||!segs)return;
 const row=document.createElement('div');row.id='wxrow';segs.replaceWith(row);row.appendChild(segs);
 const b=document.createElement('button');b.type='button';b.id='wx';b.hidden=true;b.setAttribute('aria-haspopup','dialog');row.appendChild(b);
 b.addEventListener('click',openWx);
 render();refresh(true);
 setInterval(maybeRefresh,EVERY);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)maybeRefresh()});
 addEventListener('focus',maybeRefresh);addEventListener('online',()=>refresh(true));
 // keep the "Updated Xm ago" fresh and roll TODAY over at midnight
 setInterval(()=>{if(sheetEl&&sheetEl.isConnected){const u=$('#wxu');if(u)u.textContent=updatedAgo(resolved.get(sheetDay)||[])}},60e3)}
g.TripieWeather={init,render:()=>{render()},refresh};
})(window);
