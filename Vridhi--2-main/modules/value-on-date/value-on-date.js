(function () {
'use strict';
var MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'],
SHORT=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
ST={client:'',date:'',query:'',sort:'val',direction:-1,sel:null,open:false,focusDate:'',viewYear:0,viewMonth:0,snapshots:{},loading:{},errors:{},models:{},compCache:Object.create(null),compKeys:[]},
DATE_KEY='vr-value-on-date',LAZY_MAP=null,LAST_COMPACT=null;
function escape(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function parseDate(s){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||'');if(!m)return null;var y=+m[1],mo=+m[2],d=+m[3];return new Date(Date.UTC(y,mo-1,d)).getUTCMonth()===mo-1?{year:y,month:mo,day:d}:null}
function daysInMonth(y,m){return new Date(Date.UTC(y,m,0)).getUTCDate()}
function utcDay(s){var p=parseDate(s);return p?Math.floor(Date.UTC(p.year,p.month-1,p.day)/86400000):NaN}
function dayDiff(a,b){var x=utcDay(a),y=utcDay(b);return isFinite(x)&&isFinite(y)?y-x:0}
function addDays(s,n){var p=parseDate(s);if(!p)return'';var d=new Date(Date.UTC(p.year,p.month-1,p.day+n));return isoDate(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate())}
function isoDate(y,m,d){return String(y).padStart(4,'0')+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0')}
function today(){var d=new Date();return isoDate(d.getFullYear(),d.getMonth()+1,d.getDate())}
function displayDate(s){if(typeof fdd==='function')return fdd(s+'T12:00:00');var p=parseDate(s);return p?MONTHS[p.month-1]+' '+p.day+', '+p.year:s}
function shortMonthYear(s){var p=parseDate(s);return p?SHORT[p.month-1]+' '+p.year:s}
function isMaximized(){
 if(typeof document==='undefined'||!document.getElementById)return false;
 var m=document.getElementById('m');
 return !!(m&&m.classList&&m.classList.contains('vr-rmax'));
}
function isCompactViewport(){
 return typeof window!=='undefined'&&typeof window.innerWidth==='number'&&window.innerWidth<=1040;
}
function dateValue(rows,index,date,assets){
 var p=parseDate(date);if(!p)return null;
 var at=rows.findIndex(function(r){return r.calYear===p.year&&r.calMonth===p.month});
 if(at<0){var found=rows.findIndex(function(r){return r.label===SHORT[p.month-1]+' '+p.year});at=found}
 if(at<0)return null;
 var row=rows[at],value=row.v[index];if(value==null||!isFinite(+value))return null;
 value=+value;if(p.day===1)return value;
 var next=rows[at+1],target;
 if(next&&next.v[index]!=null&&isFinite(+next.v[index]))target=+next.v[index]-(+(next.ad&&next.ad[index])||0);
 else target=value*Math.pow(1+(+(assets[index]&&assets[index].ret)||0)/12,1);
 var fraction=(p.day-1)/daysInMonth(p.year,p.month);
 if(value>0&&target>0)return value*Math.pow(target/value,fraction);
 return value+(target-value)*fraction
}
function activePlan(){
 if(typeof S==='undefined'||!S)return null;
 var g=S.gpp,id=(g&&g.active)||'current',prof=g&&g.profiles&&g.profiles[id],
 state=(prof&&prof.d&&prof.d.start!=null)?prof.d:S,
 name=(prof&&prof.name)?String(prof.name):(window.gppActiveName?window.gppActiveName():'My portfolio');
 return{id:id,name:name,active:true,state:state}
}
function selectedPlans(){var p=activePlan();return p?[p]:[]}
function rangePlan(plans){
 return(plans&&plans[0])||activePlan()
}
function bounds(state){var start=+state.start,end=+state.end;return{min:isoDate(start,4,1),max:isoDate(end,3,31)}}
function inRange(date,state){var b=bounds(state);return date>=b.min&&date<=b.max}
function clamp(date,state){var b=bounds(state);return date<b.min?b.min:date>b.max?b.max:date}
function ensureState(){
 if(typeof S==='undefined'||!S)return;
 if(window.gppClientList)window.gppClientList();
 if(window.gppSync)window.gppSync();
 var active=activePlan();if(!active)return;
 ST.client=active.id;
 var stored='';
 try{stored=sessionStorage.getItem(DATE_KEY)||''}catch(e){}
 if(!ST.date){var wanted=stored&&parseDate(stored)?stored:today();ST.date=clamp(wanted,active.state)}
 else ST.date=clamp(ST.date,active.state);
 if(!parseDate(ST.date))ST.date=clamp(today(),active.state);
 var dp=parseDate(ST.date);ST.viewYear=dp.year;ST.viewMonth=dp.month;
 if(!ST.focusDate||!inRange(ST.focusDate,active.state))ST.focusDate=ST.date
}
function snapshotKey(plan,date){return plan.id+'|'+date}
function endOfDate(date){var p=parseDate(date);return p?new Date(p.year,p.month-1,p.day,23,59,59,999).toISOString():''}
function ensureSnapshots(plans,date){
 if(date>today()||!window.VRSB||!window.VRSB.snap||!window.VRSB.snap.values)return;
 plans.forEach(function(plan){
  var key=snapshotKey(plan,date);
  if(Object.prototype.hasOwnProperty.call(ST.snapshots,key)||ST.loading[key]||ST.errors[key])return;
  ST.loading[key]=true;
  window.VRSB.snap.values(plan.name,endOfDate(date)).then(function(rows){
   if(!Array.isArray(rows))throw new Error('Snapshot service returned an invalid response.');
   ST.snapshots[key]=rows;delete ST.loading[key];clearCompCache()
  }).catch(function(e){delete ST.loading[key];ST.errors[key]=String(e&&e.message||'Could not load snapshots.')})
   .finally(function(){drawBody()})
 })
}
function clearCompCache(){ST.compCache=Object.create(null);ST.compKeys=[]}
function nearestSnapshot(list,date,asset){
 var id=String(asset.id),best=null,bestAt='';
 list.forEach(function(snapshot){
  var day=typeof ymdLoc==='function'?ymdLoc(snapshot.created_at):String(snapshot.created_at||'').slice(0,10);
  if(!day||day>date||!snapshot.data||!Array.isArray(snapshot.data.assets))return;
  var found=snapshot.data.assets.find(function(x){return String(x.id)===id&&x.value!=null&&isFinite(+x.value)});
  if(found&&(!best||String(snapshot.created_at)>bestAt)){best={value:+found.value,date:day};bestAt=String(snapshot.created_at)}
 });
 return best
}
function snapshotBasis(snapshot){return snapshot?'Snapshot '+displayDate(snapshot.date):'Projected'}
function snapshotFor(plan,date,asset,asOf){return nearestSnapshot(ST.snapshots[snapshotKey(plan,asOf||date)]||[],date,asset)}
function policyState(plan){
 var globalState=typeof S==='undefined'?{}:S;
 return Object.assign({},plan.state,{gpp:{active:plan.id},polClients:globalState.polClients||plan.state.polClients,polGp:globalState.polGp!==false})
}
function planSignature(state){
 if(!state)return'';
 if(typeof window!=='undefined'&&typeof window.vrStateSig==='function')return window.vrStateSig(state);
 if(state.gpp){var copy=Object.assign({},state);delete copy.gpp;return JSON.stringify(copy)}
 return JSON.stringify(state)
}
function model(plan){
 var signature=planSignature(plan.state),cached=ST.models[plan.id];
 if(cached&&cached.signature===signature)return cached;
 var md=window.monthData(plan.state),next={signature:signature,rows:md.rows||[],assets:plan.state.assets||[],result:md};
 ST.models[plan.id]=next;clearCompCache();return next
}
function planRows(plan,date,allowSnapshots,snapshotAsOf,selectedIds){
 var state=plan.state||{},assets=state.assets||[],selectedAssets=selectedIds?assets.filter(function(asset){return selectedIds.indexOf(String(asset.id))>-1}):assets,
 b=bounds(state),rows=[],excluded=0,notDated=0,mod=model(plan);
 if(date<b.min||date>b.max)return{rows:rows,excluded:0,notDated:0,total:selectedAssets.length,outside:true,policy:0,policyOn:false};
 assets.forEach(function(asset,index){
  if(selectedIds&&selectedIds.indexOf(String(asset.id))<0)return;
  var ca=asset.ca?((typeof ymdLoc==='function'?ymdLoc(asset.ca):String(asset.ca).slice(0,10))):'';
  if(ca&&ca>date){excluded++;return}
  if(!ca)notDated++;
  var val=dateValue(mod.rows,index,date,mod.assets),snap=allowSnapshots?snapshotFor(plan,date,asset,snapshotAsOf):null,basis=snapshotBasis(snap),
  entered=!snap&&date<=today()&&String(asset.edate||'').slice(0,10)===date&&val!=null&&Math.abs(+val-(+asset.value||0))<.5;
  if(snap)val=snap.value;
  else if(entered)basis='Entered'
  if(val==null)val=0;
  var numVal=+val||0;
  var nm=String(asset.name||'Holding'),ct=String(asset.cat||'');
  rows.push({client:plan.name,name:nm,cat:ct,value:numVal,basis:basis,id:String(asset.id),asset:asset,_hay:[plan.name,nm,ct,numVal,formatMoney(numVal),basis].join(' ').toLowerCase()})
 });
 var ps=policyState(plan),policyOn=!!(window.VRPolicy&&VRPolicy.hasPayouts('goal',ps)),policy=policyOn&&window.VRPolicy.receivedByDate?window.VRPolicy.receivedByDate(ps,date):0;
 return{rows:rows,excluded:excluded,notDated:notDated,total:selectedAssets.length,outside:false,policy:policy,policyOn:policyOn}
}
function compute(date,plans,allowSnapshots,snapshotAsOf,selectedIds){
 var rows=[],excluded=0,notDated=0,total=0,outside=0,policy=0,policyOn=false;
 plans.forEach(function(plan){
  var result=planRows(plan,date,allowSnapshots,snapshotAsOf,selectedIds);total+=result.total;
  if(result.outside){outside++;return}
  rows=rows.concat(result.rows);excluded+=result.excluded;notDated+=result.notDated;policy+=result.policy;
  policyOn=policyOn||result.policyOn
 });
 if(policyOn&&!selectedIds){
  var pBasis=date>today()?'Projected':'Entered';
  rows.push({client:'',name:'Policy payouts received',cat:'Policy payout',value:policy,basis:pBasis,id:'policy',policy:true,_hay:['','Policy payouts received','Policy payout',policy,formatMoney(policy),pBasis].join(' ').toLowerCase()});
 }
 var sum=rows.reduce(function(n,r){return n+r.value},0),basisRows=rows.filter(function(r){return!r.policy}),actualCount=basisRows.filter(function(r){return r.basis!=='Projected'}).length,
 snapCount=basisRows.filter(function(r){return/^Snapshot /.test(r.basis)}).length,
 basis=actualCount===basisRows.length&&basisRows.length?'Actual':actualCount?'Mixed':'Projected';
 if(date>today())basis='Projected';
 return{rows:rows,total:sum,holdings:rows.filter(function(r){return!r.policy}).length,allHoldings:total,excluded:excluded,notDated:notDated,outside:outside,policyOn:policyOn,basis:basis,snapCount:snapCount}
}
function computeCached(date,plans,allowSnapshots,snapshotAsOf,selectedIds){
 var sigParts=[];
 for(var i=0;i<plans.length;i++){
  var p=plans[i],sn=ST.snapshots[snapshotKey(p,snapshotAsOf||date)];
  sigParts.push(p.id+':'+planSignature(p.state)+':'+(sn?sn.length:0));
 }
 var key=date+'|'+(allowSnapshots?'1':'0')+'|'+(snapshotAsOf||'')+'|'+(selectedIds?selectedIds.join(','):'*')+'|'+sigParts.join(';');
 if(ST.compCache[key])return ST.compCache[key];
 var val=compute(date,plans,allowSnapshots,snapshotAsOf,selectedIds);
 ST.compCache[key]=val;
 ST.compKeys.push(key);
 if(ST.compKeys.length>16){var old=ST.compKeys.shift();delete ST.compCache[old]}
 return val;
}
function csvCell(value){var s=String(value==null?'':value);return/[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
function percent(value,total){return total?value/total*100:0}
function filtered(data){
 var q=ST.query.trim().toLowerCase(),rows=data.rows.filter(function(r){
  if(!q)return true;
  var hay=r._hay||[r.client,r.name,r.cat,r.value,formatMoney(r.value),r.basis].join(' ').toLowerCase();
  return hay.indexOf(q)>-1
 });
 var keys={name:function(r){return r.name.toLowerCase()},cat:function(r){return r.cat.toLowerCase()},val:function(r){return r.value},pct:function(r){return percent(r.value,data.total)},basis:function(r){return r.basis.toLowerCase()}},key=keys[ST.sort]||keys.val;
 rows.sort(function(a,b){var x=key(a),y=key(b);return(x>y?1:x<y?-1:0)*ST.direction});
 return rows
}
function formatMoney(value){return typeof rf==='function'?rf(value):'₹ '+Math.round(+value||0).toLocaleString('en-IN')}
function selectedIds(){
 var selection=window.repSel();
 return selection.all?null:selection.idx.map(function(i){return String(S.assets[i].id)})
}
function snapshotMessage(plans,date){
 if(date>today()||!window.VRSB||!window.VRSB.snap||!window.VRSB.snap.values)return'';
 var selected=plans.filter(function(p){return ST.loading[snapshotKey(p,date)]}),failed=plans.map(function(p){return ST.errors[snapshotKey(p,date)]}).filter(Boolean);
 if(failed.length)return'<p class="er vod-alert" role="alert">Could not load holding snapshots: '+escape(failed[0])+' Values without a loaded snapshot use the projection engine.</p>';
 return selected.length?'<p class="mu vod-alert" role="status">Loading saved holding snapshots…</p>':''
}
function columnVisible(key){return !window.RCOLS||!window.RCOLS.vis||window.RCOLS.vis('vdate',key)}
function cardDetailHTML(r,total){
 return(columnVisible('cat')?'<dt>Category</dt><dd>'+escape(r.cat)+'</dd>':'')+'<dt>Value on date</dt><dd>'+formatMoney(r.value)+'</dd>'+(columnVisible('pct')?'<dt>Share of total</dt><dd>'+percent(r.value,total).toFixed(2)+'%</dd>':'')+(columnVisible('basis')?'<dt>Basis</dt><dd>'+escape(r.basis)+'</dd>':'');
}
function tableHTML(rows,selected){
 var header=[['name','Holding'],['cat','Category'],['val','Value on date'],['pct','% of total'],['basis','Basis']],
 th=header.map(function(h){return'<th'+(h[0]==='val'||h[0]==='pct'?' class="vod-n"':'')+' data-vod-col="'+h[0]+'" aria-sort="'+(ST.sort===h[0]?(ST.direction>0?'ascending':'descending'):'none')+'"><button type="button" data-vod-sort="'+h[0]+'" data-rk="'+h[0]+'">'+h[1]+(ST.sort===h[0]?(ST.direction>0?' ▲':' ▼'):'')+'</button></th>'}).join(''),
 tableRows=rows.map(function(r){
  var isSel=ST.sel===r.id;
  return'<tr data-r="'+escape(r.id)+'"'+(isSel?' class="sel"':'')+' tabindex="0" aria-selected="'+isSel+'"><td><b>'+escape(r.name)+'</b></td><td>'+escape(r.cat)+'</td><td class="vod-n nw">'+formatMoney(r.value)+'</td><td class="vod-n nw">'+percent(r.value,selected.total).toFixed(2)+'%</td><td class="nw">'+escape(r.basis)+'</td></tr>';
 }).join(''),
 total='<tr class="vr-tot"><td><b>Total</b></td><td></td><td class="vod-n nw"><b>'+formatMoney(selected.total)+'</b></td><td class="vod-n nw"><b>'+(selected.total?'100.00':'0.00')+'%</b></td><td></td></tr>';
 return'<table class="rt vod-table" aria-label="Value on Date holdings"><thead><tr>'+th+'</tr></thead><tbody>'+tableRows+total+'</tbody></table>';
}
function cardsHTML(rows,selected){
 var map=Object.create(null);
 var cards=rows.map(function(r){
  var isSel=ST.sel===r.id;
  map[r.id]={row:r,total:selected.total};
  return'<details class="vr-scd'+(isSel?' sel':'')+'" data-r="'+escape(r.id)+'"><summary><b>'+escape(r.name)+'</b><span>'+(columnVisible('cat')?escape(r.cat):'')+(r.client?' · '+escape(r.client):'')+'</span><em>'+formatMoney(r.value)+'</em></summary><dl data-lazy-kv="vod"></dl></details>';
 }).join('');
 LAZY_MAP=map;
 return'<div class="vod-cards">'+cards+'<details class="vr-scd vod-total"><summary><b>Total</b><span>Portfolio value</span><em>'+formatMoney(selected.total)+'</em></summary><dl><dt>Holdings counted</dt><dd>'+selected.holdings+' of '+selected.allHoldings+'</dd><dt>Total value</dt><dd>'+formatMoney(selected.total)+'</dd></dl></details></div>';
}
function bodyHTML(plans,mode){
 if(window.repSel().none){LAZY_MAP=null;return window.repNone()}
 var date=ST.date,actual=date<=today(),needsSnapshots=actual&&window.VRSB&&window.VRSB.snap&&window.VRSB.snap.values,
 ids=selectedIds(),selected=computeCached(date,plans,!!needsSnapshots,date,ids),p=parseDate(date),fyStart=isoDate(p.year-(p.month<4?1:0),4,1),fy=computeCached(fyStart,plans,!!needsSnapshots,date,ids),
 changes=selected.total-fy.total,rows=filtered(selected),tiles='<div class="rsum vod-summary" aria-label="Value on Date summary"><div><span class="mu">Total value on '+escape(displayDate(date))+'</span><b>'+formatMoney(selected.total)+'</b></div><div><span class="mu">Change since FY '+String(parseDate(fyStart).year)+' start</span><b>'+formatMoney(changes)+'</b></div><div><span class="mu">Holdings counted</span><b>'+selected.holdings+' of '+selected.allHoldings+'</b></div><div><span class="mu">Basis</span><b>'+escape(selected.basis)+'</b></div></div>',
 message=snapshotMessage(plans,date),note=(selected.excluded?'<p class="mu vod-note">'+selected.excluded+' holding'+(selected.excluded===1?' was':'s were')+' added after this date and not counted.</p>':'')+
 (selected.notDated?'<p class="mu vod-note">'+selected.notDated+' holding'+(selected.notDated===1?' has':'s have')+' no entry date and '+(selected.notDated===1?'is':'are')+' treated as present from the plan start.</p>':'')+
 (selected.outside?'<p class="er vod-alert" role="alert">'+selected.outside+' client plan'+(selected.outside===1?' is':'s are')+' outside its allowed date range and '+(selected.outside===1?'is':'are')+' not included.</p>':'');
 var datePlan=rangePlan(plans);
 if(datePlan&&(date<bounds(datePlan.state).min||date>bounds(datePlan.state).max)){
  LAZY_MAP=null;
  return tiles+message+'<div class="em">This date is outside the plan range. Choose a date between '+escape(displayDate(bounds(datePlan.state).min))+' and '+escape(displayDate(bounds(datePlan.state).max))+'.</div>';
 }
 if(!selected.allHoldings){LAZY_MAP=null;return tiles+message+'<div class="em">No holdings in this plan yet.</div>'}
 if(!rows.length){LAZY_MAP=null;return tiles+message+note+'<div class="em">No holdings existed on this date.</div>'}
 window.__vodFiltered=rows;
 var maxOn=isMaximized(),compact=isCompactViewport();
 LAST_COMPACT=compact;
 var skipRc=mode==='table'?true:mode==='rc'?false:(maxOn||!compact);
 var skipTbl=mode==='rc'?true:mode==='table'?false:(!maxOn&&compact);
 var tbl=skipTbl?'':tableHTML(rows,selected);
 var cards=skipRc?'':cardsHTML(rows,selected);
 return tiles+message+note+'<div class="mw vod-mw">'+tbl+cards+'</div>';
}
function calendarMarkup(plans){
 var plan=rangePlan(plans),range=bounds((plan||{state:{start:0,end:0}}).state),
 offset=(new Date(Date.UTC(ST.viewYear,ST.viewMonth-1,1)).getUTCDay()+6)%7,days=daysInMonth(ST.viewYear,ST.viewMonth),
 prev=isoDate(ST.viewMonth===1?ST.viewYear-1:ST.viewYear,ST.viewMonth===1?12:ST.viewMonth-1,1),
 next=isoDate(ST.viewMonth===12?ST.viewYear+1:ST.viewYear,ST.viewMonth===12?1:ST.viewMonth+1,1),
 months=MONTHS.map(function(m,i){var ok=!(isoDate(ST.viewYear,i+1,daysInMonth(ST.viewYear,i+1))<range.min||isoDate(ST.viewYear,i+1,1)>range.max);return'<option value="'+(i+1)+'"'+(ST.viewMonth===i+1?' selected':'')+(ok?'':' disabled')+'>'+m+'</option>'}).join(''),
 years='';for(var y=+String(range.min).slice(0,4);y<=+String(range.max).slice(0,4);y++)years+='<option value="'+y+'"'+(ST.viewYear===y?' selected':'')+'>'+y+'</option>';
 var cells=[];for(var i=0;i<offset;i++)cells.push('<span class="vod-blank" aria-hidden="true"></span>');
 for(var d=1;d<=days;d++){var date=isoDate(ST.viewYear,ST.viewMonth,d),allowed=date>=range.min&&date<=range.max;
  cells.push('<button type="button" class="vod-day'+(date===ST.date?' is-selected':'')+(date===today()?' is-today':'')+'" data-vod="day" data-date="'+date+'" tabindex="'+(date===ST.focusDate?0:-1)+'"'+(allowed?'':' disabled')+' aria-pressed="'+(date===ST.date)+'" aria-label="'+escape(displayDate(date))+'">'+d+'</button>')}
 var quickToday=today(),fyYear=parseDate(quickToday).year-(parseDate(quickToday).month<4?1:0),quick=[['today','Today',quickToday],['fy-start','FY start',isoDate(fyYear,4,1)],['fy-end','FY end',isoDate(fyYear+1,3,31)],['retirement','Retirement date',isoDate((+plan.state.start)+Math.max(0,(+plan.state.ret)-(+((plan.state.members||[])[0]||{}).age)),4,1)]];
 return'<div class="vod-popover" id="vod-calendar" role="dialog" aria-label="Choose report date"'+(ST.open?'':' hidden')+'><div class="vod-cal-top"><button type="button" data-vod="prev" aria-label="Previous month"'+(prev<range.min.slice(0,7)+'-01'?' disabled':'')+'>‹</button><label><span class="sr-only">Month</span><select id="vod-month" aria-label="Month">'+months+'</select></label><label><span class="sr-only">Year</span><select id="vod-year" aria-label="Year">'+years+'</select></label><button type="button" data-vod="next" aria-label="Next month"'+(next>range.max.slice(0,7)+'-01'?' disabled':'')+'>›</button></div><div class="vod-week" aria-hidden="true">'+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(function(x){return'<span>'+x+'</span>'}).join('')+'</div><div class="vod-days">'+cells.join('')+'</div><div class="vod-quick">'+quick.map(function(q){return'<button type="button" data-vod="quick" data-date="'+q[2]+'"'+(q[2]<range.min||q[2]>range.max?' disabled':'')+'>'+q[1]+'</button>'}).join('')+'</div></div>'
}
function sliderMeta(plan,date){
 var state=(plan&&plan.state)||{start:0,end:0},range=bounds(state),max=Math.max(0,dayDiff(range.min,range.max)),
 val=Math.max(0,Math.min(max,dayDiff(range.min,date))),pct=max>0?(val/max*100):0;
 return{minDate:range.min,maxDate:range.max,max:max,val:val,pct:pct.toFixed(3)+'%'}
}
function sliderMarkup(plan){
 var m=sliderMeta(plan,ST.date);
 return'<div class="vod-slider-wrap"><div class="vod-slider-head"><label class="vod-select-label" for="vod-date-slider">Date slider</label><span class="vod-slider-val" id="vod-slider-val">'+escape(displayDate(ST.date))+'</span></div><input type="range" id="vod-date-slider" class="vod-slider" data-filter="1" min="0" max="'+m.max+'" step="1" value="'+m.val+'" style="--vod-pct:'+m.pct+'" aria-label="Slide to change report date" aria-valuetext="'+escape(displayDate(ST.date))+'"><div class="vod-slider-bounds"><span id="vod-slider-min">'+escape(shortMonthYear(m.minDate))+'</span><span id="vod-slider-max">'+escape(shortMonthYear(m.maxDate))+'</span></div></div>'
}
function syncSlider(){
 var slider=document.getElementById('vod-date-slider');if(!slider)return;
 var plan=rangePlan(selectedPlans());if(!plan)return;
 var m=sliderMeta(plan,ST.date);
 slider.min='0';slider.max=String(m.max);slider.value=String(m.val);
 if(slider.style&&slider.style.setProperty)slider.style.setProperty('--vod-pct',m.pct);
 slider.setAttribute('aria-valuetext',displayDate(ST.date));
 var valEl=document.getElementById('vod-slider-val');if(valEl)valEl.textContent=displayDate(ST.date);
 var minEl=document.getElementById('vod-slider-min');if(minEl)minEl.textContent=shortMonthYear(m.minDate);
 var maxEl=document.getElementById('vod-slider-max');if(maxEl)maxEl.textContent=shortMonthYear(m.maxDate)
}
function syncSortControls(){
 if(typeof document==='undefined'||!document.getElementById)return;
 var s=document.getElementById('vod-s');if(s&&s.value!==ST.sort)s.value=ST.sort;
 var d=document.getElementById('vod-d');if(d)d.textContent=ST.direction>0?'▲':'▼';
}
function reportMarkup(plans){
 var selected=rangePlan(plans),
 sortOpts=[['val','Value on date'],['name','Holding'],['cat','Category'],['pct','% of total'],['basis','Basis']];
 setTimeout(function(){if(window.RCOLS&&typeof document!=='undefined'&&document.getElementById&&document.getElementById('rr'))window.RCOLS.apply(document.getElementById('rr'),'vdate')},0);
 return'<div class="card mp-card vod-page"><div class="rph2" data-rpx><div class="rpt"><h2>Value on Date</h2>'+(window.rptInfo?window.rptInfo('Portfolio value on a selected date. Future dates use the Monthly Portfolio Projection engine. On or before today, the nearest saved holding snapshot on or before that date is used when available; otherwise the projection engine is used. A holding added after the date is excluded. Daily values between monthly projection rows are accrued from the engine values; the first of each month matches the Monthly Portfolio Projection report. Click any row to highlight it.','About this report'):'')+'</div>'+(window.gppClientSelectHTML?window.gppClientSelectHTML():'')+(window.rptCsv?window.rptCsv('csv'):'<button type="button" id="csv" class="vr-ib vr-ib-csv" title="Copy as CSV" aria-label="Copy as CSV"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg></button>')+'</div>'+
  '<div class="tb vod-toolbar">'+sliderMarkup(selected)+'<div class="vod-date-wrap"><span class="vod-select-label">Date</span><button type="button" class="vod-date" data-vod="toggle" aria-haspopup="dialog" aria-label="Choose report date, '+escape(displayDate(ST.date))+'" aria-expanded="'+ST.open+'">'+escape(displayDate(ST.date))+' <span aria-hidden="true">▾</span></button>'+calendarMarkup(plans)+'</div></div>'+
  '<div class="mp-ctrl-bar vod-ctrl-bar">'+window.rsDrops()+'<div class="tb vod-tools"><input id="vod-q" type="search" aria-label="Search holdings" placeholder="Search holding, category, basis…" value="'+escape(ST.query)+'"><select id="vod-s" aria-label="Sort by">'+sortOpts.map(function(o){return'<option value="'+o[0]+'"'+(ST.sort===o[0]?' selected':'')+'>Sort: '+o[1]+'</option>'}).join('')+'</select><button id="vod-d" type="button" aria-label="Toggle sort direction">'+(ST.direction>0?'▲':'▼')+'</button></div></div>'+
  '<div id="rr"><div id="vod-body">'+bodyHTML(plans)+'</div></div></div>'
}
function drawBody(skipSnapshots){
 syncSortControls();
 if(typeof document==='undefined'||!document.getElementById)return;
 var p=document.getElementById('vod-body');if(!p)return;
 var plans=selectedPlans();if(!skipSnapshots&&!window.repSel().none)ensureSnapshots(plans,ST.date);p.innerHTML=bodyHTML(plans);
 var rr=document.getElementById('rr');
 if(window.RCOLS&&rr)window.RCOLS.apply(rr,'vdate');
 if(typeof window!=='undefined'&&typeof window.vrReportFit==='function')window.vrReportFit(false);
}
function toggleSelection(rid){
 ST.sel=ST.sel===rid?null:rid;
 if(typeof document==='undefined'||!document.getElementById)return;
 var b=document.getElementById('vod-body');if(!b||!b.querySelectorAll)return;
 var nodes=b.querySelectorAll('[data-r]');
 for(var i=0;i<nodes.length;i++){
  var el=nodes[i],on=ST.sel!=null&&el.getAttribute('data-r')===ST.sel;
  if(el.classList)el.classList.toggle('sel',on);
  if(el.tagName==='TR')el.setAttribute('aria-selected',String(on));
 }
}
window.vrUpdateVodBody=function(){drawBody(false)};
window.vodHydratePart=function(part){
 if(typeof document==='undefined'||!document.getElementById)return;
 var b=document.getElementById('vod-body');if(!b||!b.querySelector)return;
 var mw=b.querySelector('.vod-mw');if(!mw)return;
 var plans=selectedPlans();if(window.repSel().none)return;
 var date=ST.date,actual=date<=today(),needsSnapshots=actual&&window.VRSB&&window.VRSB.snap&&window.VRSB.snap.values;
 var selected=computeCached(date,plans,!!needsSnapshots,date,selectedIds()),rows=filtered(selected);
 if(!rows.length)return;
 if(part==='table'&&!mw.querySelector('table.vod-table')){
  mw.insertAdjacentHTML('afterbegin',tableHTML(rows,selected));
  var rr=document.getElementById('rr');
  if(window.RCOLS&&rr)window.RCOLS.apply(rr,'vdate');
 }else if(part==='rc'&&!mw.querySelector('.vod-cards')){
  mw.insertAdjacentHTML('beforeend',cardsHTML(rows,selected));
 }
};
function setDate(date,opts){
 opts=opts||{};
 var parsed=parseDate(date),plan=rangePlan(selectedPlans());if(!parsed||!plan||!inRange(date,plan.state))return false;
 ST.date=date;ST.focusDate=date;ST.viewYear=parsed.year;ST.viewMonth=parsed.month;
 if(!opts.keepOpen)ST.open=false;
 if(!opts.skipPersist){try{sessionStorage.setItem(DATE_KEY,date)}catch(e){}}
 drawBody(!!opts.live);
 if(opts.live){
  updateDateButton();
  syncSlider();
  var cal=document.getElementById('vod-calendar');if(cal&&!ST.open)cal.hidden=true;
 }else{
  paintCalendar(false);
  syncSlider();
  if(!opts.keepFocus){var button=document.querySelector('.vod-date');if(button)button.focus()}
 }
 return true
}
function updateDateButton(){
 var button=document.querySelector('.vod-date');if(!button)return;
 button.setAttribute('aria-label','Choose report date, '+displayDate(ST.date));
 button.setAttribute('aria-expanded',String(ST.open));
 button.innerHTML=escape(displayDate(ST.date))+' <span aria-hidden="true">▾</span>'
}
function paintCalendar(focus){
 var plans=selectedPlans(),host=document.getElementById('vod-calendar');if(!host)return;
 host.outerHTML=calendarMarkup(plans);
 updateDateButton();
 if(focus){var day=document.querySelector('#vod-calendar [data-date="'+ST.focusDate+'"]');if(day)day.focus()}
}
function setMonth(y,m,focus){
 var plan=rangePlan(selectedPlans());if(!plan)return;
 var date=isoDate(y,m,Math.min(parseDate(ST.focusDate||ST.date).day,daysInMonth(y,m)));
 if(date<bounds(plan.state).min)date=bounds(plan.state).min;
 if(date>bounds(plan.state).max)date=bounds(plan.state).max;
 var p=parseDate(date);ST.viewYear=p.year;ST.viewMonth=p.month;ST.focusDate=date;paintCalendar(focus!==false)
}
function csvForRows(rows,total){
 var q=csvCell,out=[['Holding','Category','Value on date','% of total','Basis'].map(q).join(',')];
 rows.forEach(function(r){out.push([r.name,r.cat,Math.round(r.value),percent(r.value,total).toFixed(2)+'%',r.basis].map(q).join(','))});
 out.push(['Total','',Math.round(total),total?'100.00%':'0.00%',''].map(q).join(','));
 return out.join('\r\n')
}
function reportRowsCsv(){var data=compute(ST.date,selectedPlans(),ST.date<=today(),ST.date,selectedIds());return csvForRows(filtered(data),data.total)}
window.valueOnDateCSV=reportRowsCsv;
window.VRValueDate={parseDate:parseDate,daysInMonth:daysInMonth,dayDiff:dayDiff,addDays:addDays,dateValue:dateValue,nearestSnapshot:nearestSnapshot,snapshotBasis:snapshotBasis,csvForRows:csvForRows,compute:compute,csvCell:csvCell,sliderMeta:sliderMeta};
window.repValueOnDate=function(){ensureState();var plans=selectedPlans();if(!window.repSel().none)ensureSnapshots(plans,ST.date);return reportMarkup(plans)};
function sliderDateFromInput(el){
 var plan=rangePlan(selectedPlans());if(!plan)return'';
 var b=bounds(plan.state),offset=Math.max(0,Math.round(Number(el.value)||0));
 return clamp(addDays(b.min,offset),plan.state)
}
document.addEventListener('change',function(e){
 var t=e.target;if(!t||!t.id)return;
 if(t.id==='vod-date-slider'){
  var d=sliderDateFromInput(t);if(d)setDate(d,{keepFocus:true})
 }else if(t.id==='vod-s'){
  ST.sort=t.value;ST.direction=(t.value==='val'||t.value==='pct')?-1:1;drawBody(true)
 }else if(t.id==='vod-month'){setMonth(ST.viewYear,+t.value,false);var month=document.getElementById('vod-month');if(month)month.focus()}
 else if(t.id==='vod-year'){setMonth(+t.value,ST.viewMonth,false);var year=document.getElementById('vod-year');if(year)year.focus()}
});
document.addEventListener('input',function(e){
 var t=e.target;if(!t||!t.id)return;
 if(t.id==='vod-q'){ST.query=t.value;drawBody(true)}
 else if(t.id==='vod-date-slider'){var d=sliderDateFromInput(t);if(d)setDate(d,{live:true,skipPersist:true,keepFocus:true})}
});
document.addEventListener('click',function(e){
 var csv=e.target.closest&&e.target.closest('#csv');
 if(csv&&typeof UI!=='undefined'&&UI.rv==='vdate'){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();if(window.repSel().none){toast('Please select at least one investment.');return}text('Value on Date CSV',reportRowsCsv())}
},true);
document.addEventListener('click',function(e){
 var dirBtn=e.target.closest&&e.target.closest('#vod-d');
 if(dirBtn){ST.direction=-ST.direction;drawBody(true);return}
 var sort=e.target.closest&&e.target.closest('[data-vod-sort]');
 if(sort){var key=sort.dataset.vodSort;ST.direction=ST.sort===key?-ST.direction:(key==='val'||key==='pct'?-1:1);ST.sort=key;drawBody(true);return}
 var t=e.target.closest&&e.target.closest('[data-vod]');
 if(t){
  var action=t.dataset.vod;
  if(action==='toggle'){ST.open=!ST.open;var cal=document.getElementById('vod-calendar');if(cal)cal.hidden=!ST.open;t.setAttribute('aria-expanded',String(ST.open));if(ST.open){ST.focusDate=ST.date;setTimeout(function(){var b=document.querySelector('#vod-calendar [data-date="'+ST.date+'"]');if(b)b.focus()},0)}}
  else if(action==='day'||action==='quick'){setDate(t.dataset.date)}
  else if(action==='prev'||action==='next'){var step=action==='prev'?-1:1,idx=ST.viewYear*12+ST.viewMonth-1+step;setMonth(Math.floor(idx/12),idx%12+1,true)}
  return;
 }
 if(ST.open&&!(e.target.closest&&e.target.closest('.vod-date-wrap'))){ST.open=false;var cal2=document.getElementById('vod-calendar'),b2=document.querySelector('.vod-date');if(cal2)cal2.hidden=true;if(b2)b2.setAttribute('aria-expanded','false')}
 var tr=e.target.closest&&e.target.closest('#vod-body table.vod-table tbody tr[data-r]');
 if(tr){toggleSelection(tr.getAttribute('data-r'));return}
 var sm=e.target.closest&&e.target.closest('#vod-body .vod-cards details.vr-scd[data-r] > summary');
 if(sm&&sm.parentNode){toggleSelection(sm.parentNode.getAttribute('data-r'))}
});
document.addEventListener('keydown',function(e){
 var tr=e.target&&e.target.closest&&e.target.closest('#vod-body table.vod-table tbody tr[data-r]');
 if(tr&&(e.key==='Enter'||e.key===' ')){e.preventDefault();toggleSelection(tr.getAttribute('data-r'));return}
 var cal=e.target&&e.target.closest&&e.target.closest('#vod-calendar');if(!cal||!ST.open)return;
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();ST.open=false;var p=document.getElementById('vod-calendar'),b=document.querySelector('.vod-date');if(p)p.hidden=true;if(b){b.setAttribute('aria-expanded','false');b.focus()}return}
 var target=e.target.closest('[data-vod="day"]');
 if(target&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].indexOf(e.key)>-1){
  e.preventDefault();var offset=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:e.key==='ArrowUp'?-7:7,
  candidate=addDays(ST.focusDate||target.dataset.date,offset),plan=rangePlan(selectedPlans());
  if(plan)candidate=clamp(candidate,plan.state);
  ST.focusDate=candidate;var p=parseDate(candidate);ST.viewYear=p.year;ST.viewMonth=p.month;paintCalendar(true)
 }else if(target&&(e.key==='Enter'||e.key===' ')){e.preventDefault();setDate(ST.focusDate||target.dataset.date)}
},true);
document.addEventListener('toggle',function(e){
 var d=e.target;
 if(!d||d.tagName!=='DETAILS'||!d.open||!d.classList||!d.classList.contains('vr-scd'))return;
 var dl=d.querySelector&&d.querySelector('dl[data-lazy-kv="vod"]');
 if(!dl||!LAZY_MAP)return;
 var entry=LAZY_MAP[d.getAttribute('data-r')];
 if(!entry)return;
 delete dl.dataset.lazyKv;
 dl.innerHTML=cardDetailHTML(entry.row,entry.total);
},true);
if(typeof window!=='undefined'&&window.addEventListener){
 window.addEventListener('resize',function(){
  if(typeof document==='undefined'||!document.getElementById||!document.getElementById('vod-body'))return;
  var nowCompact=isCompactViewport();
  if(LAST_COMPACT!==null&&nowCompact!==LAST_COMPACT)drawBody(true);
 });
}
})();
