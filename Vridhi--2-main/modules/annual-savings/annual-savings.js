/* Reports > Annual Savings Schedule: what you put in each financial year (Apr-Mar), by category. No interest, no balances.
   Follows the Monthly Portfolio Projection UI standard (.card.mp-card, .rph2[data-rpx], .mp-ctrl-bar, #rr.mw) with
   memoized data/search/HTML caching, viewport-aware rendering, stateless lazy mobile cards, and surgical filter updates. */
(function(){
function fyLab(y){return 'FY '+y+'-'+String(y+1).slice(2)}
function data(){
 var SEL=repSel(),D=(window.vrReportCalc?window.vrReportCalc():calc(S)),A=S.assets,nA=A.length;
 var selKey=SEL.idx.join(','),catSig='';
 if(window.RCOLS&&typeof RCOLS.catOrder==='function'){
  var rawCats=[];
  for(var ci=0;ci<nA;ci++){if(A[ci].type!=='gratuity'&&rawCats.indexOf(A[ci].cat)<0)rawCats.push(A[ci].cat)}
  catSig=RCOLS.catOrder(rawCats).join('\u001f');
 }
 var dc=window.__vrSavDataCache;
 if(dc&&dc.D===D&&dc.selKey===selKey&&dc.nA===nA&&dc.catSig===catSig&&dc.none===SEL.none)return dc.value;
 var R=D.rows,cats=[],out=[];
 for(var a=2;a<=R.length;a++){
  var y=S.start+a-2,by={},tot=0;
  SEL.idx.forEach(function(i){var x=A[i];if(x.type==='gratuity')return;var k=fyInfo(x,S,a),v=k.act?(k.yp?x.add:0)+(x.madd||0)*k.n:0;if(v>0){by[x.cat]=(by[x.cat]||0)+v;tot+=v;if(cats.indexOf(x.cat)<0)cats.push(x.cat)}});
  out.push({a:a,fy:fyLab(y),age:R[a-1].age.join(' / '),a0:R[a-1].age[0],by:by,tot:tot,ret:a-1===D.ri,chk:R[a-1].add}); /* age = age at the END of the financial year, same as Annual Portfolio Projection and the 'At retirement (age N)' figure */
 }
 var ord=CATS||[];cats.sort(function(p,q){var i=ord.indexOf(p),j=ord.indexOf(q);return(i<0?99:i)-(j<0?99:j)});
 if(window.RCOLS&&RCOLS.catOrder)cats=RCOLS.catOrder(cats);
 var all=0,ct=cats.map(function(){return 0}),tillRet=0,syCount=0,first=null,last=null;
 for(var ri=0;ri<out.length;ri++){
  var o=out[ri];
  all+=o.tot;
  if(o.a-1<=D.ri)tillRet+=o.tot;
  if(o.tot>0){syCount++;if(!first)first=o;last=o}
  for(var k2=0;k2<cats.length;k2++)ct[k2]+=(o.by[cats[k2]]||0);
 }
 var val={sel:SEL,selKey:selKey,rows:out,cats:cats,ri:D.ri,all:all,ct:ct,tillRet:tillRet,syCount:syCount,first:first,last:last,avg:syCount?all/syCount:0,hay:null,htmlKey:'',htmlVal:''};
 window.__vrSavDataCache={D:D,selKey:selKey,nA:nA,catSig:catSig,none:SEL.none,value:val};
 return val;
}
function keyOk(k,cats){return k==='a'||k==='fy'||k==='age'||k==='tot'||(k.slice(0,2)==='c:'&&cats.indexOf(k.slice(2))>-1)}
function view(){
 var d=data(),rk=keyOk(UI.rk,d.cats)?UI.rk:'a',q=(UI.rq||'').trim().toLowerCase(),
 key=function(o){return rk==='a'||rk==='fy'?o.a:rk==='age'?o.a0:rk==='tot'?o.tot:(o.by[rk.slice(2)]||0)},L;
 if(q){
  if(!d.hay){
   d.hay=d.rows.map(function(o){return [o.a-1,o.fy,o.age].concat(d.cats.map(function(c){return o.by[c]?f(o.by[c]):''}),[f(o.tot)]).join(' ').toLowerCase()});
  }
  L=[];
  for(var i=0;i<d.rows.length;i++){if(d.hay[i].indexOf(q)>-1)L.push(d.rows[i])}
 }else{L=d.rows.slice()}
 if(rk!=='a'||UI.rd<0)L.sort(function(x,y){var a=key(x),b=key(y);return(a>b?1:a<b?-1:0)*UI.rd});
 return {sel:d.sel,selKey:d.selKey,rows:d.rows,cats:d.cats,ri:d.ri,all:d.all,ct:d.ct,tillRet:d.tillRet,syCount:d.syCount,first:d.first,last:d.last,avg:d.avg,L:L,rk:rk,_base:d};
}
var m=function(n){return n>0?rf(n):'—'};
function buildSavSummary(d){
 return (d.sel.none||!d.cats.length)?'':'<div class="rsum" aria-label="Savings summary"><div><span class="mu">Saved till retirement</span><b>'+rf(d.tillRet)+'</b></div><div><span class="mu">Saved in the whole plan</span><b>'+rf(d.all)+'</b></div><div><span class="mu">Saving years</span><b>'+d.syCount+'</b><span class="mu">'+(d.first?d.first.fy+' to '+d.last.fy:'')+'</span></div><div><span class="mu">Average per saving year</span><b>'+rf(d.avg)+'</b></div></div>';
}
function buildSavSortOptions(d){
 var so=[['a','S.No'],['fy','Financial year'],['age','Age']].concat(d.cats.map(function(c){return ['c:'+c,c]}),[['tot','Total saved in the year']]);
 return so.map(function(p){return '<option value="'+esc(p[0])+'"'+(d.rk===p[0]?' selected':'')+'>Sort: '+esc(p[1])+'</option>'}).join('');
}
function buildSavCardDl(o,cats){
 return cats.filter(function(c){return o.by[c]>0}).map(function(c){return '<dt>'+escn(c)+'</dt><dd>'+rf(o.by[c])+'</dd>'}).join('');
}
window.repSavRows=function(mode){
 var d=view();if(d.sel.none)return window.repNone();
 var cats=d.cats,rk=d.rk,base=d._base;
 if(!cats.length)return '<div class="em">No savings for the selected holdings. Pick holdings that have a yearly or monthly addition.</div>';
 if(!d.L.length)return '<div class="em">No years match your search.</div>';
 var isMax=typeof document!=='undefined'&&document.getElementById&&(function(){var el=document.getElementById('m');return !!(el&&el.classList&&el.classList.contains('vr-rmax'))})();
 var hasVw=typeof window!=='undefined'&&typeof window.innerWidth==='number';
 var isDesk=hasVw&&window.innerWidth>1040;
 var skipRc=mode==='table'?true:mode==='rc'?false:(isMax||isDesk);
 var skipTbl=mode==='rc'?true:mode==='table'?false:(!isMax&&hasVw&&window.innerWidth<=1040);
 var q=(UI.rq||'').trim().toLowerCase();
 var cacheKey=[d.selKey,q,rk,UI.rd,UI.sel,skipRc?'1':'0',skipTbl?'1':'0',(S&&S.lang)||'en'].join('|');
 if(!mode&&base.htmlKey===cacheKey&&base.htmlVal)return base.htmlVal;
 var all=d.all,ct=d.ct,tbl='',cards='';
 if(!skipTbl){
  var th=function(k,t){return '<th class="'+(k!=='fy'?'rt-num':'')+'" aria-sort="'+(rk===k?(UI.rd>0?'ascending':'descending'):'none')+'"><button data-rk="'+k+'">'+t+(rk===k?(UI.rd>0?' ▲':' ▼'):'')+'</button></th>'};
  var head='<tr>'+th('a','S.No')+th('fy','Financial year')+th('age','Age<br><span class="rt-sub">'+S.members.map(function(x){return escn(x.name)}).join(' / ')+'</span>')+cats.map(function(c){return th('c:'+c,escn(c))}).join('')+th('tot','Total saved<br>in the year')+'</tr>';
  var body=d.L.map(function(o){
   var rowNo=o.a-1,sel=UI.sel===rowNo;
   return '<tr data-r="'+rowNo+'" class="'+(o.ret?'vr-ret':'')+(sel?' sel':'')+'" tabindex="0" aria-selected="'+sel+'"><td class="rt-num">'+rowNo+'</td><td class="nw">'+o.fy+'</td><td class="rt-num">'+(o.ret?'<span class="rtg">Retired</span> ':'')+o.age+'</td>'+cats.map(function(c){return '<td>'+m(o.by[c])+'</td>'}).join('')+'<td class="rt-num"><b>'+m(o.tot)+'</b></td></tr>';
  }).join('')+
   '<tr class="vr-tot"><td></td><td class="nw"><b>Total, all years</b></td><td></td>'+ct.map(function(n){return '<td><b>'+m(n)+'</b></td>'}).join('')+'<td class="rt-num"><b>'+rf(all)+'</b></td></tr>';
  tbl='<table class="rt rs" aria-label="Annual savings schedule">'+head+body+'</table>';
 }
 if(!skipRc){
  cards='<div class="vr-sc">'+d.L.map(function(o){
   var rowNo=o.a-1,sel=UI.sel===rowNo;
   return '<details class="vr-scd'+(o.ret?' vr-ret':'')+(sel?' sel':'')+'" data-r="'+rowNo+'"><summary><b>'+o.fy+'</b><span>Age '+o.age+'</span><em>'+(o.tot>0?'Saved '+rf(o.tot):'No savings')+'</em></summary>'+(o.tot>0?'<dl data-lazy-kv="sav"></dl>':'')+(o.ret?'<p class="rtg">Retirement year</p>':'')+'</details>';
  }).join('')+
   '<div class="vr-scd vr-tc"><b>Total, all years</b><dl>'+cats.map(function(c,i){return '<dt>'+escn(c)+'</dt><dd>'+m(ct[i])+'</dd>'}).join('')+'<dt><b>All categories</b></dt><dd><b>'+rf(all)+'</b></dd></dl></div></div>';
 }
 var out=tbl+cards;
 if(!mode){base.htmlKey=cacheKey;base.htmlVal=out}
 return out;
};
window.vrSyncSavChrome=function(){
 if(typeof document==='undefined'||!document.querySelector)return;
 var card=document.querySelector('#m .vr-savpg');
 if(!card)return;
 var d=view();
 var oldSum=card.querySelector(':scope > .rsum');
 var nextSum=buildSavSummary(d);
 if(nextSum){
  var tmp=document.createElement('div');
  tmp.innerHTML=nextSum;
  if(tmp.firstElementChild){
   if(oldSum)oldSum.parentNode.replaceChild(tmp.firstElementChild,oldSum);
   else{var rr=card.querySelector('#rr');if(rr)card.insertBefore(tmp.firstElementChild,rr)}
  }
 }else if(oldSum){oldSum.remove()}
 var rsf=document.getElementById('rsf');
 if(rsf){
  var nextOpts=buildSavSortOptions(d);
  if(rsf.innerHTML!==nextOpts)rsf.innerHTML=nextOpts;
  rsf.value=d.rk;
 }
};
window.repSav=function(){
 var d=view();
 var sum=buildSavSummary(d);
 var clientSel=window.gppClientSelectHTML?window.gppClientSelectHTML():'';
 var csvBtn=window.rptCsv?window.rptCsv('savcsv'):'<button type="button" id="savcsv" class="vr-ib vr-ib-csv" title="Copy as CSV" aria-label="Copy as CSV"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg></button>';
 return '<div class="card mp-card vr-savpg"><div class="rph2" data-rpx><div class="rpt"><h2>Annual Savings Schedule</h2>'+(window.rptInfo||function(){return''})('Money you put in each financial year (April to March), by category. Interest is not included. · Category = the category you gave each holding · savings are yearly plus monthly additions · totals match the Amount deposited column in Annual Portfolio Projection · Age = age at the end of the financial year · Click a row to highlight it · Retired = the year you reach your retirement age · click a heading to sort','About this table')+'</div>'+clientSel+csvBtn+'</div>'+
  '<div class="mp-ctrl-bar">'+window.rsDrops()+
  '<div class="tb"><input id="rq" type="search" placeholder="Search FY, age, category, amount…" aria-label="Search savings" value="'+esc(UI.rq)+'"><select id="rsf" aria-label="Sort by">'+buildSavSortOptions(d)+'</select><button id="rsd" aria-label="Toggle sort direction">'+(UI.rd>0?'▲':'▼')+'</button></div></div>'+
  sum+
  '<div id="rr" class="mw">'+window.repSavRows()+'</div></div>';
};
document.addEventListener('toggle',function(e){
 var dEl=e.target;
 if(!dEl||dEl.tagName!=='DETAILS'||!dEl.open||!dEl.classList||!dEl.classList.contains('vr-scd'))return;
 var dl=dEl.querySelector&&dEl.querySelector('dl[data-lazy-kv="sav"]');
 if(!dl)return;
 var d=data();
 if(d.sel.none)return;
 var rowNo=+dEl.dataset.r,o=d.rows[rowNo-1];
 if(!o)return;
 delete dl.dataset.lazyKv;
 dl.innerHTML=buildSavCardDl(o,d.cats);
},true);
if(typeof window!=='undefined'&&typeof window.addEventListener==='function'){
 var __vrSavWasWide=typeof window.innerWidth==='number'?window.innerWidth>1040:true;
 window.addEventListener('resize',function(){
  if(typeof UI==='undefined'||UI.tab!=='Reports'||UI.rv!=='sav')return;
  var wide=window.innerWidth>1040;
  if(wide===__vrSavWasWide)return;
  __vrSavWasWide=wide;
  var mEl=typeof document!=='undefined'&&document.getElementById?document.getElementById('m'):null;
  if(mEl&&mEl.classList&&mEl.classList.contains('vr-rmax'))return;
  var rr=typeof document!=='undefined'&&document.getElementById?document.getElementById('rr'):null;
  if(!rr)return;
  rr.innerHTML=window.repSavRows();
 });
}
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('#savcsv');if(!b)return;
 var d=view(),q=function(v){v=String(v==null?'':v);return /[",\r\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v},
 lines=[['Financial year','Age'].concat(d.cats,['Total saved in the year']).map(q).join(',')].concat(d.L.map(function(o){return [o.fy,o.age].concat(d.cats.map(function(c){return Math.round(o.by[c]||0)}),[Math.round(o.tot)]).map(q).join(',')}));
 lines.push(['Total, all years',''].concat(d.cats.map(function(c){return Math.round(d.rows.reduce(function(s,o){return s+(o.by[c]||0)},0))}),[Math.round(d.rows.reduce(function(s,o){return s+o.tot},0))]).map(q).join(','));
 var txt=lines.join('\r\n'),done=function(){var prev=b.innerHTML,pt=b.title;b.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 6 9 17l-5-5"/></svg>';b.title='Copied';if(typeof toast==='function')toast('Copied as CSV');setTimeout(function(){b.innerHTML=prev;b.title=pt||'Copy as CSV'},1500)};
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(done,function(){fb()});else fb();
 function fb(){var t=document.createElement('textarea');t.value=txt;t.style.cssText='position:fixed;opacity:0';document.body.appendChild(t);t.select();try{document.execCommand('copy');done()}catch(x){}t.remove()}});
window.repSavData=function(){var d=view();return d};
})();
