/* Teksin prototip - arayuz katmani: Leaflet + OpenStreetMap, gercek konum, sesli komut, yapay zeka cagrisi. */
var $=function(id){return document.getElementById(id)};
var fromSel=$("from"),q=$("q"),msg=$("msg"),out=$("out"),locBtn=$("loc"),mapbox=document.querySelector(".mapbox");
var FROM="gps",SUG=[],SUGI=0,OPTS=[],SEL=0,EXP=-1,ETAS=[],BUSPATH=[],timer=null,LOP=null,LCTX=null,DEMO=null,TOKEN=0,MAP=null,LAYER=null,BUS=null;
var DEBUG=/[?&]debug/.test(location.search);
var still=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
/* ---------- Nereden: yazilabilir kutu + oneriler ---------- */
var sugBox=$("fromlist");
function setFrom(k){FROM=k;fromSel.value=k==="gps"?"":PLACES[k].n;syncLoc()}
function matchPlaces(text){var n=norm(text),res=[];if(!n)return[];
 Object.keys(PLACES).forEach(function(k){var P=PLACES[k],best=99,names=[norm(P.n)].concat(P.a);
  names.forEach(function(a){var s=a.indexOf(n)===0?0:a.indexOf(" "+n)>=0?1:(n.indexOf(a)===0&&a.length>=3&&n.slice(a.length).indexOf(" ")<0)?2:99;if(s<best)best=s});
  if(best<99)res.push({k:k,s:best,l:P.n.length})});
 res.sort(function(a,b){return a.s-b.s||a.l-b.l});
 var keys=res.map(function(x){return x.k});
 if(!keys.length)keys=fuzzy(n);
 return keys.slice(0,8)}
function fillSug(box,input,keys,sel,empty,onPick){
 box.innerHTML=keys.map(function(k,i){return '<button type="button" role="option" data-k="'+k+'" class="'+(k==="gps"?'gps':'')+(i===sel?' on':'')+'">'+(k==="gps"?"Konumum":esc(PLACES[k].n))+'</button>'}).join("")+(empty?'<div class="cap" style="padding:8px 16px">Bulunamadı</div>':'');
 Array.prototype.forEach.call(box.querySelectorAll("button"),function(b){
  b.addEventListener("pointerdown",function(e){e.preventDefault()});
  b.onclick=function(){onPick(b.getAttribute("data-k"))}});
 box.hidden=false;input.setAttribute("aria-expanded","true")}
function hideSug(box,input){box.hidden=true;input.setAttribute("aria-expanded","false")}
function moveSug(box,n,i,d){i=(i+d+n)%n;Array.prototype.forEach.call(box.querySelectorAll("button"),function(b,j){b.classList.toggle("on",j===i)});return i}
function closeSug(){hideSug(sugBox,fromSel);SUG=[]}
function showSug(){var t=fromSel.value.trim(),keys=t?matchPlaces(t):["uni","sehirh","mesot","forum"].filter(function(k){return PLACES[k]});
 SUG=["gps"].concat(keys);SUGI=t&&keys.length?1:0;
 fillSug(sugBox,fromSel,SUG,SUGI,t&&!keys.length,pickFrom)}
function pickFrom(k){closeSug();if(k==="gps"){locate(true);return}if(k!==FROM){setFrom(k);resetResults()}else setFrom(k)}
function commitFrom(){var t=fromSel.value.trim();
 if(!t){if(FROM!=="gps")pickFrom("gps");return}
 if(FROM!=="gps"&&t===PLACES[FROM].n)return;
 var keys=matchPlaces(t);if(keys.length){pickFrom(keys[0]);return}
 say("“"+t+"” bulunamadı, listeden seç.");setFrom(FROM)}
function bindFrom(){
 fromSel.addEventListener("focus",function(){fromSel.select();showSug()});
 fromSel.addEventListener("input",function(){say("");showSug()});
 fromSel.addEventListener("keydown",function(e){
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){if(sugBox.hidden)showSug();e.preventDefault();SUGI=moveSug(sugBox,SUG.length,SUGI,e.key==="ArrowDown"?1:-1)}
  else if(e.key==="Enter"){e.preventDefault();if(!sugBox.hidden&&SUG.length&&(SUGI>0||!fromSel.value.trim()))pickFrom(SUG[SUGI]);else commitFrom();closeSug();fromSel.blur()}
  else if(e.key==="Escape"){closeSug();setFrom(FROM)}});
 fromSel.addEventListener("blur",function(){closeSug();commitFrom()})}
var qBox=$("qlist"),QS=[],QI=-1;
function prefixPlaces(t){var res=[];
 Object.keys(PLACES).forEach(function(k){var P=PLACES[k],best=99;
  [norm(P.n)].concat(P.a).forEach(function(a){var s=a.indexOf(t)===0?0:a.indexOf(" "+t)>=0?1:(t.indexOf(a)===0&&a.length>=3&&t.slice(a.length).indexOf(" ")<0)?2:99;if(s<best)best=s});
  if(best<99)res.push({k:k,s:best,l:P.n.length})});
 return res.sort(function(a,b){return a.s-b.s||a.l-b.l}).map(function(x){return x.k}).slice(0,6)}
function tailMatch(text){var w=norm(text).split(" ").filter(Boolean);
 if(!w.length||/(d|t)(a|e)n$/.test(w[w.length-1]))return null;
 for(var n=Math.min(3,w.length);n>=1;n--){var tail=w.slice(-n).join(" ");if(tail.length<2)continue;
  var keys=prefixPlaces(tail);if(keys.length)return{keys:keys,head:w.slice(0,w.length-n).join(" ")}}
 return null}
function closeQ(){hideSug(qBox,q);QS=[];QI=-1}
function showQ(){var m=tailMatch(q.value);if(!m){closeQ();return}QS=m.keys;QI=-1;fillSug(qBox,q,QS,QI,false,pickQ)}
function pickQ(k){var text=q.value,m=tailMatch(text);closeQ();
 if(m&&m.head){var h=parse(m.head),o=h.from||h.to;if(o&&o!==k)setFrom(o)}
 q.value=PLACES[k].n;run(wantsReturn(text)?"don":"git")}
function bindQ(){
 q.addEventListener("input",function(){say("");showQ()});
 q.addEventListener("blur",closeQ);
 q.addEventListener("keydown",function(e){
  if((e.key==="ArrowDown"||e.key==="ArrowUp")&&QS.length){e.preventDefault();QI=moveSug(qBox,QS.length,QI<0&&e.key==="ArrowUp"?0:QI,e.key==="ArrowDown"?1:-1)}
  else if(e.key==="Enter"){e.preventDefault();if(QI>=0&&QS[QI])pickQ(QS[QI]);else{closeQ();run("auto")}}
  else if(e.key==="Escape")closeQ()})}
function syncLoc(){var on=FROM==="gps";locBtn.classList.toggle("on",on);locBtn.setAttribute("aria-pressed",on?"true":"false")}
function originPlace(){return FROM==="gps"?USERP:PLACES[FROM]}
function sp(id){return STOPS[id].ll}
function say(t){msg.textContent=t}
var WALK='<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM9.8 8.9L7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3C14.8 12 16.8 13 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7"/></svg>';
var CHEV='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
var PIN='<svg class="pin" width="30" height="40" viewBox="-15 -36 30 40"><path d="M0 0C-9-11-11-16-11-21a11 11 0 0 1 22 0C11-16 9-11 0 0z" fill="#E53935" stroke="#fff" stroke-width="1.5"/><circle cy="-21" r="4" fill="#fff"/></svg>';

/* ---------- Harita ---------- */
function initMap(){
 MAP=L.map("map",{zoomControl:false,attributionControl:true}).setView([36.75,34.45],10);
 L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"&copy; <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a>"}).addTo(MAP);
 LAYER=L.layerGroup().addTo(MAP);
 if(window.ResizeObserver){new ResizeObserver(function(){MAP.invalidateSize()}).observe(mapbox)}
 if(DEBUG){MAP.on("click",function(e){say("Koordinat: ["+e.latlng.lat.toFixed(5)+", "+e.latlng.lng.toFixed(5)+"]")})}
 $("zi").onclick=function(){MAP.zoomIn()};$("zo").onclick=function(){MAP.zoomOut()};
}
function fitAll(){var b=L.latLngBounds(Object.keys(STOPS).map(sp));MAP.fitBounds(b,{padding:[30,30]})}
function drawMap(op,ctx){LOP=op;LCTX=ctx;LAYER.clearLayers();BUS=null;var on={},pts=[];
 Object.keys(LINES).forEach(function(l){L.polyline(LINES[l].s.map(sp),{color:"#BAC3D6",weight:4,opacity:.9,lineCap:"round"}).addTo(LAYER)});
 if(op){op.legs.forEach(function(g){var A=LINES[g.l].s,ia=A.indexOf(g.from),ib=A.indexOf(g.to),seg=A.slice(Math.min(ia,ib),Math.max(ia,ib)+1).map(sp);
   L.polyline(seg,{color:"#233A94",weight:6,lineCap:"round",lineJoin:"round"}).addTo(LAYER);pts=pts.concat(seg);on[g.from]=1;on[g.to]=1});
  var dash={color:"#233A94",weight:3,dashArray:"1 7",lineCap:"round"};
  L.polyline([ctx.o.ll,sp(op.bs)],dash).addTo(LAYER);L.polyline([sp(ctx.d.st),ctx.d.ll],dash).addTo(LAYER);
  pts.push(ctx.o.ll,ctx.d.ll)}
 Object.keys(STOPS).forEach(function(k){var st=STOPS[k],h2=!!on[k];
  var m=L.marker(st.ll,{icon:L.divIcon({className:"",html:'<div class="stopdot'+(h2?' on':'')+'"></div>',iconSize:h2?[18,18]:[14,14],iconAnchor:h2?[9,9]:[7,7]}),keyboard:false,zIndexOffset:h2?500:0}).addTo(LAYER);
  m.bindTooltip(st.n+(st.c?" · "+st.c:""),{permanent:h2,direction:"top",offset:[0,-8],className:"stoplbl"})});
 var me=(FROM==="gps")?USERP:(ctx&&ctx.o);
 if(me){var isGps=FROM==="gps";
  L.marker(me.ll,{icon:L.divIcon({className:"",html:isGps?'<div class="me"></div>':'<div class="stopdot on"></div>',iconSize:[20,20],iconAnchor:[10,10]}),keyboard:false,zIndexOffset:900}).addTo(LAYER)}
 if(ctx&&ctx.d){L.marker(ctx.d.ll,{icon:L.divIcon({className:"",html:PIN,iconSize:[30,40],iconAnchor:[15,36]}),keyboard:false,zIndexOffset:1000}).addTo(LAYER)}
 if(op){BUS=L.marker(BUSPATH[0],{icon:L.divIcon({className:"",html:'<div class="busico">'+esc(op.legs[0].l)+'</div>',iconSize:[34,34],iconAnchor:[17,17]}),keyboard:false,zIndexOffset:950}).addTo(LAYER);
  paint();MAP.fitBounds(L.latLngBounds(pts.concat(BUSPATH)),{padding:[44,44],maxZoom:15})}}
function along(arr,f){var Ls=[],tot=0,i;for(i=1;i<arr.length;i++){var d=Math.hypot(arr[i][0]-arr[i-1][0],arr[i][1]-arr[i-1][1]);Ls.push(d);tot+=d}
 var t=f*tot;for(i=0;i<Ls.length;i++){if(t<=Ls[i]||i===Ls.length-1){var u=Ls[i]?Math.min(1,t/Ls[i]):1;return[arr[i][0]+(arr[i+1][0]-arr[i][0])*u,arr[i][1]+(arr[i+1][1]-arr[i][1])*u]}t-=Ls[i]}return arr[arr.length-1]}

/* ---------- Geri sayim ---------- */
function stopTimer(){if(timer){clearInterval(timer);timer=null}}
function paint(){ETAS.forEach(function(e,i){var el=$("eta"+i);if(el)el.textContent=e>=999?"Sefer yok":e<=0?"Durakta":Math.ceil(e)+" dk"});
 if(BUS&&OPTS[SEL]){if(OPTS[SEL].board>=999){BUS.setOpacity(0)}else{BUS.setOpacity(1);var f=1-ETAS[SEL]/OPTS[SEL].board;if(f<0)f=0;BUS.setLatLng(along(BUSPATH,Math.min(1,f)))}}}
function startTimer(){stopTimer();paint();if(still){return}
 timer=setInterval(function(){ETAS=ETAS.map(function(e){return e>=999?e:Math.max(0,e-0.25)});paint();if(ETAS.every(function(e){return e<=0||e>=999}))stopTimer()},1000)}
function setBusPath(){var g=OPTS[SEL].legs[0],A=LINES[g.l].s,oi=A.indexOf(g.from),p;
 if(g.rev){p=A.slice(oi,oi+3).reverse().map(sp)}else{p=A.slice(Math.max(0,oi-2),oi+1).map(sp)}
 if(p.length<2){var q0=p[0];p=[[q0[0]-0.004,q0[1]+(g.rev?0.006:-0.006)],q0]}BUSPATH=p}

/* ---------- Sonuc listesi ---------- */
function stopGo(id){var s=STOPS[id];return s.c?s.n+' isimli '+s.c+' nolu durağa gidiniz':s.n+' durağına gidiniz'}
function stopOff(id){var s=STOPS[id];return s.c?s.n+' isimli '+s.c+' nolu durakta inin':s.n+' durağında inin'}
function detail(op,i){var h='<div class="detail"><h3>'+(i+1)+'. Güzergah Seçeneği</h3>';
 h+='<p>'+esc(stopGo(op.legs[0].from))+'</p>';
 op.legs.forEach(function(g){h+='<p>'+esc(LINES[g.l].label)+' otobüsüne binin</p><p>'+esc(stopOff(g.to))+'</p>'});
 return h+'<p>Yürüdükten sonra hedefinize ulaşacaksınız</p></div>'}
function renderList(){var h='';
 OPTS.forEach(function(op,i){var lines=op.legs.map(function(g){return esc(g.l)}).join(' › '),bs=STOPS[op.bs];
  h+='<div><div class="rowopt'+(i===SEL?' sel':'')+(i===EXP?' open':'')+'" data-i="'+i+'" role="button" tabindex="0" aria-expanded="'+(i===EXP)+'">'
  +'<div class="num">'+(i+1)+'</div><div class="mid"><div class="ln">'+WALK+'<span>'+lines+'</span>'+WALK+'</div>'
  +'<div class="sub">Durak ismi: <b>'+esc(bs.n)+'</b></div>'+(bs.c?'<div class="sub">Durak no: '+bs.c+'</div>':'')
  +'</div><div class="rt">'+(op.board>=999?'<div class="eta idle"><b id="eta'+i+'">Sefer yok</b></div>':'<div class="eta"><b id="eta'+i+'">'+op.board+' dk</b><small>durağa varır</small></div>')+CHEV+'</div></div>'+(i===EXP?detail(op,i):'')+'</div>'});
 $("list").innerHTML=h;
 Array.prototype.forEach.call(out.querySelectorAll(".rowopt"),function(el){
  var pick=function(){var i=+el.getAttribute("data-i");SEL=i;EXP=(EXP===i)?-1:i;setBusPath();renderList();drawMap(OPTS[SEL],LCTX)};
  el.onclick=pick;el.onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();pick()}}})}
function card(inner){return'<div class="note">'+inner+'</div>'}
function chipsHtml(keys){var h='<div class="chips">';keys.forEach(function(k){h+='<button data-k="'+k+'">'+esc(PLACES[k].n)+'</button>'});return h+'</div>'}
function bindChips(mode){Array.prototype.forEach.call(out.querySelectorAll(".note .chips button"),function(b){b.onclick=function(){q.value=PLACES[b.getAttribute("data-k")].n;run(mode)}})}

/* ---------- Yapay zeka: cumleyi anla (sunucu fonksiyonu), olmazsa yerel kurallar ---------- */
function smartParse(text){
 var local=function(){var p=parse(text);p.ret=wantsReturn(text);p.src="local";return p};
 if(!window.fetch||location.protocol==="file:")return Promise.resolve(local());
 var ctl=window.AbortController?new AbortController():null,tm=setTimeout(function(){if(ctl)ctl.abort()},7000);
 return fetch("api/parse",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:text}),signal:ctl?ctl.signal:undefined})
  .then(function(r){if(!r.ok)throw new Error("api "+r.status);return r.json()})
  .then(function(j){clearTimeout(tm);var ok=function(k){return k&&PLACES[k]?k:null};
   var p={from:ok(j.from),to:ok(j.to),ret:!!j.ret,ask:typeof j.ask==="string"?j.ask.slice(0,160):"",cands:[],src:"ai"};
   if(!p.to)p.cands=parse(text).cands;return p})
  .catch(function(){clearTimeout(tm);return local()})}

function run(mode){stopTimer();var text=q.value.trim();say("");OPTS=[];ETAS=[];
 if(!text){say("Önce nereye gitmek istediğini yaz.");return}
 var my=++TOKEN;say("Anlaşılıyor…");
 smartParse(text).then(function(p){if(my!==TOKEN)return;say("");go(mode,p,text)})}
function go(mode,p,text){
 if(mode==="auto")mode=p.ret?"don":"git";
 if(!p.to){drawMap(null,null);
  if(p.ask){out.innerHTML=card('<p class="title">'+esc(p.ask)+'</p>'+chipsHtml(Object.keys(PLACES)));bindChips(mode);return}
  if(p.cands&&p.cands.length){out.innerHTML=card('<p class="title">Şunu mu demek istedin?</p><div class="cap" style="padding:2px 0 0">“'+esc(text)+'” tam eşleşmedi, en yakın yerler:</div>'+chipsHtml(p.cands));bindChips(mode);return}
  if(p.from){out.innerHTML=card('<p class="title">'+esc(PLACES[p.from].n)+' yerinden gideceksin</p><div class="cap" style="padding:2px 0 0">Nereye gideceğini de yaz.</div>');return}
  out.innerHTML=card('<p class="title">Gitmek istediğin yeri anlayamadım</p><div class="cap" style="padding:2px 0 0">Bu örnekte şu yerler var:</div>'+chipsHtml(Object.keys(PLACES)));bindChips(mode);return}
 if(p.from&&p.from!==p.to){setFrom(p.from);q.value=PLACES[p.to].n}
 var o=p.from?PLACES[p.from]:originPlace(),d=PLACES[p.to];
 if(mode==="don"){var t=o;o=d;d=t}
 var read='<div class="read">Hedef: <b>'+esc(d.n)+'</b> · başlangıç: <b>'+esc(o.n)+'</b></div>';
 var title='<p class="title">'+(mode==="don"?'Dönüş: ':'')+esc(o.n)+' → '+esc(d.n)+'</p>';
 var same='<p class="title">Bu iki yer aynı durağa yakın</p><div class="cap" style="padding:2px 0 0">Otobüse gerek yok, yürüyerek gidebilirsin.</div>';
 if(o===d||(o.st&&o.st===d.st)){drawMap(null,null);out.innerHTML=read+card(same);return}
 OPTS=plan(o,d);if(!OPTS){drawMap(null,null);out.innerHTML=read+card(same);return}
 SEL=0;EXP=-1;ETAS=OPTS.map(function(x){return x.board});var ctx={o:o,d:d};
 if(!OPTS.length){drawMap(null,ctx);out.innerHTML=read+card('<p class="title">Bu örnek veride rota yok</p><div class="cap" style="padding:2px 0 0">Bu iki yer arasında örnek hat tanımlı değil.</div>');return}
 out.innerHTML=read+title+'<div class="list" id="list"></div>';
 setBusPath();renderList();drawMap(OPTS[0],ctx);startTimer();
 var top=out.getBoundingClientRect().top+window.scrollY-12;try{window.scrollTo({top:top,behavior:still?"auto":"smooth"})}catch(x){}}

/* ---------- Konum ---------- */
function resetResults(){TOKEN++;OPTS=[];ETAS=[];stopTimer();out.innerHTML="";say("");drawMap(null,null)}
function locate(explicit){setFrom("gps");if(explicit)resetResults();
 var fallback=function(m){USERP=DEMO;if(explicit&&m)say(m);drawMap(null,null);if(explicit)MAP.setView(USERP.ll,14)};
 if(!navigator.geolocation){fallback("Bu tarayıcı konumu desteklemiyor, örnek konum kullanılıyor.");return}
 navigator.geolocation.getCurrentPosition(function(pos){var ll=[pos.coords.latitude,pos.coords.longitude],ns=nearestStops(ll);
   if(!ns){fallback("Konumun Mersin dışında görünüyor, örnek konum kullanılıyor.");return}
   USERP={n:"Konumum",ll:ll,sts:ns,demo:false};drawMap(null,null);MAP.setView(ll,14)},
  function(){fallback("Konum izni verilmedi, örnek konum kullanılıyor.")},{enableHighAccuracy:true,timeout:8000,maximumAge:30000})}

/* ---------- Olaylar ---------- */
function bindEvents(){
 $("loc").onclick=function(){locate(true)};$("zl").onclick=function(){locate(true)};
 bindFrom();
 $("git").onclick=function(){run("git")};$("don").onclick=function(){run("don")};
 bindQ();
 [["uni"],["sehirh"],["mesot"],["forum"]].forEach(function(c){var k=c[0];if(!PLACES[k])return;var b=document.createElement("button");b.textContent=k==="sehirh"?"Şehir Hastanesi":k==="forum"?"Forum Mersin":PLACES[k].n;b.onclick=function(){q.value=PLACES[k].n;run("git")};$("chips").appendChild(b)});
 var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 var REC=null,QPH=q.placeholder;
 function micState(on){var m=$("mic");m.classList.toggle("rec",on);m.setAttribute("aria-pressed",on?"true":"false");
  m.setAttribute("aria-label",on?"Dinlemeyi durdur":"Sesle söyle");q.placeholder=on?"Dinleniyor…":QPH}
 $("mic").onclick=function(){if(REC){var rr=REC;say("");try{rr.stop()}catch(x){}if(rr.onend)rr.onend();return}
  say("");if(!SR){say("Bu tarayıcıda sesli komut desteklenmiyor.");return}
  try{var r=new SR(),done=false,silT=null,noT=null;r.lang="tr-TR";r.interimResults=true;r.maxAlternatives=1;
   /* Sessizlikte kendiliginden kapan: konusma bittikten 1,5 sn sonra ya da hic ses yoksa 8 sn sonra */
   var clear=function(){clearTimeout(silT);clearTimeout(noT)};
   var finish=function(){if(done)return;done=true;clear();if(REC===r)REC=null;micState(false);
    if(q.value.trim()){say("");run("auto")}else if(msg.textContent==="Dinleniyor…")say("Ses alınamadı, tekrar dene.")};
   r.onresult=function(e){var t="",fin=false;for(var i=0;i<e.results.length;i++){t+=e.results[i][0].transcript;if(e.results[i].isFinal)fin=true}
    q.value=t;clear();if(fin){try{r.stop()}catch(x){}finish()}else silT=setTimeout(function(){try{r.stop()}catch(x){}finish()},1500)};
   r.onerror=function(e){if(e.error==="aborted")return;clear();done=true;if(REC===r)REC=null;micState(false);
    say((e.error==="not-allowed"||e.error==="service-not-allowed")?"Mikrofon izni verilmedi.":"Ses alınamadı, tekrar dene.")};
   r.onend=function(){finish()};
   REC=r;closeQ();q.value="";micState(true);say("Dinleniyor…");
   noT=setTimeout(function(){if(!q.value.trim()){try{r.stop()}catch(x){}finish()}},8000);
   r.start()}
  catch(x){REC=null;micState(false);say("Sesli komut başlatılamadı.")}};
}

/* ---------- Alt panel (cekilebilir) ---------- */
var gz=$("grip"),MH_MIN=170,mapOpen=true,drag=null;
function fullH(){return Math.round(mapbox.clientWidth*330/420)||306}
function minH(){return Math.min(MH_MIN,fullH())}
function setH(h,snap){mapbox.classList.toggle("snap",!!snap);mapbox.style.setProperty("--mh",h+"px")}
function settle(open,first){mapOpen=open;setH(open?fullH():minH(),!first);gz.setAttribute("aria-expanded",open?"false":"true")}
gz.addEventListener("pointerdown",function(e){drag={y:e.clientY,h:mapbox.getBoundingClientRect().height||fullH(),moved:false};try{gz.setPointerCapture(e.pointerId)}catch(x){}mapbox.classList.remove("snap")});
gz.addEventListener("pointermove",function(e){if(!drag)return;var dy=e.clientY-drag.y;if(Math.abs(dy)>4)drag.moved=true;if(drag.moved)setH(Math.max(minH(),Math.min(fullH(),drag.h+dy)),false)});
function endDrag(){if(!drag)return;var d=drag;drag=null;if(!d.moved){settle(!mapOpen);return}var h=parseFloat(mapbox.style.getPropertyValue("--mh"))||fullH();settle(h>(minH()+fullH())/2)}
gz.addEventListener("pointerup",endDrag);gz.addEventListener("pointercancel",endDrag);
gz.addEventListener("keydown",function(e){if(e.key==="ArrowUp"){e.preventDefault();settle(false)}else if(e.key==="ArrowDown"){e.preventDefault();settle(true)}else if(e.key==="Enter"||e.key===" "){e.preventDefault();settle(!mapOpen)}});
window.addEventListener("resize",function(){settle(mapOpen,true)});
settle(true,true);

/* ---------- Baslat ---------- */
fetch("data.json").then(function(r){return r.json()}).then(function(d){
 setData(d);DEMO=USERP;
 setFrom("gps");
 syncLoc();initMap();bindEvents();fitAll();drawMap(null,null);locate(false);
 if(DEBUG)say("Hata ayıklama: haritaya tıklayınca koordinat yazılır.");
}).catch(function(){say("Veri yüklenemedi. Siteyi bir web sunucusundan açın (dosyaya çift tıklamak çalışmaz).")});
