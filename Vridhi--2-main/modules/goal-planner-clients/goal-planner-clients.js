(function(){
/* Goal Planner clients (build 84): S.gpp = { active, profiles: { id: { name, d: {members,start,end,ret,retP,hor,goal,link,grat,assets}, created } } }.
   The top-level fields of S stay the ACTIVE person's (a mirror), so every Goal Planner view and calculation is unchanged;
   save() copies them into the active profile and switching copies a profile back into S. */
const MAXP=12,KEYS=GPP_KEYS;
const slug=n=>String(n).toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,24)||'client';
const nm=n=>String(n==null?'':n).replace(/\s+/g,' ').trim().slice(0,30);
const displayName=n=>{const s=String(n==null?'':n).trim();if(!s)return'';if(/[_-]/.test(s)&&!/\s/.test(s))return s.split(/[_-]+/).filter(Boolean).map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' ');return s};
const snap=s=>{const o={};for(const k of KEYS)o[k]=JSON.parse(JSON.stringify(s[k]));return o};
const defName=()=>{try{const m=S.members&&S.members[0],n=m&&nm(m.name);if(n&&n.toLowerCase()!=='self')return n}catch(e){}return'Primary portfolio'};
let drawerOpen=false,drawerCloseTimer=0;
function translate(key){return typeof tr==='function'?tr(key):key}
function hasLegacyData(){
  if(typeof S==='undefined'||!S)return false;
  if(Array.isArray(S.assets)&&S.assets.length>0)return true;
  try{const m=S.members&&S.members[0],n=m&&nm(m.name);if(n&&n.toLowerCase()!=='self')return true}catch(e){}
  return false;
}
function ensure(createContainer){
  if(typeof S==='undefined'||!S)return null;
  let P=S.gpp;
  if(P&&typeof P==='object'&&P.profiles&&Object.keys(P.profiles).length){
    if(!Object.prototype.hasOwnProperty.call(P.profiles,P.active))P.active=Object.keys(P.profiles)[0];
    return P;
  }
  if(hasLegacyData()){
    const n=defName(),id=slug(n);
    P=S.gpp={active:id,profiles:{[id]:{name:n,d:snap(S),created:Date.now()}}};
    return P;
  }
  if(createContainer){
    P=S.gpp={active:null,profiles:{}};
    return P;
  }
  return null;
}
window.gppSync=function(){const P=S&&S.gpp,pr=P&&P.profiles&&P.profiles[P.active];if(pr)pr.d=snap(S)};
const list=()=>{const P=ensure();return P?Object.keys(P.profiles).map(id=>Object.assign({id,active:id===P.active},P.profiles[id])):[]};
window.gppClientList=()=>list().map(p=>({id:p.id,name:p.name}));
const taken=(n,P,ex)=>Object.keys(P.profiles).some(id=>id!==ex&&P.profiles[id].name.toLowerCase()===n.toLowerCase());
const uid=(n,P)=>{const b=slug(n);let id=b,i=2;while(id in Object.prototype||Object.prototype.hasOwnProperty.call(P.profiles,id))id=b.slice(0,20)+'-'+i++;return id};
function isReadOnly(){const a=window.VR_ACCESS;return !!(window.VR_PROD&&window.VRSB&&a&&!a.error&&(a.permissions||[]).indexOf('write_data')<0)}
function horizonEnd(start,age,ret){const mx=start+Math.min(60,100-age),mn=Math.min(mx,start+Math.max(1,ret-age));return Math.min(mx,Math.max(start+23,mn+5))}
function parseAddProfile(opts){
  const d=typeof DEF==='function'?DEF():{start:2026,end:2049,ret:57,retP:57,hor:6,goal:50000000,members:[{age:48}]};
  const defAge=(d.members&&d.members[0]&&Number.isFinite(+d.members[0].age))?Math.round(+d.members[0].age):48;
  const defRet=Number.isFinite(+d.ret)?Math.round(+d.ret):57;
  const defGoal=Number.isFinite(+d.goal)&&+d.goal>0?Math.round(+d.goal):50000000;
  if(!opts||!opts.hasProfileFields)return{ok:true,age:defAge,ret:defRet,goal:defGoal};
  const rawAge=String(opts.age==null?'':opts.age).trim(),rawRet=String(opts.ret==null?'':opts.ret).trim(),rawGoal=String(opts.goalCr==null?'':opts.goalCr).trim();
  const age=Number(rawAge),ret=Number(rawRet),goalCr=Number(rawGoal);
  if(!rawAge||!Number.isInteger(age)||age<0||age>99)return{ok:false,err:'Enter a valid current age between 0 and 99.'};
  const maxRet=Math.min(100,age+60);
  if(!rawRet||!Number.isInteger(ret)||ret<=age||ret>maxRet)return{ok:false,err:'Target retirement age must be greater than current age and at most '+maxRet+'.'};
  if(!rawGoal||!isFinite(goalCr)||goalCr<=0||goalCr>100000)return{ok:false,err:'Enter a target corpus greater than 0 Cr.'};
  return{ok:true,age:age,ret:ret,goal:Math.max(1,Math.min(1e12,Math.round(goalCr*1e7)))};
}
const fresh=(n,opts)=>{
  const d=typeof DEF==='function'?DEF():{start:2026,end:2049,ret:57,retP:57,hor:6,goal:50000000,members:[{age:48}]};
  const o=opts&&typeof opts==='object'?opts:{};
  const defAge=(d.members&&d.members[0]&&Number.isFinite(+d.members[0].age))?Math.round(+d.members[0].age):48;
  const age=Number.isFinite(+o.age)?Math.round(Math.min(99,Math.max(0,+o.age))):defAge;
  const maxRet=Math.min(100,age+60);
  const defRet=Math.min(maxRet,Math.max(age+1,Number.isFinite(+d.ret)?Math.round(+d.ret):57));
  const ret=Number.isFinite(+o.ret)?Math.round(Math.min(maxRet,Math.max(age+1,+o.ret))):defRet;
  const goal=Number.isFinite(+o.goal)&&+o.goal>0?Math.max(1,Math.min(1e12,Math.round(+o.goal))):d.goal;
  const start=d.start,end=horizonEnd(start,age,ret);
  return{members:[MB(1,n,'Self',age)],start:start,end:end,ret:ret,retP:ret,hor:d.hor,goal:goal,link:false,grat:{basic:0,svc:0,rem:0,cap:0},policies:[],assets:[]};
};
function sw(id,tab){const P=ensure();if(!P||!Object.prototype.hasOwnProperty.call(P.profiles,id))return false;if(P.active&&P.active!==id&&P.profiles[P.active])window.gppSync();P.active=id;Object.assign(S,JSON.parse(JSON.stringify(P.profiles[id].d)));UI.q='';UI.cat='All';UI.sel=null;UI.hv=null;UI.hpMenu=null;UI.fq='';UI.frl='All';UI.rq='';UI.rsel=undefined;UI.rcl=undefined;if(tab)UI.tab=tab;if(typeof window.vrClearRrDomCache==='function')window.vrClearRrDomCache();if(isReadOnly()){window.__vrReportCalcCache=null}else{save()}render();return true}
function add(name,opts){const P=ensure(true),n=nm(name);if(!P)return'Could not add the person.';if(isReadOnly())return'This account has read-only access.';if(!n)return'Enter a name.';if(Object.keys(P.profiles).length>=MAXP)return'You can keep up to '+MAXP+' people.';if(taken(n,P))return'A person with this name already exists.';const parsed=parseAddProfile(opts);if(!parsed.ok)return parsed.err;const id=uid(n,P);if(P.active&&P.profiles[P.active])window.gppSync();P.profiles[id]={name:n,d:fresh(n,parsed),created:Date.now()};P.active=id;sw(id,'Holdings');return''}
function ren(id,name){const P=ensure(),n=nm(name);if(!P||!P.profiles[id])return'Could not rename.';if(isReadOnly())return'This account has read-only access.';if(!n)return'Enter a name.';if(taken(n,P,id))return'A person with this name already exists.';P.profiles[id].name=n;save();render();return''}
function dup(id){if(isReadOnly()){toast('This account has read-only access.');return null}const P=ensure();if(!P||!P.profiles[id]||Object.keys(P.profiles).length>=MAXP)return null;window.gppSync();const src=P.profiles[id];let n=nm(src.name+' (copy)'),i=2;while(taken(n,P))n=nm(src.name).slice(0,24)+' (copy '+i+++')';P.profiles[uid(n,P)]={name:n,d:JSON.parse(JSON.stringify(src.d)),created:Date.now()};save();render();return n}
function del(id){if(isReadOnly()){toast('This account has read-only access.');return null}const P=ensure();if(!P||!P.profiles[id]||Object.keys(P.profiles).length<2)return null;window.gppSync();const snapP=P.profiles[id],was=P.active===id;delete P.profiles[id];if(was)sw(Object.keys(P.profiles)[0]);else{save();render()}return{id,snap:snapP,was}}
function restore(x){const P=ensure();if(!P||!x||P.profiles[x.id])return;P.profiles[x.id]=x.snap;if(x.was)sw(x.id);else{save();render()}}

const METRICS_CACHE=new Map();
function currentPolSig(){
  if(typeof S==='undefined'||!S)return'';
  if(S.polGp===false)return'off';
  if(!S.polClients&&(!S.policies||!S.policies.length))return'';
  try{return JSON.stringify(S.polClients||null)+'|'+JSON.stringify(S.policies||null)}catch(e){return''}
}
function metricsSig(p,polSig){
  if(!p||!p.d)return'';
  const pol=polSig!==undefined?polSig:currentPolSig();
  return p.id+'|'+(p.active?'1':'0')+'|'+pol+'|'+JSON.stringify(p.d);
}
function setPortalHTML(portal){
  const html=window.gppDrawerHTML();
  portal.__gppLazy=false;
  if(portal.__gppHtml!==html){portal.__gppHtml=html;portal.innerHTML=html}
}
function ensurePortalLazy(){
  let portal=document.getElementById('gpp-drawer-portal');
  if(!portal){portal=document.createElement('div');portal.id='gpp-drawer-portal';document.body.appendChild(portal)}
  if(drawerOpen){setPortalHTML(portal)}
  else{portal.__gppLazy=true}
  return portal;
}
window.gppBarHTML=function(top){
  const clients=list(),active=clients.find(p=>p.active),label=active?displayName(active.name):translate('Add your first client');
  if(!top)return'';
  let portal=document.getElementById('gpp-drawer-portal');
  if(!portal){portal=document.createElement('div');portal.id='gpp-drawer-portal';document.body.appendChild(portal)}
  setPortalHTML(portal);
  return'<span class="fhp-l">'+esc(translate('Client'))+'</span><button type="button" class="client-trigger gpp-client-trigger" id="gpp-sel" data-gpp-drawer-trigger aria-expanded="'+drawerOpen+'" aria-controls="gpp-drawer" title="'+esc(label)+'"><span class="client-trigger-value">'+esc(label)+'</span><svg class="client-chevron" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m3 6 5 5 5-5"/></svg></button>'
};
window.gppDashClient=function(){
  const clients=list(),active=clients.find(p=>p.active),label=active?displayName(active.name):translate('Add your first client');
  ensurePortalLazy();
  return'<div class="dz-client"><span class="dz-client-l">'+esc(translate('Client'))+'</span><button type="button" class="client-trigger gpp-client-trigger" id="gpp-sel" data-gpp-drawer-trigger aria-expanded="'+drawerOpen+'" aria-controls="gpp-drawer" title="'+esc(label)+'"><span class="client-trigger-value">'+esc(label)+'</span><svg class="client-chevron" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m3 6 5 5 5-5"/></svg></button></div>'
};
window.gppClientSelectHTML=function(){
  const clients=list();
  if(!clients.length)return'';
  ensurePortalLazy();
  const opts=clients.map(p=>'<option value="'+esc(p.id)+'"'+(p.active?' selected':'')+'>'+esc(displayName(p.name))+'</option>').join('');
  return'<div class="vr-rpt-client"><label class="vr-rpt-client-l" for="vr-rpt-gpp-client">'+esc(translate('Client'))+'</label><select id="vr-rpt-gpp-client" class="vr-rpt-client-sel" data-gpp-report-client aria-label="'+esc(translate('Client'))+'">'+opts+'</select></div>';
};
window.gppHeroInner=function(){const P=ensure();if(!P)return'';const p=P.profiles[P.active],m=S.members&&S.members[0],M0=typeof cr==='function'?cr:null,nm=displayName(p.name||'');if(!nm)return'';
  const bits=[];if(m&&Number.isFinite(+m.age))bits.push('Age '+(+m.age));if(Number.isFinite(+S.ret))bits.push('retiring at '+(+S.ret));if(Number.isFinite(+S.goal)&&M0)bits.push('goal '+String(M0(+S.goal)));
  const ini=nm.split(/\s+/).filter(Boolean).slice(0,2).map(w=>Array.from(w)[0].toUpperCase()).join('');
  return'<div class="dz-who"><span class="fhp-av sm" aria-hidden="true">'+esc(ini)+'</span><div class="fhp-ht"><span class="fhp-eb">Goal plan prepared for</span><div class="dz-nr"><h2 class="fhp-nm sm">'+esc(nm)+'</h2>'+(bits.length?'<span class="fhp-sub">'+bits.join(' \u00b7 ')+'</span>':'')+'</div></div></div>'};
window.gppMBar=function(){return''};
window.gppHoldingList=function(){/* read-only: every Goal Planner client with today's value of each holding (the same numbers as Current Corpus on the Goal Planner summary) */
  const P=ensure();if(!P)return[];window.gppSync();
  return Object.keys(P.profiles).map(function(id){const p=P.profiles[id];let items=[];
    try{const active=id===P.active&&typeof vrReportCalc==='function',d=active?S:JSON.parse(JSON.stringify(p.d)),D=active?vrReportCalc():calc(d);items=(d.assets||[]).map(function(x,i){return{id:String(x.id),name:String(x.name||'Holding'),cat:String(x.cat||''),val:Math.round(+D.rows[0].v[i]||0),ca:String(x.ca||''),ma:String(x.ma||'')}})}catch(e){items=[]}
    return{id:id,name:p.name,active:id===P.active,items:items}})};

function metrics(p,polSig){
  if(!p.d.assets.length)return null;
  const sig=metricsSig(p,polSig),hit=METRICS_CACHE.get(p.id);
  if(hit&&hit.sig===sig)return hit.val;
  const keep=snap(S);
  try{Object.assign(S,JSON.parse(JSON.stringify(p.d)));const c=ctx();let sv=0,fy='';/* savings per year = yearly + monthly additions in the first financial year, same rule as Reports > Annual Savings Schedule */let sn=0,s1=0,f1='',f2='';try{const D=(c&&c.D)?c.D:calc(S),lab=i=>'FY '+(S.start+i-1)+'-'+String(S.start+i).slice(2);let tot=0;for(let i=1;i<D.rows.length;i++){const v=D.rows[i].add||0;if(v>0){tot+=v;sn++;if(sn===1){s1=Math.round(v);f1=lab(i)}f2=lab(i)}}sv=sn?Math.round(tot/sn):0;fy=f1&&f1+' to '+f2}catch(e){sv=0}/* Monthly income at retirement = the Dashboard's 'Income at Retirement' (D.incT / 12); expected return = value-weighted average of the holdings' own return rates */let inc=0,er=0;try{const D2=c.D;inc=Math.round((D2.incT||0)/12);const L=S.assets.filter(x=>x.type!=='gratuity'),tv=L.reduce((q,x)=>q+(+x.value||0),0);er=tv>0?L.reduce((q,x)=>q+(+x.value||0)*(+x.ret||0),0)/tv*100:(L.length?L.reduce((q,x)=>q+(+x.ret||0),0)/L.length*100:0)}catch(e){inc=0;er=0}const val={today:c.r0.tot,atRet:c.rr.tot,goal:c.G,yr:c.yr,tm:c.tm,ret:S.ret,sav:sv,fy:fy,sn:sn,s1:s1,inc:inc,er:er};if(METRICS_CACHE.size>24)METRICS_CACHE.clear();METRICS_CACHE.set(p.id,{sig:sig,val:val});return val}
  catch(e){return null}
  finally{Object.assign(S,keep)}}
window.gppActiveName=function(){const P=ensure();return P&&P.profiles[P.active]?displayName(P.profiles[P.active].name||''):''};
window.gppReportTitle=function(title){const name=window.gppActiveName();return esc(translate(title))+(name?' · '+esc(name):'')};
/* ---- Option 2: side-by-side comparison table (transient UI state only; nothing new is stored) ---- */
const MINC=2,MAXC=5;
let cmpSel=[],cmpMode=false,detOpen={},cmpQuery='',mobFiltersOpen=false,lastSelCount=0;
const money=x=>{const M0=typeof cr==='function'?cr:(v=>'\u20b9 '+Math.round(v).toLocaleString('en-IN'));return String(M0(x))};
const pc1=x=>(Math.round(x*10)/10).toFixed(1).replace(/\.0$/,'')+'%';
/* one row of numbers per client, all from metrics() -> the same engine the Dashboard and Reports use */
function rowData(p,polSig){const m=metrics(p,polSig),goal=+(p.d.goal||0),has=!!m,atRet=has?m.atRet:0,pct=goal>0?atRet/goal*100:0;
  return{p:p,m:m,has:has,goal:goal,today:has?m.today:0,atRet:atRet,pct:pct,gap:has?atRet-goal:null,sav:has?m.sav:0,er:has?m.er:null,inc:has?m.inc:null,ret:has?m.ret:null,ok:has&&atRet>=goal}}
function statusOf(r){return r.has?translate(r.ok?'On track':'Behind goal'):translate('No holdings')}
function bestId(rows){let b=null;rows.forEach(r=>{if(!r.has)return;if(!b||r.pct>b.pct+1e-9||(Math.abs(r.pct-b.pct)<=1e-9&&r.atRet>b.atRet))b=r});return b?b.p.id:null}
function pruneSel(){const ids=list().map(x=>x.id);cmpSel=cmpSel.filter(id=>ids.indexOf(id)>-1)}
function bar(pct,ok){const w=Math.max(0,Math.min(100,pct));return'<div class="gpp-progress'+(ok?' is-ok':'')+'" role="progressbar" aria-label="'+esc(translate('Goal progress'))+'" aria-valuenow="'+Math.round(w)+'" aria-valuemin="0" aria-valuemax="100"><span style="width:'+w+'%"></span></div>'}
const actIcon=d=>'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+d+'</svg>';
const menuIcon=d=>'<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+d+'</svg>';
const ICO_VIEW=actIcon('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>');
const ICO_EDIT=actIcon('<path d="m15 5 4 4"/><path d="M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"/>');
const ICO_DEL=actIcon('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/>');
const ICO_MORE=actIcon('<circle cx="12" cy="5" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.4" fill="currentColor" stroke="none"/>');
const ICO_OPEN=menuIcon('<path d="M7 17 17 7"/><path d="M8 7h9v9"/>');
const ICO_DUP=menuIcon('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>');
function menuHTML(p){const dn=displayName(p.name),moreLbl=translate('Client actions');
  return'<details class="gpp-kebab"><summary aria-label="'+esc(moreLbl+(dn?' — '+dn:''))+'" title="'+esc(moreLbl)+'">'+ICO_MORE+'</summary><div class="gpp-menu" role="menu"><button type="button" role="menuitem" data-gpp="switch:'+esc(p.id)+'">'+ICO_OPEN+'<span>'+esc(translate('Open plan'))+'</span></button><button type="button" role="menuitem" data-gpp="dup:'+esc(p.id)+'">'+ICO_DUP+'<span>'+esc(translate('Duplicate'))+'</span></button></div></details>'}
function actionsHTML(p){const dn=displayName(p.name),reason=p.active?translate("You can't delete the active client"):list().length<2?translate("You can't delete the only client"):'',open=!!detOpen[p.id];
  const detTitle=translate(open?'Hide details':'Details'),editLbl=translate('Edit'),delLbl=translate('Delete');
  return'<div class="gpp-acts"><button type="button" class="gpp-act gpp-act-icon" data-gpp="det:'+esc(p.id)+'" aria-expanded="'+open+'" aria-label="'+esc(translate('Details')+(dn?' '+dn:''))+'" title="'+esc(detTitle)+'">'+ICO_VIEW+'</button><button type="button" class="gpp-act gpp-act-icon" data-gpp="ren:'+esc(p.id)+'" aria-label="'+esc(editLbl+(dn?' '+dn:''))+'" title="'+esc(editLbl)+'">'+ICO_EDIT+'</button><button type="button" class="gpp-act gpp-act-del gpp-act-icon" data-gpp="del:'+esc(p.id)+'" aria-label="'+esc(delLbl+(dn?' '+dn:''))+'" title="'+esc(reason||delLbl)+'"'+(reason?' disabled aria-describedby="gpp-delete-reason-'+esc(p.id)+'"':'')+'>'+ICO_DEL+'</button>'+(reason?'<span class="gpp-sr" id="gpp-delete-reason-'+esc(p.id)+'">'+esc(reason)+'</span>':'')+menuHTML(p)+'</div>'}
function detailHTML(r){const p=r.p,m=r.m,M=money,members=p.d.members.length,holdings=p.d.assets.length;
  const reached=m?(m.tm==null?translate('Not within plan'):(Math.floor(m.tm/12)?Math.floor(m.tm/12)+' '+translate('yr')+' ':'')+(m.tm%12)+' '+translate('mo')):'\u2014';
  const savingsTitle=m&&m.fy?translate('Average of')+' '+m.sn+' '+translate('saving years')+' ('+m.fy+'). '+translate('First year')+' '+M(m.s1):'';
  const c=(k,v,t,cls)=>'<div'+(t?' title="'+esc(t)+'"':'')+'><small>'+esc(translate(k))+'</small><b'+(cls?' class="'+cls+'"':'')+'>'+esc(v)+'</b></div>';
  return'<div class="gpp-detail-grid">'+c('Holdings',holdings+' '+translate(holdings===1?'holding':'holdings'))+c('Members',members+' '+translate(members===1?'member':'members'))+c('Worth today',M(r.today))+c('At retirement',m?M(m.atRet)+' ('+translate('age')+' '+m.ret+')':'\u2014')+c('Goal',M(r.goal))+c(r.ok?'Ahead by':'Short by',m?M(Math.abs(r.gap)):'\u2014','',m?(r.ok?'is-ok':'is-bad'):'')+c('Goal reached in',reached)+c('Savings per year',m&&m.sav>0?M(m.sav):'\u2014',savingsTitle)+'</div>'+(!m?'<p class="gpp-no-holdings">'+esc(translate('No holdings yet. Open the plan to add one.'))+'</p>':'')}
function tableHTML(rows,best){
  const maxed=cmpSel.length>=MAXC;
  const body=rows.map(function(r){const p=r.p,dn=displayName(p.name),sel=cmpSel.indexOf(p.id)>-1,dis=!sel&&maxed,lab=translate('Select')+' '+dn,open=!!detOpen[p.id];
    const name='<button type="button" class="gpp-client-select" data-gpp="switch:'+esc(p.id)+'" aria-label="'+esc(translate('Switch')+' '+dn)+'" title="'+esc(dn)+'">'+esc(dn)+'</button>'+(p.active?'<span class="fhp-chip fhp-act">'+esc(translate('Active'))+'</span>':'')+(p.id===best?'<span class="gpp-best-tag" title="'+esc(translate('Best performing plan'))+'">\u2605 '+esc(translate('Best'))+'</span>':'');
    const st='<span class="gpp-status'+(r.has?(r.ok?' is-ok':' is-bad'):'')+'">'+esc(statusOf(r))+'</span>';
    return'<tr class="gpp-row'+(p.active?' is-active':'')+(sel?' is-selected':'')+(open?' is-expanded':'')+'" data-gpp-card="'+esc(p.id)+'" data-gpp-card-name="'+esc(dn.toLowerCase())+'">'
      +'<td class="gpp-c-sel" data-label=""><input type="checkbox" class="gpp-chk" data-gpp-sel="'+esc(p.id)+'" aria-label="'+esc(lab)+'"'+(sel?' checked':'')+(dis?' disabled title="'+esc(translate('You can compare up to 5 plans'))+'"':'')+'></td>'
      +'<td class="gpp-c-name" data-label="'+esc(translate('Plan Name'))+'">'+name+'</td>'
      +'<td data-label="'+esc(translate('Status'))+'">'+st+'</td>'
      +'<td class="num" data-label="'+esc(translate('Current Corpus'))+'">'+esc(money(r.today))+'</td>'
      +'<td class="num" data-label="'+esc(translate('Target Corpus'))+'">'+esc(money(r.goal))+'</td>'
      +'<td class="gpp-c-prog" data-label="'+esc(translate('Progress'))+' (%)"><div class="gpp-prog-wrap"><span class="gpp-pct'+(r.ok?' is-ok':'')+'">'+esc(pc1(r.pct))+'</span>'+bar(r.pct,r.ok)+'</div></td>'
      +'<td class="gpp-c-act" data-label="">'+actionsHTML(p)+'</td></tr>'
      +(open?'<tr class="gpp-detail-row" data-gpp-card-detail="'+esc(p.id)+'"><td colspan="7">'+detailHTML(r)+'</td></tr>':'')}).join('');
  return'<div class="gpp-table-wrap" role="region" aria-label="'+esc(translate('Clients and plans'))+'"><table class="gpp-table" data-gpp-table><caption class="gpp-sr">'+esc(translate('Clients and plans'))+'</caption><thead><tr><th class="gpp-c-sel" scope="col"><input type="checkbox" class="gpp-chk" data-gpp-sel-all aria-label="'+esc(translate('Select all visible plans'))+'"></th><th scope="col">'+esc(translate('Plan Name'))+'</th><th scope="col">'+esc(translate('Status'))+'</th><th scope="col" class="num">'+esc(translate('Current Corpus'))+'</th><th scope="col" class="num">'+esc(translate('Target Corpus'))+'</th><th scope="col">'+esc(translate('Progress'))+' (%)</th><th scope="col" class="gpp-c-act-hd">'+esc(translate('Actions'))+'</th></tr></thead><tbody>'+body+'</tbody></table></div>'}
/* comparison: [label, value text, numeric for best-of, direction (1 = higher is better, -1 = lower, 0 = no ranking)] */
function cmpDefs(){return[
  ['Current Corpus',r=>money(r.today),r=>r.today,1],
  ['Target Corpus',r=>money(r.goal),r=>r.goal,0],
  ['Corpus Gap',r=>r.has?(r.ok?'+':'\u2212')+money(Math.abs(r.gap)).replace('\u20b9','\u20b9'):'\u2014',r=>r.has?r.gap:null,1,r=>r.has?(r.ok?translate('Surplus'):translate('Shortfall')):''],
  ['Achievement %',r=>pc1(r.pct),r=>r.pct,1],
  ['Annual Savings',r=>r.sav>0?money(r.sav):'\u2014',r=>r.sav,0],
  ['Expected Returns',r=>r.er==null?'\u2014':pc1(r.er)+' p.a.',r=>r.er,1],
  ['Projected Corpus',r=>r.has?money(r.atRet):'\u2014',r=>r.has?r.atRet:null,1],
  ['Monthly Income',r=>r.inc==null?'\u2014':money(r.inc),r=>r.inc,1],
  ['Retirement Age',r=>r.ret==null?'\u2014':String(r.ret),r=>r.ret,0]]}
function compareHTML(rows){
  const sel=cmpSel.map(id=>rows.find(r=>r.p.id===id)).filter(Boolean);
  if(sel.length<MINC){cmpMode=false;return''}
  const best=bestId(sel),bestRow=sel.find(r=>r.p.id===best);
  const defs=cmpDefs();
  const head=sel.map(r=>'<th scope="col" class="'+(r.p.id===best?'is-best':'')+'"><span class="gpp-cmp-name">'+esc(displayName(r.p.name))+'</span>'+(r.p.id===best?'<span class="gpp-best-tag">\u2605 '+esc(translate('Best performing'))+'</span>':'')+'<span class="gpp-status'+(r.has?(r.ok?' is-ok':' is-bad'):'')+'">'+esc(statusOf(r))+'</span></th>').join('');
  const rowsH=defs.map(function(d){const vals=sel.map(r=>d[2](r)),ok=vals.filter(v=>v!=null&&isFinite(v)),top=d[3]&&ok.length>1?Math.max.apply(null,ok):null,tie=top!=null&&ok.every(v=>Math.abs(v-top)<1e-9);
    return'<tr><th scope="row">'+esc(translate(d[0]))+'</th>'+sel.map(function(r,i){const v=vals[i],isTop=top!=null&&!tie&&v!=null&&Math.abs(v-top)<1e-9,sub=d[4]?d[4](r):'';
      const cls=(r.p.id===best?'is-best-col ':'')+(isTop?'is-top ':'')+(d[0]==='Corpus Gap'&&r.has?(r.ok?'is-pos ':'is-neg '):'');
      let inner=esc(d[1](r));if(d[0]==='Achievement %'&&r.has)inner+=bar(r.pct,r.ok);
      return'<td class="'+cls+'" data-label="'+esc(displayName(r.p.name))+'"><b>'+inner+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+(isTop?'<span class="gpp-top-mark" title="'+esc(translate('Best value in this row'))+'">\u2605</span>':'')+'</td>'}).join('')+'</tr>'}).join('');
  return'<section class="gpp-compare" data-gpp-compare aria-label="'+esc(translate('Plan comparison'))+'"><div class="gpp-cmp-bar"><button type="button" class="gpp-act" data-gpp="cmpback">\u2190 '+esc(translate('Back to clients'))+'</button><h3>'+esc(translate('Compare plans'))+' <span class="gpp-count">'+sel.length+'</span></h3>'+(window.rptInfo?window.rptInfo('\u2605 '+translate('marks the best value in each row')+'. '+translate('Achievement % = projected corpus at retirement \u00f7 target corpus. Corpus gap = projected corpus \u2212 target. Monthly income = yearly interest at retirement \u00f7 12. Expected returns = holdings\' return rates weighted by current value.'),translate('About this comparison')):'')+'</div>'
    +(bestRow?'<div class="gpp-best-banner" role="status"><span class="gpp-best-ico" aria-hidden="true">\u2605</span><div><b>'+esc(displayName(bestRow.p.name))+'</b> '+esc(translate('is the best performing plan'))+' \u2014 '+esc(pc1(bestRow.pct))+' '+esc(translate('of target'))+', '+esc(translate('projected corpus'))+' '+esc(money(bestRow.atRet))+'.</div></div>':'')
    +'<div class="gpp-table-wrap"><table class="gpp-cmp-table" data-gpp-cmp-table><thead><tr><th scope="col" class="gpp-cmp-corner">'+esc(translate('Metric'))+'</th>'+head+'</tr></thead><tbody>'+rowsH+'</tbody></table></div>'
    +'</section>'}
function mobCardHeadHTML(total){
  const open=mobFiltersOpen||!!cmpQuery.trim()||cmpSel.length>0;
  return'<div class="rph2 gpp-mob-rph2"><div class="rpt"><h3>'+esc(translate('Clients'))+' <span class="gpp-mob-cnt">('+total+')</span></h3></div><button type="button" class="vflt gpp-mob-flt" data-gpp="mflt" aria-expanded="'+open+'" aria-controls="gpp-mob-toolbar">'+esc(translate(open?'Hide filters':'Filters'))+'</button></div>';
}
function syncMobFilterUI(){
  const card=document.querySelector&&document.querySelector('#gpp-drawer .gpp-main-card');
  const btn=document.querySelector&&document.querySelector('#gpp-drawer [data-gpp="mflt"]');
  if(card&&card.classList)card.classList.toggle('vf-open',!!mobFiltersOpen);
  if(btn){
    if(typeof btn.setAttribute==='function')btn.setAttribute('aria-expanded',String(!!mobFiltersOpen));
    btn.textContent=translate(mobFiltersOpen?'Hide filters':'Filters');
  }
}
function toolbarHTML(n,total){
  const ready=n>=MINC,hint=n? n+' '+translate('selected'):translate('Select 2\u20135 plans to compare');
  return'<div class="gpp-toolbar" id="gpp-mob-toolbar"><label class="gpp-search"><span class="gpp-sr">'+esc(translate('Search clients'))+'</span><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 4.5 4.5"></path></svg><input type="search" data-gpp-search aria-label="'+esc(translate('Search clients'))+'" placeholder="'+esc(translate('Search clients...'))+'" value="'+esc(cmpQuery)+'"></label><div class="gpp-tb-right"><span class="gpp-sel-hint" aria-live="polite">'+esc(hint)+'</span><button type="button" class="gpp-act" data-gpp="cmpclear"'+(n?'':' hidden')+'>'+esc(translate('Clear'))+'</button><button type="button" class="gpp-compare-btn" data-gpp="compare"'+(ready?'':' disabled')+'><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8 4H4v16h4M16 4h4v16h-4M9 8h6M9 12h6M9 16h6"></path></svg><span data-gpp-compare-label>'+esc(translate('Compare'))+(n?' ('+n+')':'')+'</span></button></div></div>'}
window.gppDrawerHTML=function(){
  const L=list(),polSig=currentPolSig(),rows=L.map(p=>rowData(p,polSig)),best=bestId(rows);pruneSel();
  const showCmp=cmpMode&&cmpSel.length>=MINC;if(!showCmp)cmpMode=false;
  const fltOpen=!showCmp&&L.length>0&&(mobFiltersOpen||!!cmpQuery.trim()||cmpSel.length>0);
  const emptyHTML='<div class="gpp-empty-box"><p class="gpp-empty">'+esc(translate('No clients yet. Set up your first client goal profile to begin tracking holdings and retirement readiness.'))+'</p><button type="button" class="gpp-add-client" data-gpp="add"><span aria-hidden="true">+</span>'+esc(translate('Start Your Goal Plan'))+'</button></div>';
  const main=showCmp?compareHTML(rows):(L.length?mobCardHeadHTML(L.length)+toolbarHTML(cmpSel.length,L.length)+tableHTML(rows,best)+'<p class="gpp-none" data-gpp-none hidden>'+esc(translate('No clients match your search.'))+'</p>':emptyHTML);
  const active=L.find(p=>p.active),activeName=active?displayName(active.name):translate('Add your first client');
  return'<div class="gpp-overlay" id="gpp-drawer-overlay" data-gpp-overlay'+(drawerOpen?'':' hidden')+'><section class="gpp-drawer gpp-drawer-wide" id="gpp-drawer" role="dialog" aria-modal="true" aria-labelledby="gpp-drawer-title" tabindex="-1"><header class="gpp-head"><div class="gpp-head-left"><span class="gpp-head-icon" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"></path></svg></span><div class="gpp-head-copy"><h2 id="gpp-drawer-title">'+esc(translate('Clients'))+'</h2><p>'+esc(translate('Wealth Management & Goal Plans'))+'</p></div><button type="button" class="gpp-add-client" data-gpp="add"><span aria-hidden="true">+</span>'+esc(translate('Start Your Goal Plan'))+'</button></div><div class="gpp-head-right"><div class="dz-client"><span class="dz-client-l">'+esc(translate('Client'))+'</span><button type="button" class="client-trigger gpp-client-trigger" data-gpp-drawer-trigger aria-expanded="'+drawerOpen+'" aria-controls="gpp-drawer" title="'+esc(activeName)+'"><span class="client-trigger-value">'+esc(activeName)+'</span><svg class="client-chevron" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m3 6 5 5 5-5"/></svg></button></div></div></header><div class="gpp-client-list" data-gpp-client-list><div class="gpp-main-card'+(fltOpen?' vf-open':'')+'">'+main+'</div></div></section></div>'};

function goalHintText(val){
  const v=parseFloat(val);
  if(!(v>0)||!isFinite(v))return translate('Enter amount in crores (e.g. 5 for ₹ 5.00 Cr)');
  const rupees=Math.max(1,Math.min(1e12,Math.round(v*1e7)));
  const full=typeof f==='function'?f(rupees):('\u20b9 '+rupees.toLocaleString('en-IN'));
  return full+' \u00b7 '+money(rupees);
}
function syncGoalDialogHint(){
  const g=document.getElementById('gpp-goal'),h=document.getElementById('gpp-goal-hint');
  if(g&&h)h.textContent=goalHintText(g.value);
}
function nameDialog(mode,id){
  const P=ensure(),cur=mode==='ren'&&P&&P.profiles[id]?P.profiles[id].name:'';
  dg.className='';
  if(mode==='ren'){
    dg.innerHTML='<h2>'+esc(translate('Rename'))+'</h2><form id="gpp-f" novalidate data-mode="ren" data-id="'+esc(id||'')+'"><p class="fh-note">'+esc(translate('Change the name shown in the client list.'))+'</p><label for="gpp-n">'+esc(translate('Name'))+'</label><input id="gpp-n" maxlength="30" autocomplete="off" placeholder="e.g. Deepak" value="'+esc(cur)+'"><div class="fh-err" id="gpp-e" role="alert"></div><div class="tb"><button type="button" id="gpp-x">'+esc(translate('Cancel'))+'</button><button type="submit" class="p">'+esc(translate('Save'))+'</button></div></form>';
  }else{
    dg.innerHTML='<h2>'+esc(translate('Add client'))+'</h2><form id="gpp-f" novalidate data-mode="add" data-id=""><p class="fh-note">'+esc(translate('Set up the client profile and retirement goal. These values are saved to Family Info and drive the Goal Planner Dashboard.'))+'</p><label for="gpp-n">'+esc(translate('Client name'))+'</label><input id="gpp-n" maxlength="30" autocomplete="off" placeholder="e.g. Deepak" value=""><div class="gpp-form-grid"><div><label for="gpp-age">'+esc(translate('Current age'))+'</label><input id="gpp-age" type="number" inputmode="numeric" min="0" max="99" step="1" placeholder="e.g. 35" value=""></div><div><label for="gpp-ret">'+esc(translate('Target retirement age'))+'</label><input id="gpp-ret" type="number" inputmode="numeric" min="1" max="100" step="1" placeholder="e.g. 60" value=""></div></div><label for="gpp-goal">'+esc(translate('Target corpus (₹ Cr)'))+'</label><input id="gpp-goal" type="number" inputmode="decimal" min="0.01" max="100000" step="0.25" placeholder="e.g. 5" value=""><small class="gpp-field-hint" id="gpp-goal-hint">'+esc(goalHintText(''))+'</small><div class="fh-err" id="gpp-e" role="alert"></div><div class="tb"><button type="button" id="gpp-x">'+esc(translate('Cancel'))+'</button><button type="submit" class="p">'+esc(translate('Create'))+'</button></div></form>';
  }
  dg.showModal();syncGoalDialogHint();const i=document.getElementById('gpp-n');if(i){i.focus();i.select()}
}
function openAddDialog(returnFocusId){
  const P=ensure(true);
  if(isReadOnly()){toast('This account has read-only access.');return}
  if(P&&Object.keys(P.profiles).length>=MAXP){toast('Maximum 12 family members');return}
  gppAddReturnFocus=returnFocusId||'gpp-sel';drawerOpen=false;closeDrawer(false,true);nameDialog('add');
}
window.gppOpenAddClient=()=>openAddDialog('gpp-sel');
let gppAddReturnFocus=null,openHoldingAfterDg=false;
if(dg&&typeof dg.addEventListener==='function'){
  dg.addEventListener('close',()=>{
    if(openHoldingAfterDg){
      openHoldingAfterDg=false;
      if(typeof window.form==='function')window.form();
      return;
    }
    if(!gppAddReturnFocus)return;
    const id=gppAddReturnFocus;gppAddReturnFocus=null;
    const trigger=document.getElementById(id);if(trigger)trigger.focus();
  });
}
document.addEventListener('submit',e=>{
  const f=e.target&&e.target.id==='gpp-f'?e.target:null;if(!f)return;e.preventDefault();
  const name=document.getElementById('gpp-n').value,isAdd=f.dataset.mode==='add';
  const ageEl=document.getElementById('gpp-age'),retEl=document.getElementById('gpp-ret'),goalEl=document.getElementById('gpp-goal');
  const opts=isAdd&&ageEl&&retEl&&goalEl?{hasProfileFields:true,age:ageEl.value,ret:retEl.value,goalCr:goalEl.value}:null;
  const err=isAdd?add(name,opts):ren(f.dataset.id,name);
  if(err){const errEl=document.getElementById('gpp-e');if(errEl)errEl.textContent=translate(err);return}
  if(isAdd)openHoldingAfterDg=true;
  dg.close();toast(isAdd?nm(name)+' added':'Renamed');
});
document.addEventListener('keydown',e=>{
  const overlay=document.getElementById('gpp-drawer-overlay');if(!overlay||overlay.hidden)return;
  const dialog=document.getElementById('gpp-drawer');if(!dialog)return;
  if(e.key==='Escape'){const om=document.querySelector&&document.querySelector('details.gpp-kebab[open]');if(om){e.preventDefault();const sm=om.querySelector('summary');om.removeAttribute('open');if(sm)sm.focus();return}e.preventDefault();closeDrawer(true);return}
  if(e.key!=='Tab')return;
  const focusable=Array.from(dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),summary')).filter(x=>!x.closest('details:not([open])'));
  if(!focusable.length){e.preventDefault();dialog.focus();return}
  const first=focusable[0],last=focusable[focusable.length-1];
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
});
function notifyNavState(open){if(typeof window!=='undefined'&&window.VRMobileDrawer&&typeof window.VRMobileDrawer.setGpClientActive==='function')window.VRMobileDrawer.setGpClientActive(!!open)}
function closeDrawer(returnFocus,immediate){drawerOpen=false;const overlay=document.getElementById('gpp-drawer-overlay');if(overlay){const reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;overlay.classList&&overlay.classList.toggle('gpp-closing',!immediate&&!reduced);if(immediate||reduced){overlay.hidden=true}else{clearTimeout(drawerCloseTimer);drawerCloseTimer=setTimeout(()=>{if(!drawerOpen){overlay.hidden=true;overlay.classList&&overlay.classList.remove('gpp-closing')}},180)}}const trigger=document.getElementById('gpp-sel');if(trigger){trigger.setAttribute('aria-expanded','false');if(returnFocus)trigger.focus()}notifyNavState(false)}
function openDrawer(){clearTimeout(drawerCloseTimer);drawerOpen=true;let portal=document.getElementById('gpp-drawer-portal');if(!portal)portal=ensurePortalLazy();else if(portal.__gppLazy)setPortalHTML(portal);applyFilter();const overlay=document.getElementById('gpp-drawer-overlay');if(overlay){overlay.classList&&overlay.classList.remove('gpp-closing');overlay.hidden=false}const trigger=document.getElementById('gpp-sel');if(trigger)trigger.setAttribute('aria-expanded','true');notifyNavState(true);const dialog=document.getElementById('gpp-drawer'),isMobCollapsed=typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(max-width: 720px)').matches&&!(mobFiltersOpen||!!cmpQuery.trim()||cmpSel.length>0),target=isMobCollapsed?((dialog&&dialog.querySelector('[data-gpp="add"]'))||dialog):(document.querySelector('[data-gpp-search]')||(dialog&&dialog.querySelector('[data-gpp="add"]'))||dialog);if(target)target.focus()}
window.gppOpenDrawer=openDrawer;window.gppCloseDrawer=closeDrawer;
function switchAndClose(id){
  const P=ensure();
  if(!P||!Object.prototype.hasOwnProperty.call(P.profiles,id))return false;
  closeDrawer(false,true);
  const portal=document.getElementById('gpp-drawer-portal');
  if(portal)portal.__gppLazy=true;
  if(!sw(id))return false;
  const t=document.getElementById('gpp-sel');
  if(t){t.setAttribute('aria-expanded','false');t.focus()}
  const ap=ensure();
  toast(translate('Switched to')+' '+displayName((ap&&ap.profiles[id]?ap.profiles[id]:P.profiles[id]).name));
  return true;
}
document.addEventListener('click',e=>{
  const t=e.target;if(!t)return;
  if(t.closest){const kb=t.closest('details.gpp-kebab');if(!kb||t.closest('.gpp-menu button'))gppCloseMenus(null)}
  const trigger=t.closest&&t.closest('[data-gpp-drawer-trigger]');if(trigger){if(drawerOpen)closeDrawer(false);else openDrawer();return}
  if(t.matches&&t.matches('[data-gpp-overlay]')){closeDrawer(true);return}
  const card=t.closest&&t.closest('[data-gpp-card]');
  if(card&&!(t.closest('button,summary,details,input,label,.gpp-c-sel,.gpp-c-act'))){switchAndClose(card.dataset.gppCard);return}
  if(t.id==='gpp-x'){dg.close();return}
  const b=t.closest&&t.closest('[data-gpp]');if(!b)return;
  const [act,id]=b.dataset.gpp.split(':'),P=ensure(act==='add');if(!P)return;
  if(act==='add'){
    openAddDialog('gpp-sel')
  }
  else if(act==='mflt'){
    mobFiltersOpen=!mobFiltersOpen;
    syncMobFilterUI();
    if(mobFiltersOpen){const s=document.querySelector&&document.querySelector('[data-gpp-search]');if(s&&typeof s.focus==='function')s.focus()}
  }
  else if(act==='compare'){if(cmpSel.length>=MINC&&cmpSel.length<=MAXC){cmpMode=true;redrawDrawer()}else toast(translate('Select 2\u20135 plans to compare'))}
  else if(act==='cmpback'){cmpMode=false;redrawDrawer()}
  else if(act==='cmpclear'){cmpSel=[];cmpMode=false;lastSelCount=0;redrawDrawer()}
  else if(act==='det'){
    detOpen[id]=!detOpen[id];
    const row=document.querySelector&&document.querySelector('[data-gpp-card="'+id+'"]');
    if(row&&typeof row.insertAdjacentHTML==='function'){
      const isOpen=!!detOpen[id];
      if(row.classList)row.classList.toggle('is-expanded',isOpen);
      const detBtn=b.matches&&b.matches('[data-gpp="det:'+id+'"]')?b:(row.querySelector&&row.querySelector('[data-gpp="det:'+id+'"]'));
      if(detBtn&&typeof detBtn.setAttribute==='function'){detBtn.setAttribute('aria-expanded',String(isOpen));detBtn.setAttribute('title',translate(isOpen?'Hide details':'Details'))}
      const existing=document.querySelector('[data-gpp-card-detail="'+id+'"]');
      if(!isOpen){if(existing&&existing.parentNode)existing.parentNode.removeChild(existing)}
      else if(!existing){
        const p=list().find(x=>x.id===id);
        if(p){const r=rowData(p,currentPolSig());row.insertAdjacentHTML('afterend','<tr class="gpp-detail-row" data-gpp-card-detail="'+esc(p.id)+'"><td colspan="7">'+detailHTML(r)+'</td></tr>')}
      }
      const portal=document.getElementById('gpp-drawer-portal');
      if(portal)portal.__gppHtml=null;
    }else{redrawDrawer()}
  }
  else if(act==='ren'){if(isReadOnly()){toast('This account has read-only access.');return}gppAddReturnFocus='gpp-sel';drawerOpen=false;closeDrawer(false,true);nameDialog('ren',id)}
  else if(act==='switch'){switchAndClose(id)}
  else if(act==='dup'){const n=dup(id);if(n)toast('Duplicated as '+n)}
  else if(act==='del'){if(isReadOnly()){toast('This account has read-only access.');return}if(Object.keys(P.profiles).length<2){toast('Keep at least one person');return}
    confirmBox('Delete \u201c'+displayName(P.profiles[id].name)+'\u201d and their saved holdings? This cannot be undone.',()=>{const x=del(id);if(x)toast('Deleted '+displayName(x.snap.name),()=>restore(x))})}});
function redrawDrawer(){const portal=document.getElementById('gpp-drawer-portal');if(!portal)return;const list0=portal.querySelector('[data-gpp-client-list]'),top=list0?list0.scrollTop:0;const html=window.gppDrawerHTML();portal.__gppHtml=html;portal.innerHTML=html;const l=portal.querySelector('[data-gpp-client-list]');if(l)l.scrollTop=top;applyFilter()}
function updateSelectionUI(){
  const rows=Array.from(document.querySelectorAll('[data-gpp-card]')),visible=rows.filter(row=>!row.hidden),visibleSelected=visible.filter(row=>cmpSel.indexOf(row.dataset.gppCard)>-1).length;
  document.querySelectorAll('[data-gpp-sel]').forEach(box=>{
    const selected=cmpSel.indexOf(box.dataset.gppSel)>-1,disabled=!selected&&cmpSel.length>=MAXC;
    box.checked=selected;box.disabled=disabled;
    if(disabled)box.setAttribute('title',translate('You can compare up to 5 plans'));else box.removeAttribute('title');
    const row=box.closest('[data-gpp-card]');if(row)row.classList.toggle('is-selected',selected);
  });
  document.querySelectorAll('[data-gpp-sel-all]').forEach(box=>{
    box.checked=visible.length>0&&visibleSelected===visible.length;
    box.indeterminate=visibleSelected>0&&visibleSelected<visible.length;
  });
  const hint=document.querySelector('.gpp-sel-hint');if(hint)hint.textContent=cmpSel.length?cmpSel.length+' '+translate('selected'):translate('Select 2\u20135 plans to compare');
  const clear=document.querySelector('[data-gpp="cmpclear"]');if(clear)clear.hidden=cmpSel.length===0;
  const compare=document.querySelector('[data-gpp="compare"]');if(compare)compare.disabled=cmpSel.length<MINC||cmpSel.length>MAXC;
  const label=document.querySelector('[data-gpp-compare-label]');if(label)label.textContent=translate('Compare')+(cmpSel.length?' ('+cmpSel.length+')':'');
  if(cmpSel.length>0&&lastSelCount===0){mobFiltersOpen=true;syncMobFilterUI()}
  lastSelCount=cmpSel.length;
}
function applyFilter(){const q=cmpQuery.trim().toLowerCase();let shown=0;document.querySelectorAll('[data-gpp-card]').forEach(row=>{const hit=row.dataset.gppCardName.includes(q);row.hidden=!hit;if(hit)shown++;const d=document.querySelector('[data-gpp-card-detail="'+row.dataset.gppCard+'"]');if(d)d.hidden=!hit});const n=document.querySelector('[data-gpp-none]');if(n)n.hidden=shown>0||!q;updateSelectionUI()}
document.addEventListener('change',e=>{
  const t=e.target;if(!t)return;
  if(t.matches&&t.matches('[data-gpp-report-client]')){
    const id=t.value,P=ensure();
    if(!P||!Object.prototype.hasOwnProperty.call(P.profiles,id)||P.active===id)return;
    const portal=document.getElementById('gpp-drawer-portal');
    if(portal)portal.__gppLazy=true;
    if(!sw(id))return;
    const ap=ensure();
    toast(translate('Switched to')+' '+displayName((ap&&ap.profiles[id]?ap.profiles[id]:P.profiles[id]).name));
    return;
  }
  if(t.matches&&t.matches('[data-gpp-sel-all]')){
    if(t.checked)cmpSel=Array.from(document.querySelectorAll('[data-gpp-card]')).filter(row=>!row.hidden).slice(0,MAXC).map(row=>row.dataset.gppCard);
    else cmpSel=[];
    updateSelectionUI();return;
  }
  const c=t.matches&&t.matches('[data-gpp-sel]')?t:null;if(!c)return;const id=c.dataset.gppSel,at=cmpSel.indexOf(id);
  if(c.checked){if(at<0){if(cmpSel.length>=MAXC){c.checked=false;toast(translate('You can compare up to 5 plans'));updateSelectionUI();return}cmpSel.push(id)}}else if(at>-1)cmpSel.splice(at,1);
  updateSelectionUI();c.focus()});
document.addEventListener('input',e=>{const t=e.target;if(!t)return;if(t.matches&&t.matches('[data-gpp-search]')){cmpQuery=t.value;applyFilter();return}if(t.id==='gpp-goal'){syncGoalDialogHint();return}if(t.id==='gpp-age'){const a=parseInt(t.value,10),r=document.getElementById('gpp-ret');if(r&&Number.isInteger(a)&&a>=0&&a<=99){r.min=String(a+1);r.max=String(Math.min(100,a+60))}}});
/* Row action menu (⋮): the plans table scrolls sideways (overflow-x:auto), which also clips anything that hangs below the last row.
   The open menu is therefore positioned against the viewport (fixed) and flips upward when there is no room below. */
function gppPlaceMenu(d){const sum=d.querySelector('summary'),menu=d.querySelector('.gpp-menu');if(!sum||!menu)return;
  menu.style.visibility='hidden';menu.style.position='fixed';menu.style.right='auto';menu.style.left='0px';menu.style.top='0px';
  const r=sum.getBoundingClientRect(),w=menu.offsetWidth,h=menu.offsetHeight,vw=window.innerWidth||document.documentElement.clientWidth,vh=window.innerHeight||document.documentElement.clientHeight;
  let top=r.bottom+4;if(top+h>vh-8&&r.top-4-h>=8)top=r.top-4-h;top=Math.max(8,Math.min(top,vh-h-8));
  let left=r.right-w;left=Math.max(8,Math.min(left,vw-w-8));
  menu.style.top=top+'px';menu.style.left=left+'px';menu.style.visibility=''}
function gppCloseMenus(except){document.querySelectorAll('details.gpp-kebab[open]').forEach(d=>{if(d!==except)d.removeAttribute('open')})}
document.addEventListener('toggle',e=>{const d=e.target;if(!d||!d.matches||!d.matches('details.gpp-kebab'))return;if(d.open){gppCloseMenus(d);gppPlaceMenu(d)}},true);
function gppRepositionMenu(){const o=document.querySelector('details.gpp-kebab[open]');if(o)gppPlaceMenu(o)}
if(typeof window.addEventListener==='function')window.addEventListener('resize',gppRepositionMenu);
document.addEventListener('scroll',gppRepositionMenu,true);
window.gppCompareState=function(){return{selected:cmpSel.slice(),comparing:cmpMode}};
if(UI.rv==null||UI.rv==='clients')UI.rv='year';

})();