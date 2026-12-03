(function(){
/* Goal Planner clients (build 84): S.gpp = { active, profiles: { id: { name, d: {members,start,end,ret,retP,hor,goal,link,grat,assets}, created } } }.
   The top-level fields of S stay the ACTIVE person's (a mirror), so every Goal Planner view and calculation is unchanged;
   save() copies them into the active profile and switching copies a profile back into S. */
const MAXP=12,KEYS=GPP_KEYS;
const slug=n=>String(n).toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,24)||'client';
const nm=n=>String(n==null?'':n).replace(/\s+/g,' ').trim().slice(0,30);
const displayName=n=>{const s=String(n==null?'':n).trim();if(!s)return'';if(/[_-]/.test(s)&&!/\s/.test(s))return s.split(/[_-]+/).filter(Boolean).map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' ');return s};
const snap=s=>{const o={};for(const k of KEYS)o[k]=JSON.parse(JSON.stringify(s[k]));return o};
const defName=()=>{try{const m=S.members&&S.members[0],n=m&&nm(m.name);if(n&&n.toLowerCase()!=='self')return n}catch(e){}return'My portfolio'};
let drawerOpen=false,drawerCloseTimer=0;
function translate(key){return typeof tr==='function'?tr(key):key}
const GP_MAX_PLANS=10,GP_STEPS=['profile','goal','holdings','review'],GP_STEP_LABELS={profile:'Profile & Timeline',goal:'Goal Target',holdings:'Holdings',review:'Review'};
const gpStart={clientId:null,newMode:false,err:'',planErr:'',q:''};
const GPW={open:false,clientId:null,planId:null,planName:'Goal Plan 1',step:'profile',draft:null,holdingIdx:null,holdingErr:'',dirty:false,saving:false,err:''};
function ensure(){
  if(typeof S==='undefined'||!S)return null;
  let P=S.gpp;
  if(!P||!P.profiles||!Object.keys(P.profiles).length){
    const n=defName(),id=slug(n),d=snap(S);
    const isBlankAuto=n==='My portfolio'&&(!d.assets||!d.assets.length);
    const rec={name:n,d,created:Date.now()};
    if(isBlankAuto)rec.auto=1;
    P=S.gpp={active:id,profiles:{[id]:rec}};
  }
  if(!Object.prototype.hasOwnProperty.call(P.profiles,P.active))P.active=Object.keys(P.profiles)[0];
  return P}
window.gppSync=function(){
  const P=S&&S.gpp,pr=P&&P.profiles&&P.profiles[P.active];
  if(!pr)return;
  const d=snap(S);
  pr.d=d;
  if(pr.auto===1&&d.assets&&d.assets.length)delete pr.auto;
  if(pr.plans&&pr.activePlan&&pr.plans[pr.activePlan]){
    pr.plans[pr.activePlan].d=JSON.parse(JSON.stringify(d));
    pr.plans[pr.activePlan].updated=Date.now();
  }
};
const list=()=>{const P=ensure();return P?Object.keys(P.profiles).map(id=>Object.assign({id,active:id===P.active},P.profiles[id])):[]};
window.gppClientList=()=>list().map(p=>({id:p.id,name:p.name}));
function gppIsRealProfile(pr){
  if(!pr)return false;
  if(pr.auto===1&&(!pr.plans||!Object.keys(pr.plans).length)&&(!pr.d||!Array.isArray(pr.d.assets)||!pr.d.assets.length))return false;
  return true;
}
function gppRealClients(){return list().filter(gppIsRealProfile)}
function gppClientPlans(pr){
  if(!pr)return[];
  if(pr.plans&&typeof pr.plans==='object'&&Object.keys(pr.plans).length){
    const keys=Object.keys(pr.plans),ap=Object.prototype.hasOwnProperty.call(pr.plans,pr.activePlan)?pr.activePlan:keys[0];
    return keys.map(pid=>Object.assign({id:pid,active:pid===ap},pr.plans[pid]));
  }
  if(pr.d&&Array.isArray(pr.d.assets)&&pr.d.assets.length){
    return[{id:'plan-1',name:'Goal Plan 1',d:pr.d,step:'review',status:'completed',created:pr.created||0,updated:pr.created||0,active:true,legacy:true}];
  }
  return[];
}
function gppEnsurePlans(pr){
  if(!pr)return{};
  if(!pr.plans||typeof pr.plans!=='object'||!Object.keys(pr.plans).length){
    if(pr.d&&Array.isArray(pr.d.assets)&&pr.d.assets.length){
      pr.plans={'plan-1':{name:'Goal Plan 1',d:JSON.parse(JSON.stringify(pr.d)),step:'review',status:'completed',created:pr.created||Date.now(),updated:Date.now()}};
      pr.activePlan='plan-1';
    }else{
      pr.plans={};
    }
  }
  const pids=Object.keys(pr.plans);
  if(pids.length&&!Object.prototype.hasOwnProperty.call(pr.plans,pr.activePlan))pr.activePlan=pids[0];
  return pr.plans;
}
const taken=(n,P,ex)=>Object.keys(P.profiles).some(id=>id!==ex&&P.profiles[id].name.toLowerCase()===n.toLowerCase());
const uid=(n,P)=>{const b=slug(n);let id=b,i=2;while(id in Object.prototype||Object.prototype.hasOwnProperty.call(P.profiles,id))id=b.slice(0,20)+'-'+i++;return id};
const fresh=n=>{const d=typeof DEF==='function'?DEF():{start:2026,end:2049,ret:57,retP:57,hor:6,goal:50000000,members:[{age:48}]};return{members:[MB(1,n,'Self',d.members[0].age)],start:d.start,end:d.end,ret:d.ret,retP:d.retP,hor:d.hor,goal:d.goal,link:false,grat:{basic:0,svc:0,rem:0,cap:0},policies:[],assets:[]}};

function gppLoadProfileIntoState(pr){
  if(!pr)return;
  const ap=pr.plans&&pr.activePlan&&pr.plans[pr.activePlan]?pr.plans[pr.activePlan]:null;
  const src=ap?ap.d:pr.d;
  if(ap)pr.d=JSON.parse(JSON.stringify(ap.d));
  if(src)Object.assign(S,JSON.parse(JSON.stringify(src)));
}
function sw(id,tab){
  const P=ensure();if(!P||!Object.prototype.hasOwnProperty.call(P.profiles,id))return false;
  window.gppSync();P.active=id;gppLoadProfileIntoState(P.profiles[id]);
  UI.q='';UI.cat='All';UI.sel=null;UI.rq='';UI.rsel=undefined;UI.rcl=undefined;
  if(tab)UI.tab=tab;save();render();return true}
function add(name){
  const P=ensure(),n=nm(name);if(!P)return'Could not add the person.';if(!n)return'Enter a name.';
  if(Object.keys(P.profiles).length>=MAXP)return'You can keep up to '+MAXP+' people.';
  if(taken(n,P))return'A person with this name already exists.';
  const id=uid(n,P);window.gppSync();P.profiles[id]={name:n,d:fresh(n),created:Date.now()};sw(id,'Holdings');return''}
function ren(id,name){const P=ensure(),n=nm(name);if(!P||!P.profiles[id])return'Could not rename.';if(!n)return'Enter a name.';if(taken(n,P,id))return'A person with this name already exists.';P.profiles[id].name=n;save();render();return''}
function dup(id){const P=ensure();if(!P||!P.profiles[id]||Object.keys(P.profiles).length>=MAXP)return null;window.gppSync();const src=P.profiles[id];let n=nm(src.name+' (copy)'),i=2;while(taken(n,P))n=nm(src.name).slice(0,24)+' (copy '+i+++')';const cloned={name:n,d:JSON.parse(JSON.stringify(src.d)),created:Date.now()};if(src.plans){cloned.plans=JSON.parse(JSON.stringify(src.plans));cloned.activePlan=src.activePlan}P.profiles[uid(n,P)]=cloned;save();render();return n}
function del(id){const P=ensure();if(!P||!P.profiles[id]||Object.keys(P.profiles).length<2)return null;window.gppSync();const snapP=P.profiles[id],was=P.active===id;delete P.profiles[id];if(was)sw(Object.keys(P.profiles)[0]);else{save();render()}return{id,snap:snapP,was}}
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
  return p.id+'|'+(p.active?'1':'0')+'|'+(p.activePlan||'')+'|'+pol+'|'+JSON.stringify(p.d);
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
function planSwitcherHTML(pr){
  const plans=pr?gppClientPlans(pr):[],ap=pr&&pr.activePlan;
  if(plans.length<=1)return'';
  return'<div class="rp-plan-bar"><label class="rp-plan-l" for="gp-plan-sel">'+esc(translate('Plan'))+'</label><select id="gp-plan-sel" aria-label="'+esc(translate('Active goal plan'))+'">'+plans.map(pl=>'<option value="'+esc(pl.id)+'"'+((pl.id===ap||pl.active)?' selected':'')+'>'+esc(pl.name)+'</option>').join('')+'</select></div>';
}
window.gppBarHTML=function(top){
  const P=ensure(),pr=P&&P.profiles[P.active],clients=list(),active=clients.find(p=>p.active),label=active?displayName(active.name):translate('Add your first client');
  if(!top)return'';
  let portal=document.getElementById('gpp-drawer-portal');
  if(!portal){portal=document.createElement('div');portal.id='gpp-drawer-portal';document.body.appendChild(portal)}
  setPortalHTML(portal);
  return planSwitcherHTML(pr)+'<span class="fhp-l">'+esc(translate('Client'))+'</span><button type="button" class="client-trigger gpp-client-trigger" id="gpp-sel" data-gpp-drawer-trigger aria-expanded="'+drawerOpen+'" aria-controls="gpp-drawer" title="'+esc(label)+'"><span class="client-trigger-value">'+esc(label)+'</span><svg class="client-chevron" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m3 6 5 5 5-5"/></svg></button>'
};
window.gppDashClient=function(){
  const P=ensure(),pr=P&&P.profiles[P.active],clients=list(),active=clients.find(p=>p.active),label=active?displayName(active.name):translate('Add your first client');
  ensurePortalLazy();
  return'<div class="dz-client">'+planSwitcherHTML(pr)+'<span class="dz-client-l">'+esc(translate('Client'))+'</span><button type="button" class="client-trigger gpp-client-trigger" id="gpp-sel" data-gpp-drawer-trigger aria-expanded="'+drawerOpen+'" aria-controls="gpp-drawer" title="'+esc(label)+'"><span class="client-trigger-value">'+esc(label)+'</span><svg class="client-chevron" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m3 6 5 5 5-5"/></svg></button></div>'
};
window.gppHeroInner=function(){const P=ensure();if(!P)return'';const p=P.profiles[P.active],m=S.members&&S.members[0],M0=typeof cr==='function'?cr:null,nm=displayName(p.name||'');if(!nm)return'';
  const bits=[];if(m&&Number.isFinite(+m.age))bits.push('Age '+(+m.age));if(Number.isFinite(+S.ret))bits.push('retiring at '+(+S.ret));if(Number.isFinite(+S.goal)&&M0)bits.push('goal '+String(M0(+S.goal)));
  const plObj=p.plans&&p.activePlan&&p.plans[p.activePlan]?p.plans[p.activePlan]:null;
  const plPill=plObj?' <span class="rp-plan-pill">'+esc(plObj.name)+'</span>':'';
  const ini=nm.split(/\s+/).filter(Boolean).slice(0,2).map(w=>Array.from(w)[0].toUpperCase()).join('');
  return'<div class="dz-who"><span class="fhp-av sm" aria-hidden="true">'+esc(ini)+'</span><div class="fhp-ht"><span class="fhp-eb">Goal plan prepared for</span><div class="dz-nr"><h2 class="fhp-nm sm">'+esc(nm)+'</h2>'+plPill+(bits.length?'<span class="fhp-sub">'+bits.join(' \u00b7 ')+'</span>':'')+'</div></div></div>'};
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
let cmpSel=[],cmpMode=false,detOpen={},cmpQuery='';
const money=x=>{const M0=typeof cr==='function'?cr:(v=>'\u20b9 '+Math.round(v).toLocaleString('en-IN'));return String(M0(x))};
const pc1=x=>(Math.round(x*10)/10).toFixed(1).replace(/\.0$/,'')+'%';
/* one row of numbers per client, all from metrics() -> the same engine the Dashboard and Reports use */
function rowData(p,polSig){const m=metrics(p,polSig),goal=+(p.d.goal||0),has=!!m,atRet=has?m.atRet:0,pct=goal>0?atRet/goal*100:0;
  return{p:p,m:m,has:has,goal:goal,today:has?m.today:0,atRet:atRet,pct:pct,gap:has?atRet-goal:null,sav:has?m.sav:0,er:has?m.er:null,inc:has?m.inc:null,ret:has?m.ret:null,ok:has&&atRet>=goal}}
function statusOf(r){return r.has?translate(r.ok?'On track':'Behind goal'):translate('No holdings')}
function bestId(rows){let b=null;rows.forEach(r=>{if(!r.has)return;if(!b||r.pct>b.pct+1e-9||(Math.abs(r.pct-b.pct)<=1e-9&&r.atRet>b.atRet))b=r});return b?b.p.id:null}
function pruneSel(){const ids=list().map(x=>x.id);cmpSel=cmpSel.filter(id=>ids.indexOf(id)>-1)}
function bar(pct,ok){const w=Math.max(0,Math.min(100,pct));return'<div class="gpp-progress'+(ok?' is-ok':'')+'" role="progressbar" aria-label="'+esc(translate('Goal progress'))+'" aria-valuenow="'+Math.round(w)+'" aria-valuemin="0" aria-valuemax="100"><span style="width:'+w+'%"></span></div>'}
function menuHTML(p){const reason=p.active?translate("You can't delete the active client"):list().length<2?translate("You can't delete the only client"):'';
  return'<details class="gpp-kebab"><summary aria-label="'+esc(translate('Client actions'))+'" title="'+esc(translate('Client actions'))+'"><span aria-hidden="true">\u22ee</span></summary><div class="gpp-menu" role="menu"><button type="button" role="menuitem" data-gpp="switch:'+esc(p.id)+'">'+esc(translate('Open plan'))+'</button><button type="button" role="menuitem" data-gpp="dup:'+esc(p.id)+'">'+esc(translate('Duplicate'))+'</button></div></details>'}
function actionsHTML(p){const reason=p.active?translate("You can't delete the active client"):list().length<2?translate("You can't delete the only client"):'',open=!!detOpen[p.id];
  return'<div class="gpp-acts"><button type="button" class="gpp-act" data-gpp="det:'+esc(p.id)+'" aria-expanded="'+open+'">'+esc(translate('Details'))+'</button><button type="button" class="gpp-act" data-gpp="ren:'+esc(p.id)+'">'+esc(translate('Edit'))+'</button><button type="button" class="gpp-act gpp-act-del" data-gpp="del:'+esc(p.id)+'"'+(reason?' disabled title="'+esc(reason)+'" aria-describedby="gpp-delete-reason-'+esc(p.id)+'"':'')+'>'+esc(translate('Delete'))+'</button>'+(reason?'<span class="gpp-sr" id="gpp-delete-reason-'+esc(p.id)+'">'+esc(reason)+'</span>':'')+menuHTML(p)+'</div>'}
function detailHTML(r){const p=r.p,m=r.m,M=money,members=p.d.members.length,holdings=p.d.assets.length;
  const reached=m?(m.tm==null?translate('Not within plan'):(Math.floor(m.tm/12)?Math.floor(m.tm/12)+' '+translate('yr')+' ':'')+(m.tm%12)+' '+translate('mo')):'\u2014';
  const savingsTitle=m&&m.fy?translate('Average of')+' '+m.sn+' '+translate('saving years')+' ('+m.fy+'). '+translate('First year')+' '+M(m.s1):'';
  const c=(k,v,t)=>'<div'+(t?' title="'+esc(t)+'"':'')+'><small>'+esc(translate(k))+'</small><b>'+esc(v)+'</b></div>';
  return'<div class="gpp-detail-grid">'+c('Holdings',holdings+' '+translate(holdings===1?'holding':'holdings'))+c('Members',members+' '+translate(members===1?'member':'members'))+c('Worth today',M(r.today))+c('At retirement',m?M(m.atRet)+' ('+translate('age')+' '+m.ret+')':'\u2014')+c('Goal',M(r.goal))+c(r.ok?'Ahead by':'Short by',m?M(Math.abs(r.gap)):'\u2014')+c('Goal reached in',reached)+c('Savings per year',m&&m.sav>0?M(m.sav):'\u2014',savingsTitle)+'</div>'+(!m?'<p class="gpp-no-holdings">'+esc(translate('No holdings yet. Open the plan to add one.'))+'</p>':'')}
function tableHTML(rows,best){
  const maxed=cmpSel.length>=MAXC;
  const body=rows.map(function(r){const p=r.p,dn=displayName(p.name),sel=cmpSel.indexOf(p.id)>-1,dis=!sel&&maxed,lab=translate('Select')+' '+dn,open=!!detOpen[p.id];
    const name='<button type="button" class="gpp-client-select" data-gpp="switch:'+esc(p.id)+'" aria-label="'+esc(translate('Switch')+' '+dn)+'" title="'+esc(dn)+'">'+esc(dn)+'</button>'+(p.active?'<span class="fhp-chip fhp-act">'+esc(translate('Active'))+'</span>':'')+(p.id===best?'<span class="gpp-best-tag" title="'+esc(translate('Best performing plan'))+'">\u2605 '+esc(translate('Best'))+'</span>':'');
    const st='<span class="gpp-status'+(r.has?(r.ok?' is-ok':' is-bad'):'')+'">'+esc(statusOf(r))+'</span>';
    return'<tr class="gpp-row'+(p.active?' is-active':'')+(sel?' is-selected':'')+'" data-gpp-card="'+esc(p.id)+'" data-gpp-card-name="'+esc(dn.toLowerCase())+'">'
      +'<td class="gpp-c-sel" data-label=""><input type="checkbox" class="gpp-chk" data-gpp-sel="'+esc(p.id)+'" aria-label="'+esc(lab)+'"'+(sel?' checked':'')+(dis?' disabled title="'+esc(translate('You can compare up to 5 plans'))+'"':'')+'></td>'
      +'<td class="gpp-c-name" data-label="'+esc(translate('Plan Name'))+'">'+name+'</td>'
      +'<td data-label="'+esc(translate('Status'))+'">'+st+'</td>'
      +'<td class="num" data-label="'+esc(translate('Current Corpus'))+'">'+esc(money(r.today))+'</td>'
      +'<td class="num" data-label="'+esc(translate('Target Corpus'))+'">'+esc(money(r.goal))+'</td>'
      +'<td class="gpp-c-prog" data-label="'+esc(translate('Progress'))+' (%)"><div class="gpp-prog-wrap"><span class="gpp-pct">'+esc(pc1(r.pct))+'</span>'+bar(r.pct,r.ok)+'</div></td>'
      +'<td class="gpp-c-act" data-label="">'+actionsHTML(p)+'</td></tr>'
      +(open?'<tr class="gpp-detail-row" data-gpp-card-detail="'+esc(p.id)+'"><td colspan="7">'+detailHTML(r)+'</td></tr>':'')}).join('');
  return'<div class="gpp-table-wrap"><table class="gpp-table" data-gpp-table><caption class="gpp-sr">'+esc(translate('Clients and plans'))+'</caption><thead><tr><th class="gpp-c-sel" scope="col"><span class="gpp-sr">'+esc(translate('Select'))+'</span></th><th scope="col">'+esc(translate('Plan Name'))+'</th><th scope="col">'+esc(translate('Status'))+'</th><th scope="col" class="num">'+esc(translate('Current Corpus'))+'</th><th scope="col" class="num">'+esc(translate('Target Corpus'))+'</th><th scope="col">'+esc(translate('Progress'))+' (%)</th><th scope="col">'+esc(translate('Actions'))+'</th></tr></thead><tbody>'+body+'</tbody></table></div>'}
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
function toolbarHTML(n,total){
  const ready=n>=MINC,hint=n<MINC?translate('Select 2\u20135 plans to compare'):n>MAXC?'':n+' '+translate('selected');
  return'<div class="gpp-toolbar"><label class="gpp-search"><span>'+esc(translate('Search clients'))+'</span><input type="search" data-gpp-search aria-label="'+esc(translate('Search clients'))+'" value="'+esc(cmpQuery)+'"></label><div class="gpp-tb-right"><span class="gpp-sel-hint" aria-live="polite">'+esc(hint)+'</span>'+(n?'<button type="button" class="gpp-act" data-gpp="cmpclear">'+esc(translate('Clear'))+'</button>':'')+'<button type="button" class="gpp-compare-btn" data-gpp="compare"'+(ready?'':' disabled')+'>'+esc(translate('Compare'))+(n?' ('+n+')':'')+'</button></div></div>'}
window.gppDrawerHTML=function(){
  const L=list(),polSig=currentPolSig(),rows=L.map(p=>rowData(p,polSig)),best=bestId(rows);pruneSel();
  if(!L.length)drawerOpen=true;
  const showCmp=cmpMode&&cmpSel.length>=MINC;if(!showCmp)cmpMode=false;
  const main=showCmp?compareHTML(rows):(L.length?toolbarHTML(cmpSel.length,L.length)+tableHTML(rows,best)+'<p class="gpp-none" data-gpp-none hidden>'+esc(translate('No clients match your search.'))+'</p>':'<p class="gpp-empty">'+esc(translate('Add your first client'))+'</p>');
  return'<div class="gpp-overlay" id="gpp-drawer-overlay" data-gpp-overlay'+(drawerOpen?'':' hidden')+'><section class="gpp-drawer gpp-drawer-wide" id="gpp-drawer" role="dialog" aria-modal="true" aria-labelledby="gpp-drawer-title" tabindex="-1"><header class="gpp-drawer-header"><h2 id="gpp-drawer-title">'+esc(translate('Clients'))+'</h2><button type="button" class="gpp-close vr-ib vr-ib-close" data-gpp-close title="'+esc(translate('Close'))+'" aria-label="'+esc(translate('Close'))+'"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></header><div class="gpp-client-list" data-gpp-client-list>'+main+'</div><footer class="gpp-drawer-footer"><button type="button" class="gpp-add-client" data-gpp="add"><span aria-hidden="true">+</span>'+esc(translate('Add client'))+'</button></footer></section></div>'};

function nameDialog(mode,id){const P=ensure(),cur=mode==='ren'&&P.profiles[id]?P.profiles[id].name:'';dg.className='';
  dg.innerHTML='<h2>'+(mode==='ren'?translate('Rename'):translate('Add client'))+'</h2><form id="gpp-f" novalidate data-mode="'+mode+'" data-id="'+esc(id||'')+'"><p class="fh-note">'+(mode==='ren'?translate('Change the name shown in the client list.'):translate('Opens a new plan for this client with no holdings yet.'))+'</p><label for="gpp-n">'+translate('Name')+'</label><input id="gpp-n" maxlength="30" autocomplete="off" placeholder="e.g. Deepak" value="'+esc(cur)+'"><div class="fh-err" id="gpp-e" role="alert"></div><div class="tb"><button type="button" id="gpp-x">'+translate('Cancel')+'</button><button type="submit" class="p">'+(mode==='ren'?translate('Save'):translate('Create'))+'</button></div></form>';
  dg.showModal();const i=document.getElementById('gpp-n');if(i){i.focus();i.select()}}
let gppAddReturnFocus=null;
if(dg&&typeof dg.addEventListener==='function'){
  dg.addEventListener('close',()=>{
    if(GPW.open)GPW.open=false;
    if(!gppAddReturnFocus)return;
    const id=gppAddReturnFocus;gppAddReturnFocus=null;
    const trigger=document.getElementById(id);if(trigger)trigger.focus();
  });
}
document.addEventListener('submit',e=>{
  const f=e.target&&e.target.id==='gpp-f'?e.target:null;
  if(f){
    e.preventDefault();
    const name=document.getElementById('gpp-n').value,err=f.dataset.mode==='ren'?ren(f.dataset.id,name):add(name);
    if(err){document.getElementById('gpp-e').textContent=err;return}dg.close();toast(f.dataset.mode==='ren'?'Renamed':nm(name)+' added');
    return;
  }
  const nf=e.target&&e.target.id==='gp-start-newform'?e.target:null;
  if(nf){
    e.preventDefault();
    const inp=document.getElementById('gp-start-cname'),r=gppCreateClientOnly(inp?inp.value:'');
    if(r.err){gpStart.err=r.err;const er=document.getElementById('gp-start-cerr');if(er){er.textContent=r.err;er.hidden=false}return}
    gpStart.err='';gpStart.newMode=false;gpStart.clientId=null;
    if(typeof render==='function')render();
    openGoalWizard({clientId:r.id,planId:null,planName:'Goal Plan 1',freshPlan:true,step:'profile'});
    return;
  }
  const pf=e.target&&e.target.id==='gp-start-pform'?e.target:null;
  if(pf){
    e.preventDefault();
    const cid=pf.dataset.cid,P=ensure(),pr=P&&P.profiles[cid];if(!pr)return;
    const inp=document.getElementById('gp-start-pname'),plans=gppClientPlans(pr);
    const raw=String(inp?inp.value:'').replace(/\s+/g,' ').trim().slice(0,40)||('Goal Plan '+(plans.length+1));
    if(plans.some(pl=>pl.name.toLowerCase()===raw.toLowerCase())){
      gpStart.planErr='A plan with this name already exists for this client.';
      const pe=document.getElementById('gp-start-perr');if(pe){pe.textContent=gpStart.planErr;pe.hidden=false}return;
    }
    gpStart.planErr='';P.active=cid;
    openGoalWizard({clientId:cid,planId:null,planName:raw,freshPlan:true,step:'profile'});
  }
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
function closeDrawer(returnFocus,immediate){const wasOpen=drawerOpen;drawerOpen=false;const overlay=document.getElementById('gpp-drawer-overlay');if(overlay){const reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;overlay.classList&&overlay.classList.toggle('gpp-closing',!immediate&&!reduced);if(immediate||reduced){overlay.hidden=true}else{clearTimeout(drawerCloseTimer);drawerCloseTimer=setTimeout(()=>{if(!drawerOpen){overlay.hidden=true;overlay.classList&&overlay.classList.remove('gpp-closing')}},180)}}const trigger=document.getElementById('gpp-sel');if(trigger){trigger.setAttribute('aria-expanded','false');if(returnFocus)trigger.focus()}if(wasOpen&&typeof window!=='undefined'&&window.VRMobileDrawer&&typeof window.VRMobileDrawer.onClientDrawerClose==='function'){window.VRMobileDrawer.onClientDrawerClose()}}
window.gppCloseDrawer=function(returnFocus,immediate){if(drawerOpen)closeDrawer(returnFocus,immediate)};
function openDrawer(){clearTimeout(drawerCloseTimer);drawerOpen=true;const portal=document.getElementById('gpp-drawer-portal');if(portal&&portal.__gppLazy)setPortalHTML(portal);applyFilter();const overlay=document.getElementById('gpp-drawer-overlay');if(overlay){overlay.classList&&overlay.classList.remove('gpp-closing');overlay.hidden=false}const trigger=document.getElementById('gpp-sel');if(trigger)trigger.setAttribute('aria-expanded','true');const target=document.querySelector('[data-gpp-search]')||document.querySelector('.gpp-close');if(target)target.focus()}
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
  if(t.closest&&t.closest('[data-gpp-close]')){closeDrawer(true);return}
  const card=t.closest&&t.closest('[data-gpp-card]');
  if(card&&!(t.closest('button,summary,details,input,label,.gpp-c-sel,.gpp-c-act'))){switchAndClose(card.dataset.gppCard);return}
  if(t.id==='gpp-x'){dg.close();return}
  if(GPW.open&&t.closest){
    if(t.id==='gp-wx'){GPW.open=false;if(dg&&typeof dg.close==='function')dg.close();return}
    const ws=t.closest('[data-gp-wstep]');
    if(ws){
      const nextStep=ws.dataset.gpWstep;
      if(nextStep!==GPW.step){
        if(GPW.step==='holdings'&&GPW.holdingIdx!==null){const hn=document.getElementById('gp-wh-name');if(hn&&hn.value.trim()&&!gpApplyHoldingSubform())return}
        if(GPW.dirty){const r=gpCommitDraft({step:nextStep,status:GPW.planId?undefined:'draft'});if(!r.ok){GPW.err=r.err;renderGoalWizard();return}}
        GPW.step=nextStep;GPW.holdingIdx=null;renderGoalWizard();
      }
      return;
    }
    const ed=t.closest('[data-gp-edit-step],[data-gp-fix-step]');
    if(ed){
      const st=ed.dataset.gpEditStep||ed.dataset.gpFixStep,fid=ed.dataset.gpFixId;
      GPW.step=st;GPW.holdingIdx=null;renderGoalWizard();
      if(fid){const fel=document.getElementById(fid);if(fel&&fel.focus)fel.focus()}
      return;
    }
    if(t.id==='gp-wback'||t.id==='gp-wnext'){
      if(t.id==='gp-wnext'&&GPW.step==='holdings'&&GPW.holdingIdx!==null){const hn=document.getElementById('gp-wh-name');if(hn&&hn.value.trim()&&!gpApplyHoldingSubform())return}
      const idx=GP_STEPS.indexOf(GPW.step),nextStep=GP_STEPS[Math.max(0,Math.min(GP_STEPS.length-1,idx+(t.id==='gp-wnext'?1:-1)))];
      if(GPW.step==='profile')gpNormalizeTimeline(GPW.draft);
      if(GPW.dirty){const r=gpCommitDraft({step:nextStep,status:GPW.planId?undefined:'draft'});if(!r.ok){GPW.err=r.err;renderGoalWizard();return}}
      GPW.step=nextStep;GPW.holdingIdx=null;renderGoalWizard();return;
    }
    if(t.id==='gp-wdraft'){
      if(GPW.saving)return;
      if(GPW.step==='holdings'&&GPW.holdingIdx!==null){const hn=document.getElementById('gp-wh-name');if(hn&&hn.value.trim()&&!gpApplyHoldingSubform())return}
      GPW.saving=true;
      try{
        if(GPW.step==='profile')gpNormalizeTimeline(GPW.draft);
        const r=gpCommitDraft({status:'draft',step:GPW.step});
        if(!r.ok){GPW.err=r.err;renderGoalWizard();return}
        renderGoalWizard();
        toast('Draft saved');
      }finally{GPW.saving=false}
      return;
    }
    if(t.id==='gp-wfinish'){
      if(GPW.saving)return;
      GPW.saving=true;
      const fb=document.getElementById('gp-wfinish');
      if(fb)fb.disabled=true;
      let succeeded=false;
      try{
        gpNormalizeTimeline(GPW.draft);
        const issues=gpValidateAll(GPW.draft);
        if(issues.length){GPW.step='review';renderGoalWizard();return}
        const r=gpCommitDraft({status:'completed',step:'review'});
        if(!r.ok){GPW.err=r.err;renderGoalWizard();return}
        GPW.open=false;
        if(dg&&typeof dg.close==='function')dg.close();
        UI.tab='Dashboard';
        if(typeof render==='function')render();
        if(typeof window.scrollTo==='function')window.scrollTo(0,0);
        toast(GPW.planName+' generated');
        succeeded=true;
      }finally{
        GPW.saving=false;
        if(!succeeded&&fb&&!GPW.open)fb.disabled=false;
      }
      return;
    }
    const prBtn=t.closest('[data-gp-wpreset]');
    if(prBtn){
      GPW.draft.goal=Math.round(+prBtn.dataset.gpWpreset*1e7);GPW.dirty=true;
      const gi=document.getElementById('gp-w-goal'),gl=document.getElementById('gp-w-gcr');
      if(gi)gi.value=GPW.draft.goal;if(gl)gl.textContent=money(GPW.draft.goal)+' ('+prBtn.dataset.gpWpreset+' Cr)';
      document.querySelectorAll('[data-gp-wpreset]').forEach(b=>b.setAttribute('aria-pressed',String(b===prBtn)));
      return;
    }
    if(t.id==='gp-w-madd'){
      const mn=document.getElementById('gp-w-mn'),mr=document.getElementById('gp-w-mr'),ma=document.getElementById('gp-w-ma');
      const mName=String(mn?mn.value:'').trim().slice(0,30),mRole=mr?mr.value:'Child',mAge=Math.round(gpClamp(ma?ma.value:10,0,100,10));
      if(!mName||(GPW.draft.members&&GPW.draft.members.length>=12))return;
      GPW.draft.members.push(MB(GPW.draft.members.length+1,mName,mRole,mAge,mRole==='Child'?5:1,4));
      GPW.dirty=true;renderGoalWizard();return;
    }
    const mdel=t.closest('[data-gp-wmem-del]');
    if(mdel){const mi=+mdel.dataset.gpWmemDel;if(mi>0&&GPW.draft.members[mi]){GPW.draft.members.splice(mi,1);GPW.dirty=true;renderGoalWizard()}return}
    if(t.closest('[data-gp-wh-add]')){GPW.holdingIdx=-1;GPW.holdingErr='';renderGoalWizard();return}
    const he=t.closest('[data-gp-wh-edit]');
    if(he){GPW.holdingIdx=+he.dataset.gpWhEdit;GPW.holdingErr='';renderGoalWizard();return}
    const hd=t.closest('[data-gp-wh-del]');
    if(hd){const hi=+hd.dataset.gpWhDel;if(GPW.draft.assets[hi]){GPW.draft.assets.splice(hi,1);GPW.dirty=true;renderGoalWizard()}return}
    if(t.closest('[data-gp-wh-cancel]')){GPW.holdingIdx=null;GPW.holdingErr='';renderGoalWizard();return}
    if(t.id==='gp-wh-save'){gpApplyHoldingSubform();return}
  }
  if(t.closest){
    const sc=t.closest('[data-gp-start-client]');
    if(sc){
      const cid=sc.dataset.gpStartClient,P=ensure(),pr=P&&P.profiles[cid];
      if(!pr)return;
      const plans=gppClientPlans(pr);
      gpStart.err='';gpStart.planErr='';
      if(!plans.length){
        P.active=cid;gppLoadProfileIntoState(pr);
        openGoalWizard({clientId:cid,planId:null,planName:'Goal Plan 1',freshPlan:true,step:'profile'});
      }else{
        gpStart.clientId=cid;
        if(typeof render==='function')render();
      }
      return;
    }
    const bg=t.closest('[data-gp-start-begin]');
    if(bg){
      const cid=bg.dataset.gpStartBegin,P=ensure(),pr=P&&P.profiles[cid];
      if(!pr)return;
      P.active=cid;gppLoadProfileIntoState(pr);
      openGoalWizard({clientId:cid,planId:null,planName:'Goal Plan 1',freshPlan:true,step:'profile'});
      return;
    }
    const ct=t.closest('[data-gp-start-continue]');
    if(ct){
      const pid=ct.dataset.gpStartContinue,cid=ct.dataset.gpStartCid,P=ensure(),pr=P&&P.profiles[cid];
      if(!pr)return;
      const plans=gppEnsurePlans(pr),pl=plans[pid];if(!pl)return;
      P.active=cid;pr.activePlan=pid;gppLoadProfileIntoState(pr);
      if(typeof save==='function')save();
      openGoalWizard({clientId:cid,planId:pid,planName:pl.name,freshPlan:false,step:pl.step||'profile'});
      return;
    }
    const ds=t.closest('[data-gp-start-dash]');
    if(ds){
      gppSelectPlan(ds.dataset.gpStartCid,ds.dataset.gpStartDash,true);
      if(typeof window!=='undefined'&&typeof window.scrollTo==='function')window.scrollTo(0,0);
      return;
    }
    const act=t.closest('[data-gp-start]');
    if(act){
      if(act.dataset.gpStart==='back'){gpStart.clientId=null;gpStart.planErr=''}
      else if(act.dataset.gpStart==='toggle-new'){gpStart.newMode=!gpStart.newMode;gpStart.err=''}
      if(typeof render==='function')render();
      return;
    }
  }
  const b=t.closest&&t.closest('[data-gpp]');if(!b)return;
  const [act,id]=b.dataset.gpp.split(':'),P=ensure();if(!P)return;
  if(act==='add'){
    if(Object.keys(P.profiles).length>=MAXP){toast('Maximum 12 family members');return}
    gppAddReturnFocus='gpp-sel';drawerOpen=false;closeDrawer(false,true);nameDialog('add')
  }
  else if(act==='compare'){if(cmpSel.length>=MINC&&cmpSel.length<=MAXC){cmpMode=true;redrawDrawer()}else toast(translate('Select 2\u20135 plans to compare'))}
  else if(act==='cmpback'){cmpMode=false;redrawDrawer()}
  else if(act==='cmpclear'){cmpSel=[];cmpMode=false;redrawDrawer()}
  else if(act==='det'){detOpen[id]=!detOpen[id];redrawDrawer()}
  else if(act==='ren'){gppAddReturnFocus='gpp-sel';drawerOpen=false;closeDrawer(false,true);nameDialog('ren',id)}
  else if(act==='switch'){switchAndClose(id)}
  else if(act==='dup'){const n=dup(id);if(n)toast('Duplicated as '+n)}
  else if(act==='del'){if(Object.keys(P.profiles).length<2){toast('Keep at least one person');return}
    confirmBox('Delete \u201c'+displayName(P.profiles[id].name)+'\u201d and their saved holdings? This cannot be undone.',()=>{const x=del(id);if(x)toast('Deleted '+displayName(x.snap.name),()=>restore(x))})}});
function redrawDrawer(){const portal=document.getElementById('gpp-drawer-portal');if(!portal)return;const list0=portal.querySelector('[data-gpp-client-list]'),top=list0?list0.scrollTop:0;const html=window.gppDrawerHTML();portal.__gppHtml=html;portal.innerHTML=html;const l=portal.querySelector('[data-gpp-client-list]');if(l)l.scrollTop=top;applyFilter()}
function applyFilter(){const q=cmpQuery.trim().toLowerCase();let shown=0;document.querySelectorAll('[data-gpp-card]').forEach(row=>{const hit=row.dataset.gppCardName.includes(q);row.hidden=!hit;if(hit)shown++;const d=document.querySelector('[data-gpp-card-detail="'+row.dataset.gppCard+'"]');if(d)d.hidden=!hit});const n=document.querySelector('[data-gpp-none]');if(n)n.hidden=shown>0||!q}
document.addEventListener('change',e=>{
  const t=e.target;if(!t)return;
  if(t.id==='gp-plan-sel'){const P=ensure();if(P)gppSelectPlan(P.active,t.value,false);return}
  if(GPW.open&&t.id==='gp-wh-kind'){
    const isY=t.value==='yearly',mb=document.getElementById('gp-wh-mb'),yb=document.getElementById('gp-wh-yb');
    if(mb)mb.hidden=isY;if(yb)yb.hidden=!isY;
    return;
  }
  const c=t.matches&&t.matches('[data-gpp-sel]')?t:null;if(!c)return;const id=c.dataset.gppSel,at=cmpSel.indexOf(id);
  if(c.checked){if(at<0){if(cmpSel.length>=MAXC){c.checked=false;toast(translate('You can compare up to 5 plans'));return}cmpSel.push(id)}}else if(at>-1)cmpSel.splice(at,1);
  redrawDrawer();const again=document.querySelector('[data-gpp-sel="'+id+'"]');if(again)again.focus()});
document.addEventListener('input',e=>{
  const t=e.target;if(!t)return;
  if(t.matches&&t.matches('[data-gpp-search]')){cmpQuery=t.value;applyFilter();return}
  if(t.matches&&t.matches('[data-gp-start-q]')){
    gpStart.q=t.value;
    const ql=gpStart.q.trim().toLowerCase(),scope=(t.closest&&t.closest('.rp-start-page'))||document;
    let shown=0;
    if(scope&&scope.querySelectorAll){
      scope.querySelectorAll('.rp-start-client').forEach(card=>{
        const nm=String(card.getAttribute('data-gp-start-name')||''),hit=!ql||nm.includes(ql);
        if(card.hidden!==!hit)card.hidden=!hit;
        if(hit)shown++;
      });
      const none=scope.querySelector('[data-gp-start-none]');
      if(none)none.hidden=shown>0;
    }
    return;
  }
  if(!GPW.open||!GPW.draft)return;
  const d=GPW.draft,id=t.id;
  if(id==='gp-w-age'&&d.members&&d.members[0]){d.members[0].age=+t.value;GPW.dirty=true}
  else if(id==='gp-w-ret'){d.ret=d.retP=+t.value;GPW.dirty=true}
  else if(id==='gp-w-start'){d.start=+t.value;GPW.dirty=true}
  else if(id==='gp-w-end'){d.end=+t.value;GPW.dirty=true}
  else if(id==='gp-w-goal'){d.goal=+t.value;GPW.dirty=true;const gl=document.getElementById('gp-w-gcr');if(gl)gl.textContent=money(d.goal||0)+' ('+(+(Number(d.goal||0)/1e7).toFixed(4))+' Cr)'}
  else if(id==='gp-w-gb'){d.grat=d.grat||{basic:0,svc:0,rem:0,cap:2000000};d.grat.basic=Math.max(0,+t.value||0);GPW.dirty=true}
  else if(id==='gp-w-gs'){d.grat=d.grat||{basic:0,svc:0,rem:0,cap:2000000};d.grat.svc=gpClamp(t.value,0,60,0);GPW.dirty=true}
  else if(id==='gp-w-gm'){d.grat=d.grat||{basic:0,svc:0,rem:0,cap:2000000};d.grat.rem=gpClamp(t.value,0,60,0);GPW.dirty=true}
  else if(id==='gp-w-gc'){d.grat=d.grat||{basic:0,svc:0,rem:0,cap:2000000};d.grat.cap=Math.max(0,+t.value||0);GPW.dirty=true}
});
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

/* ---- Guided Start Your Goal Plan flow (UI.tab === 'GoalStart') + Multi-plan Goal Planning Wizard ---- */
window.gppStartPrepare=function(){gpStart.clientId=null;gpStart.newMode=false;gpStart.err='';gpStart.planErr='';gpStart.q=''};
function gppFmtDate(ts){if(!ts)return'';try{return new Date(ts).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}catch(e){return''}}
function gppCreateClientOnly(name){
  const P=ensure(),n=nm(name);
  if(!P)return{err:'Could not add the client.'};
  if(!n)return{err:'Enter a client name.'};
  const real=gppRealClients();
  const autoKey=Object.keys(P.profiles).find(k=>!gppIsRealProfile(P.profiles[k]));
  if(!autoKey&&real.length>=MAXP)return{err:'You can keep up to '+MAXP+' clients.'};
  if(real.some(c=>c.name.toLowerCase()===n.toLowerCase()))return{err:'A client with this name already exists.'};
  if(autoKey)delete P.profiles[autoKey];
  const id=uid(n,P);
  P.profiles[id]={name:n,d:fresh(n),plans:{},activePlan:null,created:Date.now()};
  P.active=id;
  gppLoadProfileIntoState(P.profiles[id]);
  if(typeof save==='function'&&save()===false){
    return{err:'Could not save the client. Please check permissions or connection and try again.'};
  }
  return{id:id,err:''};
}
function gppSelectPlan(cid,pid,goDash){
  const P=ensure(),pr=P&&P.profiles[cid];
  if(!pr)return false;
  const plans=gppEnsurePlans(pr),pl=plans[pid];
  if(!pl)return false;
  window.gppSync();
  P.active=cid;pr.activePlan=pid;gppLoadProfileIntoState(pr);
  UI.q='';UI.cat='All';UI.sel=null;UI.rq='';UI.rsel=undefined;UI.rcl=undefined;
  if(goDash)UI.tab='Dashboard';
  if(typeof save==='function'&&save()===false)return false;
  if(typeof render==='function')render();
  return true;
}
function gpStartPlanCardHTML(clientId,pl){
  const holdings=pl.d&&Array.isArray(pl.d.assets)?pl.d.assets.length:0;
  const isDraft=pl.status==='draft'||holdings===0;
  const stepText=GP_STEP_LABELS[pl.step]||'Profile & Timeline';
  const meta=[];
  if(pl.d&&pl.d.goal)meta.push('Goal '+esc(money(pl.d.goal)));
  if(pl.d&&Number.isFinite(+pl.d.ret))meta.push('Retire at '+esc(String(pl.d.ret)));
  meta.push(holdings+' '+translate(holdings===1?'holding':'holdings'));
  const dtStr=gppFmtDate(pl.updated||pl.created);
  if(dtStr)meta.push('Updated '+esc(dtStr));
  return'<article class="rp-start-pcard'+(pl.active?' is-active':'')+'">'
    +'<div class="rp-start-phd"><div><b>'+esc(pl.name)+'</b>'
    +'<span class="rp-start-badge '+(isDraft?'is-draft':'is-done')+'">'+(isDraft?'Draft \u00b7 '+esc(stepText):'Completed')+'</span></div>'
    +'<p class="rp-start-pmeta">'+meta.join(' \u00b7 ')+'</p></div>'
    +'<div class="rp-start-pact">'
    +'<button type="button" class="p" data-gp-start-continue="'+esc(pl.id)+'" data-gp-start-cid="'+esc(clientId)+'">Continue Existing Plan</button>'
    +(holdings>0?'<button type="button" data-gp-start-dash="'+esc(pl.id)+'" data-gp-start-cid="'+esc(clientId)+'">View Dashboard</button>':'')
    +'</div></article>';
}
window.gpStartPage=function(){
  const P=ensure(),real=gppRealClients();
  if(gpStart.clientId&&(!P||!P.profiles[gpStart.clientId]))gpStart.clientId=null;

  if(gpStart.clientId){
    const pr=P.profiles[gpStart.clientId],dn=displayName(pr.name),plans=gppClientPlans(pr);
    const ini=dn.split(/\s+/).filter(Boolean).slice(0,2).map(w=>Array.from(w)[0].toUpperCase()).join('');
    if(!plans.length){
      return'<div class="fh-page rp-start-page"><section class="card rp-start-card">'
        +'<div class="rp-start-head"><button type="button" class="rp-start-back" data-gp-start="back">\u2190 Back to clients</button>'
        +'<div class="rp-start-who"><span class="fhp-av sm" aria-hidden="true">'+esc(ini)+'</span><div><span class="fhp-eb">Selected client</span><h2>'+esc(dn)+'</h2></div></div></div>'
        +'<p class="rp-start-lede">No goal plan exists for '+esc(dn)+' yet. Start the guided goal planning wizard to set their timeline, target corpus, and holdings.</p>'
        +'<div class="rp-start-actions"><button type="button" class="p" data-gp-start-begin="'+esc(gpStart.clientId)+'">Start Goal Planning Wizard</button></div></section></div>';
    }
    const nextNum=plans.length+1;
    return'<div class="fh-page rp-start-page">'
      +'<div class="rp-start-topcard"><button type="button" class="rp-start-back" data-gp-start="back">\u2190 Choose another client</button>'
      +'<div class="rp-start-who"><span class="fhp-av sm" aria-hidden="true">'+esc(ini)+'</span><div><span class="fhp-eb">Client selected \u00b7 '+plans.length+' existing plan'+(plans.length===1?'':'s')+'</span><h2>'+esc(dn)+'</h2></div></div></div>'
      +'<div class="rp-start-split">'
      +'<section class="card rp-start-card" aria-labelledby="gp-st-cont"><p class="dz-ey">Option 1</p><h3 id="gp-st-cont">Continue Existing Plan</h3>'
      +'<p class="rp-start-lede">Resume a saved or in-progress goal plan with its saved timeline, goal, and holdings loaded.</p>'
      +'<div class="rp-start-plist">'+plans.map(pl=>gpStartPlanCardHTML(gpStart.clientId,pl)).join('')+'</div></section>'
      +'<section class="card rp-start-card" aria-labelledby="gp-st-newp"><p class="dz-ey">Option 2</p><h3 id="gp-st-newp">Create Another Plan</h3>'
      +'<p class="rp-start-lede">Start a separate goal plan for '+esc(dn)+' without modifying or overwriting existing plans.</p>'
      +'<form id="gp-start-pform" data-cid="'+esc(gpStart.clientId)+'" novalidate>'
      +'<label for="gp-start-pname">Plan Name</label>'
      +'<input id="gp-start-pname" maxlength="40" autocomplete="off" placeholder="e.g. Goal Plan '+nextNum+'" value="Goal Plan '+nextNum+'">'
      +'<div class="fh-err" id="gp-start-perr" role="alert"'+(gpStart.planErr?'':' hidden')+'>'+esc(gpStart.planErr)+'</div>'
      +'<button type="submit" class="p" id="gp-start-create-plan">Create Another Plan</button></form></section>'
      +'</div></div>';
  }

  if(!real.length){
    return'<div class="fh-page rp-start-page"><section class="card rp-start-card rp-start-empty" aria-labelledby="gp-st-h">'
      +'<p class="dz-ey">Start Your Goal Plan \u00b7 Step 1</p>'
      +'<h2 id="gp-st-h">Create your first client</h2>'
      +'<p class="rp-start-lede">No clients exist yet. Create a client profile to set their goal timeline, target corpus, and holdings.</p>'
      +'<form id="gp-start-newform" novalidate>'
      +'<label for="gp-start-cname">Client Name</label>'
      +'<input id="gp-start-cname" maxlength="30" autocomplete="off" placeholder="e.g. Ananya Rao">'
      +'<div class="fh-err" id="gp-start-cerr" role="alert"'+(gpStart.err?'':' hidden')+'>'+esc(gpStart.err)+'</div>'
      +'<button type="submit" class="p" id="gp-start-create-btn">Create Client &amp; Start Plan</button></form></section></div>';
  }

  const ql=gpStart.q.trim().toLowerCase();
  let shown=0;
  const cards=real.map(c=>{
    const dn=displayName(c.name),plans=gppClientPlans(c),act=plans.find(p=>p.active)||plans[0]||null;
    const ini=dn.split(/\s+/).filter(Boolean).slice(0,2).map(w=>Array.from(w)[0].toUpperCase()).join('');
    const hit=!ql||dn.toLowerCase().includes(ql)||c.name.toLowerCase().includes(ql);
    if(hit)shown++;
    const hCount=act&&act.d&&Array.isArray(act.d.assets)?act.d.assets.length:0;
    const sub=!plans.length?'No goal plan yet':(plans.length+' plan'+(plans.length===1?'':'s')+(act&&act.d&&act.d.goal?' \u00b7 Target '+money(act.d.goal):'')+' \u00b7 '+hCount+' '+(hCount===1?'holding':'holdings'));
    return'<article class="rp-start-client'+(c.active?' is-active':'')+'" data-gp-start-name="'+esc((dn+' '+c.name).toLowerCase())+'"'+(hit?'':' hidden')+'>'
      +'<div class="rp-start-cwho"><span class="fhp-av sm" aria-hidden="true">'+esc(ini)+'</span><div><b>'+esc(dn)+(c.active?' <span class="rp-start-cur">Active</span>':'')+'</b><small>'+esc(sub)+'</small></div></div>'
      +'<button type="button" class="p" data-gp-start-client="'+esc(c.id)+'">Select Client</button></article>';
  }).join('');

  return'<div class="fh-page rp-start-page"><section class="card rp-start-card" aria-labelledby="gp-st-list">'
    +'<div class="rp-start-hdr"><div><p class="dz-ey">Start Your Goal Plan</p><h2 id="gp-st-list">Select a Client</h2>'
    +'<p class="rp-start-lede">Choose an existing client to continue a goal plan or create a new one.</p></div>'
    +'<button type="button" data-gp-start="toggle-new" aria-expanded="'+gpStart.newMode+'">'+(gpStart.newMode?'Cancel':'+ Add New Client')+'</button></div>'
    +(gpStart.newMode?'<form id="gp-start-newform" class="rp-start-inline" novalidate><label for="gp-start-cname">New Client Name</label><div class="rp-start-row"><input id="gp-start-cname" maxlength="30" autocomplete="off" placeholder="e.g. Ananya Rao"><button type="submit" class="p" id="gp-start-create-btn">Create &amp; Start</button></div><div class="fh-err" id="gp-start-cerr" role="alert"'+(gpStart.err?'':' hidden')+'>'+esc(gpStart.err)+'</div></form>':'')
    +(real.length>4?'<div class="rp-start-search"><input type="search" id="gp-start-q" data-gp-start-q placeholder="Search clients\u2026" aria-label="Search clients" value="'+esc(gpStart.q)+'"></div>':'')
    +'<div class="rp-start-grid">'+cards+'</div>'
    +'<p class="rp-start-lede" data-gp-start-none'+(shown?' hidden':'')+'>No clients match your search.</p>'
    +'</section></div>';
};

/* ---- Goal Planning Wizard (4 steps: Profile & Timeline, Goal Target, Holdings, Review) ---- */
const gpCats=()=>typeof CATS!=='undefined'&&Array.isArray(CATS)&&CATS.length?CATS:['Equity','Fixed income','Retirement','Gold / Metal','Cash','Other'];
const gpRoles=()=>typeof ROLES!=='undefined'&&Array.isArray(ROLES)&&ROLES.length?ROLES:['Self','Spouse','Child','Parent','Other'];
const gpTodayStr=()=>{const t=new Date();return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')};
function gpClamp(v,lo,hi,dv){const n=+v;return isFinite(n)?Math.min(hi,Math.max(lo,n)):dv}
function gpNormalizeTimeline(d){
  const a0=Math.round(gpClamp(d.members&&d.members[0]?d.members[0].age:40,0,100,40));
  if(d.members&&d.members[0])d.members[0].age=a0;
  d.start=Math.round(gpClamp(d.start,1990,2100,2026));
  const mxEnd=d.start+Math.min(60,Math.max(1,100-a0));
  d.end=Math.round(gpClamp(d.end,d.start+1,mxEnd,Math.min(d.start+23,mxEnd)));
  const maxRet=a0+(d.end-d.start);
  d.ret=Math.round(gpClamp(d.ret,Math.min(maxRet,a0+1),maxRet,Math.min(maxRet,57)));
  d.retP=d.ret;
}
function gpValidateAll(d){
  const issues=[];
  if(!d||!d.members||!d.members.length){issues.push({step:'profile',focusId:'gp-w-age',msg:'Client member details are required.'});return issues}
  const a0=+d.members[0].age;
  if(!(a0>=0&&a0<=100))issues.push({step:'profile',focusId:'gp-w-age',msg:'Client age must be between 0 and 100.'});
  const st=+d.start,en=+d.end,rt=+d.ret;
  if(!(st>=1990&&st<=2100))issues.push({step:'profile',focusId:'gp-w-start',msg:'Start year must be between 1990 and 2100.'});
  const mxEnd=st+Math.min(60,Math.max(1,100-(isFinite(a0)?a0:40)));
  if(!(en>st&&en<=mxEnd))issues.push({step:'profile',focusId:'gp-w-end',msg:'End year must be after start year and within '+mxEnd+'.'});
  if(!(rt>a0&&rt<=a0+(en-st)))issues.push({step:'profile',focusId:'gp-w-ret',msg:'Retirement age must be greater than current age ('+a0+') and within the forecast horizon.'});
  const gl=+d.goal;
  if(!(gl>=1&&gl<=1e12))issues.push({step:'goal',focusId:'gp-w-goal',msg:'Desired target corpus must be between ₹1 and ₹1,00,000 Cr.'});
  if(!Array.isArray(d.assets)||!d.assets.length)issues.push({step:'holdings',focusId:'gp-wh-add-btn',msg:'Add at least one holding to generate the goal plan.'});
  return issues;
}
function gpUidPlan(plans,name){
  const b=slug(name||'plan');let id=b,i=2;
  while(id in Object.prototype||Object.prototype.hasOwnProperty.call(plans,id))id=b.slice(0,20)+'-'+i++;
  return id;
}
function gpCommitDraft(opts){
  const P=ensure(),pr=P&&P.profiles[GPW.clientId];
  if(!P||!pr||!GPW.draft)return{ok:false,err:'Client profile not found.'};
  const snapGpp=JSON.stringify(S.gpp),snapTop=JSON.stringify(snap(S));
  try{
    const plans=gppEnsurePlans(pr);
    let pid=GPW.planId;
    if(!pid){
      if(Object.keys(plans).length>=GP_MAX_PLANS)return{ok:false,err:'Maximum '+GP_MAX_PLANS+' plans per client reached.'};
      pid=gpUidPlan(plans,GPW.planName);
    }
    const cleanD=JSON.parse(JSON.stringify(GPW.draft));
    gpNormalizeTimeline(cleanD);
    if(typeof yrsOf==='function')cleanD.assets.forEach(x=>{if(x.type!=='gratuity')x.yrs=yrsOf(x,cleanD)});
    const prev=plans[pid];
    plans[pid]={
      name:GPW.planName||('Goal Plan '+(Object.keys(plans).length+1)),
      d:cleanD,
      step:(opts&&opts.step)||GPW.step||'profile',
      status:(opts&&opts.status)||(prev&&prev.status==='completed'?'completed':'draft'),
      created:prev&&prev.created?prev.created:Date.now(),
      updated:Date.now()
    };
    delete pr.auto;
    P.active=GPW.clientId;
    pr.activePlan=pid;
    pr.d=JSON.parse(JSON.stringify(cleanD));
    Object.assign(S,JSON.parse(JSON.stringify(cleanD)));
    METRICS_CACHE.clear();
    if(typeof save==='function'&&save()===false){
      S.gpp=JSON.parse(snapGpp);
      Object.assign(S,JSON.parse(snapTop));
      return{ok:false,err:'Could not save plan. Please check permissions or connection and try again.'};
    }
    GPW.planId=pid;
    GPW.dirty=false;
    GPW.err='';
    return{ok:true,pid:pid};
  }catch(err){
    try{S.gpp=JSON.parse(snapGpp);Object.assign(S,JSON.parse(snapTop))}catch(e){}
    return{ok:false,err:(err&&err.message)||'Could not save plan.'};
  }
}
function gpRenderWizardStepBody(){
  const d=GPW.draft,a0=d.members&&d.members[0]?+d.members[0].age:40;
  if(GPW.step==='profile'){
    const yrs=Math.max(1,d.end-d.start+1),maxAge=a0+yrs-1;
    const memRows=(d.members||[]).map((m,idx)=>'<div class="gp-wmem-row"><span><b>'+esc(m.name)+'</b> <small>('+esc(m.role)+', age '+esc(String(m.age))+')</small></span>'+(idx>0?'<button type="button" class="tbs d" data-gp-wmem-del="'+idx+'">Remove</button>':'<span class="mu">Primary</span>')+'</div>').join('');
    return'<section class="hs"><h3>Client &amp; Retirement Timeline</h3>'
      +'<div class="hg">'
      +'<div class="hf1"><label for="gp-w-age">Current Age</label><input id="gp-w-age" type="number" min="0" max="100" value="'+esc(String(a0))+'"></div>'
      +'<div class="hf1"><label for="gp-w-ret">Planned Retirement Age</label><input id="gp-w-ret" type="number" min="'+(a0+1)+'" max="'+maxAge+'" value="'+esc(String(d.ret))+'"></div>'
      +'<div class="hf1"><label for="gp-w-start">Start Year</label><input id="gp-w-start" type="number" min="1990" max="2100" value="'+esc(String(d.start))+'"></div>'
      +'<div class="hf1"><label for="gp-w-end">Plan End Year</label><input id="gp-w-end" type="number" min="'+(d.start+1)+'" max="'+(d.start+Math.min(60,Math.max(1,100-a0)))+'" value="'+esc(String(d.end))+'"></div>'
      +'</div>'
      +'<p class="mu hn" id="gp-w-tlhint">Forecast covers '+yrs+' years ('+d.start+'\u2013'+d.end+'), age '+a0+' to '+maxAge+'.</p>'
      +'</section>'
      +'<section class="hs"><h3>Family Members (Optional)</h3>'
      +'<div class="gp-wmem-list">'+memRows+'</div>'
      +'<div class="gp-wmem-add"><input id="gp-w-mn" maxlength="30" placeholder="Member name"><select id="gp-w-mr" aria-label="Role">'+gpRoles().filter(r=>r!=='Self').map(r=>'<option value="'+esc(r)+'">'+esc(r)+'</option>').join('')+'</select><input id="gp-w-ma" type="number" min="0" max="100" placeholder="Age" aria-label="Member age"><button type="button" class="tbs" id="gp-w-madd">+ Add</button></div>'
      +'</section>';
  }
  if(GPW.step==='goal'){
    const gcr=+(Number(d.goal||0)/1e7).toFixed(4),presets=[2.5,3,4,5,7.5,10],g=d.grat||{basic:0,svc:0,rem:0,cap:2000000};
    return'<section class="hs"><h3>Desired Target Corpus</h3>'
      +'<div class="hf1"><label for="gp-w-goal">Target Goal Amount (\u20b9)</label><input id="gp-w-goal" type="number" min="1" max="1000000000000" step="100000" inputmode="decimal" value="'+esc(String(d.goal||50000000))+'"><small class="hh" id="gp-w-gcr">'+esc(money(d.goal||0))+' ('+esc(String(gcr))+' Cr)</small></div>'
      +'<div class="dz-pr gp-w-presets">'+presets.map(v=>'<button type="button" data-gp-wpreset="'+v+'" aria-pressed="'+(Math.abs(gcr-v)<0.0005)+'">\u20b9 '+v+' Cr</button>').join('')+'</div>'
      +'</section>'
      +'<details class="hs gp-w-grat"><summary>Gratuity Assumptions (Optional)</summary><div class="hg">'
      +'<div class="hf1"><label for="gp-w-gb">Basic Monthly Pay (\u20b9)</label><input id="gp-w-gb" type="number" min="0" value="'+esc(String(g.basic||0))+'"></div>'
      +'<div class="hf1"><label for="gp-w-gs">Completed Years of Service</label><input id="gp-w-gs" type="number" min="0" max="60" value="'+esc(String(g.svc||0))+'"></div>'
      +'<div class="hf1"><label for="gp-w-gm">Remaining Working Years</label><input id="gp-w-gm" type="number" min="0" max="60" value="'+esc(String(g.rem||0))+'"></div>'
      +'<div class="hf1"><label for="gp-w-gc">Tax-Free Gratuity Cap (\u20b9)</label><input id="gp-w-gc" type="number" min="0" value="'+esc(String(g.cap||2000000))+'"></div>'
      +'</div></details>';
  }
  if(GPW.step==='holdings'){
    if(GPW.holdingIdx!==null){
      const isNew=GPW.holdingIdx<0,ex=!isNew&&d.assets[GPW.holdingIdx]?d.assets[GPW.holdingIdx]:null;
      const rY=d.start+Math.max(0,d.ret-(d.members[0]?d.members[0].age:40));
      const hv=ex||{name:'',cat:gpCats()[0],value:0,add:0,madd:0,ret:0.10,edate:d.start+'-04-01',kind:'monthly',mfrom:'',mto:rY+'-03',yfrom:'',yto:String(rY-1)+'-12',amon:4,cmp:'annual',mat:0};
      const isY=hv.kind==='yearly';
      return'<section class="hs"><h3>'+(isNew?'Add Holding':'Edit Holding')+'</h3>'
        +'<div class="hg">'
        +'<div class="hf1"><label for="gp-wh-name">Holding Name</label><input id="gp-wh-name" maxlength="40" placeholder="e.g. Core Equity Mutual Fund" value="'+esc(hv.name||'')+'"></div>'
        +'<div class="hf1"><label for="gp-wh-cat">Category</label><select id="gp-wh-cat">'+gpCats().map(c=>'<option value="'+esc(c)+'"'+(c===hv.cat?' selected':'')+'>'+esc(c)+'</option>').join('')+'</select></div>'
        +'<div class="hf1"><label for="gp-wh-val">Current Value (\u20b9)</label><input id="gp-wh-val" type="number" min="0" step="any" value="'+esc(String(hv.value||0))+'"></div>'
        +'<div class="hf1"><label for="gp-wh-edate">Balance As Of</label><input id="gp-wh-edate" type="date" value="'+esc(hv.edate||(d.start+'-04-01'))+'"></div>'
        +'<div class="hf1"><label for="gp-wh-ret">Expected Return (% p.a.)</label><input id="gp-wh-ret" type="number" min="0" max="50" step="any" value="'+esc(String(+((hv.ret||0.08)*100).toFixed(2)))+'"></div>'
        +'<div class="hf1"><label for="gp-wh-cmp">Interest Calculation</label><select id="gp-wh-cmp">'
          +'<option value="annual"'+(hv.cmp==='annual'?' selected':'')+'>Annual compounding</option>'
          +'<option value="monthly"'+(hv.cmp==='monthly'?' selected':'')+'>Monthly compounding</option>'
          +'<option value="ppf"'+(hv.cmp==='ppf'?' selected':'')+'>PPF style (1 Apr)</option>'
          +'<option value="oa"'+(hv.cmp==='oa'?' selected':'')+'>Opening + additions</option></select></div>'
        +'<div class="hf1"><label for="gp-wh-kind">Contribution Type</label><select id="gp-wh-kind"><option value="monthly"'+(!isY?' selected':'')+'>Monthly</option><option value="yearly"'+(isY?' selected':'')+'>Yearly</option></select></div>'
        +'<div class="hf1"><label for="gp-wh-mat">Maturity Year (optional)</label><input id="gp-wh-mat" type="number" min="1990" max="2200" placeholder="Leave empty if none" value="'+esc(hv.mat?String(hv.mat):'')+'"></div>'
        +'</div>'
        +'<div class="hg gp-wh-mb" id="gp-wh-mb"'+(isY?' hidden':'')+'>'
        +'<div class="hf1"><label for="gp-wh-madd">Monthly Addition (\u20b9)</label><input id="gp-wh-madd" type="number" min="0" step="any" value="'+esc(String(hv.madd||0))+'"></div>'
        +'<div class="hf1"><label for="gp-wh-mfrom">Monthly From (optional)</label><input id="gp-wh-mfrom" type="month" value="'+esc(hv.mfrom||'')+'"></div>'
        +'<div class="hf1"><label for="gp-wh-mto">Monthly Until</label><input id="gp-wh-mto" type="month" value="'+esc(hv.mto||(rY+'-03'))+'"></div>'
        +'</div>'
        +'<div class="hg gp-wh-yb" id="gp-wh-yb"'+(!isY?' hidden':'')+'>'
        +'<div class="hf1"><label for="gp-wh-add">Yearly Addition (\u20b9)</label><input id="gp-wh-add" type="number" min="0" step="any" value="'+esc(String(hv.add||0))+'"></div>'
        +'<div class="hf1"><label for="gp-wh-yfrom">Yearly From (year)</label><input id="gp-wh-yfrom" type="number" min="1990" max="2200" value="'+esc((hv.yfrom||'').slice(0,4))+'"></div>'
        +'<div class="hf1"><label for="gp-wh-yto">Yearly Until (year)</label><input id="gp-wh-yto" type="number" min="1990" max="2200" value="'+esc((hv.yto||'').slice(0,4)||String(rY-1))+'"></div>'
        +'<div class="hf1"><label for="gp-wh-amon">Paid In Month (1\u201312)</label><input id="gp-wh-amon" type="number" min="1" max="12" value="'+esc(String(hv.amon||4))+'"></div>'
        +'</div>'
        +'<div class="fh-err" id="gp-wh-err" role="alert"'+(GPW.holdingErr?'':' hidden')+'>'+esc(GPW.holdingErr)+'</div>'
        +'<div class="gp-wh-acts"><button type="button" data-gp-wh-cancel="1">Cancel</button><button type="button" class="p" id="gp-wh-save">Save Holding</button></div>'
        +'</section>';
    }
    const items=(d.assets||[]).map((x,idx)=>{
      const contrib=x.type==='gratuity'?'Automatic':(x.madd>0?money(x.madd)+'/mo':(x.add>0?money(x.add)+'/yr':'No additions'));
      return'<div class="gp-wh-item"><div><b>'+esc(x.name)+'</b> <small>'+esc(x.cat)+' \u00b7 '+esc(money(x.value))+' \u00b7 '+esc(contrib)+' \u00b7 '+esc((+(x.ret*100).toFixed(1))+'%')+'</small></div>'
        +(x.type==='gratuity'?'':'<div class="gp-wh-btns"><button type="button" class="tbs" data-gp-wh-edit="'+idx+'">Edit</button><button type="button" class="tbs d" data-gp-wh-del="'+idx+'">Delete</button></div>')+'</div>';
    }).join('');
    return'<section class="hs"><div class="gp-wh-hdr"><div><h3>Holdings ('+d.assets.length+')</h3><p class="mu hn">Add investments for this plan or edit existing ones.</p></div>'
      +'<button type="button" class="p" id="gp-wh-add-btn" data-gp-wh-add="1">+ Add Holding</button></div>'
      +(d.assets.length?'<div class="gp-wh-list">'+items+'</div>':'<p class="mu gp-wh-empty">No holdings added yet. Click <b>+ Add Holding</b> above to add your first investment.</p>')
      +'</section>';
  }
  const issues=gpValidateAll(d);
  let kpiHtml='';
  if(!issues.length&&typeof calc==='function'){
    try{
      const simD=calc(JSON.parse(JSON.stringify(d)));
      const todayV=simD&&simD.rows&&simD.rows[0]?simD.rows[0].tot:0;
      const retRow=simD&&simD.rows&&simD.rows[simD.ri]?simD.rows[simD.ri]:null;
      const retV=retRow?retRow.tot:0,pct=d.goal>0?Math.round(retV/d.goal*100):0,ok=retV>=d.goal;
      kpiHtml='<div class="fh-rev-kpis">'
        +'<div class="fh-rev-kpi"><span>Worth Today</span><b>'+esc(money(todayV))+'</b></div>'
        +'<div class="fh-rev-kpi"><span>Projected (Age '+esc(String(d.ret))+')</span><b>'+esc(money(retV))+'</b></div>'
        +'<div class="fh-rev-kpi"><span>Target Goal</span><b>'+esc(money(d.goal))+'</b></div>'
        +'<div class="fh-rev-kpi"><span>Readiness</span><b class="'+(ok?'is-ok':'is-bad')+'">'+(ok?'On Track':'Behind Goal')+' ('+pct+'%)</b></div>'
        +'</div>';
    }catch(e){}
  }
  const alertHtml=issues.length?'<div class="fh-rev-alert" role="alert"><b>Please complete the following before generating:</b><ul>'
    +issues.map(it=>'<li><span>'+esc(it.msg)+'</span> <button type="button" class="fh-fix-btn" data-gp-fix-step="'+esc(it.step)+'" data-gp-fix-id="'+esc(it.focusId)+'">Fix</button></li>').join('')+'</ul></div>':'';
  const totalCur=(d.assets||[]).reduce((t,x)=>t+(+x.value||0),0);
  return alertHtml+kpiHtml
    +'<div class="fh-rev-grid">'
    +'<section class="fh-rev-sec"><div class="fh-rev-sh"><h3>1. Profile &amp; Timeline</h3><button type="button" class="fh-edit-link" data-gp-edit-step="profile">Edit</button></div>'
    +'<dl class="fh-rev-dl"><div><dt>Client Age</dt><dd>'+esc(String(a0))+' yrs</dd></div><div><dt>Retirement Age</dt><dd>'+esc(String(d.ret))+' yrs</dd></div><div><dt>Forecast Window</dt><dd>'+esc(d.start+' \u2013 '+d.end)+'</dd></div><div><dt>Family Members</dt><dd>'+esc(String((d.members||[]).length))+'</dd></div></dl></section>'
    +'<section class="fh-rev-sec"><div class="fh-rev-sh"><h3>2. Goal Target</h3><button type="button" class="fh-edit-link" data-gp-edit-step="goal">Edit</button></div>'
    +'<dl class="fh-rev-dl"><div><dt>Target Corpus</dt><dd>'+esc(money(d.goal))+'</dd></div><div><dt>Gratuity Basic Pay</dt><dd>'+esc(d.grat&&d.grat.basic?money(d.grat.basic):'None')+'</dd></div></dl></section>'
    +'<section class="fh-rev-sec"><div class="fh-rev-sh"><h3>3. Holdings</h3><button type="button" class="fh-edit-link" data-gp-edit-step="holdings">Edit</button></div>'
    +'<dl class="fh-rev-dl"><div><dt>Count</dt><dd>'+esc(String(d.assets.length))+'</dd></div><div><dt>Current Total Value</dt><dd>'+esc(money(totalCur))+'</dd></div></dl></section>'
    +'</div>';
}
function renderGoalWizard(){
  if(!GPW.open||!dg)return;
  const idx=GP_STEPS.indexOf(GPW.step),isLast=idx===GP_STEPS.length-1,isFirst=idx===0;
  const P=ensure(),pr=P&&P.profiles[GPW.clientId],cname=pr?displayName(pr.name):'Client';
  const tabs=GP_STEPS.map((st,i)=>'<button type="button" role="tab" id="gp-wt-'+st+'" data-gp-wstep="'+st+'" aria-selected="'+(st===GPW.step)+'">'+(i+1)+'. '+esc(GP_STEP_LABELS[st])+'</button>').join('');
  dg.className='hf fh gp-wiz';
  dg.innerHTML='<form id="gp-wform" novalidate>'
    +'<div class="gp-w-hd"><div><h2>'+esc(GPW.planName)+'</h2><p class="fh-note">Client: <b>'+esc(cname)+'</b></p></div>'
    +'<button type="button" id="gp-wx" class="vr-ib vr-ib-close" aria-label="Close">\u00d7</button></div>'
    +'<div class="fh-tabs" role="tablist" aria-label="Goal planning steps">'+tabs+'</div>'
    +'<div class="gp-w-body">'+gpRenderWizardStepBody()+'</div>'
    +'<div class="fh-err fh-save-err" id="gp-wz-err" role="alert"'+(GPW.err?'':' hidden')+'>'+esc(GPW.err)+'</div>'
    +'<div class="tb gp-w-tb">'
      +(isFirst?'':'<button type="button" id="gp-wback">Back</button>')
      +'<button type="button" class="fh-draft-btn" id="gp-wdraft">Save Draft</button>'
      +(isLast?'<button type="button" class="p" id="gp-wfinish">Generate Goal Plan</button>':'<button type="button" class="p" id="gp-wnext">Next</button>')
    +'</div></form>';
  if(!dg.open&&typeof dg.showModal==='function')dg.showModal();
}
function openGoalWizard(opts){
  const P=ensure(),cid=(opts&&opts.clientId)||(P&&P.active),pr=P&&P.profiles[cid];
  if(!pr)return;
  GPW.open=true;
  GPW.clientId=cid;
  GPW.planId=(opts&&opts.planId)||null;
  GPW.planName=(opts&&opts.planName)||'Goal Plan 1';
  GPW.step=(opts&&opts.step&&GP_STEPS.includes(opts.step))?opts.step:'profile';
  GPW.holdingIdx=null;
  GPW.holdingErr='';
  GPW.dirty=false;
  GPW.saving=false;
  GPW.err='';
  if(opts&&opts.freshPlan){
    const base=fresh(pr.name);
    if(pr.d&&Array.isArray(pr.d.members)&&pr.d.members.length)base.members=JSON.parse(JSON.stringify(pr.d.members));
    GPW.draft=base;
  }else{
    const plans=gppClientPlans(pr),pl=GPW.planId?plans.find(p=>p.id===GPW.planId):null;
    GPW.draft=JSON.parse(JSON.stringify((pl&&pl.d)||pr.d||fresh(pr.name)));
  }
  renderGoalWizard();
}
function gpApplyHoldingSubform(){
  const d=GPW.draft,idx=GPW.holdingIdx,ex=idx>=0&&d.assets[idx]?d.assets[idx]:null;
  const g=id=>{const el=document.getElementById(id);return el?el.value:''};
  const name=g('gp-wh-name').trim(),cat=g('gp-wh-cat')||gpCats()[0],val=+g('gp-wh-val'),ret=+g('gp-wh-ret'),cmp=g('gp-wh-cmp')||'annual',kind=g('gp-wh-kind')==='yearly'?'yearly':'monthly';
  const edate=typeof vd==='function'?vd(g('gp-wh-edate')):g('gp-wh-edate');
  const matRaw=g('gp-wh-mat').trim(),mat=matRaw===''?0:Math.round(+matRaw);
  const errs=[];
  if(!name||name.length>40)errs.push('Holding Name is required (max 40 characters).');
  if(d.assets.some((y,j)=>j!==idx&&y.name.toLowerCase()===name.toLowerCase()))errs.push('A holding with this name already exists in this plan.');
  if(!(val>=0)||val>1e12)errs.push('Current Value must be 0 or more.');
  if(!(ret>=0&&ret<=50))errs.push('Expected Return must be between 0 and 50%.');
  if(!edate)errs.push('Enter a valid Balance As Of date.');
  if(matRaw!==''&&!(mat>=1990&&mat<=2200))errs.push('Maturity Year must be between 1990 and 2200.');
  let madd=0,mfrom='',mto='',addVal=0,yfrom='',yto='',amon=4;
  if(kind==='monthly'){
    madd=+g('gp-wh-madd');mfrom=g('gp-wh-mfrom');mto=g('gp-wh-mto');
    if(!(madd>=0)||madd>1e12)errs.push('Monthly Addition must be 0 or more.');
    if(madd>0&&!mto)errs.push('Select Monthly Until month.');
  }else{
    addVal=+g('gp-wh-add');amon=Math.round(gpClamp(g('gp-wh-amon'),1,12,4));
    const y1=g('gp-wh-yfrom').trim(),y2=g('gp-wh-yto').trim();
    yfrom=y1?Math.round(+y1)+'-01':'';yto=y2?Math.round(+y2)+'-12':'';
    if(!(addVal>=0)||addVal>1e12)errs.push('Yearly Addition must be 0 or more.');
    if(addVal>0&&!yto)errs.push('Enter Yearly Until year.');
  }
  if(errs.length){GPW.holdingErr=errs.join(' ');const ee=document.getElementById('gp-wh-err');if(ee){ee.textContent=GPW.holdingErr;ee.hidden=false}return false}
  const rY=d.start+Math.max(0,d.ret-(d.members[0]?d.members[0].age:40));
  const y=typeof yrsOf==='function'?yrsOf({madd,add:addVal,mto,yto},d):Math.max(1,rY-d.start+1);
  const rec=typeof A==='function'
    ?A(ex?ex.id:Date.now(),name,cat,val,addVal,ret/100,Math.round(y),undefined,madd,amon,edate,cmp==='ppf',mfrom,mto,cmp,false,0,ex?ex.ca:new Date().toISOString(),new Date().toISOString(),kind,yfrom,yto,mat,ex?ex.comments:[])
    :{id:ex?ex.id:Date.now(),name,cat,value:val,add:addVal,ret:ret/100,yrs:Math.round(y),madd,amon,edate,icr:cmp==='ppf',mfrom,mto,cmp,kind,yfrom,yto,mat,comments:ex?ex.comments:[]};
  if(idx<0)d.assets.push(rec);else d.assets[idx]=rec;
  GPW.holdingIdx=null;GPW.holdingErr='';GPW.dirty=true;
  renderGoalWizard();
  return true;
}

})();