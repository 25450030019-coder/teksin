/* Teksin prototip - mantik katmani (saf fonksiyonlar, DOM yok).
   Veri data.json'dan setData ile yuklenir. Yapay zeka sadece cumleyi cozer; rota hesabini bu dosya yapar. */
var STOPS={},LINES={},PLACES={},USERP=null;
function setData(d){STOPS=d.stops;LINES=d.lines;PLACES=d.places;
 USERP={n:d.demoUser.name,ll:d.demoUser.ll,sts:d.demoUser.stops.map(function(x){return{id:x[0],w:x[1]}}),demo:true}}
function hav(a,b){var R=6371000,r=Math.PI/180,dl=(b[0]-a[0])*r,dg=(b[1]-a[1])*r,
 x=Math.sin(dl/2)*Math.sin(dl/2)+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dg/2)*Math.sin(dg/2);return 2*R*Math.asin(Math.sqrt(x))}
/* Gercek konumdan en yakin 2 durak (yuruyus ~80 m/dk, kus ucusu x1.3). 3 km'den uzaksa null. */
function nearestStops(ll){var arr=Object.keys(STOPS).map(function(k){return{id:k,d:hav(ll,STOPS[k].ll)}}).sort(function(a,b){return a.d-b.d});
 if(!arr.length||arr[0].d>3000)return null;
 return arr.slice(0,2).filter(function(x){return x.d<=arr[0].d+400}).map(function(x){return{id:x.id,w:Math.max(1,Math.round(x.d*1.3/80))}})}
var HEAD=12;
function stopsOf(pl){return pl.sts||[{id:pl.st,w:pl.w}]}
function norm(s){return s.toLocaleLowerCase("tr").replace(/̇/g,"").replace(/ç/g,"c").replace(/ş/g,"s").replace(/ğ/g,"g").replace(/ı/g,"i").replace(/ö/g,"o").replace(/ü/g,"u").replace(/['’`´]/g,"").replace(/[^a-z0-9 ]+/g," ").replace(/\s+/g," ").trim()}
function lev(a,b){var m=a.length,n=b.length,d=[],i,j;for(i=0;i<=m;i++){d[i]=[i]}for(j=1;j<=n;j++){d[0][j]=j}
 for(i=1;i<=m;i++){for(j=1;j<=n;j++){d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1))}}return d[m][n]}
function findMatches(t){var ms=[];
 Object.keys(PLACES).forEach(function(k){PLACES[k].a.forEach(function(al){var from=0,i;
  while((i=t.indexOf(al,from))>=0){if(i===0||t.charAt(i-1)===" "){var j=t.indexOf(" ",i+al.length);var rest=t.slice(i+al.length,j<0?t.length:j);ms.push({k:k,i:i,e:i+al.length,len:al.length,from:/(d|t)(a|e)n$/.test(rest)})}from=i+1}})});
 ms.sort(function(a,b){return b.len-a.len||a.i-b.i});
 var kept=[];ms.forEach(function(m){if(!kept.some(function(x){return m.i<x.e&&x.i<m.e}))kept.push(m)});
 return kept.sort(function(a,b){return a.i-b.i})}
function fuzzy(t){var words=t.split(" "),res={};
 Object.keys(PLACES).forEach(function(k){PLACES[k].a.forEach(function(al){if(al.length<5)return;var L=al.split(" ").length,thr=al.length<=6?1:2;
  for(var i=0;i+L<=words.length;i++){var w=words.slice(i,i+L).join(" ");var d=Math.min(lev(w,al),lev(w.slice(0,al.length),al));if(d<=thr&&(res[k]===undefined||d<res[k]))res[k]=d}})});
 return Object.keys(res).sort(function(a,b){return res[a]-res[b]}).slice(0,2)}
function parse(text){var t=norm(text),ms=findMatches(t),o=null,d=null,i;
 var seen=[];ms=ms.filter(function(m){if(seen.indexOf(m.k)>=0)return false;seen.push(m.k);return true});
 for(i=0;i<ms.length;i++){if(ms[i].from&&!o){o=ms[i].k}}
 for(i=0;i<ms.length;i++){if(ms[i].k!==o&&!d){d=ms[i].k}}
 if(!o&&ms.length>=2){o=ms[0].k;d=ms[1].k}
 return{from:o,to:d,cands:ms.length===0?fuzzy(t):[]}}
function wantsReturn(text){return /(^| )don(er|mek|us|ecek|dum|mem|mesi)/.test(norm(text))}
function mins(l,s){var c=0,i,t=l+s;for(i=0;i<t.length;i++)c+=t.charCodeAt(i);return ((c*7+new Date().getMinutes()*3)%11)+2}
function eta(l,s){return LINES[l].idle?999:mins(l,s)}
function variants(){var v=[];Object.keys(LINES).forEach(function(l){var s=LINES[l].s;v.push({l:l,s:s,rev:false});v.push({l:l,s:s.slice().reverse(),rev:true})});return v}
function options(o,d){var list=[],V=variants();
 V.forEach(function(x){var a=x.s.indexOf(o),b=x.s.indexOf(d);if(a>=0&&b>=0&&a<b)list.push({eta:eta(x.l,o),legs:[{l:x.l,from:o,to:d,n:b-a,rev:x.rev}]})});
 if(list.length<2){var best={};
  V.forEach(function(va){V.forEach(function(vb){var A=va.s,B=vb.s,a=A.indexOf(o),b=B.indexOf(d);if(va.l===vb.l||a<0||b<0)return;if(B.indexOf(o)>=0&&B.indexOf(o)<b)return;
   A.forEach(function(s,i){var j=B.indexOf(s);if(i>a&&j>=0&&j<b){var c=(i-a)+(b-j);if(!best[va.l]||c<best[va.l].c)best[va.l]={c:c,eta:Math.max(eta(va.l,o),eta(vb.l,o)),legs:[{l:va.l,from:o,to:s,n:i-a,rev:va.rev},{l:vb.l,from:s,to:d,n:b-j,rev:vb.rev}]}}})})});
  var used=list.map(function(x){return x.legs[0].l});
  Object.keys(best).forEach(function(k){if(used.indexOf(k)<0)list.push(best[k])})}
 return list.sort(function(x,y){return x.eta-y.eta})}
function plan(op,dp){var os=stopsOf(op),all=[],i;
 for(i=0;i<os.length;i++){if(os[i].id===dp.st)return null}
 os.forEach(function(s){options(s.id,dp.st).forEach(function(x){x.bs=s.id;x.walkO=s.w;x.walkD=dp.w;
  x.total=s.w+dp.w+x.legs.reduce(function(t,g){return t+g.n*5},0)+(x.legs.length>1?6:0);
  x.board=x.eta;all.push(x)})});
 var best={};all.forEach(function(x){var k=x.legs.map(function(g){return g.l+(g.rev?"r":"f")}).join("+");if(!best[k]||x.board<best[k].board)best[k]=x});
 return Object.keys(best).map(function(k){return best[k]}).sort(function(x,y){return x.board-y.board||x.total-y.total}).slice(0,8)}
