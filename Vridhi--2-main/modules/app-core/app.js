
//CALC-START
const PC=window.VRCalcCore;
const CATS0=['Equity','Fixed income','Retirement','Gold / Metal','Cash','Other'],CATS=CATS0.slice();
function cleanCats(a){const out=[];(Array.isArray(a)?a:[]).slice(0,30).forEach(c=>{const n=String(c&&c.n||'').trim().slice(0,24);if(!n||CATS0.some(b=>b.toLowerCase()===n.toLowerCase())||out.some(x=>x.n.toLowerCase()===n.toLowerCase()))return;out.push({n,c:/^#[0-9a-f]{6}$/i.test(c.c||'')?c.c.toLowerCase():'#7c3aed'})});return out}
function cleanHide(a){return(Array.isArray(a)?a:[]).filter((n,i,r)=>CATS0.slice(0,-1).includes(n)&&r.indexOf(n)===i)}
function applyCats(cs,hd){hd=hd||[];CATS.length=0;CATS0.slice(0,-1).filter(x=>!hd.includes(x)).forEach(x=>CATS.push(x));cs.forEach(x=>CATS.push(x.n));CATS.push('Other')}
const PALS=[['green','Green','#052e2b','#0f766e'],['grey','Grey','#111827','#475569'],['yellow','Yellow','#3b2f05','#a16207'],['orange','Orange','#431407','#c2410c']];
const ROLES=['Self','Spouse','Child','Parent','Other'];
const MB=(id,name,role,age,cls=1,college=4)=>({id,name,role,age,cls,college});
const stg=(m,a)=>{const c=m.cls+a-1;return c<=12?'School · Class '+c:c<=12+m.college?'College · Yr '+(c-12)+' of '+m.college:c===13+m.college?'Graduated':'Career'};
function todayStr(){const t=new Date();return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')}
function cmClean(l){if(!Array.isArray(l))return[];const seen={},out=[];for(const c of l){if(!c||typeof c!=='object')continue;const text=String(c.text==null?'':c.text).replace(/\r\n?/g,'\n').trim().slice(0,500);if(!text)continue;
const d=/^\d{4}-\d{2}-\d{2}$/.test(String(c.date||''))&&!isNaN(Date.parse(c.date))&&+String(c.date).slice(0,4)>=1990&&+String(c.date).slice(0,4)<=2200?String(c.date):todayStr();
let id=String(c.id==null?'':c.id).slice(0,40);if(!id||seen[id])id='c'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);seen[id]=1;out.push({id:id,date:d,text:text});if(out.length>=100)break}return out}
const PFRE=/PF|SUK/i,MNL=['January','February','March','April','May','June','July','August','September','October','November','December'],
A=(id,name,cat,value,add,ret,yrs,type,madd=0,amon=4,edate='',icr,mfrom='',mto='',cmp,yauto,ycnt,ca,ma,kind,yfrom,yto,mat,comments)=>{const c=['ppf','annual','monthly','oa'].includes(cmp)?cmp:((icr===undefined?PFRE.test(name):!!icr)?'ppf':'annual');return{id,name,cat,value,add,ret,yrs,type,madd,amon,edate,icr:c==='ppf',mfrom,mto,cmp:c,yauto:!!yauto,ycnt:Math.max(0,Math.round(+ycnt||0)),kind:['monthly','yearly','both'].includes(kind)?kind:'',yfrom:vm(yfrom),yto:vm(yto),mat:Math.max(0,Math.round(+mat||0)),comments:cmClean(comments),ca:/^\d{4}-\d\d-\d\dT/.test(ca||'')?ca:'',ma:/^\d{4}-\d\d-\d\dT/.test(ma||'')?ma:''}};
const mIx=PC.mIx,vm=PC.vm,MSN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],mfmt=t=>MSN[mIx(t)%12]+' '+Math.floor(mIx(t)/12);
function mwT(x){return x.madd>0&&(x.mfrom||x.mto)?(x.mfrom?mfmt(x.mfrom):'entry')+' – '+(x.mto?mfmt(x.mto):'end'):''}
const yrsOf=PC.yrsOf;
function effYrs(x){return x.yrs}
const mstr=i=>Math.floor(i/12)+'-'+String(i%12+1).padStart(2,'0');
function mig(s){s.assets.forEach(x=>{if(x.type==='gratuity'||x.kind)return;const hm=x.madd>0,hy=x.add>0;x.kind=hm&&hy?'both':hm?'monthly':'yearly';
let y=x.yauto?s.ret-s.members[0].age+1:x.yrs;y=Math.round(Math.min(60,Math.max(0,y)));
if(hm){const e=(s.start+y-1)*12+2,c=mIx(x.mto);x.mto=mstr(c!=null?Math.min(c,e):e)}
if(hy){const e0=entry(x,s),am=x.amon||4,a1=e0.a0+(FYM(am)>=FYM(e0.mo)?0:1);let la=y;if(x.ycnt>0)la=Math.min(a1+x.ycnt-1,y);const fy=s.start+la-2;x.yto=mstr((am>=4?fy:fy+1)*12+am-1)}
x.ycnt=0;x.yauto=false;x.yrs=yrsOf(x,s)})}
const DEF0=()=>({v:2,cats:[],lang:'en',theme:'light',palette:'yellow',members:[MB(1,'Self','Self',48),MB(2,'Child 1','Child',17,12),MB(3,'Child 2','Child',14,9)],ret:57,hor:6,retP:57,goal:50000000,link:false,start:2026,end:2049,
grat:{basic:198000,svc:14,rem:1,cap:2000000},policies:[],
assets:[A(1,'Mutual Fund','Equity',6213246,400000,.10,6),A(2,'PPF','Retirement',3730578,300000,.0825,6),A(3,'SUKANYA','Fixed income',2835184,150000,.082,6),A(4,'PF-Post','Retirement',3193213,150000,.071,6),A(5,'Bank','Cash',2724205,0,.045,6),A(6,'Gratuity','Retirement',0,0,.06,6,'gratuity'),A(7,'Stock','Equity',372383,20000,.04,6),A(8,'Metal ETF','Gold / Metal',2315641,0,.09,6),A(9,'NPS','Retirement',1793543,0,.09,6,undefined,15000,4,'2026-10-07',false,'2026-11','2027-01')]});
const DEF=()=>{const s=DEF0();mig(s);return s};
const gr=PC.gratuity,FYM=PC.FYM,vd=t=>/^\d{4}-\d{2}-\d{2}$/.test(t||'')&&!isNaN(new Date(t))?t:'';
const entry=PC.entry,matOf=PC.matOf;
function matDone(x,r,mon){const mt=matOf(x,S);if(!mt)return false;if(mon===2)return r.a+1>mt.row;if(!mon)return r.a>mt.row;const a=Math.floor((r.a-1)/12)+2,m=(r.a-1)%12+1;return a>mt.row||(a===mt.row&&m-1>mt.km)}
function allMat(idx,r,mon){if(!idx.length)return false;const c=window.__vrReportCalcCache,mt=c&&c.state===S&&c.value&&c.value._meta;
if(mt&&mt.len===S.assets.length){const mr=mt.matRow,mk=mt.matKm;if(mon===2){const a2=r.a+1;for(let k=0;k<idx.length;k++){const row=mr[idx[k]];if(!row||a2<=row)return false}return true}if(!mon){const ra=r.a;for(let k=0;k<idx.length;k++){const row=mr[idx[k]];if(!row||ra<=row)return false}return true}const a=Math.floor((r.a-1)/12)+2,m1=(r.a-1)%12;for(let k=0;k<idx.length;k++){const i=idx[k],row=mr[i];if(!row||!(a>row||(a===row&&m1>mk[i])))return false}return true}
const A=S.assets;return idx.every(function(i){return matDone(A[i],r,mon)})}
const fyInfo=PC.fyInfo,mcm=PC.mcm;
/* Policy data and every policy calculation now live in the Policies module (modules/policy/policy-core.js, window.VRPolicy).
   This file only asks it for what it needs: VRPolicy.applyToRows, monthPayout, receivedBy, receivedByYear, hasPayouts, cleanState. */
/* Total income = interest + policy payouts. inc = the row's interest (null when there is none yet), allm = every holding has matured. */
function polTiTxt(inc,allm,pay){const p=pay>0?pay:0;if(inc==null)return p>0?rf(p):'\u2014';if(allm&&!p)return'-';return rf((allm?0:inc)+p)}
function polTiVal(inc,pay){return(inc==null?0:inc)+(pay>0?pay:0)}
function calc(s){return PC.calculate(s,{stage:stg,policy:VRPolicy,yearsOf:yrsOf})}
//CALC-END
/* Annual Portfolio Projection display only: a yearly deposit paid on 1 April is shown on the row dated that 1 April (e.g. the Apr 2027 deposit on the '1 Apr 2027' row).
   The engine still books it in the financial year that starts that day, so balances, interest and income are unchanged. */
function depShow(a,idx,N){if(a<2)return 0;const D=window.vrReportCalc?window.vrReportCalc():null,mt=D&&D._meta;
if(mt&&mt.N===N&&mt.len===S.assets.length&&a<=mt.N){if(!idx)return mt.depShowAll[a]||0;const row=mt.depShowRow[a];let t=0;for(let k=0;k<idx.length;k++)t+=row[idx[k]]||0;return t}
const A=S.assets;let t=0;(idx||A.map((x,i)=>i)).forEach(i=>{const x=A[i];if(!x||x.type==='gratuity')return;const k=fyInfo(x,S,a),ap=(x.amon||4)===4;t+=k.act?(k.yp?x.add:0)+(x.madd||0)*k.n:0;if(a>=3&&ap&&k.act&&k.yp)t-=x.add;if(a<N&&ap){const k2=fyInfo(x,S,a+1);if(k2.act&&k2.yp)t+=x.add}});return t}
function addInfo(D){const act=S.assets.filter(x=>!x.type&&(x.add>0||x.madd>0)&&x.yrs>=2),next=D.rows.length>1?D.rows[1].add:0,
last=act.length?S.start+Math.max(...act.map(effYrs))-1:null,tot=D.rows.slice(1,D.ri+1).reduce((q,r)=>q+r.add,0),
y1=D.rows.length>1?D.rows[1].year:null,fy=y1?'FY '+(y1-1)+'-'+String(y1).slice(-2):'',
ml=ix=>MSN[ix%12]+' '+Math.floor(ix/12),
retIx=D.rows[D.ri]?D.rows[D.ri].year*12+2:null,
ends=act.map(x=>{const mt=matOf(x,S);let e=null;if(x.madd>0&&mIx(x.mto)!=null)e=mIx(x.mto);if(x.add>0&&mIx(x.yto)!=null)e=e==null?mIx(x.yto):Math.max(e,mIx(x.yto));if(mt&&e!=null)e=Math.min(e,mt.ix-1);return e}).filter(e=>e!=null),
lastIx=ends.length?Math.max(...ends):null;
/* The first figure is the first plan year (financial year from 1 April of the start year), not a rolling "next 12 months".
   The total stops at retirement; the last line says when contributions really end if that is later. */
return{next,last,tot,sub:(next||tot)?(fy+': '+cr(next)):'no additions planned',tip:(next||tot)?(fy+': '+cr(next)+(retIx!=null?' · counted to retirement ('+ml(retIx)+')':'')+(lastIx!=null&&retIx!=null&&lastIx>retIx?' · contributions continue to '+ml(lastIx):'')):'no additions planned'}}
let MSG='';
function fixEnd(){const a0=S.members[0].age,mx=S.start+Math.min(60,100-a0);let e=Math.round(S.end);
if(!(e>S.start)){e=Math.min(S.start+23,mx);MSG='End year must be after the starting year. Reset to '+e+'.'}
else if(e>mx){e=mx;MSG='End year limited to '+mx+' (maximum 60 years, and your age cannot pass 100).'}
S.end=e;const N=S.end-S.start+1;S.ret=Math.min(Math.max(S.retP??S.ret,a0),a0+N-1)}
const UK=(function(){try{return sessionStorage.getItem('fs-user')||''}catch(e){return ''}})();window.__UK=UK;const KEY=UK?'fwt2-'+UK:'fwt2';let S,UI={tab:'Holdings',q:'',cat:'All',k:'name',d:1,rq:'',rk:'a',rd:1,sel:null,fq:'',hq:'',frl:'All',fk:'role',fd:1,hv:null,hdt:'overview'};
/* Holdings view state that must survive logout/login (the page reloads): collapsed categories, kept per user; grouping flag read before the first render */
const GCK='vr-gc'+(UK?'-'+UK:'');
function gcLoad(){try{const o=JSON.parse(localStorage.getItem(GCK)||'{}'),r={};if(o&&typeof o==='object')Object.keys(o).forEach(k=>{if(o[k]===true)r[k]=true});return r}catch(e){return {}}}
function gcSave(){try{localStorage.setItem(GCK,JSON.stringify(UI.gc||{}))}catch(e){}}
UI.gc=gcLoad();try{UI.g=localStorage.getItem('vr-grp')!=='0'}catch(e){UI.g=true}
const clone=o=>JSON.parse(JSON.stringify(o));
const num=(v,lo,hi,dv)=>{v=+v;return isFinite(v)?Math.min(hi,Math.max(lo,v)):dv};
function cleanFh(f){if(!f||typeof f!=='object'||!f.v||typeof f.v!=='object')return null;const v={};let n=0;for(const k of Object.keys(f.v)){if(n>=160||!/^[A-Za-z][A-Za-z0-9]{0,29}$/.test(k)||k in Object.prototype)continue;const x=f.v[k];if((typeof x==='number'&&isFinite(x))||typeof x==='string'){v[k]=String(x).slice(0,24);n++}}return n?{v,t:num(f.t,0,9e12,0),rep:f.rep?1:0}:null}
function cleanStress(p){if(!p||typeof p!=='object')return null;const K=['lean','belt','expUp','bear','bull','highInfl','freelance','partTime','shock','conservative','optimistic'],out={};let n=0;for(const id of Object.keys(p)){if(n>=30)break;if(!/^[A-Za-z0-9_][A-Za-z0-9_-]{0,23}$/.test(id)||id in Object.prototype)continue;const q=p[id];if(!q||typeof q!=='object')continue;const d={};for(const k of K){const x=Number(q[k]);if(isFinite(x)&&x>=0&&x<=1e10)d[k]=x}out[id]=d;n++}return n?out:null}
function cleanFhp(p){if(!p||typeof p!=='object'||!p.profiles||typeof p.profiles!=='object')return null;const out={};let n=0;for(const id of Object.keys(p.profiles)){if(n>=30)break;if(!/^[a-z0-9][a-z0-9-]{0,23}$/.test(id)||id in Object.prototype)continue;const q=p.profiles[id];if(!q||typeof q!=='object')continue;const nm=String(q.name==null?'':q.name).replace(/\s+/g,' ').trim().slice(0,30);if(!nm)continue;const f=cleanFh({v:q.v,t:q.t,rep:q.rep});const rec={name:nm,v:f?f.v:null,t:f?f.t:0,rep:f?f.rep:0,created:num(q.created,0,9e12,0)};if(q.hold&&typeof q.hold==='object'&&(q.hold.gp||Array.isArray(q.hold.ids)))rec.hold={gp:typeof q.hold.gp==='string'?q.hold.gp.slice(0,30):'',ids:Array.isArray(q.hold.ids)?q.hold.ids.slice(0,60).map(x=>String(x).slice(0,30)):[]};out[id]=rec;n++}const ids=Object.keys(out);if(!ids.length)return null;return{active:Object.prototype.hasOwnProperty.call(out,p.active)?p.active:ids[0],profiles:out}}
const GPP_KEYS=['members','start','end','ret','retP','hor','goal','link','grat','assets','policies'];
function cleanGpp(p,o){if(!p||typeof p!=='object'||!p.profiles||typeof p.profiles!=='object')return null;const out={};let n=0;for(const id of Object.keys(p.profiles)){if(n>=12)break;if(!/^[a-z0-9][a-z0-9-]{0,23}$/.test(id)||id in Object.prototype)continue;const q=p.profiles[id];if(!q||typeof q!=='object'||!q.d||typeof q.d!=='object')continue;const nm=String(q.name==null?'':q.name).replace(/\s+/g,' ').trim().slice(0,30);if(!nm)continue;let c;try{c=clean(Object.assign({},q.d,{assets:Array.isArray(q.d.assets)?q.d.assets:[],cats:o.cats,hide:o.hide}))}catch(e){continue}const d={};for(const k of GPP_KEYS)d[k]=JSON.parse(JSON.stringify(c[k]));out[id]={name:nm,d,created:num(q.created,0,9e12,0)};n++}const ids=Object.keys(out);if(!ids.length)return null;return{active:Object.prototype.hasOwnProperty.call(out,p.active)?p.active:ids[0],profiles:out}}
function clean(o){const D=DEF();if(!o||typeof o!=='object'||!Array.isArray(o.assets))throw Error('Not a valid backup');
const s=D;s.theme=['system','light','dark'].includes(o.theme)?o.theme:'light';s.palette=['green','grey','yellow','orange','blue','indigo','purple','rose'].includes(o.palette)?o.palette:'yellow';s.lang=LANGS.some(l=>l[0]===o.lang)?o.lang:'en';s.cc=/^#[0-9a-f]{6}$/i.test(o.cc||'')?o.cc.toLowerCase():null;s.hc=!!o.hc;
let mem;if(Array.isArray(o.members)&&o.members.length)mem=o.members.slice(0,12).map((m,i)=>MB(i+1,String(m.name||'Member').slice(0,30),i===0?'Self':(ROLES.includes(m.role)&&m.role!=='Self'?m.role:'Other'),Math.round(num(m.age,0,100,30)),Math.round(num(m.cls,1,12,1)),Math.round(num(m.college,0,8,4))));
else{const nn=o.names||[],aa=o.ages||[],cc=o.cls||[],co=Math.round(num(o.college,0,8,4));mem=[MB(1,String(nn[0]||'Self').slice(0,30),'Self',Math.round(num(aa[0],0,100,48))),MB(2,String(nn[1]||'Child 1').slice(0,30),'Child',Math.round(num(aa[1],0,100,17)),Math.round(num(cc[0],1,12,12)),co),MB(3,String(nn[2]||'Child 2').slice(0,30),'Child',Math.round(num(aa[2],0,100,14)),Math.round(num(cc[1],1,12,9)),co)]}
s.members=mem;
s.start=num(o.start,1990,2100,2026);s.end=Math.round(num(o.end,s.start+1,s.start+60,s.start+23));s.ret=num(o.ret,mem[0].age,mem[0].age+(s.end-s.start),57);s.hor=Math.round(num(o.hor,0,60,6));s.retP=Math.round(num(o.retP,0,150,s.ret));s.goal=Math.round(num(o.goal,1,1e12,50000000));s.link=false;
const g=o.grat||{};s.grat={basic:num(g.basic,0,1e8,0),svc:num(g.svc,0,60,0),rem:num(g.rem,0,60,0),cap:num(g.cap,0,1e9,2000000)};
s.cats=cleanCats(o.cats);s.hide=cleanHide(o.hide);applyCats(s.cats,s.hide);
s.assets=o.assets.slice(0,60).map((x,i)=>A(i+1,String(x.name||'Asset').slice(0,40),CATS.includes(x.cat)?x.cat:'Other',num(x.value,0,1e12,0),num(x.add,0,1e12,0),num(x.ret,0,.5,.07),(o.link!==false?s.hor:Math.round(num(x.yrs,0,60,6))),x.type==='gratuity'?'gratuity':undefined,num(x.madd,0,1e12,0),Math.round(num(x.amon,1,12,4)),vd(x.edate)||s.start+'-04-01',typeof x.icr==='boolean'?x.icr:undefined,vm(x.mfrom),vm(x.mto),x.cmp,!!x.yauto,Math.round(num(x.ycnt,0,60,0)),x.ca,x.ma,x.kind,vm(x.yfrom),vm(x.yto),Math.round(num(x.mat,0,2200,0)),x.comments));mig(s);VRPolicy.cleanState(o,s);s.fh=cleanFh(o.fh);s.fhp=cleanFhp(o.fhp);s.stress=cleanStress(o.stress);s.gpp=cleanGpp(o.gpp,o);VRPolicy.cleanClients(o.polClients,o,s);if(s.gpp){const a=s.gpp.profiles[s.gpp.active];for(const k of GPP_KEYS)s[k]=JSON.parse(JSON.stringify(a.d[k]))}if(s.fhp){const a=s.fhp.profiles[s.fhp.active];s.fh=a&&a.v?{v:a.v,t:a.t,rep:a.rep}:null}
return s}
try{S=clean(JSON.parse(localStorage.getItem(KEY)))}catch(e){S=DEF();if(UK||window.VR_PROD){S.assets=[];S.members=[MB(1,'Self','Self',DEF().members[0].age)];S.grat={basic:0,svc:0,rem:0,cap:0}}}
let savedState=JSON.stringify(S);
const save=()=>{window.__vrReportCalcCache=null;const access=window.VR_ACCESS;if(window.VR_PROD&&window.VRSB&&(!access||access.error||!(access.permissions||[]).includes('write_data'))){if(access&&!access.error){try{S=clean(JSON.parse(savedState))}catch(e){}toast('This account has read-only access. Changes were not saved.')}return false}
try{window.gppSync&&gppSync()}catch(e){}try{S.assets.forEach(x=>{if(x.type!=='gratuity')x.yrs=yrsOf(x,S)})}catch(e){}try{const j=JSON.stringify(S);localStorage.setItem(KEY,j);savedState=j}catch(e){}queueSync();return true};
let REF=null,last='',tm=null,pushing=false;const sent=new Set();
const setStat=t=>{window.__st=t;const e=document.getElementById('sy');if(e)e.textContent=tr(t,1);const d=document.getElementById('sd');if(d)d.className='dot '+(/Synced/.test(t)?'ok':/Saving|Connecting/.test(t)?'wait':/fail|Read-only|paused/.test(t)?'err':'')};
function queueSync(){if(!REF)return;clearTimeout(tm);setStat('Saving…');tm=setTimeout(push,700)}
async function push(){tm=null;const j=JSON.stringify(S);if(j===last){setStat('Synced');return true}
pushing=true;sent.add(j);if(sent.size>30)sent.delete(sent.values().next().value);
try{await REF.set({json:j,updatedAt:new Date().toISOString()});last=j;if(tm)setStat('Saving…');else setStat('Synced');return true}catch(e){setStat(e&&e.code==='permission_denied'?'Read-only · not synced':'Sync failed · will retry on next change');return false}finally{pushing=false}}
function adopt(j,note){if(typeof j!=='string'||j===last||j===JSON.stringify(S))return;
if(note&&(tm||pushing||sent.has(j)))return;
try{const n=clean(JSON.parse(j));S=n;last=j;savedState=JSON.stringify(S);try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}
if(!dg.open)render();if(note)toast('Updated from another device')}catch(e){}}
async function initSync(){try{if(!(window.claude&&claude.use))return;
const [db,user]=await Promise.all([claude.use('db'),claude.use('user')]);
if(!db||!user){setStat('Local only · not signed in to the database');return}
const uid=await user.id();if(!uid){setStat('Local only · no sync access');return}
REF=db.doc('data/users/'+uid+'/wealth'+(UK?'-'+UK:''));setStat('Connecting…');
const sn=await REF.get();let synced=true;if(sn.exists)adopt((sn.data()||{}).json,false);else synced=await push();
REF.onSnapshot(s=>{if(s.exists&&!s.metadata.hasPendingWrites)adopt((s.data()||{}).json,true)},()=>setStat('Sync paused'));
if(synced)setStat('Synced')}catch(e){REF=null;setStat('Local only · sync unavailable')}}
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* Report information tooltips: descriptions and footnotes of the reports are shown in an (i) tooltip instead of as permanent text.
   window.rptInfo(text) -> the (i) icon with its tooltip; window.rptHead(titleHTML, text) -> report heading with the icon beside it.
   The tooltip is positioned against the viewport (fixed) so scrolling table wrappers can never clip it; it opens on hover, keyboard focus or tap and closes on Esc. */
let RPI_N=0;
window.rptInfo=function(text,label){if(!text)return'';const id='rpi-'+(++RPI_N);return'<span class="rpi" tabindex="0" role="button" aria-label="'+esc(label||'About this report')+'" aria-describedby="'+id+'"><span class="rpi-i" aria-hidden="true">i</span><span class="rpi-t" role="tooltip" id="'+id+'">'+esc(text)+'</span></span>'};
window.rptCsv=function(id,extra){return'<button type="button" id="'+id+'" class="vr-ib vr-ib-csv"'+(extra?' '+extra:'')+' title="Copy as CSV" aria-label="Copy as CSV"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg></button>'};
window.rptPdf=function(id,extra){return'<button type="button"'+(id?' id="'+id+'"':'')+' class="vr-ib vr-ib-pdf"'+(extra?' '+extra:'')+' title="Export to PDF" aria-label="Export to PDF"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M12 18v-6"/><path d="m9 15 3 3 3-3"/></svg></button>'};
window.rptHead=function(titleHTML,text){return'<div class="rpt"><h1>'+titleHTML+'</h1>'+window.rptInfo(text)+'</div>'};
(function(){let cur=null;const tip=ic=>ic&&ic.querySelector('.rpi-t'),
  show=ic=>{const t=tip(ic);if(!t)return;cur=ic;t.style.visibility='hidden';t.classList.add('is-on');const r=ic.getBoundingClientRect(),w=t.offsetWidth,h=t.offsetHeight,vw=window.innerWidth||document.documentElement.clientWidth,vh=window.innerHeight||document.documentElement.clientHeight;let top=r.bottom+6;if(top+h>vh-8&&r.top-6-h>=8)top=r.top-6-h;top=Math.max(8,top);let left=r.left+r.width/2-w/2;left=Math.max(8,Math.min(left,vw-w-8));t.style.top=top+'px';t.style.left=left+'px';t.style.visibility=''},
  hide=ic=>{const t=tip(ic);if(t)t.classList.remove('is-on');if(cur===ic)cur=null},
  hideAll=()=>{cur=null;document.querySelectorAll('.rpi-t.is-on').forEach(t=>t.classList.remove('is-on'))},
  icon=e=>e.target&&e.target.closest?e.target.closest('.rpi'):null;
document.addEventListener('mouseover',e=>{const ic=icon(e);if(ic)show(ic)});
document.addEventListener('mouseout',e=>{const ic=icon(e);if(ic&&!(e.relatedTarget&&ic.contains(e.relatedTarget))&&document.activeElement!==ic)hide(ic)});
document.addEventListener('focusin',e=>{const ic=icon(e);if(ic)show(ic)});
document.addEventListener('focusout',e=>{const ic=icon(e);if(ic)hide(ic)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideAll()},true);
document.addEventListener('scroll',()=>{if(cur&&document.contains(cur))show(cur);else hideAll()},true);
document.addEventListener('touchstart',e=>{if(cur&&!icon(e))hideAll()},true)})();
const I=new Intl.NumberFormat('en-IN',{maximumFractionDigits:0}),f=n=>n==null?'—':'₹ '+I.format(Math.round(n)),rf=n=>n==null?'—':I.format(Math.round(n));
const cr=n=>Math.abs(n)>=1e7?'₹ '+(n/1e7).toFixed(2)+UN('cr',' Cr'):Math.abs(n)>=1e5?'₹ '+(n/1e5).toFixed(2)+UN('l',' L'):f(n);
const COL=['#1f6feb','#e8590c','#2f9e44','#0d9488','#868e96','#f08c00','#d6336c','#0891b2','#b8860b','#495057'];
const $=s=>document.querySelector(s),dg=$('#dg');
function toast(t,u){const d=document.createElement('div');d.textContent=tr(t,1);if(u){const b=document.createElement('button');b.textContent=tr('Undo',1);b.style.marginLeft='10px';b.onclick=()=>{d.remove();u()};d.append(b)}$('#toast').append(d);setTimeout(()=>d.remove(),u?8000:2800)}
const undoer=()=>{const j=JSON.stringify(S);return()=>{S=clean(JSON.parse(j));save();render();toast('Restored')}};
/* holding snapshots (database): read the holdings of the active plan, or put a saved copy back (with Undo) */
window.vrHoldings={
 get:function(){const P=S.gpp,pr=P&&P.profiles&&P.profiles[P.active],cp=x=>JSON.parse(JSON.stringify(x));let tot=0;S.assets.forEach(x=>{if(x.type!=='gratuity')tot+=+x.value||0});
  return{plan:pr&&pr.name?String(pr.name):'',count:S.assets.length,total:Math.round(tot),data:{v:1,assets:cp(S.assets),grat:cp(S.grat),cats:cp(S.cats||[]),hide:cp(S.hide||[])}}},
 apply:function(d){if(!d||!Array.isArray(d.assets))throw Error('This snapshot has no holdings.');
  const u=undoer(),b=JSON.parse(JSON.stringify(S));delete b.gpp;delete b.fh;delete b.fhp;delete b.stress;
  b.assets=d.assets;b.grat=d.grat||b.grat;b.cats=d.cats||[];b.hide=d.hide||[];b.link=false;
  let n;try{n=clean(b)}catch(e){try{applyCats(S.cats,S.hide)}catch(x){}throw e}
  S.assets=n.assets;S.grat=n.grat;S.cats=n.cats;S.hide=n.hide;save();render();toast('Holdings restored',u)}};
function theme(){window.VRTheme.apply()}
const GP=['Holdings','Reports','Dashboard','Family'];/* Goal Planner sub-tabs; the first is the default */
const SET=['Settings','Help','Users'];
const MODS=()=>window.VRMODULES||[];/* sections that live in their own module (e.g. Policies): {tab,label,bar(),page(),nav()} */
function canManageUsers(){return !!(window.VR_ACCESS&&!window.VR_ACCESS.error&&(window.VR_ACCESS.permissions||[]).includes('manage_users'))}
function canReadData(){return !!(window.VR_ACCESS&&!window.VR_ACCESS.error&&(window.VR_ACCESS.permissions||[]).includes('read_data'))}
window.VR_AI_PLAN=function(){return{currentYear:S.start,currentAge:S.members[0].age,retirementAge:S.ret,targetCorpus:S.goal,holdings:S.assets.filter(x=>x.type!=='gratuity').map(x=>({name:x.name,category:x.cat,currentValue:x.value,annualContribution:x.add,monthlyContribution:x.madd,returnRatePct:x.ret*100,contributionEndYear:S.start+x.yrs-1,maturityYear:x.mat||null}))}}
function sectionPermission(tab){if(GP.includes(tab)||tab==='Goal Planner')return'access_goal_planner';if(tab==='Retirement planner'||tab==='RP Reports'||tab==='Stress Test')return'access_retirement_planner';if(tab==='Policies')return'access_policies';if(SET.includes(tab)||tab==='Settings')return'access_settings';return''}
function canOpenSection(tab){const permission=sectionPermission(tab);if(!permission||!window.VR_PROD)return true;const access=window.VR_ACCESS;return !!(access&&!access.error&&(access.permissions||[]).includes(permission))}
function accessibleTabs(){const tabs=[];if(canOpenSection('Goal Planner'))tabs.push(...GP);if(canOpenSection('Retirement planner'))tabs.push('Retirement planner');MODS().forEach(m=>{if(canOpenSection(m.tab))tabs.push(m.tab)});if(canOpenSection('Settings'))tabs.push('Settings','Help');if(canOpenSection('Users')&&canManageUsers())tabs.push('Users');return tabs}
function nav(){const modules=[],items=[];if(canOpenSection('Goal Planner'))modules.push(['Goal Planner','Goal Planner']);if(canOpenSection('Retirement planner'))modules.push(['Retirement planner','Retirement Planner']);const modList=MODS().filter(m=>canOpenSection(m.tab));const stressMod=modList.find(m=>m.tab==='Stress Test');if(stressMod)modules.push([stressMod.tab,stressMod.label]);modList.forEach(m=>{if(m.tab==='Policies')modules.push([m.tab,m.label]);else if(m.tab!=='Stress Test')items.push([m.tab,m.label])});const activeModuleItem=modules.find(([t])=>t===UI.tab||(t==='Goal Planner'&&GP.includes(UI.tab))),activeModule=!!activeModuleItem;const dropdown=modules.length?`<div class="nav-modules"><button type="button" aria-expanded="false" aria-controls="module-menu" data-modules-toggle ${activeModule?'aria-current="page"':''}>${activeModuleItem?activeModuleItem[1]:'Modules'} <span aria-hidden="true">▾</span></button><div class="module-menu" id="module-menu" role="group" aria-label="${tr('Modules',1)}" hidden>${modules.map(([t,l])=>`<button type="button" ${t===UI.tab||(t==='Goal Planner'&&GP.includes(UI.tab))?'aria-current="page"':''} data-t="${t}">${l}</button>`).join('')}</div></div>`:'';$('#nav').innerHTML=tr(dropdown+items.map(([t,l])=>`<button ${t===UI.tab?'aria-current="page"':''} data-t="${t}">${l}</button>`).join(''),1);const settings=$('#settings-menu-wrap');if(settings){settings.hidden=!canOpenSection('Settings');const toggle=settings.querySelector('[data-settings-toggle]'),menu=$('#settings-menu');if(toggle){toggle.setAttribute('aria-expanded','false');if(UI.tab==='Settings')toggle.setAttribute('aria-current','page');else toggle.removeAttribute('aria-current')}if(menu)menu.hidden=true}}
function gpNav(){const it=(ic,l,a,on)=>`<button type="button" ${a}${on?' aria-current="page"':''}><span aria-hidden="true">${ic}</span><span>${l}</span></button>`;return`<div class="rp2-nav rp2-nav3" role="navigation" aria-label="Goal Planner">`+it('\ud83d\udcca','Summary','data-gptab="Dashboard"',UI.tab==='Dashboard')+it('\ud83d\udcbc','View Holding','data-gptab="Holdings"',UI.tab==='Holdings')+(window.rptMenu?window.rptMenu(UI.tab==='Reports'):it('\ud83d\udcc4','Reports','data-gptab="Reports"',UI.tab==='Reports'))+`</div>`}
function gpBar(){return`<div class="seg gpb" role="group" aria-label="Goal Planner sections">`+GP.map(t=>`<button type="button" data-gptab="${t}" aria-pressed="${t===UI.tab}">${t==='Dashboard'?'Summary':t==='Family'?'Family Info':t}</button>`).join('')+`</div>`}
$('#nav').onclick=e=>{const toggle=e.target.closest('[data-modules-toggle]');if(toggle){const menu=$('#module-menu'),open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));menu.hidden=!open;return}const b=e.target.closest('button'),t=b&&b.dataset.t;if(t){UI.tab=t==='Goal Planner'?GP[0]:t;render();window.scrollTo(0,0)}};
$('#settings-menu-wrap').onclick=e=>{const toggle=e.target.closest('[data-settings-toggle]');if(toggle){const menu=$('#settings-menu'),open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));menu.hidden=!open;return}if(e.target.closest('[data-settings-tab="Settings"]')&&canOpenSection('Settings')){UI.tab='Settings';render();window.scrollTo(0,0)}};
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#nav .nav-modules'))return;const toggle=$('#nav [data-modules-toggle]'),menu=$('#module-menu');if(toggle&&menu){toggle.setAttribute('aria-expanded','false');menu.hidden=true}});
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#settings-menu-wrap'))return;const toggle=$('#settings-menu-wrap [data-settings-toggle]'),menu=$('#settings-menu');if(toggle&&menu){toggle.setAttribute('aria-expanded','false');menu.hidden=true}});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const toggle=$('#nav [data-modules-toggle]'),menu=$('#module-menu');if(toggle&&menu&&!menu.hidden){toggle.setAttribute('aria-expanded','false');menu.hidden=true;toggle.focus()}const settingsToggle=$('#settings-menu-wrap [data-settings-toggle]'),settingsMenu=$('#settings-menu');if(settingsToggle&&settingsMenu&&!settingsMenu.hidden){settingsToggle.setAttribute('aria-expanded','false');settingsMenu.hidden=true;settingsToggle.focus()}});
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-gptab]');if(b&&GP.includes(b.dataset.gptab)){UI.tab=b.dataset.gptab;render();window.scrollTo(0,0)}});
document.addEventListener('keydown',e=>{const b=e.target.closest&&e.target.closest('.gpb button,.rtabs button,.vp-pills button');if(!b||!/^Arrow(Left|Right|Up|Down)$/.test(e.key))return;const bs=Array.from(b.parentElement.querySelectorAll('button')),i=bs.indexOf(b),n=bs[(i+(e.key==='ArrowRight'||e.key==='ArrowDown'?1:bs.length-1))%bs.length];n.focus();e.preventDefault()});
const CC={'Equity':'#1f6feb','Fixed income':'#2f9e44','Retirement':'#0d9488','Gold / Metal':'#f08c00','Cash':'#d6336c','Other':'#868e96','Policy payouts':'#0891b2','Gratuity':'#7c3aed'};
const HERO='<svg class="hbg" aria-hidden="true" preserveAspectRatio="xMaxYMax slice" viewBox="0 0 800 300"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sk1)"/><stop offset=".55" style="stop-color:var(--sk2)"/><stop offset="1" style="stop-color:var(--sk3)"/></linearGradient><radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" style="stop-color:var(--sun);stop-opacity:.95"/><stop offset="1" style="stop-color:var(--sun);stop-opacity:0"/></radialGradient></defs><rect width="800" height="300" fill="url(#sky)"/><circle cx="610" cy="190" r="125" fill="url(#glow)"/><circle cx="610" cy="190" r="46" style="fill:var(--sun)"/><g fill="#fff" opacity=".7"><circle cx="520" cy="40" r="1.6"/><circle cx="600" cy="70" r="1.2"/><circle cx="690" cy="35" r="1.8"/><circle cx="745" cy="90" r="1.3"/><circle cx="450" cy="85" r="1.1"/><circle cx="380" cy="30" r="1.4"/></g><path d="M0 230C120 190 220 215 330 195S560 170 800 205V300H0Z" style="fill:var(--h1)" opacity=".9"/><path d="M0 255C140 225 260 250 400 232S650 215 800 245V300H0Z" style="fill:var(--h2)"/><path d="M0 285C160 262 300 280 460 268S700 255 800 275V300H0Z" style="fill:var(--h3)"/><path d="M120 300C220 275 330 262 430 246S600 222 668 196" fill="none" style="stroke:var(--pth)" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 12" opacity=".9"/><g><rect x="665" y="150" width="3" height="48" fill="#fff"/><path d="M668 150l30 10-30 10z" style="fill:var(--sun)"/></g></svg><div class="hsh"></div>';
const ym=m=>{const y=Math.floor(m/12),o=m%12,a=[];if(y)a.push(y+UN('y',y>1?' yrs':' yr'));if(o||!y)a.push(o+UN('mo',' mo'));return a.join(' ')};
const dt=(m)=>{const d=new Date(S.start,3+m,1);return d.toLocaleDateString(DLC(),{day:'numeric',month:'short',year:'numeric'})};
const yrsLeft=c=>{const n=new Date(),Y=n.getFullYear(),M=n.getMonth(),dim=new Date(Y,M+1,0).getDate(),m=Math.max(0,(S.start+c.yr)*12+3-(Y*12+M)-(n.getDate()-1)/dim),y=m>0?Math.max(0.1,Math.round(m/12*10)/10):0;return m===0?'Retirement date reached':y+' '+(y===1?'year':'years')+' left'};
function ctx(){const D=window.vrReportCalc(),R=D.rows.map((r,i)=>{const pv=VRPolicy.receivedBy(S,i+1);return pv>0?Object.assign({},r,{polV:pv,tot:r.tot+pv}):r}),G=S.goal,yr=S.ret-S.members[0].age;let t=null;if(R[0].tot>=G)t=0;else for(let i=1;i<R.length;i++)if(R[i].tot>=G){t=i-1+(G-R[i-1].tot)/(R[i].tot-R[i-1].tot);break}
return{D,R,r0:R[0],rr:R[D.ri],G,yr,t,tm:t==null?null:Math.round(t*12)}}
const rlText=c=>`${S.ret} Years`;
const dzGoal=c=>{const diff=c.t==null?null:Math.round((c.yr-c.t)*12);
if(c.t==null)return{k:'dz-w',txt:'Goal after '+S.end,diff,when:'After '+S.end,sub:'beyond forecast'};
if(c.t===0)return{k:'dz-o',txt:'Goal already reached',diff,when:'Reached',sub:'already funded'};
if(diff>=0)return{k:'dz-o',txt:'Goal by '+dt(c.tm)+(diff>0?' · '+ym(diff)+' ahead':' · on time'),diff,when:dt(c.tm),sub:diff>0?ym(diff)+' before retirement':'on time'};
return{k:'dz-w',txt:'Goal by '+dt(c.tm)+' · '+ym(-diff)+' delay',diff,when:dt(c.tm),sub:ym(-diff)+' after retirement'}};
function d1(c){const{D,r0,rr,G}=c,proj=rr.tot,rp=G?proj/G*100:0,gap=Math.max(0,G-proj),ok=rp>=100,mid=rp>=75,gl=dzGoal(c),
grp=(()=>{const m={};S.assets.forEach((x,i)=>{if(r0.v[i]>0)m[x.cat]=1});return Math.max(1,Object.keys(m).length)})(),
stt=ok?['On Track','dz-o']:mid?['Within Reach','dz-m']:['Behind Schedule','dz-b'],bw=Math.max(0,Math.min(100,rp)),
roi=proj<G&&PC&&typeof PC.expectedPlanRoi==='function'?PC.expectedPlanRoi(S,D):null,
req=proj<G&&roi!=null&&PC&&typeof PC.additionalInvestmentRequired==='function'?PC.additionalInvestmentRequired({goal:G,projected:proj,annualRoi:roi,months:D&&D.ri>0?D.ri*12:0}):null,
reqMsg=req?`<p class="dz-gap-msg" role="note">Your retirement goal is <b>${cr(req.goal)}</b>, and your projected corpus is <b>${cr(req.projected)}</b>. To achieve your retirement goal, you need to invest an additional <strong class="dz-gap-hi">${f(req.monthly)} per month</strong> (${f(req.annual)} per year), assuming an expected ROI of <b>${Number(req.roiPct.toFixed(2))}% per annum</b>.</p>`:'';
return`<section class="dz-card" aria-labelledby="dz-stt"><div class="dz-ch"><div><p class="dz-ey">Executive Status</p><h2 id="dz-stt">Your retirement readiness</h2></div></div>
<div class="dz-kp"><div class="dz-kpi" style="--g:#10b981"><p class="dz-ey">Current Corpus</p><p class="dz-kv">${cr(r0.tot)}</p><p class="dz-kc dz-o">Across ${grp} asset group${grp===1?'':'s'}${r0.polV>0?' · incl. '+cr(r0.polV)+' policies':''}</p></div>
<div class="dz-kpi" style="--g:var(--brand)"><p class="dz-ey">Target Goal</p><p class="dz-kv">${cr(G)}</p><p class="dz-kc">Planned for ${dt(c.yr*12)}</p></div>
<div class="dz-kpi" style="--g:${gap?'#f43f5e':'#10b981'}"><p class="dz-ey">Corpus Gap</p><p class="dz-kv ${gap?'dz-b':'dz-o'}">${gap?cr(gap):'₹ 0'}</p><p class="dz-kc ${gap?'dz-b':'dz-o'}">${gap?'Shortfall at retirement':'Goal funded · surplus '+cr(proj-G)}</p></div></div>
<div class="dz-rm"><div class="dz-rmh"><div><p class="dz-ey">Readiness Score</p><div class="dz-rms"><span class="dz-rsc">${rp.toFixed(1)}%</span><span class="dz-rst ${stt[1]}">${stt[0]}</span></div></div><div class="dz-gp ${gl.k}"><span>${gl.txt}</span></div></div>
<div class="dz-rb" role="progressbar" aria-label="Retirement readiness" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${bw.toFixed(1)}"><i class="${ok?'dz-o':''}" style="width:${bw}%"></i></div>
<div class="dz-rs"><span>Starting</span><span>50%</span><span>100% On track</span></div>${reqMsg}</div></section>`}
function d3(c){const{D,rr,G}=c,proj=rr.tot,gap=Math.max(0,G-proj),rp=G?proj/G*100:0,ai=addInfo(D);
return`<div class="dz-sum" aria-live="polite"><div><p class="dz-mini">Income at Retirement</p><p class="dz-sv">${cr(D.incT/12)} <small class="dz-u">/ mo</small></p><p class="dz-sn">${cr(D.incT)} / yr${D.payRet>0?` · + ${cr(D.payRet)} / yr policies`:''}</p></div><div class="dz-tip" title="${esc(ai.tip)}"><p class="dz-mini">Added till retirement <span aria-hidden="true">\u24d8</span></p><p class="dz-sv dz-o">${cr(ai.tot)}</p><p class="dz-sn">${ai.sub}</p></div><div><p class="dz-mini">Retirement Date</p><p class="dz-sv">${dt(c.yr*12)}</p><p class="dz-sn dz-w">${yrsLeft(c)}</p></div><div><p class="dz-mini">Corpus at Retirement</p><p class="dz-sv dz-a">${cr(proj)}</p><p class="dz-sn ${gap?'':'dz-o'}">${rr.polV>0?'Incl. '+cr(rr.polV)+' policy payouts':(gap?rp.toFixed(0)+'% of '+cr(G)+' target':'Target fully covered')}</p></div></div>`}
const runSvg=win=>`<svg class="rn ${win?'win':'tired'}" viewBox="0 0 48 58" width="46" height="56" aria-hidden="true"><ellipse cx="24" cy="56" rx="13" ry="2.2" fill="#00000026"/><g class="bob"><g class="lm a2" style="transform-origin:24px 22px"><rect x="21" y="20" width="6" height="15" rx="3" fill="#e0a56e"/></g><g class="lm l2" style="transform-origin:24px 36px"><rect x="20.5" y="35" width="7" height="17" rx="3.5" fill="var(--b1)"/><rect x="19" y="49" width="12" height="5.5" rx="2.7" fill="#fff" stroke="#c5ccd6"/></g><rect x="15" y="19" width="18" height="19" rx="7" fill="var(--b2)"/><rect x="15" y="26" width="18" height="3" fill="#fff" opacity=".75"/><g class="lm l1" style="transform-origin:24px 36px"><rect x="20.5" y="35" width="7" height="17" rx="3.5" fill="var(--b1)"/><rect x="19" y="49" width="12" height="5.5" rx="2.7" fill="#fff" stroke="#c5ccd6"/></g><g class="lm a1" style="transform-origin:24px 22px"><rect x="21" y="20" width="6" height="15" rx="3" fill="#f2c18d"/></g><circle cx="24" cy="11" r="8" fill="#f2c18d"/><rect x="16" y="6.5" width="16" height="3.6" rx="1.8" fill="#f2b24a"/><circle cx="28" cy="12" r="1.3" fill="#1b2430"/>${win?'<path d="M25.5 15.2q3 3 5.5 0" stroke="#1b2430" fill="none" stroke-width="1.4" stroke-linecap="round"/>':'<path d="M25.5 17q3-2 5.5 0" stroke="#1b2430" fill="none" stroke-width="1.4" stroke-linecap="round"/><path class="sd" d="M12.5 5c2 3 3 4.4 3 6a3 3 0 11-6 0c0-1.600 1-3 3-6z" fill="#7dd3fc"/>'}</g></svg>`;
function runTrack(c){const{r0,rr,G}=c,proj=rr.tot,p=Math.min(100,proj/G*100),t0=Math.min(100,r0.tot/G*100),win=proj>=G,pc=Math.round(proj/G*100);
const cf=win?['#ffd36b','#ff6b6b','#4ade80','#60a5fa','#f472b6','#ffd36b','#4ade80','#ff6b6b'].map((k,i)=>`<i class="cf" style="--k:${k};right:${4+i*8}px;animation-delay:${(i*.17).toFixed(2)}s"></i>`).join(''):'';
return`<div class="trk" style="--p:${p}%;--c:${win?'var(--ok)':'var(--er)'}" role="img" aria-label="${win?'Goal achieved':'Behind goal'}: projected ${pc} percent of goal, today ${Math.round(t0)} percent"><div class="road"><div class="rfill" style="width:${p}%"></div></div><i class="td" style="left:${t0}%"></i>${runSvg(win)}<svg class="fl" width="34" height="52" viewBox="0 0 34 52" aria-hidden="true"><rect x="6" y="2" width="3" height="48" rx="1.5" fill="currentColor"/><path class="wv" d="M9 4l22 7-22 8z" fill="#f2b24a"/></svg>${cf}</div>`}
const aw=m=>{const y=Math.floor(m/12),o=m%12,a=[];if(y)a.push(y+'y');if(o||!y)a.push(o+'m');return a.join(' ')+' away'};
function d2(c){const{D,R,r0,rr,G,yr}=c,proj=rr.tot,rp=G?proj/G*100:0,gap=Math.max(0,G-proj),gl=dzGoal(c),a0=S.members[0].age,ai=addInfo(D);
const goalEarly=c.t!=null&&c.t<yr;
const goalAgeNum=c.t==null?(a0+R.length-1):Math.round((a0+(c.tm||0)/12)*10)/10;
const goalAgeTxt=c.t==null?`After Age ${goalAgeNum}`:`Age ${goalAgeNum}`;
const goalSubTxt=c.t==null?`After ${S.end}`:(c.t===0?`${r0.year} · reached`:`${S.start+Math.floor((c.tm||0)/12)} · ${gl.sub}`);
const mStart={hd:'Today',age:`Age ${a0}`,sub:`${r0.year} · starting`,cls:'',dot:'m0'};
const mRet={hd:'Planned retirement',age:`Age ${S.ret}`,sub:`${rr.year}${yr>0?' · +'+yr+(yr===1?' yr':' yrs'):''}`,cls:'dz-a',dot:'m1'};
const mGoal={hd:'Goal realization',age:goalAgeTxt,sub:goalSubTxt,cls:c.t!=null&&gl.diff>=0?'dz-o':'dz-a',dot:`m2 ${c.t!=null&&gl.diff>=0?'dz-o':''}`};
const nodes=goalEarly?[mStart,mGoal,mRet]:[mStart,mRet,mGoal];
const tl=`<div class="dz-tl"><div class="dz-tlh">${nodes.map(n=>`<span>${n.hd}</span>`).join('')}</div><div class="dz-tr"><i class="dz-tf" style="width:50%"></i><span class="dz-mk ${nodes[0].dot}" style="left:0%"></span><span class="dz-mk ${nodes[1].dot}" style="left:50%"></span><span class="dz-mk ${nodes[2].dot}" style="left:100%"></span></div>
<div class="dz-tlv">${nodes.map((n,ix)=>`<div class="${ix===1?'dz-c':ix===2?'dz-r':''}"><b${n.cls?' class="'+n.cls+'"':''}>${n.age}</b><span>${n.sub}</span></div>`).join('')}</div></div>`;
const nextR=D.ri+1<R.length?R[D.ri+1]:null;
const risk=gap?(nextR&&nextR.tot>=G?`Shortfall is ${Math.max(0,100-rp).toFixed(1)}% of target; deferring retirement by 1 year to age ${S.ret+1} closes it.`:`Current trajectory covers ${rp.toFixed(1)}% of target; raising monthly contributions or extending working years helps close the gap.`):`Projected wealth includes a ${cr(proj-G)} cushion above your target${rr.polV>0?' including policy payouts':''}.`;
const mult=r0.tot>0?(proj/r0.tot).toFixed(2)+'×':'';const gain=Math.max(0,proj-r0.tot-ai.tot-(rr.polV||0));
const grow=`Portfolio grows ${mult?mult+' from today':'steadily'} by age ${S.ret}, adding ${cr(gain)} in estimated compounding${rr.polV>0?' plus '+cr(rr.polV)+' in policy payouts':''}.`;
const timing=c.t==null?`Target is not crossed within the ${S.end} forecast horizon at the current savings pace.`:c.t===0?'Holdings already exceed the target today, giving full flexibility on timing.':gl.diff>=0?`Target crossover arrives ${gl.diff>0?ym(gl.diff)+' ahead of':'right on'} your retirement milestone, adding a timing buffer.`:`Target crossover trails planned retirement by ${ym(-gl.diff)}; each added working year accelerates crossover.`;
const ins=`<section class="dz-card" data-sec="insights" aria-labelledby="dz-int"><div class="dz-ch"><div><p class="dz-ey">Projection Intelligence</p><h2 id="dz-int">Retirement timeline &amp; insights</h2></div><div class="dz-tag">Auto-generated</div></div>${tl}
<div class="dz-in" aria-live="polite"><article class="${gap?'dz-r':'dz-g'}"><p class="dz-ik">Funding risk</p><p>${risk}</p></article><article class="dz-p"><p class="dz-ik">Projected growth</p><p>${grow}</p></article><article class="dz-a"><p class="dz-ik">Timing impact</p><p>${timing}</p></article></div></section>`;
const ct={};const nowB=UI.ab==='now',bs=nowB?r0:rr,bt=bs.tot;const polList=(()=>{if(!VRPolicy.hasPayouts('goal'))return'';const py=VRPolicy.receivedByYear(S,nowB?1:D.ri+1),ys=Object.keys(py.m).sort();if(!ys.length)return`<p class="dz-fn"><b>Policy payouts by year:</b> none received yet${py.first?', the first is due on '+py.first:''}.</p>`;return`<p class="dz-fn" title="Exact total: ${esc(f(bs.polV))}"><b>Policy payouts by year:</b> ${ys.map(y=>y+' \u2013 '+cr(py.m[y])+(py.lump[y]?' (incl. '+cr(py.lump[y])+' maturity)':'')).join(' \u00b7 ')}. Total received: ${cr(bs.polV)} (added in the year paid).</p>`})();S.assets.forEach((x,i)=>ct[x.cat]=(ct[x.cat]||0)+bs.v[i]);if(bs.polV>0)ct['Policy payouts']=bs.polV;const cats=Object.entries(ct).filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]),pc=v=>bt?v/bt*100:0;
const FALLBACK_COLS=['#0891b2','#7c3aed','#e8590c','#65a30d','#c026d3','#4f46e5','#b45309','#0284c7'];const usedCols=new Set(),catCol={};cats.forEach(([k])=>{let col=(CC[k]||'').toLowerCase();if(!col||usedCols.has(col))col=FALLBACK_COLS.find(q=>!usedCols.has(q))||'#64748b';usedCols.add(col);catCol[k]=col});
let acc=0;const arcs=cats.map(([k,v])=>{const s=pc(v),o=acc;acc+=s;return`<circle cx="110" cy="110" r="82" fill="none" stroke="${catCol[k]}" stroke-width="24" pathLength="100" stroke-dasharray="${Math.max(0,s-.4).toFixed(2)} ${(100-Math.max(0,s-.4)).toFixed(2)}" stroke-dashoffset="${(-o).toFixed(2)}"><title>${esc(k)} ${s.toFixed(1)}%</title></circle>`}).join('');
const al=`<section class="dz-card" data-sec="alloc" aria-labelledby="dz-alt"><div class="dz-ch"><div><p class="dz-ey">Portfolio Composition</p><h2 id="dz-alt">Asset Allocation</h2></div><div class="seg" role="group" aria-label="Show allocation for"><button type="button" data-ab="now" aria-pressed="${nowB}">Today</button><button type="button" data-ab="ret" aria-pressed="${!nowB}">At retirement</button></div></div>
<div class="dz-al"><div class="dz-bars">${cats.map(([k,v])=>{const s=pc(v);return`<div><div class="dz-bt"><span class="dz-bn"><i style="background:${catCol[k]}"></i>${esc(k)}</span><span class="dz-bp">${s.toFixed(1)}% <em>· ${cr(v)}</em></span></div><div class="dz-bb" role="progressbar" aria-label="${esc(k)} share of total" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${s.toFixed(1)}"><i style="width:${s}%;background:${catCol[k]}"></i></div></div>`}).join('')}</div>
<div class="dz-dn"><div class="dz-dw"><svg viewBox="0 0 220 220" role="img" aria-label="Asset allocation donut chart: ${cats.map(([k,v])=>esc(k)+' '+pc(v).toFixed(0)+' percent').join(', ')}"><circle cx="110" cy="110" r="82" fill="none" stroke="var(--bd)" stroke-width="24"/>${arcs}</svg><div class="dz-dc"><p class="dz-mini">${nowB?'Today':'Projected'}</p><p class="dz-dv">${cr(bt)}</p><p class="dz-sn">${nowB?S.assets.length+' holdings':'at age '+S.ret}</p></div></div></div></div>
<p class="dz-fn">Allocation reflects your actual holdings and updates as you edit them or change the retirement age.</p>${polList}</section>`;
return ins+al}
function gpProfileBanner(){const clientSel=(UI.tab==='Dashboard'||UI.tab==='Holdings')?(window.gppClientSelectHTML?gppClientSelectHTML():(window.gppDashClient?gppDashClient():'')):'';
const hasClient=window.gppClientList?gppClientList().length>0:!!(S.gpp&&S.gpp.profiles&&Object.keys(S.gpp.profiles).length);
if(!hasClient){const clientBtn=(UI.tab==='Dashboard'||UI.tab==='Holdings')&&window.gppDashClient?gppDashClient():'';
return`<section class="gp-profile-banner gp-profile-setup" data-gp-profile-summary data-gp-unconfigured aria-label="Set up client goal profile"><div class="gp-pb-top"><div class="dz-who"><div class="fhp-ht"><span class="fhp-eb">Get started</span><div class="dz-nr"><h2 class="fhp-nm sm">Set up your first client goal profile</h2><span class="fhp-sub">Enter the client&rsquo;s name, current age, target retirement age, and target corpus before adding holdings.</span></div></div></div><div class="gp-pb-acts">${clientBtn}<button type="button" class="p" data-gpp="add">+ Start Your Goal Plan</button></div></div></section>`}
const m=S.members&&S.members[0],a0=m&&Number.isFinite(+m.age)?Math.round(+m.age):48,ret=Number.isFinite(+S.ret)?Math.round(+S.ret):Math.min(100,a0+9),yrs=Math.max(0,ret-a0),retYr=S.start+yrs,hero=window.gppHeroInner?gppHeroInner():`<div class="dz-who"><div class="fhp-ht"><span class="fhp-eb">Goal plan prepared for</span><div class="dz-nr"><h2 class="fhp-nm sm">${esc(m&&m.name||'Self')}</h2></div></div></div>`;
return`<section class="gp-profile-banner" data-gp-profile-summary aria-label="Saved client goal profile"><div class="gp-pb-top">${hero}<div class="gp-pb-acts">${clientSel}<button type="button" class="tbs" data-go="Family">Edit in Family Info</button></div></div><div class="gp-pb-grid"><div class="gp-pb-kpi"><small>Current Age</small><b>${a0} yrs</b><span>Starting ${S.start}</span></div><div class="gp-pb-kpi"><small>Target Retirement Age</small><b>${ret} yrs</b><span>${yrs>0?'In '+yrs+(yrs===1?' yr':' yrs')+' ('+retYr+')':'Target year '+retYr}</span></div><div class="gp-pb-kpi"><small>Target Corpus</small><b>${cr(S.goal)}</b><span>${f(S.goal)}</span></div><div class="gp-pb-kpi"><small>Forecast Horizon</small><b>${S.start}\u2013${S.end}</b><span>Age ${a0} to ${a0+Math.max(0,S.end-S.start)}</span></div></div></section>`}
function gpEmpty(){return'<div class="fh-page rp2-page">'+gpProfileBanner()+window.vrWelcome(window.VRW_GOAL)+'</div>'}
document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-wel-add]');if(t){var a=document.getElementById('add');if(a)a.click()}});
function dash(){if(!S.assets.length)return gpEmpty();
const c=ctx(),a0=S.members[0].age,mx=a0+c.R.length-1,gcr=+(S.goal/1e7).toFixed(4),n=new Date(),dl=n.toLocaleDateString(DLC(),{weekday:'short',day:'numeric',month:'short',year:'numeric'}),PR=[2.5,3,4,5,7.5,10];
return`<div id="dsh"><header class="dz-hero" data-sec="hero"><div class="dz-hl">${window.gppHeroInner?gppHeroInner():'<div role="navigation" aria-label="Breadcrumb" class="dz-bc"><span>Wealth Management</span><span aria-hidden="true">•</span><span>Goal Planning</span></div><p>Model your retirement timeline, desired corpus, and projected financial readiness in real time.</p>'}</div><div class="dz-hr">${window.gppClientSelectHTML?gppClientSelectHTML():(window.gppDashClient?gppDashClient():'')}</div></header>
<div id="d1" data-sec="status">${d1(c)}</div>
<section class="dz-card" data-sec="plan" aria-labelledby="dz-pl"><div class="dz-ch"><div><p class="dz-ey">Plan Simulation</p><h2 id="dz-pl">Adjust your goal assumptions</h2></div><div class="gp-pb-acts"><button type="button" class="tbs" data-go="Family">Family Info</button><span class="dz-tag dz-s">Interactive</span></div></div>
<div class="dz-ctl"><div class="dz-box"><div class="dz-bh"><label for="ra" class="dz-ey">Retirement Age</label><output id="rl" for="ra" class="dz-pill">${rlText(c)}</output></div><div class="stp"><button type="button" id="rm" aria-label="Decrease retirement age by one year" ${S.ret<=a0+1?'disabled':''}>−</button><input id="ra" type="range" min="${a0+1}" max="${mx}" step="1" value="${S.ret}" aria-label="Planned retirement age"><button type="button" id="rp" aria-label="Increase retirement age by one year" ${S.ret>=mx?'disabled':''}>+</button></div><div class="dz-rng"><span class="dz-rmin"><b>${a0+1} Yrs</b> <em>(Current: ${a0})</em></span><span>${mx} Yrs</span></div><p class="dz-note">Each additional working year adds active annual savings and extends the portfolio compounding horizon.</p></div>
<div class="dz-box"><label for="goalcr" class="dz-ey">Desired Target Corpus</label><div class="dz-in2"><span class="dz-pf" aria-hidden="true">₹</span><input id="goalcr" type="number" min="0.01" step="0.25" inputmode="decimal" value="${gcr}"><span class="dz-sf" aria-hidden="true">Cr</span></div><div class="dz-pr">${PR.map(v=>`<button type="button" data-gp="${v}" aria-pressed="${Math.abs(gcr-v)<.0005}">₹ ${v} Cr</button>`).join('')}</div></div></div>
<div id="d3">${d3(c)}</div></section>
<div id="d2">${d2(c)}</div></div>`}
function dzFill(){const r=$('#ra');if(!r)return;const mn=+r.min,mxv=+r.max,pc=mxv>mn?(+r.value-mn)/(mxv-mn)*100:0;r.style.background='linear-gradient(to right,var(--acb) 0%,var(--acb) '+pc+'%,var(--bd) '+pc+'%,var(--bd) 100%)'}
function dupd(){const c=ctx();$('#d1').innerHTML=tr(d1(c),1);const e3=$('#d3');if(e3)e3.innerHTML=tr(d3(c),1);$('#d2').innerHTML=tr(d2(c),1);const rl=$('#rl');if(rl)rl.innerHTML=tr(rlText(c),1);const a0=S.members[0].age,mx=a0+c.R.length-1,m=$('#rm'),q=$('#rp');if(m)m.disabled=S.ret<=a0+1;if(q)q.disabled=S.ret>=mx;dzFill();
/* keep the banner (Age · retiring at · goal) in step with the slider, the +/- buttons and the goal box, not only after a full redraw */
const hl=document.querySelector('.dz-hl'),hi=window.gppHeroInner&&gppHeroInner();if(hl&&hi)hl.innerHTML=tr(hi,1);
const g=S.goal/1e7,gi=$('#goalcr');if(gi&&document.activeElement!==gi)gi.value=+g.toFixed(4);document.querySelectorAll('[data-gp]').forEach(b=>b.setAttribute('aria-pressed',Math.abs(g-+b.dataset.gp)<.0005))}
function stepRet(d){const a0=S.members[0].age,mx=a0+window.vrReportCalc().rows.length-1;S.ret=S.retP=Math.min(mx,Math.max(a0+1,S.ret+d));save();const r=$('#ra');if(r)r.value=S.ret;dupd()}



/* ===== Holdings: Export CSV (all holdings, exact columns, final Total row) ===== */
const HCSV_COLS=['Holding Name','Category','Current Value','Yearly Addition','Monthly Addition','Addition Period','Expected Return (%)','Value at Retirement'];
function holdCSV(){const D=window.vrReportCalc(),rh=D.rows[D.hi],q=v=>{v=String(v==null?'':v);return /[",\r\n]/.test(v)||/^\s|\s$/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
const L=S.assets.map((x,i)=>({x,i,fv:rh.v[i],cur:D.rows[0].v[i]})),val=o=>UI.k==='yrs'?o.x.yrs:UI.k==='fv'?o.fv:UI.k==='cur'?o.cur:UI.k==='ret'?o.x.ret:UI.k==='add'?o.x.add:UI.k==='ca'?(o.x.ca||''):UI.k==='cat'?o.x.cat:o.x.name.toLowerCase();
L.sort((a,b)=>(val(a)>val(b)?1:val(a)<val(b)?-1:0)*UI.d);
const R=n=>Math.round(+n||0),rows=L.map(o=>{const x=o.x,per=x.type?'Auto (no additions)':[ayT(x,' '),matT(x,'')].filter(Boolean).join('; ');
return{name:x.name,cat:x.cat+(x.type?' (auto)':''),cur:R(o.cur),yr:x.type?0:R(x.add),mo:x.type?0:R(x.madd),per,ret:+(x.ret*100).toFixed(2),fv:R(o.fv)}});
const T=rows.reduce((t,r)=>({cur:t.cur+r.cur,yr:t.yr+r.yr,mo:t.mo+r.mo,fv:t.fv+r.fv,w:t.w+r.cur*r.ret}),{cur:0,yr:0,mo:0,fv:0,w:0});
const out=[HCSV_COLS.map(q).join(',')].concat(rows.map(r=>[r.name,r.cat,r.cur,r.yr,r.mo,r.per,r.ret.toFixed(2),r.fv].map(q).join(',')));
/* Total row: money columns are sums; Expected Return is the average weighted by Current Value (percentages cannot be added); Category and Addition Period are left blank */
out.push(['Total','',T.cur,T.yr,T.mo,'',T.cur>0?(T.w/T.cur).toFixed(2):'',T.fv].map(q).join(','));
return out.join('\r\n')}
async function exportHoldings(){const say=m=>{try{toast(m)}catch(e){}};
if(!S.assets.length){say('No holdings to export');return}
const csv=holdCSV(),name='Vriddhi-Holdings-'+new Date().toISOString().slice(0,10)+'.csv',data='\uFEFF'+csv;/* BOM so Excel reads the file as UTF-8 */
try{const dl=window.claude&&typeof window.claude.use==='function'?await window.claude.use('downloads'):null;
if(dl){await dl.save({filename:name,data});say('Holdings CSV saved');return}}
catch(e){if(e&&e.code==='declined')return;if(e&&e.code==='rate_limited'){say('Please wait a moment and try again');return}}
try{const url=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);say('Holdings CSV downloaded');return}catch(e){}
text('Holdings CSV',csv)}/* last resort: show it to copy */
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#hcsv'))exportHoldings()});

/* ===== Holdings: Import CSV (same 8 columns as Export CSV; Value at Retirement is calculated by the app and ignored) ===== */
const HIMP_TPL=[HCSV_COLS.join(','),
'Sample Equity SIP,Equity,500000,0,25000,till Mar 2035,12.00,',
'Sample PPF,Retirement,300000,150000,0,till Apr 2035,7.10,',
'Sample Bank FD,Fixed income,200000,0,0,Matures Mar 2030,7.00,'].join('\r\n');
function csvParse(t){t=String(t==null?'':t).replace(/^\uFEFF/,'');const f0=t.split(/\r\n|\r|\n/)[0]||'',dl=f0.includes(',')?',':f0.includes(';')?';':f0.includes('\t')?'\t':',',rows=[];let r=[],c='',q=false;
for(let i=0;i<t.length;i++){const ch=t[i];
if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}
else if(ch==='"'&&c==='')q=true;
else if(ch===dl){r.push(c);c=''}
else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;r.push(c);c='';rows.push(r);r=[]}
else c+=ch}
if(c!==''||r.length){r.push(c);rows.push(r)}
return rows.filter(x=>x.some(v=>String(v).trim()!==''))}
/* number cell: '' -> null, junk -> NaN; accepts commas, spaces, a rupee sign, Rs and a trailing % */
function hNum(s){s=String(s==null?'':s).replace(/₹|rs\.?|inr|%|,|\s/gi,'');if(s==='')return null;return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)?Number(s):NaN}
/* Addition Period text, same wording the app shows: "5 yearly deposits till Apr 2030", "36 months till Mar 2030", "2 yrs 3 mo till 1 Apr 2030", "Matures Mar 2035", "till 2030-03" */
function hPer(s){s=String(s||'');const o={mat:0,end:null};let m=/matures?\s+(?:\d{1,2}\s+)?(?:[A-Za-z]{3,9}\.?,?\s+)?(\d{4})/i.exec(s);if(m)o.mat=+m[1];
const t=s.replace(/matures?[^;]*/i,'');
if((m=/(?:till|until)\s+(?:(\d{1,2})\s+)?([A-Za-z]{3})[A-Za-z]*\.?,?\s+(\d{4})/i.exec(t))){const mo=MSN.findIndex(n=>n.toLowerCase()===m[2].toLowerCase());
if(mo>=0){let y=+m[3],mm=mo+1;if(m[1]&&+m[1]===1){mm--;if(mm<1){mm=12;y--}}o.end={y,m:mm}}}/* "till 1 Apr 2040" means up to 31 Mar 2040 */
else if((m=/(?:till|until)?\s*\b(\d{4})-(\d{1,2})\b/i.exec(t))&&+m[2]>=1&&+m[2]<=12)o.end={y:+m[1],m:+m[2]};
else if((m=/(?:till|until)\s+(\d{4})\b/i.exec(t)))o.end={y:+m[1],m:0};
return o}
function hImpParse(text,mode){const rows=csvParse(text),R={add:[],upd:[],skip:[],err:[],fatal:''};
if(rows.length<2){R.fatal='No data rows found. The first row must be the column headings, then one holding per row.';return R}
const H=rows[0].map(h=>String(h).trim().toLowerCase().replace(/\s+/g,' ')),col=(...n)=>H.findIndex(h=>n.includes(h)),
ci={name:col('holding name','name','holding'),cat:col('category'),cur:col('current value','current'),yr:col('yearly addition','yearly add'),mo:col('monthly addition','monthly add'),per:col('addition period','period'),ret:col('expected return (%)','expected return','return (%)','return')};
if(ci.name<0||ci.cur<0){R.fatal='The headings must include "Holding Name" and "Current Value". Download the template to see all columns.';return R}
const cell=(r,k)=>k<0?'':String(r[k]==null?'':r[k]).trim(),start=S.start,rY=start+Math.max(0,S.ret-S.members[0].age),eIx=start*12+3,seen={},room=60-S.assets.length;let adds=0;
rows.slice(1).forEach((r,ri)=>{const row=ri+2,name=cell(r,ci.name),bad=m=>R.err.push({row,name:name||'(no name)',msg:m});
if(/^total$/i.test(name)&&!cell(r,ci.cat))return;/* the Total row written by Export CSV */
const catRaw=cell(r,ci.cat),perTxt=cell(r,ci.per);
if(/\(auto\)\s*$/i.test(catRaw)||/^auto\b/i.test(perTxt)){R.skip.push({row,name,msg:'automatic holding (calculated by the app)'});return}
if(!name){bad('Holding Name is empty.');return}
if(name.length>40){bad('Holding Name is longer than 40 characters.');return}
if(seen[name.toLowerCase()]){bad('Appears more than once in this file (first on row '+seen[name.toLowerCase()]+').');return}seen[name.toLowerCase()]=row;
const cur=hNum(cell(r,ci.cur)),yr=ci.yr<0?0:hNum(cell(r,ci.yr)),mo=ci.mo<0?0:hNum(cell(r,ci.mo)),rt=ci.ret<0?null:hNum(cell(r,ci.ret));
if(cur==null||Number.isNaN(cur)||cur<0){bad('Current Value must be a number, 0 or more.');return}
if((yr!=null&&(Number.isNaN(yr)||yr<0))||(mo!=null&&(Number.isNaN(mo)||mo<0))){bad('Yearly and Monthly Addition must be numbers, 0 or more.');return}
if(rt==null||Number.isNaN(rt)||rt<0||rt>50){bad('Expected Return (%) must be a number from 0 to 50.');return}
if(cur>1e12||(yr||0)>1e12||(mo||0)>1e12){bad('Amounts cannot exceed 1,00,000 crore.');return}
let cat=CATS.find(c=>c.toLowerCase()===catRaw.toLowerCase()),note='';if(!cat){cat='Other';if(catRaw)note='category "'+catRaw+'" not found, set to Other'}
const add=yr||0,madd=mo||0,P=hPer(perTxt);let amon=4,mto='',yto='',kind='';
if(add>0&&madd>0)kind='both';else if(add>0)kind='yearly';else if(madd>0)kind='monthly';
if(madd>0){const e=P.end;mto=e?e.y+'-'+String(e.m||3).padStart(2,'0'):rY+'-03'}
if(add>0){const e=P.end;if(e&&e.m)amon=e.m;yto=e?e.y+'-12':(amon>=4?rY-1:rY)+'-12'}
const edate=start+'-04-01',y=yrsOf({madd,add,mto,yto},S);
const n=A(0,name,cat,cur,add,rt/100,Math.round(y),undefined,madd,amon,edate,undefined,'',mto,undefined,false,0,'','',kind,'',yto,P.mat,[]);
if(madd>0&&mIx(mto)<eIx){bad('Monthly addition ends before the balance date (Apr '+start+').');return}
if(add>0){let c=0;for(let q=2;q<=Math.min(61,n.yrs);q++){const z=fyInfo(n,S,q);if(z.act&&z.yp)c++}if(!c){bad('No yearly deposit falls between Apr '+start+' and the end date in Addition Period.');return}}
if(P.mat&&(P.mat<=start||P.mat>2200)){bad('Maturity year must be after '+start+' and not beyond 2200.');return}
const ex=S.assets.findIndex(x=>x.name.toLowerCase()===name.toLowerCase());
if(ex>=0){if(S.assets[ex].type){R.skip.push({row,name,msg:'automatic holding with the same name'});return}
if(mode!=='replace'){R.skip.push({row,name,msg:'already exists (kept as it is)'});return}R.upd.push({row,name,asset:n,idx:ex,note});return}
if(adds>=room){bad('Over the limit of 60 holdings.');return}adds++;R.add.push({row,name,asset:n,idx:-1,note})});
return R}
function hImpApply(R){const bak=JSON.stringify(S.assets),now=new Date().toISOString();let id=Date.now();
R.upd.forEach(it=>{const x=S.assets[it.idx],n=it.asset;n.id=x.id;n.comments=x.comments||[];n.ca=x.ca||now;n.ma=now;S.assets[it.idx]=n});
R.add.forEach(it=>{const n=it.asset;n.id=id++;n.ca=n.ma=now;S.assets.push(n)});
save();UI.q='';if(GP.includes(UI.tab))UI.tab='Holdings';render();window.scrollTo(0,0);
const a=R.add.length,u=R.upd.length;toast((a?a+' added':'')+(a&&u?', ':'')+(u?u+' updated':'')+' from CSV',()=>{S.assets=JSON.parse(bak);save();render()})}
async function hSaveCsv(name,csv){const data='\uFEFF'+csv;
try{const dl=window.claude&&typeof window.claude.use==='function'?await window.claude.use('downloads'):null;if(dl){await dl.save({filename:name,data});toast('Saved '+name);return}}
catch(e){if(e&&e.code==='declined')return;if(e&&e.code==='rate_limited'){toast('Please wait a moment and try again');return}}
try{const url=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);toast('Downloaded '+name);return}catch(e){}
text(name,csv)}
function importHoldings(){
open(`<h2>Import holdings from CSV</h2><p class="mu">Use the same columns as <b>Export CSV</b>: Holding Name, Category, Current Value, Yearly Addition, Monthly Addition, Addition Period, Expected Return (%), Value at Retirement. Only Holding Name, Current Value and Expected Return are required. Value at Retirement is calculated by the app and ignored.</p>
<p class="mu">Addition Period can be written like <b>till Mar 2035</b> (the last month of the additions) and, for maturing holdings, <b>Matures Mar 2030</b>. Leave it empty to run additions until retirement. A file saved by Export CSV imports as it is.</p>
<div class="tb" style="justify-content:flex-start;gap:8px;flex-wrap:wrap"><input type="file" id="hif" accept=".csv,text/csv,text/plain" aria-label="Choose a CSV file"><button type="button" id="hit">Download template</button></div>
<div class="hf1" style="margin:10px 0"><label for="him">If a holding with the same name already exists</label><select id="him"><option value="skip">Keep the existing one (skip the row)</option><option value="replace">Replace it with the CSV row (notes are kept)</option></select></div>
<textarea id="hix" rows="7" placeholder="…or paste the CSV text here" aria-label="CSV text" style="width:100%;font:12px/1.4 var(--ff)"></textarea>
<div id="hip" aria-live="polite" style="margin-top:8px"></div><div id="fe" class="er" role="alert"></div>
<div class="tb"><button type="button" id="cn">Cancel</button><button type="button" class="p" id="hig" disabled>Import</button></div>`);
const ta=$('#hix'),pv=$('#hip'),go=$('#hig');let R=null;
const L=(a,t)=>a.length?'<ul class="mu" style="margin:4px 0 0 18px;padding:0">'+a.slice(0,8).map(x=>'<li>Row '+x.row+' · '+esc(x.name)+': '+esc(x.msg)+'</li>').join('')+(a.length>8?'<li>…and '+(a.length-8)+' more</li>':'')+'</ul>':'';
function pre(){const t=ta.value;go.disabled=true;R=null;if(!t.trim()){pv.innerHTML='';return}
R=hImpParse(t,$('#him').value);if(R.fatal){pv.innerHTML='<div class="hw">'+esc(R.fatal)+'</div>';R=null;return}
const n=R.add.length+R.upd.length;go.disabled=!n;
pv.innerHTML='<div class="pvbox"><b>'+R.add.length+'</b> to add · <b>'+R.upd.length+'</b> to update · <b>'+R.skip.length+'</b> skipped · <b>'+R.err.length+'</b> with errors'+(n?'':'<div class="mu">Nothing can be imported yet.</div>')+'</div>'
+(R.err.length?'<div class="hw" style="margin-top:6px"><b>Not imported (fix and try again):</b>'+L(R.err)+'</div>':'')+(R.skip.length?'<div class="mu" style="margin-top:6px"><b>Skipped:</b>'+L(R.skip)+'</div>':'')
+(R.add.concat(R.upd).some(x=>x.note)?'<div class="mu" style="margin-top:6px"><b>Notes:</b>'+L(R.add.concat(R.upd).filter(x=>x.note).map(x=>({row:x.row,name:x.name,msg:x.note})))+'</div>':'')}
ta.addEventListener('input',pre);$('#him').addEventListener('change',pre);
$('#hif').addEventListener('change',e=>{const f=e.target.files&&e.target.files[0];if(!f)return;if(f.size>2e6){$('#fe').textContent=tr('That file is too large for a holdings list.',1);return}$('#fe').textContent='';const rd=new FileReader();rd.onload=()=>{ta.value=String(rd.result||'');pre()};rd.onerror=()=>{$('#fe').textContent=tr('Could not read that file.',1)};rd.readAsText(f)});
$('#hit').onclick=()=>hSaveCsv('Vriddhi-Holdings-Import-Template.csv',HIMP_TPL);
$('#cn').onclick=()=>dg.close();
go.onclick=()=>{if(!R)return;const r=R;dg.close();hImpApply(r)}}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#hcsvi'))importHoldings()});
document.addEventListener('click',e=>{const c=e.target.closest&&e.target.closest('#hg,[data-gh],[data-gh-all]');if(!c)return;const h=document.getElementById('hr');if(!h)return;
if(c.id==='hg'){UI.g=!UI.g;try{localStorage.setItem('vr-grp',UI.g?'1':'0')}catch(x){}render();return}
else if(c.hasAttribute('data-gh-all')){UI.gc=UI.gc||{};S.assets.forEach(x=>{UI.gc[x.cat]=c.dataset.ghAll!=='expand'})}
else{const k=c.getAttribute('data-gh');UI.gc=UI.gc||{};UI.gc[k]=!UI.gc[k]}
gcSave();h.innerHTML=holdRows();const fk=c.getAttribute&&c.getAttribute('data-gh'),all=c.getAttribute&&c.getAttribute('data-gh-all');if(fk||all){const sel=fk?'[data-gh="'+CSS.escape(fk)+'"]':'[data-gh-all="'+all+'"]',nb=h.parentElement.querySelector(sel);if(nb)nb.focus()}});
const matT=(x,s)=>{const m=matOf(x,S);return m?s+'Matures '+MSN[m.mo-1]+' '+x.mat:''};
const ayT=(x,s,fr)=>{const r=ayT0(x,s,fr);return fr&&typeof r==='string'?r.replace(/([A-Z][a-z]{2}) (\d{4}) \u2013 ([A-Z][a-z]{2}) (\d{4})/,'<span style="white-space:nowrap">$1 $2 \u2013 $3 $4</span>'):r},ayT0=(x,s,fr)=>{if(x.type)return'No additions';if(!x.add&&!x.madd)return'No additions';const e=entry(x,S),st=e.y*12+e.mo-1,t=mIx(x.mto);
if(t!=null&&x.madd>0&&!(x.add>0)){const f0=mIx(x.mfrom),sIx=f0!=null?Math.max(f0,st):st,n=t-sIx+1;return n<1?'None':n+(n>1?' months':' month')+s+(fr?MSN[sIx%12]+' '+Math.floor(sIx/12)+' \u2013 '+mfmt(x.mto):'till '+mfmt(x.mto))}
if(x.add>0&&!(x.madd>0)){let c=0,la=0,fa=0;for(let a=2;a<=Math.min(61,x.yrs);a++){const k=fyInfo(x,S,a);if(k.act&&k.yp){if(!c)fa=a;c++;la=a}}if(!c)return'None';const fy0=S.start+la-2,fyF=S.start+fa-2,am0=x.amon||4,lastT=MSN[am0-1]+' '+(am0>=4?fy0:fy0+1);return c+(c>1?' yearly deposits':' yearly deposit')+s+(fr?MSN[am0-1]+' '+(am0>=4?fyF:fyF+1)+' \u2013 '+lastT:'till '+lastT)}
const y=effYrs(x);if(y<2)return'None';const m=(S.start+y-1)*12+3-st;if(m<1)return'None';const yy=Math.floor(m/12),mm=m%12;return(yy?yy+(yy>1?' yrs':' yr'):'')+(yy&&mm?' ':'')+(mm?mm+' mo':'')+s+(fr?MSN[e.mo-1]+' '+e.y+' \u2013 Mar '+(S.start+y-1):'till 1 Apr '+(S.start+y-1))};
function holdingDetail(D,i){
const x=S.assets[i],current=D.rows[0].v[i],retirement=D.rows[D.ri],projected=retirement.v[i],deposits=(()=>{let n=0;if(!x.type)for(let a=2;a<=D.ri+1;a++){const q=fyInfo(x,S,a);if(q.act)n+=(q.yp?x.add:0)+(x.madd||0)*q.n}return n})(),
growth=projected-current-deposits,date=value=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(value||'');if(!m)return'Not set';const d=new Date(+m[1],+m[2]-1,+m[3]);return isNaN(d.getTime())?'Not set':d.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})},
notes=(x.comments||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))),tab=UI.hdt||'overview',
tabList=[['overview','Overview'],['contributions','Contributions'],['assumptions','Assumptions'],['history','Notes & history']],
chartRows=D.rows.slice(0,D.ri+1),values=chartRows.map(r=>r.v[i]),min=Math.min.apply(null,values),max=Math.max.apply(null,values),range=max-min||Math.max(Math.abs(max)*.1,1),
points=values.map((v,j)=>({x:84+(612*j/Math.max(1,values.length-1)),y:142-((v-min)/range)*112})),
line=points.map((p,j)=>(j?'L':'M')+p.x.toFixed(1)+','+p.y.toFixed(1)).join(' '),
area=points.length?line+' L'+points[points.length-1].x.toFixed(1)+',154 L'+points[0].x.toFixed(1)+',154 Z':'',
chart=chartRows.length>1?`<div class="hd-chart"><svg viewBox="0 0 720 180" role="img" aria-label="Estimated value forecast from current balance through retirement, values in lakh rupees"><title>Estimated value forecast</title><desc>Projected values from ${chartRows[0].year} through ${retirement.year}. This is an estimate, not historical performance.</desc><text class="hd-axis-label" x="2" y="34">${lk(max)}</text><text class="hd-axis-label" x="2" y="90">${lk(min+range/2)}</text><text class="hd-axis-label" x="2" y="146">${lk(min)}</text><line x1="80" y1="30" x2="704" y2="30"></line><line x1="80" y1="86" x2="704" y2="86"></line><line x1="80" y1="142" x2="704" y2="142"></line><path class="hd-area" d="${area}"></path><path class="hd-line" d="${line}"></path><circle class="hd-point" cx="${points[0].x.toFixed(1)}" cy="${points[0].y.toFixed(1)}" r="5"></circle><circle class="hd-point hd-point-end" cx="${points[points.length-1].x.toFixed(1)}" cy="${points[points.length-1].y.toFixed(1)}" r="5"></circle></svg><div class="hd-chart-labels"><span>Balance as of ${esc(date(x.edate))}</span><span>Estimated · age ${S.ret} (${retirement.year})</span></div><p class="mu">Forecast based on the contribution and return assumptions below. It is not a record of past performance.</p></div>`:'<div class="hd-empty">A retirement projection is not available for this holding yet.</div>',
interest=CMPS.find(c=>c[0]===x.cmp),schedule=ayT0(x,' · ',false),dateText=x.edate?date(x.edate):'Not set',
content={
overview:`<section class="hd-panel" id="hd-panel-overview" role="tabpanel" aria-labelledby="hd-tab-overview"><div class="hd-section"><div class="hd-section-head"><div><h2>Estimated value through retirement</h2><p class="mu">Forecast from the current balance date; this is not recorded value history.</p></div><span class="hd-tag">Estimate · ₹ lakh</span></div>${chart}</div><div class="hd-facts"><div><span>Category</span><b>${esc(x.cat)}${x.type?' · automatic':''}</b></div><div><span>Holding added</span><b>${esc(date(x.ca))}</b></div><div><span>Estimated change after additions</span><b>${f(growth)}</b></div></div></section>`,
contributions:`<section class="hd-panel" id="hd-panel-contributions" role="tabpanel" aria-labelledby="hd-tab-contributions"><h2>Contributions</h2>${x.type?'<p class="hd-empty">This holding is calculated automatically and has no contribution schedule.</p>':(x.add||x.madd)?`<div class="hd-facts">${x.madd?`<div><span>Monthly addition</span><b>${f(x.madd)}</b></div>`:''}${x.add?`<div><span>Yearly addition</span><b>${f(x.add)}</b></div>`:''}<div><span>Schedule</span><b>${esc(schedule||'No active addition period')}</b></div><div><span>Planned additions to retirement</span><b>${f(deposits)}</b></div></div>`:'<p class="hd-empty">No regular contributions are scheduled for this holding.</p>'}</section>`,
assumptions:`<section class="hd-panel" id="hd-panel-assumptions" role="tabpanel" aria-labelledby="hd-tab-assumptions"><h2>Growth assumptions</h2><div class="hd-facts"><div><span>Expected return</span><b>${(x.ret*100).toFixed(2)}% p.a.</b></div>${interest?`<div><span>Interest calculation</span><b>${esc(interest[1])}</b><small>${esc(interest[2])}</small></div>`:''}${x.mat?`<div><span>Maturity</span><b>${esc(matT(x,''))}</b></div>`:''}<div><span>Projection horizon</span><b>Through age ${S.ret} (${retirement.year})</b></div></div><p class="mu hd-caveat">Projections are estimates based on the assumptions shown. Actual returns may differ.</p></section>`,
history:`<section class="hd-panel" id="hd-panel-history" role="tabpanel" aria-labelledby="hd-tab-history"><div class="hd-section-head"><div><h2>Notes &amp; history</h2><p class="mu">Notes and available record dates for this holding.</p></div><button type="button" class="p" data-e="${i}" data-nt="1">Edit notes</button></div><div class="hd-record"><b>Record activity</b><span>Added ${esc(date(x.ca))}</span><span>Last updated ${esc(date(x.ma))}</span></div>${notes.length?`<div class="hd-notes">${notes.map(n=>`<article><time datetime="${esc(n.date)}">${esc(date(n.date))}</time><p>${esc(n.text)}</p></article>`).join('')}</div>`:'<p class="hd-empty">No notes yet. Add one to keep important context with this holding.</p>'}</section>`
}[tab]||'';
return`<div class="hd-page">
<div class="hd-top"><button type="button" class="hd-back" data-holding-back><span aria-hidden="true">←</span> Back to holdings</button><div class="hd-top-right"><span class="hd-kicker">PORTFOLIO <span aria-hidden="true">/</span> HOLDING DETAILS</span>${window.gppClientSelectHTML?gppClientSelectHTML():''}</div></div>
<header class="hd-head"><div class="hd-title"><span class="pill" style="--c:${CC[x.cat]}">${esc(x.cat)}${x.type?' · automatic':''}</span><h1 tabindex="-1">${escn(x.name)}</h1><p class="mu">Balance as of ${esc(dateText)}${x.ca?' · Added '+esc(date(x.ca)):''}</p></div><div class="hd-actions"><button type="button" class="p" data-e="${i}">Edit holding</button><a href="#" class="hyl hd-report" data-hy="${esc(String(x.id))}" role="button" aria-haspopup="dialog">Year-by-year report</a><button type="button" class="tbs d hd-delete" data-holding-delete="${i}">Delete</button></div></header>
<div class="hd-metrics"><article><span>Current value</span><b>${f(current)}</b><small>Balance as of ${esc(dateText)}</small></article><article><span>Total planned additions</span><b>${f(deposits)}</b><small>Through retirement, based on this schedule</small></article><article><span>Estimated value at retirement</span><b>${f(projected)}</b><small>Age ${S.ret} · ${retirement.year}</small></article></div>
<div class="hd-tabs" role="tablist" aria-label="Holding details">${tabList.map(t=>`<button type="button" role="tab" id="hd-tab-${t[0]}" aria-controls="hd-panel-${t[0]}" aria-selected="${tab===t[0]}" tabindex="${tab===t[0]?'0':'-1'}" data-hdtab="${t[0]}">${t[1]}${t[0]==='history'&&notes.length?` <span>${notes.length}</span>`:''}</button>`).join('')}</div>${content}</div>`
}
function holdQuery(){
const D=window.vrReportCalc(),rh=D.rows[D.hi],q=UI.q.toLowerCase();
let L=S.assets.map((x,i)=>({x,i,fv:rh.v[i],cur:D.rows[0].v[i]})).filter(o=>o.x.name.toLowerCase().includes(q)||String(o.x.cat||'').toLowerCase().includes(q));
const val=o=>UI.k==='yrs'?o.x.yrs:UI.k==='fv'?o.fv:UI.k==='cur'?o.cur:UI.k==='ret'?o.x.ret:UI.k==='add'?(o.x.type?0:(o.x.add||0)+(o.x.madd||0)*12):UI.k==='ca'?(o.x.ca||''):UI.k==='cat'?o.x.cat:o.x.name.toLowerCase();
L.sort((a,b)=>(val(a)>val(b)?1:val(a)<val(b)?-1:0)*UI.d);
const totCur=L.reduce((q,o)=>q+o.cur,0),totYrAdd=L.reduce((q,o)=>q+(o.x.type?0:(o.x.add||0)),0),totMoAdd=L.reduce((q,o)=>q+(o.x.type?0:(o.x.madd||0)),0),totAdd=L.reduce((q,o)=>q+(o.x.type?0:(o.x.add||0)+(o.x.madd||0)*12),0);
const ovCats=[],ovMap={};
L.forEach(o=>{const c=o.x.cat||'Other';if(!(c in ovMap)){ovMap[c]=ovCats.length;ovCats.push({cat:c,cur:0,count:0})}ovCats[ovMap[c]].cur+=o.cur;ovCats[ovMap[c]].count++});
ovCats.sort((a,b)=>b.cur-a.cur);
const OV_CAT_COLS={'Equity':'#2563eb','PF/PPF/SUK':'#dc2626','Gratuity':'#7c3aed','Fixed Deposit':'#f59e0b','Savings AC':'#059669','Savings':'#059669','Cash':'#059669','Fixed income':'#dc2626','Retirement':'#0d9488','Gold / Metal':'#eab308','Policy payouts':'#0891b2','Other':'#868e96'};
const OV_COLS=['#2563eb','#dc2626','#7c3aed','#f59e0b','#059669','#0891b2','#d6336c','#64748b'];
const ovUsed=new Set(),ovCol={};
ovCats.forEach(g=>{let col=(OV_CAT_COLS[g.cat]||CC[g.cat]||'').toLowerCase();if(!col||ovUsed.has(col))col=OV_COLS.find(k=>!ovUsed.has(k))||'#64748b';ovUsed.add(col);ovCol[g.cat]=col});
const colOf=cat=>ovCol[cat]||OV_CAT_COLS[cat]||CC[cat]||'#64748b';
return{D,L,totCur,totYrAdd,totMoAdd,totAdd,ovCats,colOf};
}
function holdOverviewHTML(){return''}
function holdRows(){
if(UI.hv!=null){const D=window.vrReportCalc(),i=S.assets.findIndex(x=>String(x.id)===String(UI.hv));if(i<0)UI.hv=null;else return holdingDetail(D,i)}
const {L,totCur,totYrAdd,totMoAdd,totAdd,colOf}=holdQuery();
if(!L.length)return`<div class="em">${S.assets.length?'No holdings match your search or filter.':'No holdings yet. Click “Add holding” to begin.'}</div>`;
const sortChev=k=>UI.k===k?`<span class="hp-sort-arr" aria-hidden="true">${UI.d>0?'<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m4 10 4-4 4 4"/></svg>':'<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m4 6 4 4 4-4"/></svg>'}</span>`:'';
const th=(k,t,cls='')=>`<th${cls?' class="'+cls+'"':''} aria-sort="${UI.k===k?(UI.d>0?'ascending':'descending'):'none'}"><button type="button" data-k="${k}"><span>${t}</span>${sortChev(k)}</button></th>`,sh=o=>totCur?o.cur/totCur*100:0;
const subLine=o=>{const parts=[];if((!UI.g||o.x.type)&&o.x.cat)parts.push(esc(o.x.cat));else if(o.x.mat)parts.push('Matures '+esc(String(o.x.mat)));const notes=(o.x.comments&&o.x.comments.length)?` <button type="button" class="ntb" data-e="${o.i}" data-nt="1" title="View notes" aria-label="View ${o.x.comments.length} notes for ${escn(o.x.name)}">📝 ${o.x.comments.length}</button>`:'';return parts.length||notes?`<div class="hp-subline"><span class="hp-category-label">${parts.join(' · ')}</span>${notes}</div>`:''};
const nm=o=>`<div class="nm"><div class="hp-holding-title"><b><a href="#" class="hyl" data-hy="${esc(String(o.x.id))}" role="button" aria-haspopup="dialog" title="View year-by-year report">${escn(o.x.name)}</a></b></div>${subLine(o)}</div>`;
const actIcon=d=>'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
const bt=o=>`<div class="hp-actions"><button type="button" class="tbs hp-act-icon" data-holding-view="${esc(String(o.x.id))}" aria-label="View ${escn(o.x.name)}" title="View holding">${actIcon('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>')}</button><button type="button" class="tbs hp-act-icon" data-e="${o.i}" aria-label="Edit ${escn(o.x.name)}" title="Edit holding">${actIcon('<path d="m15 5 4 4"/><path d="M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"/>')}</button><button type="button" class="tbs d hp-act-icon" data-x="${o.i}" aria-label="Delete ${escn(o.x.name)}" title="Delete holding">${actIcon('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/>')}</button></div>`;
const contribution=o=>{if(o.x.type)return`<span>${f(0)}</span>`;const yrAnn=(o.x.add||0)+(o.x.madd||0)*12;let lines='<span>'+f(yrAnn)+'</span>';if(o.x.madd)lines+='<span class="hp-recurring">Monthly: '+f(o.x.madd)+(o.x.add>0?' · Yearly: '+f(o.x.add):'')+(mwT(o.x)?'<small>'+esc(mwT(o.x))+'</small>':'')+'</span>';return'<div class="hp-contrib">'+lines+'</div>'};
/* build 119: group holdings by category (header with count, current value, yearly addition and share; click a header to collapse) */
if(UI.g===undefined){try{UI.g=localStorage.getItem('vr-grp')!=='0'}catch(e){UI.g=true}}UI.gc=UI.gc||{};
const grp=(Ls,fn,kind)=>{if(!UI.g)return Ls.map(fn);const gs=[],ix={};Ls.forEach(o=>{const c=o.x.cat;if(!(c in ix)){ix[c]=gs.length;gs.push({c,a:[]})}gs[ix[c]].a.push(o)});
const tc=Ls.reduce((q,o)=>q+o.cur,0)||1;gs.sort((a,b)=>b.a.reduce((q,o)=>q+o.cur,0)-a.a.reduce((q,o)=>q+o.cur,0));const out=[];
gs.forEach(g=>{const cur=g.a.reduce((q,o)=>q+o.cur,0),ad=g.a.reduce((q,o)=>q+(o.x.type?0:(o.x.add||0)+(o.x.madd||0)*12),0),cl=!!UI.gc[g.c],n=g.a.length,pc=(cur/tc*100).toFixed(1)+'%',col=colOf(g.c);
const garSvg=cl?'<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 4 4 4-4 4"/></svg>':'<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m4 6 4 4 4-4"/></svg>';
const lab=`<button type="button" class="gtg" data-gh="${esc(g.c)}" aria-expanded="${!cl}" title="${cl?'Expand':'Collapse'} ${esc(g.c)}"><span class="gar" aria-hidden="true">${garSvg}</span><span class="hp-gh-name">${esc(g.c)}</span><small>${n} holding${n===1?'':'s'} &bull; ${pc}</small></button>`;
out.push(kind==='t'?`<tr class="gh${cl?' is-collapsed':' is-open'}" style="--c:${col}"><td>${lab}</td><td class="hp-num">${f(cur)}</td><td class="hp-num">${f(ad)}</td><td class="hp-dash">—</td><td class="hp-dash">—</td><td class="hp-dash">—</td></tr>`:`<div class="hgh" style="--c:${col}">${lab}<b>${f(cur)}</b></div>`);
if(!cl)g.a.forEach(o=>out.push(fn(o)))});return out};
const rowCls=UI.g?' class="hp-child-row"':'';
return`<div class="ht tw" role="region" aria-label="Holdings table" tabindex="0"><table><thead><tr>${th('name','Holding')}${th('cur','Current value','hp-num')}${th('add','Yearly contribution','hp-num')}${th('yrs','Contribution','hp-num')}${th('ret','ROI','hp-num')}<th class="hp-action-heading">Action</th></tr></thead><tbody>
${grp(L,o=>`<tr${rowCls}><td>${nm(o)}</td><td class="hp-num">${f(o.cur)}</td><td class="hp-num">${contribution(o)}</td><td class="hp-num">${ayT(o.x,'<br>',1)}${matT(o.x,'<br>')}</td><td class="hp-num">${(o.x.ret*100).toFixed(2)}%</td><td class="hp-action-cell">${bt(o)}</td></tr>`,'t').join('')}
<tr class="t"><td>Total (${L.length} Active Holding${L.length===1?'':'s'})</td><td class="hp-num">${f(totCur)}</td><td class="hp-num"><span class="hp-total-contribution">${f(totAdd)}${window.rptInfo('Yearly additions: '+f(totYrAdd)+' · Monthly additions: '+f(totMoAdd)+' × 12. Total yearly contribution includes both amounts.','Yearly contribution breakdown')}</span></td><td></td><td></td><td></td></tr></tbody></table></div>
<div class="hc">${grp(L,o=>{const yrAnn=o.x.type?0:(o.x.add||0)+(o.x.madd||0)*12,pct=sh(o);return`<div class="hcard" style="--c:${colOf(o.x.cat)}"><div class="hh">${nm(o)}<div class="vv"><b>${f(o.cur)}</b><div class="mu">Current value</div></div></div><div class="hp-card-kpis"><div><span>Yearly contrib.</span><b>${f(yrAnn)}</b></div><div><span>ROI</span><b>${(o.x.ret*100).toFixed(2)}%</b></div><div><span>Share</span><b>${pct.toFixed(1)}%</b></div></div><div class="sbar"><i style="width:${Math.min(100,pct)}%;background:${colOf(o.x.cat)}"></i></div><details class="hp-kvd"><summary><span>${esc(ayT0(o.x,' · ',false))}${o.x.mat?' · Matures '+esc(String(o.x.mat)):''}</span><span class="hp-kvmore">Details</span></summary><div class="hp-kvd-child"><div class="kv"><span>Current value</span><b>${f(o.cur)}</b><span>Yearly addition</span><b>${o.x.type?f(0):f(o.x.add)}</b>${o.x.madd?'<span>Monthly addition</span><b>'+f(o.x.madd)+(mwT(o.x)?'<br><small class="mu">'+mwT(o.x)+'</small>':'')+'</b>':''}<span>Contribution</span><b>${ayT(o.x,' · ',1)}${matT(o.x,' · ')}</b><span>ROI</span><b>${(o.x.ret*100).toFixed(2)}% p.a.</b></div></div></details><div class="hp-card-actions">${bt(o)}</div></div>`},'c').join('')}
<div class="hcard hp-total"><div class="hh"><div><b>Total (${L.length} Active Holding${L.length===1?'':'s'})</b><div class="mu">Yearly contrib.: ${f(totAdd)}</div></div><div class="vv"><b>${f(totCur)}</b><div class="mu">Portfolio value</div></div></div></div></div>`}
function hold(){const n0=S.assets.length;UI.hc=null;if(!n0)return gpEmpty();if(UI.hv!=null){if(S.assets.some(x=>String(x.id)===String(UI.hv)))return`<div id="hr">${holdRows()}</div>`;UI.hv=null}
const ic=(d)=>'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
const headIcon='<span class="hp-head-badge" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M15 9.3a3 3 0 0 0-3-1.8h-.5a2.25 2.25 0 0 0 0 4.5h1a2.25 2.25 0 0 1 0 4.5H12a3 3 0 0 1-3-1.8"/><path d="M12 6.5v11"/></svg></span>';
const clientSel=window.gppClientSelectHTML?gppClientSelectHTML():(window.gppDashClient?gppDashClient():'');
return`<div class="hp-head"><button type="button" class="p hp-add" id="add"><span>+ Add holding</span></button><div class="hp-head-left">${headIcon}<div class="hp-ttl"><h1>Portfolio Holdings</h1><p>Wealth Management &amp; Assets</p></div></div>${clientSel?`<div class="hp-head-right">${clientSel}</div>`:''}</div><div class="card hp-card"><div class="hp-tools"><label class="hp-search"><span class="sr-only">Search holdings</span>${ic('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>')}<input id="q" type="search" placeholder="Search holdings..." aria-label="Search holdings" value="${esc(UI.q)}"></label><div class="hp-mob"><label class="sr-only" for="hsf">Sort holdings by</label><select id="hsf" aria-label="Sort holdings by">${[['name','Name'],['cur','Current value'],['fv','Value at retirement'],['add','Yearly contribution'],['yrs','Contribution period'],['ret','Expected return'],['ca','Date added'],['cat','Category']].map(([k,t])=>`<option value="${k}"${UI.k===k?' selected':''}>Sort: ${t}</option>`).join('')}</select><button type="button" id="hsd" class="hp-sd" aria-label="Toggle sort direction" title="Toggle sort direction">${UI.d>0?'▲':'▼'}</button><button type="button" id="htools" class="hp-tools-btn" aria-label="More holding tools" title="More holding tools" aria-expanded="${!!UI.tools}" aria-controls="hp-more">${ic('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>')}</button></div><div class="hp-more${UI.tools?' open':''}" id="hp-more"><div class="hp-sort"><button type="button" id="hg" class="hp-tgl" aria-pressed="${UI.g!==false}" aria-label="Group holdings by category" title="Group holdings by category">${ic('<path d="M12 3 3 8l9 5 9-5-9-5z"/><path d="M3 12.5l9 5 9-5"/><path d="M3 17l9 5 9-5"/>')}<span>Group by category</span></button>${UI.g?`<button type="button" class="hp-grp hp-grp-icon" data-gh-all="expand" aria-label="Expand all categories" title="Expand all categories">${ic('<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M16 3h3a2 2 0 0 1 2 2v3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M21 16v3a2 2 0 0 1-2 2h-3"/>')}</button><button type="button" class="hp-grp hp-grp-icon" data-gh-all="collapse" aria-label="Collapse all categories" title="Collapse all categories">${ic('<path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M16 3v3a2 2 0 0 0 2 2h3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/>')}</button>`:''}</div><div class="hp-portfolio-actions"><button type="button" id="mcat" class="hp-cat" aria-label="Manage categories" title="Add or manage categories">${ic('<path d="M4 6h16M4 12h16M4 18h10"/>')}<span>Categories</span></button><button type="button" id="hcsvi" class="hp-cat hp-csv hp-cat-icon" aria-label="Import CSV" title="Import holdings from a CSV file">${ic('<path d="M12 20V9M7 13l5-5 5 5M5 4h14"/>')}</button><button type="button" id="hcsv" class="hp-cat hp-csv hp-cat-icon" aria-label="Export CSV" title="Export holdings to a CSV file">${ic('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>')}</button></div></div></div><div id="hr">${holdRows()}</div></div>`}
function hin(n){if(n==null)return'—';n=Math.round(n);if(n<1)return'0';const p=[],c=Math.floor(n/1e7),l=Math.floor(n%1e7/1e5),t=Math.floor(n%1e5/1e3),r=n%1e3;if(c)p.push(c+' करोड़');if(l)p.push(l+' लाख');if(t)p.push(t+' हजार');if(r)p.push(r);return p.join(' ')}
const LK=new Intl.NumberFormat('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}),lk=n=>n==null?'—':LK.format(n/1e5);
const sh=s=>s.replace('School · Class ','School ').replace('College · Yr ','College ').replace(' of ','/');
function vrStateSig(s){if(!s)return'';var g=s.grat||{},ms=(s.members||[]).map(function(m){return m.name+':'+m.role+':'+m.age+':'+m.cls+':'+m.college}).join('|');
var as=(s.assets||[]).map(function(x){return [x.id,x.type||'',x.value,x.add,x.madd||0,x.ret,x.yrs,x.cmp||'',x.icr,x.amon||4,x.edate||'',x.mfrom||'',x.mto||'',x.yfrom||'',x.yto||'',x.mat||0].join(',')}).join(';');
var hasPolData=(s.policies&&s.policies.length)||s.polClients;
var pol=hasPolData&&typeof VRPolicy!=='undefined'&&VRPolicy&&VRPolicy.forState?JSON.stringify(VRPolicy.forState(s,'goal')):'';
return [s.start,s.end,s.ret,s.retP,g.basic,g.svc,g.rem,g.cap,ms,as,pol].join('#')}
window.vrReportCalc=function(){var sig=vrStateSig(S),c=window.__vrReportCalcCache;if(c&&c.state===S&&c.sig===sig)return c.value;var value=calc(S);window.__vrReportCalcCache={state:S,sig:vrStateSig(S),value:value};return value};
function repRows(){const mode=arguments[0];if(UI.rv==='sav')return window.repSavRows(mode);if(UI.rv==='int')return window.repIRows(mode);if(UI.rv==='month')return window.repMRows(mode);const SEL=repSel();if(SEL.none)return window.repNone();if(SEL.min){const D0=window.vrReportCalc();return window.repMin(D0.rows,{label:'As on',noun:'years',yr:true,lab:r=>'1 Apr '+r.year,hl:r=>r.a-1===D0.ri},mode)}const D=window.vrReportCalc(),A=S.assets,Ms=S.members,kids=Ms.map((m,i)=>m.role==='Child'?i:-1).filter(i=>i>=0),q=UI.rq.trim().toLowerCase(),nf=A.length===1||(UI.rcl&&UI.rcl.length===1),hideDupPF=A.length===1&&/pf\s*-?\s*post|pf\s*post\s*office/i.test(A[0].name),allIdx=A.map((x,i)=>i),N=D.rows.length,mt=D._meta,depAll=mt&&mt.N===N&&mt.len===A.length?mt.depShowAll:null;
let rc=D._repCache;
if(!rc){rc={cellInner:new Array(N+1),vAll:new Array(N+1),hay:new Array(N+1),hin:new Array(N+1),roiT:new Array(N+1)};Object.defineProperty(D,'_repCache',{value:rc,enumerable:false,configurable:true})}
const getDep=r=>depAll?(depAll[r.a]||0):depShow(r.a,null,N);
const monthlyIncome=r=>r.a>1?RCOLS.annualMonthlyIncome(r.chg-r.add,r.pay,allMat(allIdx,r,false)):null;
const key=(r,k)=>k==='a'||k[0]==='s'?r.a:k==='year'?r.year:k==='age'?r.age[0]:k==='tot'||k==='hi'?r.tot:k==='roi'?(rowRoi(r)||0):k==='chg'?r.chg:k==='add'?getDep(r):k==='pay'?r.pay:k==='ti'?polTiVal(r.a>1?r.chg-r.add:null,r.pay):k==='int'?(r.a>1?r.chg-r.add:-1e18):k==='mi'?(monthlyIncome(r)??-1e18):r.v[+k.slice(1)];
const getHin=r=>{let h=rc.hin[r.a];if(h===undefined){h=hin(r.tot);rc.hin[r.a]=h}return h};
const getRoiT=r=>{let t=rc.roiT[r.a];if(t===undefined){t=rowRoiTxt(r);rc.roiT[r.a]=t}return t};
const L=q?D.rows.filter(r=>{let hay=rc.hay[r.a];if(hay===undefined){hay=[r.a,r.year,fyl(r.year),r.age.join(' '),r.st.join(' '),r.tot,f(r.tot),getHin(r),getRoiT(r),...r.v.map(f)].join(' ').toLowerCase();rc.hay[r.a]=hay}return hay.includes(q)}):D.rows.slice();
if(UI.rk!=='a'||UI.rd<0)L.sort((x,y)=>{const a=key(x,UI.rk),b=key(y,UI.rk);return(a>b?1:a<b?-1:0)*UI.rd});
if(!L.length)return`<div class="em">No years match your search.</div>`;
const th=(k,t)=>`<th class="${k!=='year'&&k!=='hi'&&k[0]!=='s'?'rt-num':''}" aria-sort="${UI.rk===k?(UI.rd>0?'ascending':'descending'):'none'}"><button data-rk="${k}">${t}${UI.rk===k?(UI.rd>0?' ▲':' ▼'):''}</button></th>`;
const hasPol=VRPolicy.hasPayouts('goal');
const skipRc=!!window.__apSkipRc;
const nA=A.length;
const metaL=skipRc?null:new Array(L.length);
const trParts=new Array(L.length);
for(let ri0=0;ri0<L.length;ri0++){
  const r=L[ri0],yInt=r.a>1?r.chg-r.add:null,am=r.a>1&&allMat(allIdx,r,false),mi=r.a>1?RCOLS.annualMonthlyIncome(yInt,r.pay,am):null,dep=getDep(r),roiT=getRoiT(r),hinT=getHin(r);
  if(!skipRc)metaL[ri0]={r,yInt,am,mi,dep,roiT,hinT};
  let vCells='';
  if(!hideDupPF){
    vCells=rc.vAll[r.a];
    if(vCells===undefined){
      let ciArr=rc.cellInner[r.a];
      if(!ciArr){ciArr=new Array(nA);rc.cellInner[r.a]=ciArr}
      vCells='';
      for(let i=0;i<nA;i++){
        let ci=ciArr[i];
        if(ci===undefined){const val=r.v[i];ci='title="'+rf(val)+'">'+lk(val)+'</td>';ciArr[i]=ci}
        vCells+='<td '+ci;
      }
      rc.vAll[r.a]=vCells;
    }
  }
  let kCells='';
  for(let ki=0;ki<kids.length;ki++)kCells+='<td class="l">'+sh(r.st[kids[ki]])+'</td>';
  trParts[ri0]='<tr data-r="'+r.a+'" class="'+(r.a-1===D.ri?'a':'')+(UI.sel===r.a?' sel':'')+'" tabindex="0" aria-selected="'+(UI.sel===r.a)+'"><td class="rt-num">'+r.a+'</td><td class="nw">1 Apr '+r.year+'</td><td class="nw rt-num">'+r.age.join(' / ')+'</td>'+kCells+vCells+'<td class="nw">'+(r.a>1?(am?'-':rf(yInt)):'—')+'</td><td class="nw">'+(r.a>1?(mi==null?'-':rf(mi)):'—')+'</td>'+(hasPol?'<td class="nw">'+(r.pay>0?rf(r.pay):'—')+'</td><td class="nw"><b>'+polTiTxt(yInt,am,r.pay)+'</b></td>':'')+'<td class="nw" title="'+rf(r.tot)+'"><b>'+rf(r.tot)+'</b></td><td><b>'+roiT+'</b></td><td class="nw" title="'+rf(dep)+'">'+rf(dep)+'</td><td>'+(r.a>1?lk(r.chg):'—')+'</td><td class="l">'+hinT+'</td></tr>';
}
const tbl='<table class="rt"><tr>'+th('a','S.No')+th('year','As on')+th('age','Ages<br><span class="rt-sub">'+Ms.map(m=>escn(m.name)).join(' / ')+'</span>')+kids.map(k=>th('s'+k,escn(Ms[k].name)+'<br>stage')).join('')+A.map((x,i)=>hideDupPF?'':th('v'+i,escn(x.name))).join('')+th('int','Yearly<br>income (₹)')+th('mi','Monthly<br>income (₹)')+(hasPol?th('pay','Policy<br>payouts (₹)')+th('ti','Total<br>income (₹)'):'')+th('tot','Year end<br>balance (₹)')+th('roi','Blended<br>ROI')+th('add','Amount<br>Deposited (₹)')+th('chg','Change')+th('hi','Total (हिन्दी)')+'</tr>\n'+trParts.join('')+'</table>';
if(skipRc)return tbl;
return tbl+'\n<div class="rc">'+metaL.map(({r,yInt,am,mi,dep,roiT,hinT})=>`<details class="yc ${r.a-1===D.ri?'a':''}${UI.sel===r.a?' sel':''}" data-r="${r.a}"><summary><b>As on 1 Apr ${r.year}</b>${nf?'':' · '+fyl(r.year)} · Age ${r.age[0]}<br><span class="mu">Year end balance</span> <b>${f(r.tot)}</b><div class="mu">${hinT}</div></summary><div class="kv">
${Ms.map((m,k)=>`<span>${escn(m.name)}</span><b>Age ${r.age[k]}${m.role==='Child'?' · '+sh(r.st[k]):''}</b>`).join('')}
${hideDupPF?'':A.map((x,i)=>`<span>${escn(x.name)}</span><b>${rf(r.v[i])}</b>`).join('')}<span>Blended ROI</span><b>${roiT}</b><span>Yearly income</span><b>${r.a>1?(am?'-':rf(yInt)):'—'}</b><span>Monthly income</span><b>${r.a>1?(mi==null?'-':rf(mi)):'—'}</b>${hasPol?'<span>Policy payouts</span><b>'+(r.pay>0?rf(r.pay):'—')+'</b><span>Total income</span><b>'+polTiTxt(yInt,am,r.pay)+'</b>':''}<span>Amount deposited</span><b>${rf(dep)}</b><span>Yearly change</span><b>${r.a>1?rf(r.chg):'—'}</b></div></details>`).join('')+'</div>'}
const __vrRrDomCache=Object.create(null);
function vrRrDomKey(rv){
 if(rv!=='month'&&rv!=='int')return '';
 const rsel=UI.rsel?UI.rsel.join(','):'all';
 const rcl=UI.rcl?UI.rcl.join(','):'';
 const cSig=window.RCOLS&&typeof window.RCOLS.sig==='function'?window.RCOLS.sig(rv):'';
 const wide=typeof window!=='undefined'&&typeof window.innerWidth==='number'&&window.innerWidth>1040?'d':'m';
 return[rv,vrStateSig(S),rsel,rcl,UI.rq.trim().toLowerCase(),UI.rk,UI.rd,cSig,S.lang||'en',wide].join('||');
}
window.vrRrDomKey=vrRrDomKey;
window.vrClearRrDomCache=function(){delete __vrRrDomCache.month;delete __vrRrDomCache.int};
function stashRrDom(){
 const cur=typeof document!=='undefined'&&document.getElementById?document.getElementById('rr'):null;
 if(!cur||!cur.dataset||!cur.dataset.vrDomRv||!cur.dataset.vrDomKey||!cur.firstChild)return;
 const rv=cur.dataset.vrDomRv;
 if(rv!=='month'&&rv!=='int')return;
 const nodes=[];
 window.__vrStashingRr=true;
 try{while(cur.firstChild){const n=cur.firstChild;cur.removeChild(n);nodes.push(n)}}finally{window.__vrStashingRr=false}
 __vrRrDomCache[rv]={key:cur.dataset.vrDomKey,nodes:nodes,rv:rv};
}
function restoreRrDom(){
 const next=typeof document!=='undefined'&&document.getElementById?document.getElementById('rr'):null;
 if(!next||!next.dataset||!next.dataset.vrDomHit)return;
 const rv=next.dataset.vrDomHit;
 delete next.dataset.vrDomHit;
 const ent=__vrRrDomCache[rv];
 if(!ent||!ent.nodes||!ent.nodes.length||ent.key!==next.dataset.vrDomKey){
  next.innerHTML=tr(repRows());
  return;
 }
 for(let i=0;i<ent.nodes.length;i++)next.appendChild(ent.nodes[i]);
 ent.nodes.length=0;
 let hasTbl=false,hasRc=false;
 const ch=next.children;
 for(let i=0;i<ch.length;i++){
  const el=ch[i];
  if(el.tagName==='TABLE'&&el.classList&&el.classList.contains('rt')){
   hasTbl=true;
   const rs=el.rows;
   for(let ri=1;ri<rs.length;ri++){
    const row=rs[ri],want=UI.sel!=null&&+row.dataset.r===UI.sel;
    if(row.classList.contains('sel')!==want){row.classList.toggle('sel',want);row.setAttribute('aria-selected',String(want))}
   }
  }else if(el.classList&&el.classList.contains('rc')){
   hasRc=true;
   const ds=el.children;
   for(let di=0;di<ds.length;di++){
    const det=ds[di],want=UI.sel!=null&&+det.dataset.r===UI.sel;
    if(det.classList&&det.classList.contains('sel')!==want)det.classList.toggle('sel',want);
   }
  }
 }
 const wide=typeof window!=='undefined'&&typeof window.innerWidth==='number'&&window.innerWidth>1040;
 const mEl=document.getElementById('m');
 const isMax=!!(mEl&&mEl.classList&&mEl.classList.contains('vr-rmax'));
 if((wide||isMax)&&!hasTbl){
  const th=repRows('table');
  if(th)next.insertAdjacentHTML('afterbegin',tr(th));
 }else if(!wide&&!isMax&&!hasRc){
  const rh=repRows('rc');
  if(rh)next.insertAdjacentHTML('beforeend',tr(rh));
 }
}
window.vrStashRrDom=stashRrDom;
window.vrRestoreRrDom=restoreRrDom;
function updateRrInPlace(){
 const rr=$('#rr');if(!rr)return;
 const onAp=!!$('#m .ap-wrap');
 try{if(onAp)window.__apSkipRc=true;rr.innerHTML=repRows()}finally{window.__apSkipRc=false}
 if(rr.dataset&&rr.dataset.vrDomRv)rr.dataset.vrDomKey=vrRrDomKey(rr.dataset.vrDomRv);
}
function rep(){const MV=UI.rv==='month',IV=UI.rv==='int',A=S.assets,yr=x=>x.yrs;
if(UI.rv==='vdate'&&window.repValueOnDate)return window.repValueOnDate();
if(UI.rv==='ent'&&window.repEnt)return window.repEnt();
if(UI.rv==='sav'&&window.repSav)return window.repSav();
if(!A.length)return gpEmpty();
if(!MV&&!IV&&window.repAnnualPage)return window.repAnnualPage();
const SEL=repSel(),so=IV?window.repISort():SEL.min?[['a','S.No'],['year',MV?'Month':'As on'],...SEL.idx.map(i=>['v'+i,A[i].name]),...(MV?[['tot','Month end balance'],['roi','Blended ROI'],['add','Amount deposited'],['int','Interest earned']]:[['age','Age'],['tot','Year end balance'],['roi','Blended ROI'],['add','Amount deposited'],['int','Yearly income'],['mi','Monthly income'],['chg','Yearly change']])]:[['a','S.No'],['year',MV?'Month':'As on'],['age','Age'],['tot',MV?'Month end balance':'Year end balance'],['roi','Blended ROI'],['add','Amount deposited'],['int',MV?'Interest earned':'Yearly income'],...(MV?[]:[['mi','Monthly income']]),...(VRPolicy.hasPayouts('goal')?[['pay',MV?'Policy payout':'Policy payouts'],['ti','Total income']]:[]),['chg',MV?'Monthly change':'Yearly change'],...A.map((x,i)=>['v'+i,x.name])];
const domKey=(MV||IV)?vrRrDomKey(UI.rv):'';
const domHit=!!(domKey&&__vrRrDomCache[UI.rv]&&__vrRrDomCache[UI.rv].key===domKey&&__vrRrDomCache[UI.rv].nodes&&__vrRrDomCache[UI.rv].nodes.length);
const rrAttrs=(MV||IV?' class="mw"':'')+(domKey?' data-vr-dom-rv="'+UI.rv+'" data-vr-dom-key="'+esc(domKey)+'"':'')+(domHit?' data-vr-dom-hit="'+UI.rv+'"':'');
return`

<div class="card${MV||IV?' mp-card':''}"><div class="rph2" data-rpx><div class="rpt"><h2>${IV?'Interest &amp; Income Statement':MV?'Monthly Portfolio Projection':'Annual Portfolio Projection'}</h2>${window.rptInfo((IV?'Interest = Closing Balance − Opening Balance − Additions · Monthly Income = Interest ÷ 12 · ':'Formula: Closing Balance = (Previous Closing × (1 + Return)) + Yearly Additions · ')+(MV&&!IV?'Months run April to March. Holdings marked "Interest credited on 1 April" show deposits month by month and the interest in the March row (as on 1 April). Other holdings grow monthly. March always matches the Year-by-year report. ':'')+(IV?'Click a row to highlight it · Retired tag = year ending at your retirement age · header stays frozen while you scroll · table values in ₹ Lakh (hover for exact amount)':MV?'Click a row to highlight it · Retired tag = March (as on 1 Apr) of your retirement year · header stays frozen while you scroll · table values in ₹ Lakh (hover for exact amount)':'Click a row to highlight it · Retired tag = retirement year · table values in ₹ Lakh (hover for exact amount)'),'About this table')}</div>${window.gppClientSelectHTML?window.gppClientSelectHTML():''}${window.rptCsv?window.rptCsv('csv'):'<button type="button" id="csv" class="vr-ib vr-ib-csv" title="Copy as CSV" aria-label="Copy as CSV"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg></button>'}</div>
${MV||IV?'<div class="mp-ctrl-bar">':''}${window.rsDrops()}
<div class="tb"><input id="rq" type="search" placeholder="${MV?'Search month, year, age, amount…':IV?'Search FY, age, interest, amount…':'Search year, age, amount…'}" aria-label="Search forecast" value="${esc(UI.rq)}"><select id="rsf" aria-label="Sort by">${so.map(([k,t])=>`<option value="${k}" ${UI.rk===k?'selected':''}>Sort: ${esc(t)}</option>`).join('')}</select><button id="rsd" aria-label="Toggle sort direction">${UI.rd>0?'▲':'▼'}</button></div>${MV||IV?'</div>':''}
<div id="rr"${rrAttrs}>${domHit?'':repRows()}</div>
</div>`}
window.fyl=function(y){return'FY '+(y-1)+'-'+String(y).slice(-2)};
function syncHorizonForRet(){const a0=S.members[0].age,mx=S.start+Math.min(60,100-a0),maxRet=Math.min(100,a0+60);let r=Math.round(Number.isFinite(+S.retP)?+S.retP:+S.ret);if(!(r>a0))r=Math.min(maxRet,a0+1);if(r>maxRet)r=maxRet;S.ret=S.retP=r;if(r>a0+(S.end-S.start))S.end=Math.min(mx,S.start+(r-a0));fixEnd()}
const familyView=()=>({state:S,ui:UI,roles:ROLES,escape:esc,escapeName:escn,stage:stg,hasGoalClient:window.gppClientList?gppClientList().length>0:!!(S.gpp&&S.gpp.profiles&&Object.keys(S.gpp.profiles).length),clientName:window.gppActiveName?window.gppActiveName():(S.members&&S.members[0]?S.members[0].name:'Self'),formatMoney:f,formatCrore:cr});
const familyActions=()=>({state:S,roles:ROLES,makeMember:MB,field:fld,openDialog:open,closeDialog:()=>dg.close(),escape:esc,escapeName:escn,translate:tr,save:save,render:render,toast:toast,prepareSave:isSelf=>{MSG='';if(isSelf)syncHorizonForRet();const message=MSG;MSG='';return message},confirm:confirmBox,undo:undoer});
function gpFamilyPage(){const fv=familyView();return`<div class="rph gp-family-head"><div><h1>Family Info</h1></div>${window.gppClientSelectHTML?gppClientSelectHTML():''}</div>`+(window.VRFamily.goalProfileCard?window.VRFamily.goalProfileCard(fv):'')+window.VRFamily.page(fv)}
function pageBar(){
return UI.tab==='Holdings'&&UI.hv!=null&&S.assets.some(x=>String(x.id)===String(UI.hv))?'':`<div class="pb"><h1 class="pt">${UI.tab==='RP Reports'?'Reports':UI.tab==='Family'?'Family Info':UI.tab}</h1></div>`}
function render(){if(window.VR_PROD&&window.VRSB&&window.VR_ACCESS&&window.VR_ACCESS.error){$('#nav').innerHTML='';$('#m').innerHTML='<div class="card"><h2>Account access unavailable</h2><p class="er" role="alert">'+esc(window.VR_ACCESS.error)+'</p><p class="mu">Apply the latest supabase/schema.sql and deploy the manage-users Edge Function, then reload.</p></div>';return}
if(window.VR_PROD&&window.VR_ACCESS&&!canReadData()){if(canManageUsers())UI.tab='Users';else{$('#nav').innerHTML='';$('#m').innerHTML='<div class="card"><h2>Application access unavailable</h2><p class="mu">Your assigned user type does not include access to application data.</p></div>';return}}
const allowed=accessibleTabs();if(!allowed.includes(UI.tab)){if(!allowed.length){$('#nav').innerHTML='';$('#m').innerHTML='<div class="card"><h2>No sections available</h2><p class="mu">Your assigned user type does not have access to any application sections. Ask an administrator to update its permissions.</p></div>';return}UI.tab=allowed[0]}window.syncCats&&syncCats();stashRrDom();nav();TRD++;let h;try{const MOD=MODS().find(m=>m.tab===UI.tab);h=(MOD?MOD.bar():GP.includes(UI.tab)?(window.gppMBar?gppMBar():''):SET.includes(UI.tab)?'':pageBar())+(MOD?MOD.page():({Dashboard:dash,Holdings:hold,Reports:rep,Family:gpFamilyPage,Settings:()=>{const fv=familyView();return window.VRSettings.render({state:S,family:(window.VRFamily.goalProfileCard?window.VRFamily.goalProfileCard(fv):'')+window.VRFamily.page(fv),languages:LANGS,reportColumns:()=>window.rcolsUI?window.rcolsUI():'',snapshots:()=>window.snapUI?window.snapUI():'',colourTheme:()=>window.ccUI?window.ccUI():'',appearance:()=>window.lookUI?window.lookUI():''})},Help:()=>window.VRHelp.page(UI,esc,escn),'Retirement planner':()=>window.fhPage?fhPage():'','RP Reports':()=>window.fhReportTab?fhReportTab():'',Users:()=>window.usersTab?window.usersTab():''})[UI.tab]())+(MOD?MOD.nav():GP.includes(UI.tab)&&S.assets.length?gpNav():'')}finally{TRD--}$('#m').innerHTML=tr(h);restoreRrDom();setLang();theme();window.fhpBar&&fhpBar();const reportTab=$('#m .report-view-picker [aria-selected="true"]');if(reportTab&&reportTab.scrollIntoView)reportTab.scrollIntoView({block:'nearest',inline:'nearest'})}
function open(h){dg.className='';dg.innerHTML=tr(h,1);dg.showModal()}
const fld=(id,l,v,t='number',ex='')=>`<p><label for="${id}">${l}</label><input id="${id}" type="${t}" value="${esc(v)}" ${ex}></p>`;
const CI={'Equity':'🟢','Fixed income':'🔵','Retirement':'🟣','Gold / Metal':'🟡','Cash':'⚪','Other':'➕'};
window.catOpt=function(c,sel){return'<option value="'+esc(c)+'"'+(sel?' selected':'')+'>'+(CI[c]||'🔹')+' '+esc(c)+'</option>'};
const CMPS=[['ppf','PPF style','Interest credited on 1 April. Nothing compounds inside the year (EPF, PPF, Sukanya).'],['annual','Annual compounding','Interest added once a year on 31 March. Deposits join at year end.'],['monthly','Monthly compounding','Interest added every month (rate ÷ 12). Each deposit earns from the next month.'],['oa','On opening + additions','Interest = (opening + this year’s additions) × rate for the full year, credited in March; no day or month pro-rating.']];
function form(i){if(i==null&&S.assets.length>=60){toast('Maximum 60 holdings. Delete one to add another.');return}const x=i==null?A(0,'','Equity',0,0,.08,6):S.assets[i],g=x.type==='gratuity',rY=S.start+Math.max(0,S.ret-S.members[0].age),dMt=i==null?rY+'-03':'';
const hf=(id,l,v,ex)=>`<div class="hf1"><label for="${id}">${l}</label><input id="${id}" type="number" inputmode="decimal" value="${esc(v)}" ${ex||''}><small class="hh" id="${id}h"></small></div>`;
const body=g?`<p class="mu">Value is calculated automatically. Only the expected return can be edited.</p>`:
`<section class="hs"><h3>Current Investment</h3><div class="hg">${hf('fv','Current Value (₹)',x.value,'min=0 step=any')}<div class="hf1"><label for="fd">Balance As Of</label><input id="fd" type="date" value="${esc(x.edate||(S.start+'-04-01'))}"><small class="hh">Interest and deposits start from this date, so a mid-year date means fewer months in the first year.</small></div></div></section>
<section class="hs"><h3>Contribution</h3><p class="mu hn" id="frt">Retirement date: <b>1 Apr ${S.start+Math.max(0,S.ret-S.members[0].age)}</b> (age ${S.ret}) &middot; for information only. Contributions follow the From / Until months you set below, so changing the retirement age later does not change this holding unless you edit it.</p><div class="hf1"><label id="fkl">Contribution Type</label><div class="cmp" role="radiogroup" aria-labelledby="fkl"><label class="cc"><input type="radio" name="fk" value="monthly" ${x.kind==='yearly'?'':'checked'}><span><b>Monthly contribution</b><small>Same amount every month</small></span></label><label class="cc"><input type="radio" name="fk" value="yearly" ${x.kind==='yearly'?'checked':''}><span><b>Yearly contribution</b><small>Once a year, in the month you choose</small></span></label></div></div>${x.kind==='both'?'<p class="hw">This holding has both monthly and yearly additions (older format). Saving keeps only the contribution type selected here.</p>':''}
<div class="hg" id="bm">${hf('fo','Monthly Addition (₹)',x.madd||0,'min=0 step=any')}<div class="hf1"></div><div class="hf1"><label for="fmf">Monthly Addition From</label><input id="fmf" type="month" value="${esc(x.mfrom||'')}"></div><div class="hf1"><label for="fmt">Monthly Addition Until</label><input id="fmt" type="month" value="${esc(x.mto||dMt)}"><small class="hh">Default: retirement date (1 Apr ${rY}), so the last month is Mar ${rY}. Change it if needed.</small></div><p class="mu hn" id="minfo" aria-live="polite" style="grid-column:1/-1;margin:0;font-weight:600"></p></div>
<div id="by" hidden><div class="hg">${hf('fa','Yearly Addition (₹)',x.add||0,'min=0 step=any')}<div class="hf1"></div><div class="hf1"><label for="fyf">Yearly Addition From (year)</label><input id="fyf" type="number" inputmode="numeric" min="1990" max="2200" step="1" placeholder="e.g. ${S.start}" value="${esc((x.yfrom||'').slice(0,4))}"></div><div class="hf1"><label for="fyt">Yearly Addition Until (year)</label><input id="fyt" type="number" inputmode="numeric" min="1990" max="2200" step="1" placeholder="e.g. ${S.start+5}" value="${esc((x.yto||'').slice(0,4)||(i==null?String(rY-1):''))}"><small class="hh" id="fyth"></small></div></div><div class="hf1" id="hy"><label id="faml">Paid In Month</label><div class="mch" role="radiogroup" aria-labelledby="faml">${MNL.map((n,k)=>`<label class="mc" title="${n}"><input type="radio" name="fam" value="${k+1}" ${(x.amon||4)===k+1?'checked':''}><span>${n.slice(0,3)}</span></label>`).join('')}</div></div><p class="mu hn" id="yinfo" aria-live="polite" style="margin-top:8px;font-weight:600"></p></div><p class="mu hn">Monthly: leave <b>From</b> empty to start from the Balance As Of date; <b>Until</b> is required. Yearly: enter the first and last <b>year</b>; the deposit is made in the Paid In Month of each year.</p></section>`;
const grow=`<section class="hs"><h3>Growth Assumptions</h3>${hf('fr','Expected Return (% p.a.)',+(x.ret*100).toFixed(3),'min=0 max=50 step=any')}${g?'':`<div class="hf1"><label for="fmat">Maturity Year (optional)</label><input id="fmat" type="number" inputmode="numeric" min="1990" max="2200" step="1" placeholder="e.g. ${S.start+6}" value="${esc(x.mat||'')}"><small class="hh" id="fmath"></small></div><div class="hf1"><label id="fcml">Interest Calculation</label><div class="cmp" role="radiogroup" aria-labelledby="fcml">${CMPS.map(c=>`<label class="cc"><input type="radio" name="fcm" value="${c[0]}" ${x.cmp===c[0]?'checked':''}><span><b>${c[1]}</b><small>${c[2]}</small></span></label>`).join('')}</div></div>`}</section>`;
const wantN=!!window.__openNotes;window.__openNotes=false;
const nts=`<section class="hs ntsec"><h3>Notes &amp; History <span id="ntn" class="ntn"></span></h3><p class="mu ntl0">Dated comments for this holding only. They are saved when you click Save Holding.</p><div id="ntx"><div class="ntf"><div class="hf1"><label for="ntt">Note</label><textarea id="ntt" rows="3" maxlength="500" placeholder="e.g. Raised the SIP after bonus, switched fund, interest rate revised…"></textarea><small class="hh" id="ntc">0 / 500</small></div><div class="ntr"><div class="hf1"><label for="ntd">Date</label><input id="ntd" type="date" value="${todayStr()}" min="1990-01-01" max="2200-12-31"></div><button type="button" class="p" id="nta">Add Comment</button></div><div class="er" id="nte" role="alert"></div></div><div class="ntl" id="ntl" role="list" aria-label="Comment history"></div></div></section>`;
open(`<form id="fm" novalidate><h2>${i==null?'Add':'Edit'} Holding</h2>${i==null?'':'<div class="tsx">'+esc(stampTxt(x))+'</div>'}<section class="hs"><h3>Holding Details</h3><div class="hg"><div class="hf1"><label for="fn">Name</label><input id="fn" type="text" value="${escn(x.name)}" maxlength=40 required></div><div class="hf1"><label for="fc">Category</label><select id="fc">${CATS.map(c=>catOpt(c,c===x.cat)).join('')}<option value="__new">＋ New category…</option></select></div><div class="hf1"><label for="fed">Entry date</label><input id="fed" type="date" value="${x.ca?ymdLoc(x.ca):(i==null?todayStr():'')}" min="1990-01-01" max="${todayStr()}"><small class="hh">When you added this holding. It does not change any calculation.</small></div></div></section>${body}${grow}${nts}<div id="hp" class="pvbox" aria-live="polite"></div><div id="fe" class="er" role="alert"></div><div class="tb"><button type="button" id="cn">Cancel</button><button class="p">Save Holding</button></div></form>`);
dg.classList.add('hf');$('#cn').onclick=()=>dg.close();$('#fn').focus();window.form=form;
/* Notes & History: kept as a draft until "Save Holding" */
let cmts=cmClean(x.comments),edId=null,delId=null;const NT_MAX=500,NT_PER=100,NT_TOT=100000;
const ntChars=()=>S.assets.reduce((t,a,j)=>j===i?t:t+(a.comments||[]).reduce((u,c)=>u+c.text.length,0),0)+cmts.reduce((u,c)=>u+c.text.length,0);
const ntFmt=d=>(+d.slice(8))+' '+MSN[+d.slice(5,7)-1]+' '+d.slice(0,4);
const ntOk=(d)=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&+d.slice(0,4)>=1990&&+d.slice(0,4)<=2200;
const ntCard=c=>`<article class="ntc" role="listitem" data-nid="${esc(c.id)}"><div class="nth"><time datetime="${c.date}">${ntFmt(c.date)}</time>${c.date===todayStr()?'<span class="ntg">Today</span>':''}</div><p class="ntp">${esc(c.text)}</p><div class="nta2"><button type="button" class="tbs" data-ned="${esc(c.id)}">Edit</button><button type="button" class="tbs d" data-ndl="${esc(c.id)}">${delId===c.id?'Confirm delete':'Delete'}</button></div></article>`;
const ntEdit=c=>`<article class="ntc ntedit" role="listitem" data-nid="${esc(c.id)}"><div class="hf1"><label>Date</label><input type="date" class="nted" value="${c.date}" min="1990-01-01" max="2200-12-31"></div><div class="hf1"><label>Note</label><textarea class="nttx" rows="3" maxlength="500">${esc(c.text)}</textarea></div><div class="er nterr" role="alert"></div><div class="nta2"><button type="button" class="tbs p" data-nsv="${esc(c.id)}">Save</button><button type="button" class="tbs" data-nca="1">Cancel</button></div></article>`;
function ntRender(){const L=$('#ntl');if(!L)return;const arr=cmts.map((c,k)=>({c:c,k:k})).sort((a,b)=>a.c.date<b.c.date?1:a.c.date>b.c.date?-1:b.k-a.k);
$('#ntn').textContent=cmts.length?'('+cmts.length+')':'';
L.innerHTML=arr.length?arr.map(o=>o.c.id===edId?ntEdit(o.c):ntCard(o.c)).join(''):'<div class="ntm">No notes yet. Add one above, for example a rate change, a top-up or why you bought this holding.</div>'}
function ntAdd(){const t=$('#ntt'),d=$('#ntd'),e=$('#nte'),text=t.value.replace(/\r\n?/g,'\n').trim();e.textContent='';
if(!text){e.textContent='Write a note first.';t.focus();return}
if(!ntOk(d.value)){e.textContent='Choose a valid date (year 1990 to 2200).';d.focus();return}
if(cmts.length>=NT_PER){e.textContent='A holding can have up to '+NT_PER+' notes. Delete an older one first.';return}
if(ntChars()+text.length>NT_TOT){e.textContent='Notes limit reached ('+NT_TOT.toLocaleString('en-IN')+' characters across all holdings). Delete or shorten older notes.';return}
cmts.push({id:'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),date:d.value,text:text});t.value='';$('#ntc').textContent='0 / '+NT_MAX;delId=null;ntRender();t.focus()}
function ntSave(id,card){const d=card.querySelector('.nted').value,text=card.querySelector('.nttx').value.replace(/\r\n?/g,'\n').trim(),e=card.querySelector('.nterr');
if(!text){e.textContent='A note cannot be empty. Delete it instead.';return}
if(!ntOk(d)){e.textContent='Choose a valid date (year 1990 to 2200).';return}
const c=cmts.find(z=>z.id===id);if(!c)return;if(ntChars()-c.text.length+text.length>NT_TOT){e.textContent='Notes limit reached across all holdings.';return}
c.date=d;c.text=text;edId=null;ntRender()}
const nx=$('#ntx');
nx.addEventListener('click',e=>{const b=e.target.closest('button');if(!b){if(delId){delId=null;ntRender()}return}
if(b.id==='nta'){ntAdd();return}
if(b.dataset.ned){edId=b.dataset.ned;delId=null;ntRender();const t=nx.querySelector('.nttx');if(t)t.focus();return}
if(b.dataset.nca){edId=null;ntRender();return}
if(b.dataset.nsv){ntSave(b.dataset.nsv,b.closest('.ntc'));return}
if(b.dataset.ndl){const id=b.dataset.ndl;if(delId===id){cmts=cmts.filter(z=>z.id!==id);delId=null;if(edId===id)edId=null}else delId=id;ntRender();return}
if(delId){delId=null;ntRender()}});
nx.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const t=e.target;
if(t.id==='ntd'){e.preventDefault();ntAdd()}
else if(t.id==='ntt'&&(e.ctrlKey||e.metaKey)){e.preventDefault();ntAdd()}
else if(t.classList&&t.classList.contains('nted')){e.preventDefault();ntSave(t.closest('.ntc').dataset.nid,t.closest('.ntc'))}
else if(t.classList&&t.classList.contains('nttx')&&(e.ctrlKey||e.metaKey)){e.preventDefault();ntSave(t.closest('.ntc').dataset.nid,t.closest('.ntc'))}});
$('#ntt').addEventListener('input',e=>{$('#ntc').textContent=e.target.value.length+' / '+NT_MAX});
const ntGo=()=>{const t=dg.querySelector('[data-wzs="5"]');if(t)t.click()};
ntRender();
if(wantN)requestAnimationFrame(()=>requestAnimationFrame(()=>{ntGo()}));
function vf(){const er=[],nm=$('#fn').value.trim(),r=+$('#fr').value;
if(!nm||nm.length>40)er.push('Name is required (max 40 characters).');
if(S.assets.some((y,j)=>j!==i&&y.name.toLowerCase()===nm.toLowerCase()))er.push('A holding with this name already exists.');
if(!(r>=0&&r<=50))er.push('Return must be between 0 and 50%.');
let v=0,a=0,y=x.yrs,mo=0,ed='',am=4,cm='annual',mf='',mt='',yf='',yt='',k='',mx=0;
if(!g){const kk=dg.querySelector('input[name=fk]:checked');k=kk&&kk.value==='yearly'?'yearly':'monthly';v=+$('#fv').value;ed=vd($('#fd').value);const ch=dg.querySelector('input[name=fam]:checked'),cc=dg.querySelector('input[name=fcm]:checked');am=ch?+ch.value:4;cm=cc?cc.value:'annual';
if(k==='monthly'){mo=+$('#fo').value;mf=vm($('#fmf').value);mt=vm($('#fmt').value)}else{a=+$('#fa').value;const yy=v=>{const n=Math.round(+v);return v!==''&&n>=1990&&n<=2200?n:null},y1=yy($('#fyf').value),y2=yy($('#fyt').value);yf=y1!=null?y1+'-01':'';yt=y2!=null?y2+'-12':''}
y=yrsOf({madd:mo,add:a,mto:mt,yto:yt},S);{const mv=($('#fmat')||{}).value;if(mv!==''&&mv!=null){const q=Math.round(+mv);if(!(q>=1990&&q<=2200))er.push('Maturity Year must be a year between 1990 and 2200.');else mx=q}}
if(!(v>=0)||!(a>=0)||!(mo>=0))er.push('Value and additions must be 0 or more.');if(v>1e12||a>1e12||mo>1e12)er.push('Value and additions cannot exceed ₹1,00,000 crore.');if(!ed)er.push('Enter a valid Balance As Of date.');
if(ed){const e0=entry({edate:ed},S),eIx=e0.y*12+e0.mo-1;if(mx&&mx<=e0.y)er.push('Maturity Year must be after the Balance As Of year ('+e0.y+').');
if(mo>0){const f0=mIx(mf),t0=mIx(mt);if(t0==null)er.push('Select the "Monthly Addition Until" month.');else if(f0!=null&&t0<f0)er.push('"Monthly Addition Until" cannot be before "From".');else if(f0!=null&&f0<eIx)er.push('"Monthly Addition From" cannot be before the Balance As Of month (earlier deposits are already in the current value).');else if(t0<eIx)er.push('"Monthly Addition Until" cannot be before the Balance As Of month.')}
if(a>0){const f0=mIx(yf),t0=mIx(yt);if(t0==null)er.push('Enter the "Yearly Addition Until" year.');else if(f0!=null&&t0<f0)er.push('"Yearly Addition Until" year cannot be before "From".');else if(f0!=null&&Math.floor(f0/12)<e0.y)er.push('"Yearly Addition From" year cannot be before the Balance As Of year (earlier deposits are already in the current value).');else{const tp=A(0,'','Equity',0,a,0,y,undefined,0,am,ed,false,'','','annual',false,0,'','','yearly',yf,yt);let c=0;for(let q=2;q<=Math.min(61,y);q++){const z=fyInfo(tp,S,q);if(z.act&&z.yp)c++}if(!c)er.push('No yearly deposit falls between these years. Check the Paid In Month and the From / Until years.')}}}}
return{er,nm,r,v,a,y,mo,ed,am,cm,mf,mt,yf,yt,k,mx}}
const mk=o=>A(i==null?Date.now():x.id,o.nm,$('#fc').value,o.v,o.a,o.r/100,Math.round(o.y),x.type,o.mo,o.am,o.ed,o.cm==='ppf',o.mf,o.mt,o.cm,false,0,'','',g?'':o.k,o.yf,o.yt,g?0:o.mx,cmts);
function upd(){const h=(id,t)=>{const e=$('#'+id+'h');if(e)e.textContent=t};
if(!g){const m=v=>v>0?f(v)+' · '+cr(v):'';h('fv',m(+$('#fv').value));h('foh',m(+$('#fo').value));h('fo',m(+$('#fo').value));h('fa',m(+$('#fa').value));{const sk=PFRE.test($('#fn').value)&&/SUK/i.test($('#fn').value);if(sk&&+$('#fa').value>150000)h('fa','⚠ Sukanya allows at most ₹1,50,000 a year. '+m(+$('#fa').value))}
$('#hy').classList.toggle('off',!(+$('#fa').value>0));const kc=dg.querySelector('input[name=fk]:checked'),ky=!!kc&&kc.value==='yearly';$('#bm').hidden=ky;$('#by').hidden=!ky}
{const eh=$('#fmath');if(eh){const mv=Math.round(+$('#fmat').value),ed2=vd($('#fd').value),e2=ed2?entry({edate:ed2},S):null;eh.textContent=!$('#fmat').value?'Leave empty if it does not mature. For an FD, enter the year it matures.':(e2&&mv>e2.y&&mv<=2200?'Matures on '+e2.d+' '+MNL[e2.mo-1].slice(0,3)+' '+mv+' (same day and month as Balance As Of). Interest stops then and the maturity amount stays in your total with no further growth.':'')}}
const b=$('#hp');if(g){b.innerHTML='';return}
const o=vf();
if(o.er.length){b.innerHTML='<div class="hw">'+esc(o.er.join(' '))+'</div>';return}
const n=mk(o),T=JSON.parse(JSON.stringify(S));if(i==null)T.assets.push(n);else T.assets[i]=n;const ix=i==null?T.assets.length-1:i,D=calc(T);
let dep=0,cm=0,cy=0,la=0;for(let a=2;a<=D.rows.length;a++){const k=fyInfo(n,T,a);if(k.act){cm+=k.n;if(k.yp&&n.add>0){cy++;la=a}dep+=(k.yp?n.add:0)+n.madd*k.n}}
const L=[];if(n.madd>0)L.push(['Monthly deposits',cm+' × '+f(n.madd)]);if(n.add>0){L.push(['Yearly deposits',cy+' × '+f(n.add)]);if(la){const fy0=S.start+la-2;L.push(['Last yearly deposit',MNL[n.amon-1].slice(0,3)+' '+(n.amon>=4?fy0:fy0+1)])}}if(dep>0){L.push(['Total additions',cr(dep)]);const li=Math.min(D.rows.length,Math.max(1,Math.round(n.yrs)));L.push(['Value on 1 Apr '+D.rows[li-1].year,cr(D.rows[li-1].v[ix])])}
const rr=D.rows[D.ri];L.push(['Value at retirement (age '+S.ret+', '+rr.year+')',cr(rr.v[ix])]);
b.innerHTML='<div class="pvt">Preview</div>'+L.map(r=>'<div class="pvr"><span>'+esc(r[0])+'</span><b>'+esc(r[1])+'</b></div>').join('')}
const fm=$('#fm'),nq=e=>!(e.target&&e.target.closest&&e.target.closest('#ntx'));fm.addEventListener('input',e=>{if(nq(e))upd()});fm.addEventListener('change',e=>{if(nq(e))upd()});
let yTouched=false;{const fyt0=$('#fyt');if(fyt0)fyt0.addEventListener('input',()=>{yTouched=true})}
function mi(){const el=$('#minfo');if(!el)return;const kk=dg.querySelector('input[name=fk]:checked');if(kk&&kk.value==='yearly'){el.textContent='';return}
const f0=mIx($('#fmf').value),t0=mIx($('#fmt').value),ed=vd($('#fd').value),e0=ed?entry({edate:ed},S):null,eIx=e0?e0.y*12+e0.mo-1:null,st=f0!=null?f0:eIx;
if(t0==null){el.textContent='Select the Until month to see when the monthly additions are paid.';return}
if(st==null||t0<st){el.textContent='No monthly addition falls in this range (deposits before the Balance As Of month are already in the current value).';return}
const fy=ix=>{const y=Math.floor(ix/12),m=ix%12+1,f=m>=4?y:y-1;return'FY '+f+'-'+String(f+1).slice(-2)},lb=ix=>MSN[ix%12]+' '+Math.floor(ix/12)+' ('+fy(ix)+')',n=t0-st+1;
el.textContent='Addition period: '+(n>1?'From '+lb(st)+' to '+lb(t0):lb(st))+' \u00b7 '+n+' monthly deposit'+(n>1?'s':'')+'.'}
function yi(){const el=$('#yinfo');if(!el)return;const kk=dg.querySelector('input[name=fk]:checked');if(!kk||kk.value!=='yearly'){el.textContent='';return}
const ch=dg.querySelector('input[name=fam]:checked'),am=ch?+ch.value:4,dY=am>=4?rY-1:rY;if(i==null&&!yTouched)$('#fyt').value=dY;const th2=$('#fyth');if(th2)th2.textContent='Default: retirement date (1 Apr '+rY+'), so the last deposit is '+MNL[am-1].slice(0,3)+' '+dY+'. Change it if needed.';const nn=v=>{const q=Math.round(+v);return v!==''&&q>=1990&&q<=2200?q:null},y1=nn($('#fyf').value),y2=nn($('#fyt').value),ed=vd($('#fd').value);
if(y2==null){el.textContent='Enter the Until year to see when each yearly addition will be paid.';return}
const e0=ed?entry({edate:ed},S):null,eIx=e0?e0.y*12+e0.mo-1:-1,st=y1!=null?y1:(e0?e0.y:S.start),L=[];
for(let y=st;y<=y2;y++){if(y*12+am-1>=eIx)L.push(y)}
if(!L.length){el.textContent='No yearly addition falls in this range (deposits before the Balance As Of date are already in the current value).';return}
const mn=MNL[am-1].slice(0,3),fy=y=>{const f=am>=4?y:y-1;return'FY '+f+'-'+String(f+1).slice(-2)},lb=y=>mn+' '+y+' ('+fy(y)+')';
el.textContent='Addition period: '+(L.length>1?'From '+lb(L[0])+' to '+lb(L[L.length-1]):lb(L[0]))+' \u00b7 '+L.length+' yearly deposit'+(L.length>1?'s':'')+', paid in '+MNL[am-1]+'.'}
fm.addEventListener('input',()=>{yi();mi()});fm.addEventListener('change',()=>{yi();mi()});yi();mi();
let touched=false;dg.querySelectorAll('input[name=fcm]').forEach(r=>r.addEventListener('change',()=>{touched=true}));
$('#fn').addEventListener('input',()=>{if(!touched&&PFRE.test($('#fn').value)){const r=dg.querySelector('input[name=fcm][value=ppf]');if(r)r.checked=true}});
upd();
fm.onsubmit=e=>{e.preventDefault();
if($('#ntt').value.trim()){$('#fe').textContent=tr('You have a note that has not been added. Click "Add Comment" to keep it, or clear the note box.',1);ntGo();$('#ntt').focus();return}
if(edId){$('#fe').textContent=tr('Finish editing your note (Save or Cancel) before saving the holding.',1);ntGo();return}
const o=vf();if(o.er.length){$('#fe').textContent=tr(o.er.join(' '),1);return}
const n=mk(o),now=new Date().toISOString();n.ma=now;n.ca=i==null?now:(x.ca||'');const ev=(($('#fed')||{}).value||'').trim();if(ev){if(!/^\d{4}-\d\d-\d\d$/.test(ev)||isNaN(new Date(ev))||ev>todayStr()||ev<'1990-01-01'){$('#fe').textContent=tr('Entry date must be a real date, not in the future.',1);return}if(!(x.ca&&ymdLoc(x.ca)===ev)&&!(i==null&&ev===todayStr())){const q=ev.split('-');n.ca=new Date(+q[0],+q[1]-1,+q[2],12,0,0).toISOString()}}if(i==null)S.assets.push(n);else S.assets[i]=n;save();dg.close();if(GP.includes(UI.tab))UI.tab='Holdings';render();window.scrollTo(0,0);toast(i==null?'Holding added':'Holding updated')}}
function text(title,t,apply){open(`<h2>${esc(title)}</h2><textarea id="tx" rows="9" ${apply?'':'readonly'} aria-label="${esc(title)}">${esc(t)}</textarea><div id="fe" class="er" role="alert"></div><div class="tb">${apply?'<button class="p" id="ap">Apply</button>':'<button class="p" id="cp">Copy</button>'}<button type="button" id="cn" class="vr-ib vr-ib-close" title="Close" aria-label="Close"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></div>`);
$('#cn').onclick=()=>dg.close();const ta=$('#tx');ta.focus();if(!apply)ta.select();
if(apply)$('#ap').onclick=()=>{try{apply(ta.value);dg.close()}catch(e){$('#fe').textContent=tr(e.message,1)}};
else $('#cp').onclick=async()=>{try{await navigator.clipboard.writeText(t)}catch(e){ta.select();document.execCommand('copy')}toast('Copied')}}
function confirmBox(msg,go){open(`<h2>Please confirm</h2><p>${esc(msg)}</p><div class="tb"><button class="d" id="ok">Yes, continue</button><button class="p" id="cn">Cancel</button></div>`);$('#cn').onclick=()=>dg.close();$('#ok').onclick=()=>{dg.close();go()}}
const M=$('#m');
M.addEventListener('keydown',e=>{const tab=e.target.closest&&e.target.closest('[data-hdtab]');if(!tab)return;const tabs=[...tab.parentElement.querySelectorAll('[data-hdtab]')],i=tabs.indexOf(tab);let next=-1;if(e.key==='ArrowRight')next=(i+1)%tabs.length;else if(e.key==='ArrowLeft')next=(i-1+tabs.length)%tabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;if(next>=0){e.preventDefault();tabs[next].click()}});
function readOnly(){const a=window.VR_ACCESS;return !!(window.VR_PROD&&window.VRSB&&a&&!a.error&&(a.permissions||[]).indexOf('write_data')<0)}
function allowReadOnlyControl(target,eventType){if(eventType==='click'){const b=target.closest&&target.closest('button');if(!b)return true;
return !!b.matches('[data-gptab],[data-go],[data-k],[data-rk],[data-ek],[data-vod],[data-vod-sort],[data-vpsort],[data-fk],[data-rv],[data-ptab],[data-page],[data-sn="search"],[data-sn="clear"],[data-sn="view"],[data-holding-view],[data-holding-back],[data-hp-menu],[data-hp-exp],[data-hp-tune],[data-hy],[data-msdb],[data-msda],[data-rcmv],[data-st-tab],[data-st-rf],[data-st-max],[data-st-eng-max],[data-st-pdf],[data-st-csv],[data-st-wreset],[data-st-eng-wreset],[data-st-msdb],[data-st-msda],[data-st-rk],[data-st-eng-rk],[data-st="export"],[data-st="back"],[data-st="yby"],[data-st="refresh"],[data-vp="csv"],[data-ap-theme],[data-ap-mode],[data-ap-cc],[data-ap-dens],[data-ap-size],[data-ap-reset],[data-aph-cols],[data-aph-years],[data-aph-jump],[data-ap-max],[data-ap-pdf],[data-ap-csv],[data-ap-mob-details],[data-ap-mob-jump],[data-ap-chip],[data-lk],[data-utcol-preset],[data-utcol-reset],#st-rsd,#st-eng-rsd,#csv,#hzcsv,#savcsv,#entcsv,#entd,#vod-d,#vp-dir,#ex,#cp,#rsd,#rp-max,#rp-pdf,#hy-pdf,#fh-pdf,#htools,#hsd')||
(!!b.hasAttribute('aria-pressed')&&!b.hasAttribute('data-gp'))||!!b.closest('[role="tablist"],.rp2-nav,.pagebar,.vpg,.rsel,.seg')||!!b.closest('th')}
const id=target.id||'';if(eventType==='input')return target.type==='search'||['q','rq','hq','fq','hzq','entq','vod-q','vr-sn-q','vr-sn-fr','vr-sn-to','ap-cc','u_utcol'].includes(id)||target.hasAttribute('data-filter');
if(eventType==='change')return ['frf','fsf','rsf','cf','sf','rv','entc','entr','ents','vod-s','vod-client','vod-month','vod-year','vr-rpt-gpp-client','vr-rpt-fhp-client','st-rsf','st-eng-rsf','ap-cc','u_utcol'].includes(id)||id==='hsf'||id.indexOf('vp-')===0||['hzs','fzs','hzp','vr-sn-fr','vr-sn-to'].includes(id)||target.hasAttribute('data-filter')||target.hasAttribute('data-rck')||target.hasAttribute('data-rcs')||target.matches('[data-gpp-report-client],[data-fhp-report-client],[data-st="client"],[data-st="filter"],[data-g],[data-st-col],[data-st-sc],[data-st-out],[data-st-eng-col],[data-st-eng-sc],[data-st-eng-out]');
return false}
function positionHoldingMenu(){const m=$('#hr .hp-gf-menu');if(!m)return;const b=m.parentElement&&m.parentElement.querySelector('[data-hp-menu]');if(!b)return;const r=b.getBoundingClientRect(),vw=window.innerWidth||document.documentElement.clientWidth,vh=window.innerHeight||document.documentElement.clientHeight,mw=m.offsetWidth||196,mh=m.offsetHeight||176;let top=r.bottom+6;if(top+mh>vh-12&&r.top-mh-6>=12)top=r.top-mh-6;let left=r.right-mw;left=Math.max(10,Math.min(left,vw-mw-10));m.style.top=Math.round(top)+'px';m.style.left=Math.round(left)+'px'}
document.addEventListener('click',e=>{if(!UI.hpMenu)return;if(e.target.closest&&e.target.closest('[data-hp-menu]'))return;const inside=e.target.closest&&e.target.closest('.hp-gf-menu');UI.hpMenu=null;const hr=$('#hr');if(!inside&&hr&&UI.tab==='Holdings'&&UI.hv==null)hr.innerHTML=holdRows()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&UI.hpMenu){const id=UI.hpMenu;UI.hpMenu=null;const hr=$('#hr');if(hr&&UI.tab==='Holdings'&&UI.hv==null){hr.innerHTML=holdRows();const b=hr.querySelector('[data-hp-menu="'+CSS.escape(String(id))+'"]');if(b)b.focus()}}});
window.addEventListener('scroll',()=>{if(UI.hpMenu)positionHoldingMenu()},true);
window.addEventListener('resize',()=>{if(UI.hpMenu)positionHoldingMenu()});
['click','input','change','submit'].forEach(type=>M.addEventListener(type,e=>{if(!readOnly())return;
const target=e.target;if(target.closest&&target.closest('button')&&allowReadOnlyControl(target,'click'))return;
if((type==='input'||type==='change')&&allowReadOnlyControl(target,type))return;
if(type==='click'&&!(target.closest&&target.closest('button')))return;
e.preventDefault();e.stopImmediatePropagation();if(type==='click'||type==='submit')toast('This account has read-only access.')},true));
M.addEventListener('input',e=>{const t=e.target;if(t.id==='q'){UI.q=t.value;$('#hr').innerHTML=holdRows()}else if(t.id==='hq'){UI.hq=t.value;$('#hl').innerHTML=window.VRHelp.body(UI,escn)}else if(t.id==='fq'){window.VRFamily.setSearch(UI,t.value);$('#fr').innerHTML=window.VRFamily.rows(familyView())}else if(t.id==='rq'){UI.rq=t.value;updateRrInPlace()}else if(t.id==='ra'){S.ret=S.retP=+t.value;save();dupd()}else if(t.id==='goal'){const g=+t.value;$('#gl').textContent=g>0?f(g)+' · '+cr(g):''}else if(t.id==='gp-goal'){const g=parseFloat(t.value),h=$('#gp-goal-hint');if(h)h.textContent=g>0&&isFinite(g)?f(Math.round(g*1e7))+' · '+cr(Math.round(g*1e7)):''}});
M.addEventListener('change',e=>{const t=e.target,id=t.id,v=t.value;
if(id==='ra'){S.ret=S.retP=+v;save();render()}else if(id==='goal'){S.goal=Math.round(num(v,1,1e12,50000000));save();render();toast('Goal updated')}
else if(id==='gp-age'||id==='gp-ret'||id==='gp-goal'){
  const errEl=$('#gp-prof-err'),setErr=msg=>{if(errEl)errEl.textContent=tr(msg,1)};
  setErr('');
  if(id==='gp-age'){
    const a=Number(String(v).trim());
    if(!String(v).trim()||!Number.isInteger(a)||a<0||a>99){setErr('Enter a valid current age between 0 and 99.');t.value=S.members[0].age;return}
    S.members[0].age=a;MSG='';syncHorizonForRet();save();toast(MSG||'Client age updated');MSG='';render();return;
  }
  if(id==='gp-ret'){
    const a0=S.members[0].age,maxRet=Math.min(100,a0+60),r=Number(String(v).trim());
    if(!String(v).trim()||!Number.isInteger(r)||r<=a0||r>maxRet){setErr('Target retirement age must be greater than current age and at most '+maxRet+'.');t.value=S.ret;return}
    S.ret=S.retP=r;MSG='';syncHorizonForRet();save();toast(MSG||'Target retirement age updated');MSG='';render();return;
  }
  if(id==='gp-goal'){
    const g=parseFloat(v);
    if(!isFinite(g)||g<=0||g>100000){setErr('Enter a target corpus greater than 0 Cr.');t.value=+(S.goal/1e7).toFixed(4);return}
    S.goal=Math.max(1,Math.min(1e12,Math.round(g*1e7)));save();toast('Target corpus updated');render();return;
  }
}
else if(id==='frf'||id==='fsf'){window.VRFamily.setFilter(UI,id,v);$('#fr').innerHTML=window.VRFamily.rows(familyView())}else if(id==='rsf'){UI.rk=v;updateRrInPlace()}else if(id==='hsf'){UI.k=v;UI.d=(v==='name'||v==='cat')?1:-1;const hd=$('#hsd');if(hd)hd.textContent=UI.d>0?'▲':'▼';$('#hr').innerHTML=holdRows()}else if(id==='cf'){UI.cat=v;$('#hr').innerHTML=holdRows()}
else if(id==='th'){S.theme=v;save();theme()}else if(id==='lsel'){S.lang=LANGS.some(l=>l[0]===v)?v:'en';save();render();toast('Saved')}else if(id==='lk'){S.link=t.checked;save();toast('Saved')}
else if(UI.tab==='Settings'&&id){const m={st:()=>{S.start=num(v,1990,2100,2026);fixEnd()},en:()=>{S.end=num(v,1990,2200,S.start+23);fixEnd()},gb:()=>S.grat.basic=num(v,0,1e8,0),gs:()=>S.grat.svc=num(v,0,60,0),gm:()=>S.grat.rem=num(v,0,60,0),gc:()=>S.grat.cap=num(v,0,1e9,0),hor:()=>S.hor=Math.round(num(v,0,60,6)),};
if(m[id]){MSG='';m[id]();save();toast(MSG||'Saved');MSG='';render();}}});
function selRow(n){UI.sel=UI.sel===n?null:n;document.querySelectorAll('#rr [data-r]').forEach(x=>{const s=+x.dataset.r===UI.sel;x.classList.toggle('sel',s);if(x.tagName==='TR')x.setAttribute('aria-selected',s)})}
M.addEventListener('keydown',e=>{const r=e.target.closest&&e.target.closest('tr[data-r]');if(r&&e.target===r&&(e.key==='Enter'||e.key===' ')){e.preventDefault();selRow(+r.dataset.r)}});
M.addEventListener('keydown',e=>{const t=e.target,region=t.closest&&t.closest('#rr, #hz-rows .hz-wrap, #vpr .vp-tw');if(!region||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)||t.isContentEditable)return;const d={ArrowLeft:[-48,0],ArrowRight:[48,0],ArrowUp:[0,-48],ArrowDown:[0,48]}[e.key];if(!d)return;const x=region.scrollLeft,y=region.scrollTop;if(d[0])region.scrollLeft=Math.max(0,x+d[0]);else region.scrollTop=Math.max(0,y+d[1]);if(region.scrollLeft!==x||region.scrollTop!==y)e.preventDefault()});
M.addEventListener('click',e=>{const rw=e.target.closest('[data-r]');if(rw&&!e.target.closest('button'))selRow(+rw.dataset.r);const b=e.target.closest('button');if(!b)return;const d=b.dataset;
if(d.pal){S.palette=d.pal;save();theme();render();toast((PALS.find(x=>x[0]===d.pal)||[0,d.pal])[1]+' theme applied')}else if(d.hpMenu!=null){const next=String(UI.hpMenu||'')===d.hpMenu?null:d.hpMenu;UI.hpMenu=next;$('#hr').innerHTML=holdRows();if(next){positionHoldingMenu();const first=$('#hr .hp-gf-menu .hp-gf-mi');if(first)first.focus()}else{const btn=$('#hr [data-hp-menu="'+CSS.escape(d.hpMenu)+'"]');if(btn)btn.focus()}return}else if(d.hpExp!=null){UI.hpExp=UI.hpExp||{};UI.hpExp[d.hpExp]=!UI.hpExp[d.hpExp];UI.hpMenu=null;$('#hr').innerHTML=holdRows();const btn=$('#hr [data-hp-exp="'+CSS.escape(d.hpExp)+'"]');if(btn)btn.focus();return}else if(d.hpTune!=null){UI.tools=!UI.tools;const mm=$('#hp-more');if(mm)mm.classList.toggle('open',!!UI.tools);const hb=$('#htools');if(hb)hb.setAttribute('aria-expanded',String(!!UI.tools));b.classList.toggle('is-on',!!UI.tools);b.setAttribute('aria-expanded',String(!!UI.tools));return}else if(d.holdingView!=null){UI.hpMenu=null;UI.hv=d.holdingView;UI.hdt='overview';render();window.scrollTo(0,0);const h=$('#hr h1');if(h)h.focus()}else if(d.holdingBack!==undefined){UI.hv=null;render();window.scrollTo(0,0)}else if(d.hdtab){UI.hdt=d.hdtab;$('#hr').innerHTML=holdRows();const t=$('#hr [data-hdtab="'+d.hdtab+'"]');if(t)t.focus()}else if(d.holdingDelete!=null){const i=+d.holdingDelete,x=S.assets[i];if(x)confirmBox(`Delete “${escn(x.name)}”? This cannot be undone.`,()=>{const u=undoer();S.assets.splice(i,1);UI.hv=null;save();render();toast('Holding deleted',u)})}else if(b.id==='rm'||b.id==='rp')stepRet(b.id==='rp'?1:-1);else if(b.id==='fadd')window.VRFamily.openEditor(null,familyActions());else if(d.me!=null)window.VRFamily.openEditor(+d.me,familyActions());else if(d.mx!=null)window.VRFamily.remove(+d.mx,familyActions());else if(d.fk){window.VRFamily.sort(UI,d.fk);const s=$('#fsf');if(s)s.value=UI.fk;$('#fr').innerHTML=window.VRFamily.rows(familyView())}else if(b.id==='fsd'){window.VRFamily.toggleSort(UI);b.textContent=UI.fd>0?'▲':'▼';$('#fr').innerHTML=window.VRFamily.rows(familyView())}else if(b.id==='add'){if(window.gppClientList&&!gppClientList().length&&window.gppOpenAddClient){window.gppOpenAddClient();return}form()}else if(d.e!=null){UI.hpMenu=null;window.__openNotes=!!d.nt;form(+d.e)}
else if(d.go){UI.tab=d.go;render();window.scrollTo(0,0)}else if(d.x!=null){UI.hpMenu=null;const x=S.assets[+d.x];confirmBox(`Delete “${escn(x.name)}”? This cannot be undone.`,()=>{const u=undoer();S.assets.splice(+d.x,1);save();render();toast('Holding deleted',u)})}
else if(b.id==='htools'){UI.tools=!UI.tools;b.setAttribute('aria-expanded',String(!!UI.tools));const mm=$('#hp-more');if(mm)mm.classList.toggle('open',!!UI.tools);const tb=$('[data-hp-tune]');if(tb){tb.classList.toggle('is-on',!!UI.tools);tb.setAttribute('aria-expanded',String(!!UI.tools))}}else if(b.id==='hsd'){UI.d=-UI.d;b.textContent=UI.d>0?'▲':'▼';$('#hr').innerHTML=holdRows()}else if(d.k){UI.d=UI.k===d.k?-UI.d:1;UI.k=d.k;const hs=$('#hsf'),hd=$('#hsd');if(hs)hs.value=UI.k;if(hd)hd.textContent=UI.d>0?'▲':'▼';$('#hr').innerHTML=holdRows()}else if(d.rk&&UI.rv!=='vdate'){UI.rd=UI.rk===d.rk?-UI.rd:1;UI.rk=d.rk;const s=$('#rsf');if(s)s.value=UI.rk;updateRrInPlace()}else if(b.id==='rsd'){UI.rd=-UI.rd;b.textContent=UI.rd>0?'▲':'▼';updateRrInPlace()}
else if(b.id==='csv'&&!b.dataset.vp){if(UI.rv==='int'){if(repSel().none){toast('Please select at least one investment.');return}text('Interest & Income Statement CSV',window.intCSV());return}const SL=repSel();if(SL.none){toast('Please select at least one investment.');return}if(SL.min){text(UI.rv==='month'?'Monthly Portfolio Projection CSV':'Annual Portfolio Projection CSV',window.repSelCSV());return}if(UI.rv==='month'){text('Monthly Portfolio Projection CSV',window.monthCSV());return}const D=window.vrReportCalc(),q=v=>'"'+String(v).replace(/"/g,'""')+'"',A=S.assets,Ms=S.members,kids=Ms.map((m,i)=>m.role==='Child'?i:-1).filter(i=>i>=0);text('Annual Portfolio Projection CSV',[['S.No','As on',...Ms.map(m=>'Age ('+m.name+')'),...kids.map(k=>Ms[k].name+' Stage'),...A.map(x=>x.name),'Year end balance','Blended ROI %','Amount deposited','Interest earned (yearly income)','Monthly income',...(VRPolicy.hasPayouts('goal')?['Policy payouts','Total income']:[]),'Yearly change','Total (Hindi)'].map(q).join(',')].concat(D.rows.map(r=>{const mi=r.a>1?RCOLS.annualMonthlyIncome(r.chg-r.add,r.pay,allMat(A.map((x,i)=>i),r,false)):null;return[r.a,q('1 Apr '+r.year),...r.age,...kids.map(k=>q(r.st[k])),...r.v.map(Math.round),r.tot,rowRoiPct(r),Math.round(depShow(r.a,null,D.rows.length)),r.a>1?Math.round(r.chg-r.add):'—',r.a>1?(mi==null?'-':Math.round(mi)):'—',...(VRPolicy.hasPayouts('goal')?[Math.round(r.pay),Math.round(polTiVal(r.a>1?r.chg-r.add:null,r.pay))]:[]),r.chg,q(hin(r.tot))].join(',')})).join('\n'))}
else if(b.id==='ex')text('Backup (copy and keep safe)',JSON.stringify(S,null,1));
else if(b.id==='im')text('Paste backup to import','',t=>{const u=undoer();S=clean(JSON.parse(t));save();render();toast('Backup imported',u)});
else if(b.id==='clr')confirmBox('Clear ALL data? This removes every holding and your family names. It cannot be undone.',()=>{const u=undoer(),lg=S.lang;S=DEF();S.lang=lg;S.assets=[];S.members=[MB(1,'Self','Self',DEF().members[0].age)];S.grat={basic:0,svc:0,rem:0,cap:0};S.fh=null;delete S.fhp;delete S.gpp;save();UI.q='';UI.cat='All';UI.hc=null;render();toast('All data cleared',u)});
else if(b.id==='rs')confirmBox('Replace all your data with the sample data?',()=>{const u=undoer(),lg=S.lang;S=DEF();S.lang=lg;save();render();toast('Reset to sample data',u)})});
async function startApp(){if(window.VR_PROD&&window.VRSB){try{const access=await window.VRSB.access();if(access){render();if((access.permissions||[]).includes('read_data'))await initSync();return}}catch(e){render();return}}render();initSync()}
document.addEventListener('vr:accesschange',()=>{if(S)render()});
setTimeout(startApp,250);
