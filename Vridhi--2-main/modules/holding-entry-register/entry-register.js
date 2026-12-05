
/* Reports > Holdings Entry Register: when each holding was added, for every Goal Planner client.
   Read-only. It uses the plan data that is already saved to the database (field "ca" on each holding),
   the same data the optional SQL view public.vr_holdings_added exposes. */
(function(){
var ST={c:'',r:'all',q:'',k:'ca',d:-1,sel:null},CA=null,DAY=864e5,LAZY_MAP=null,LAST_COMPACT=null;
function ts(s){var t=s?new Date(s).getTime():NaN;return isNaN(t)?null:t}
function fyStart(){var n=new Date(),y=n.getMonth()>=3?n.getFullYear():n.getFullYear()-1;return new Date(y,3,1).getTime()}
function isMaximized(){
 if(typeof document==='undefined'||!document.getElementById)return false;
 var m=document.getElementById('m');
 return !!(m&&m.classList&&m.classList.contains('vr-rmax'));
}
function isCompactViewport(){
 return typeof window!=='undefined'&&typeof window.innerWidth==='number'&&window.innerWidth<=1040;
}
function load(){
 var L=(window.gppHoldingList&&window.gppHoldingList())||[],all=[],seq=0;
 L.forEach(function(c){
  (c.items||[]).forEach(function(x){
   var t=ts(x.ca),tm=ts(x.ma),rid=String(c.id)+'|'+String(x.id!=null?x.id:(seq++));
   var hay=[c.name,x.name,x.cat,t==null?'not set':fdd(x.ca),f(x.val)].join(' ').toLowerCase();
   all.push({rid:rid,cid:c.id,client:c.name,active:c.active,name:x.name,cat:x.cat,val:x.val,ca:x.ca||'',ma:x.ma||'',t:t,tm:tm,_hay:hay});
  });
 });
 return{L:L,all:all}
}
function pick(){
 var d=CA||(CA=load()),now=Date.now(),
 base=d.all.filter(function(o){return!ST.c||o.cid===ST.c}),
 inR=function(o){var r=ST.r;if(r==='all')return true;if(r==='unset')return o.t==null;if(o.t==null)return false;if(r==='30')return now-o.t<=30*DAY;if(r==='90')return now-o.t<=90*DAY;if(r==='fy')return o.t>=fyStart();return true},
 q=(ST.q||'').trim().toLowerCase(),
 L=base.filter(inR).filter(function(o){return!q||o._hay.indexOf(q)>-1}),
 key=function(o){return ST.k==='ca'?o.t:ST.k==='ma'?o.tm:ST.k==='val'?o.val:String(o[ST.k]||'').toLowerCase()};
 L.sort(function(x,y){var a=key(x),b=key(y);if(a==null&&b==null)return x.name<y.name?-1:1;if(a==null)return 1;if(b==null)return -1;return(a>b?1:a<b?-1:0)*ST.d});
 return{d:d,base:base,L:L,now:now}
}
var dt=function(o){return o.t==null?'<span class="mu">Not set</span>':esc(fdd(o.ca))};
function cardDetailHTML(o){
 return'<dt>Entry date</dt><dd>'+dt(o)+'</dd><dt>Client</dt><dd>'+esc(o.client)+'</dd><dt>Category</dt><dd>'+esc(o.cat)+'</dd><dt>Last edited</dt><dd>'+(o.tm==null?'—':esc(fdd(o.ma)))+'</dd>';
}
function tableHTML(L,sum){
 var th=function(k,t,r){return'<th'+(r?' class="ent-n"':'')+' aria-sort="'+(ST.k===k?(ST.d>0?'ascending':'descending'):'none')+'"><button type="button" data-ek="'+k+'">'+t+(ST.k===k?(ST.d>0?' ▲':' ▼'):'')+'</button></th>'},
 head='<thead><tr>'+th('ca','Entry date')+th('client','Client')+th('name','Holding')+th('cat','Category')+th('val','Current value',1)+th('ma','Last edited',1)+'</tr></thead>',
 rows=L.map(function(o){
  var isSel=ST.sel===o.rid;
  return'<tr data-r="'+esc(o.rid)+'"'+(isSel?' class="sel"':'')+' tabindex="0" aria-selected="'+isSel+'"><td class="nw">'+dt(o)+'</td><td>'+esc(o.client)+'</td><td><b>'+esc(o.name)+'</b></td><td>'+esc(o.cat)+'</td><td class="ent-n nw">'+rf(o.val)+'</td><td class="ent-n nw">'+(o.tm==null?'—':esc(fdd(o.ma)))+'</td></tr>';
 }).join('')+'<tr class="vr-tot"><td></td><td></td><td><b>Total shown ('+L.length+')</b></td><td></td><td class="ent-n nw"><b>'+rf(sum)+'</b></td><td></td></tr>';
 return'<table class="rt ent-t" aria-label="Holdings by entry date">'+head+'<tbody>'+rows+'</tbody></table>';
}
function cardsHTML(L){
 var map=Object.create(null);
 var items=L.map(function(o){
  var isSel=ST.sel===o.rid;
  map[o.rid]=o;
  return'<details class="vr-scd'+(isSel?' sel':'')+'" data-r="'+esc(o.rid)+'"><summary><b>'+esc(o.name)+'</b><span>'+esc(o.client)+' · '+(o.t==null?'Entry date not set':'Added '+esc(fdd(o.ca)))+'</span><em>'+rf(o.val)+'</em></summary><dl data-lazy-kv="ent"></dl></details>';
 }).join('');
 LAZY_MAP=map;
 return'<div class="ent-cards">'+items+'</div>';
}
function bodyHTML(p,mode){
 var L=p.L,base=p.base,n=base.length,dated=0,last30=0,sum=0;
 for(var i=0;i<n;i++){var b=base[i];if(b.t!=null){dated++;if(p.now-b.t<=30*DAY)last30++}}
 for(var j=0;j<L.length;j++)sum+=L[j].val;
 var tiles='<div class="rsum" aria-label="Entry date summary"><div><span class="mu">Holdings'+(ST.c?' (this client)':' (all clients)')+'</span><b>'+n+'</b></div><div><span class="mu">With an entry date</span><b>'+dated+'</b></div><div><span class="mu">Entry date not set</span><b>'+(n-dated)+'</b></div><div><span class="mu">Added in the last 30 days</span><b>'+last30+'</b></div><div><span class="mu">Value of holdings shown</span><b>'+rf(sum)+'</b></div></div>';
 if(!L.length){LAZY_MAP=null;return tiles+'<div class="em">No holdings match your filters.</div>'}
 var maxOn=isMaximized(),compact=isCompactViewport();
 LAST_COMPACT=compact;
 var skipRc=mode==='table'?true:mode==='rc'?false:(maxOn||!compact);
 var skipTbl=mode==='rc'?true:mode==='table'?false:(!maxOn&&compact);
 var tbl=skipTbl?'':tableHTML(L,sum);
 var cards=skipRc?'':cardsHTML(L);
 return tiles+'<div class="mw">'+tbl+cards+'</div>';
}
function syncControls(){
 if(typeof document==='undefined'||!document.getElementById)return;
 var s=document.getElementById('ents');if(s&&s.value!==ST.k)s.value=ST.k;
 var d=document.getElementById('entd');if(d)d.textContent=ST.d>0?'▲':'▼';
}
function updateInPlace(){
 syncControls();
 if(typeof document==='undefined'||!document.getElementById)return;
 var b=document.getElementById('ent-body');if(!b)return;
 b.innerHTML=bodyHTML(pick());
 if(typeof window!=='undefined'&&typeof window.vrReportFit==='function')window.vrReportFit(false);
}
function toggleSelection(rid){
 ST.sel=ST.sel===rid?null:rid;
 if(typeof document==='undefined'||!document.getElementById)return;
 var b=document.getElementById('ent-body');if(!b||!b.querySelectorAll)return;
 var nodes=b.querySelectorAll('[data-r]');
 for(var i=0;i<nodes.length;i++){
  var el=nodes[i],on=ST.sel!=null&&el.getAttribute('data-r')===ST.sel;
  if(el.classList)el.classList.toggle('sel',on);
  if(el.tagName==='TR')el.setAttribute('aria-selected',String(on));
 }
}
window.entHydratePart=function(part){
 if(typeof document==='undefined'||!document.getElementById)return;
 var b=document.getElementById('ent-body');if(!b||!b.querySelector)return;
 var mw=b.querySelector('.mw');if(!mw)return;
 var p=pick(),L=p.L;if(!L.length)return;
 var sum=0;for(var i=0;i<L.length;i++)sum+=L[i].val;
 if(part==='table'&&!mw.querySelector('table.ent-t')){
  mw.insertAdjacentHTML('afterbegin',tableHTML(L,sum));
 }else if(part==='rc'&&!mw.querySelector('.ent-cards')){
  mw.insertAdjacentHTML('beforeend',cardsHTML(L));
 }
};
window.repEnt=function(){
 CA=load();var p=pick(),d=p.d,
 head='';
 if(!d.all.length)return head+'<div class="card mp-card vr-entpg"><div class="em">No holdings yet. Add a holding and its entry date will appear here.</div></div>';
 var so=[['ca','Entry date'],['client','Client'],['name','Holding'],['cat','Category'],['val','Current value'],['ma','Last edited']],
 rg=[['all','Added: any time'],['30','Added: last 30 days'],['90','Added: last 90 days'],['fy','Added: this financial year'],['unset','Entry date not set']];
 return head+'<div class="card mp-card vr-entpg"><div class="rph2" data-rpx><div class="rpt"><h2>Holdings Entry Register</h2>'+(window.rptInfo||function(){return''})('When each holding was added, across all your clients. Holdings added before dates were tracked show “Not set”: open the holding and choose its Entry date. · Entry date = the date you added the holding (set it in Add/Edit holding → Entry date) · “Not set” = added before dates were tracked · click a heading to sort · click any row to highlight it · the same data is in the optional database view vr_holdings_added','About this table')+'</div>'+(window.rptCsv?window.rptCsv('entcsv'):'<button type="button" id="entcsv" class="vr-ib vr-ib-csv" title="Copy as CSV" aria-label="Copy as CSV"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg></button>')+'</div>'+
  '<div class="mp-ctrl-bar ent-ctrl-bar"><div class="tb">'+
  '<input id="entq" type="search" placeholder="Search holding, client, category…" aria-label="Search holdings" value="'+esc(ST.q)+'">'+
  '<select id="entc" aria-label="Client"><option value="">All clients</option>'+d.L.map(function(c){return'<option value="'+esc(c.id)+'"'+(ST.c===c.id?' selected':'')+'>'+esc(c.name)+(c.active?' (current)':'')+'</option>'}).join('')+'</select>'+
  '<select id="entr" aria-label="Added in">'+rg.map(function(r){return'<option value="'+r[0]+'"'+(ST.r===r[0]?' selected':'')+'>'+r[1]+'</option>'}).join('')+'</select>'+
  '<select id="ents" aria-label="Sort by">'+so.map(function(r){return'<option value="'+r[0]+'"'+(ST.k===r[0]?' selected':'')+'>Sort: '+r[1]+'</option>'}).join('')+'</select>'+
  '<button id="entd" type="button" aria-label="Toggle sort direction">'+(ST.d>0?'▲':'▼')+'</button>'+
  '</div></div>'+
  '<div id="ent-body">'+bodyHTML(p)+'</div></div>'
};
document.addEventListener('change',function(e){var t=e.target;if(!t||!t.id)return;
 if(t.id==='entc'){ST.c=t.value;updateInPlace()}
 else if(t.id==='entr'){ST.r=t.value;updateInPlace()}
 else if(t.id==='ents'){ST.k=t.value;ST.d=(t.value==='ca'||t.value==='val'||t.value==='ma')?-1:1;updateInPlace()}});
document.addEventListener('input',function(e){var t=e.target;if(t&&t.id==='entq'){ST.q=t.value;updateInPlace()}});
document.addEventListener('click',function(e){
 var t=e.target&&e.target.closest&&e.target.closest('[data-ek],#entd,#entcsv');
 if(t){
  if(t.id==='entd'){ST.d=-ST.d;updateInPlace();return}
  if(t.dataset&&t.dataset.ek){var k=t.dataset.ek;if(ST.k===k)ST.d=-ST.d;else{ST.k=k;ST.d=(k==='ca'||k==='val'||k==='ma')?-1:1}updateInPlace();return}
  if(t.id==='entcsv'){var p=pick(),q=function(v){v=String(v==null?'':v);return/[",\r\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v},
   lines=[['Entry date','Client','Holding','Category','Current value','Last edited'].map(q).join(',')].concat(p.L.map(function(o){return[o.t==null?'':ymdLoc(o.ca),o.client,o.name,o.cat,Math.round(o.val),o.tm==null?'':ymdLoc(o.ma)].map(q).join(',')})),
   txt=lines.join('\r\n'),done=function(){var prev=t.innerHTML,pt=t.title;t.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 6 9 17l-5-5"/></svg>';t.title='Copied';if(typeof toast==='function')toast('Copied as CSV');setTimeout(function(){t.innerHTML=prev;t.title=pt||'Copy as CSV'},1500)};
   if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(done,function(){fb()});else fb();
   function fb(){var a=document.createElement('textarea');a.value=txt;a.style.cssText='position:fixed;opacity:0';document.body.appendChild(a);a.select();try{document.execCommand('copy');done()}catch(x){}a.remove()}
   return;
  }
 }
 var tr=e.target&&e.target.closest&&e.target.closest('#ent-body table.ent-t tbody tr[data-r]');
 if(tr){toggleSelection(tr.getAttribute('data-r'));return}
 var sm=e.target&&e.target.closest&&e.target.closest('#ent-body .ent-cards details.vr-scd[data-r] > summary');
 if(sm&&sm.parentNode){toggleSelection(sm.parentNode.getAttribute('data-r'))}
});
document.addEventListener('keydown',function(e){
 if(e.key!=='Enter'&&e.key!==' ')return;
 var tr=e.target&&e.target.closest&&e.target.closest('#ent-body table.ent-t tbody tr[data-r]');
 if(!tr)return;
 e.preventDefault();
 toggleSelection(tr.getAttribute('data-r'));
});
document.addEventListener('toggle',function(e){
 var d=e.target;
 if(!d||d.tagName!=='DETAILS'||!d.open||!d.classList||!d.classList.contains('vr-scd'))return;
 var dl=d.querySelector&&d.querySelector('dl[data-lazy-kv="ent"]');
 if(!dl||!LAZY_MAP)return;
 var item=LAZY_MAP[d.getAttribute('data-r')];
 if(!item)return;
 delete dl.dataset.lazyKv;
 dl.innerHTML=cardDetailHTML(item);
},true);
if(typeof window!=='undefined'&&window.addEventListener){
 window.addEventListener('resize',function(){
  if(typeof document==='undefined'||!document.getElementById||!document.getElementById('ent-body'))return;
  var nowCompact=isCompactViewport();
  if(LAST_COMPACT!==null&&nowCompact!==LAST_COMPACT)updateInPlace();
 });
}
window.repEntData=function(){return pick()};
})();
