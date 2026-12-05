
/* Reports open full size, with a Maximize / Restore button. One remembered choice for all of them:
   Goal Planner > Reports (every tab), Retirement Planner (Year-by-year plan and Summary/Milestones pop-up),
   Policies > Reports, and the holding report pop-up.
   When maximized, all visible report columns are fitted into a single-page width without horizontal scrolling,
   and an "Export to PDF" button lets users save the report in a clean printable landscape format. */
(function(){
var KEY='vr-rep-max',pref=true,raf=0,fitTimer=0,fitting=false,forceRefit=false;
var FIT_SEL='table.rt,table.vp-t,table.sx-t';
try{pref=localStorage.getItem(KEY)!=='0'}catch(e){}
var IC={
 max:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
 min:'<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
 pdf:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M12 18v-6"/><path d="m9 15 3 3 3-3"/>'
};
function icon(k){return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+IC[k]+'</svg>'}
function paint(btn,full){var st=full?'1':'0';if(btn.dataset.s===st)return;btn.dataset.s=st;btn.setAttribute('aria-pressed',full?'true':'false');var t=full?'Restore':'Maximize';btn.title=t+' report';btn.setAttribute('aria-label',t+' report');btn.innerHTML=icon(full?'min':'max')}
function paintPdf(btn){if(btn.dataset&&btn.dataset.p==='1')return;if(btn.dataset)btn.dataset.p='1';btn.title='Export to PDF';btn.setAttribute('aria-label','Export to PDF');btn.innerHTML=icon('pdf')}
function mk(id,cls){var b=document.createElement('button');b.type='button';b.id=id;b.className=cls;return b}
function removeEl(el){if(el&&typeof el.remove==='function')el.remove();else if(el&&el.parentNode&&typeof el.parentNode.removeChild==='function')el.parentNode.removeChild(el)}
function syncPdfBtn(id,cls,parent,anchor,show){
 var btn=document.getElementById(id);
 if(!show||!parent||!anchor||typeof parent.insertBefore!=='function'){if(btn)removeEl(btn);return}
 if(btn&&!parent.contains(btn)){removeEl(btn);btn=null}
 if(!btn){btn=mk(id,cls);parent.insertBefore(btn,anchor)}
 else if(btn.nextSibling!==anchor){parent.insertBefore(btn,anchor)}
 paintPdf(btn);
}

function supportsZoom(el){
 try{if(typeof CSS!=='undefined'&&typeof CSS.supports==='function')return CSS.supports('zoom','0.8')}catch(e){}
 return !!(el&&el.style&&'zoom' in el.style);
}
function resetTable(tbl,dropCache){
 if(!tbl||!tbl.style)return;
 if(tbl.classList)tbl.classList.remove('vr-fit-tight','vr-fit-ultra','vr-fit-scaled');
 if(tbl.style.removeProperty){
  tbl.style.removeProperty('zoom');
  tbl.style.removeProperty('transform');
  tbl.style.removeProperty('transform-origin');
  tbl.style.removeProperty('width');
 }else{
  tbl.style.zoom='';
  tbl.style.transform='';
  tbl.style.transformOrigin='';
  tbl.style.width='';
 }
 var wrap=tbl.parentElement;
 if(wrap&&wrap.dataset&&wrap.dataset.vrFitH){
  if(wrap.style&&wrap.style.removeProperty)wrap.style.removeProperty('height');
  else if(wrap.style)wrap.style.height='';
  delete wrap.dataset.vrFitH;
 }
 if(tbl.dataset&&tbl.dataset.vrFit)delete tbl.dataset.vrFit;
 delete tbl.__vrFitSig;
 if(dropCache)delete tbl.__vrFitCache;
}
function findFitTables(root){
 if(!root)return [];
 if(root.id==='m'&&typeof document!=='undefined'&&document.getElementById){
  var rr=document.getElementById('rr');
  if(rr){
   var ch=rr.children;
   if(ch&&ch.length){
    for(var i=0;i<ch.length;i++){
     if(ch[i].tagName==='TABLE'&&ch[i].classList&&ch[i].classList.contains('rt'))return [ch[i]];
    }
    return [];
   }
  }
 }
 if(typeof root.querySelectorAll!=='function')return [];
 return root.querySelectorAll(FIT_SEL);
}
function clearContainer(root){
 var tables=findFitTables(root);
 for(var i=0;i<tables.length;i++)resetTable(tables[i],false);
}
function measureWidth(tbl){
 var sw=tbl.scrollWidth||0,ow=tbl.offsetWidth||0;
 return sw>ow?sw:ow;
}
function fitSig(tbl,avail){
 var rc=tbl.rows?tbl.rows.length:0,cc=rc&&tbl.rows[0]&&tbl.rows[0].cells?tbl.rows[0].cells.length:0;
 var vw=tbl.classList?(tbl.classList.contains('vr-view-hold')?'h':tbl.classList.contains('vr-view-inc')?'i':'a'):'';
 return avail+'|'+rc+'|'+cc+'|'+vw+'|'+(tbl.dataset&&tbl.dataset.rc||'')+'|'+(tbl.dataset&&tbl.dataset.aph||'');
}
function applyCachedFit(tbl,wrap,c){
 if(tbl.classList){
  tbl.classList.toggle('vr-fit-tight',c.tier>=1);
  tbl.classList.toggle('vr-fit-ultra',c.tier>=2);
  tbl.classList.toggle('vr-fit-scaled',c.tier>=3);
 }
 if(c.tier>=3){
  if(c.useZoom){
   tbl.style.zoom=String(c.ratio);
  }else{
   tbl.style.width=c.need+'px';
   tbl.style.transformOrigin='top left';
   tbl.style.transform='scale('+c.ratio+')';
   if(c.wrapH>0&&wrap.style){
    wrap.style.height=c.wrapH+'px';
    if(wrap.dataset)wrap.dataset.vrFitH='1';
   }
  }
 }
 tbl.__vrFitSig=c.sig;
 if(tbl.dataset)tbl.dataset.vrFit=c.vrFit;
}
function fitTable(tbl){
 if(!tbl||!tbl.parentElement||!tbl.style)return;
 var wrap=tbl.parentElement;
 if(wrap.scrollLeft)wrap.scrollLeft=0;
 var avail=wrap.clientWidth||0;
 if(avail<=0)return;
 var sig=fitSig(tbl,avail);
 if(!forceRefit&&tbl.__vrFitSig===sig&&tbl.dataset&&tbl.dataset.vrFit)return;
 if(!forceRefit&&tbl.__vrFitCache&&tbl.__vrFitCache.sig===sig){
  applyCachedFit(tbl,wrap,tbl.__vrFitCache);
  return;
 }
 resetTable(tbl,forceRefit);
 tbl.__vrFitSig=sig;
 var need=measureWidth(tbl);
 if(need<=avail+1){
  tbl.__vrFitCache={sig:sig,tier:0,vrFit:'1'};
  if(tbl.dataset)tbl.dataset.vrFit='1';
  return;
 }
 if(need>avail*1.35){
  if(tbl.classList)tbl.classList.add('vr-fit-tight','vr-fit-ultra');
  need=measureWidth(tbl);
  if(need<=avail+1){
   tbl.__vrFitCache={sig:sig,tier:2,vrFit:'1'};
   if(tbl.dataset)tbl.dataset.vrFit='1';
   return;
  }
 }else{
  if(tbl.classList)tbl.classList.add('vr-fit-tight');
  need=measureWidth(tbl);
  if(need<=avail+1){
   tbl.__vrFitCache={sig:sig,tier:1,vrFit:'1'};
   if(tbl.dataset)tbl.dataset.vrFit='1';
   return;
  }
  if(tbl.classList)tbl.classList.add('vr-fit-ultra');
  need=measureWidth(tbl);
  if(need<=avail+1){
   tbl.__vrFitCache={sig:sig,tier:2,vrFit:'1'};
   if(tbl.dataset)tbl.dataset.vrFit='1';
   return;
  }
 }
 var ratio=Math.max(0.35,Math.min(1,Math.floor(((avail-2)/need)*1000)/1000));
 if(tbl.classList)tbl.classList.add('vr-fit-scaled');
 var useZoom=supportsZoom(tbl),wrapH=0;
 if(useZoom){
  tbl.style.zoom=String(ratio);
  if(typeof tbl.getBoundingClientRect==='function'){
   var rect=tbl.getBoundingClientRect(),availNow=wrap.clientWidth||avail;
   if(rect&&rect.width>availNow+1&&availNow>0){
    var next=Math.max(0.35,Math.min(ratio,Math.floor(((availNow-2)/rect.width)*ratio*1000)/1000));
    tbl.style.zoom=String(next);
    ratio=next;
   }
  }
 }else{
  tbl.style.width=need+'px';
  tbl.style.transformOrigin='top left';
  tbl.style.transform='scale('+ratio+')';
  var h=tbl.offsetHeight||0;
  if(h>0&&wrap.style){
   wrapH=Math.ceil(h*ratio);
   wrap.style.height=wrapH+'px';
   if(wrap.dataset)wrap.dataset.vrFitH='1';
  }
 }
 var vrFit=String(ratio);
 tbl.__vrFitCache={sig:sig,tier:3,ratio:ratio,need:need,useZoom:useZoom,wrapH:wrapH,vrFit:vrFit};
 if(tbl.dataset)tbl.dataset.vrFit=vrFit;
}
function fitContainer(root,active){
 if(!root)return;
 if(!active){clearContainer(root);return}
 if(typeof window!=='undefined'&&typeof window.innerWidth==='number'&&window.innerWidth<=768){
  if(typeof document!=='undefined'&&document.getElementById&&document.getElementById('ap-mob-host'))return;
  if(typeof root.querySelector==='function'&&root.querySelector('.ap-wrap'))return;
 }
 var tables=findFitTables(root);
 for(var i=0;i<tables.length;i++)fitTable(tables[i]);
}
function fitAll(force){
 if(fitting)return;
 fitting=true;
 var prevForce=forceRefit;forceRefit=force===true;
 try{
  var m=document.getElementById('m');
  if(m)fitContainer(m,!!(m.classList&&m.classList.contains('vr-rmax')));
  var hy=document.getElementById('hydlg');
  if(hy)fitContainer(hy,!!(hy.open&&hy.classList&&hy.classList.contains('hy-full')));
  var dg=document.getElementById('dg');
  if(dg)fitContainer(dg,!!(dg.open&&dg.classList&&dg.classList.contains('fh-full')));
 }finally{
  forceRefit=prevForce;
  fitting=false;
 }
}
function scheduleFit(delay,force){
 if(typeof setTimeout!=='function'){fitAll(!!force);return}
 if(typeof clearTimeout==='function')clearTimeout(fitTimer);
 fitTimer=setTimeout(function(){fitTimer=0;fitAll(!!force)},delay==null?60:delay);
}

/* ---------- Printable PDF export (landscape A4, fits all visible columns, no window.open) ---------- */
function escHtml(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function notify(msg){try{if(typeof window!=='undefined'&&typeof window.toast==='function')window.toast(msg)}catch(e){}}
function pickAccent(){
 try{
  var cs=getComputedStyle(document.body);
  var raw=String((cs&&cs.getPropertyValue&&cs.getPropertyValue('--acl'))||'').trim();
  if(/^#[0-9a-f]{3,8}$/i.test(raw))return raw;
  raw=String((cs&&cs.getPropertyValue&&cs.getPropertyValue('--ac'))||'').trim();
  if(/^#[0-9a-f]{3,8}$/i.test(raw))return raw;
 }catch(e){}
 return '#0f2a4a';
}
function formatToday(){
 try{return new Date().toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}
 catch(e){return new Date().toISOString().slice(0,10)}
}
function selectedText(sel){
 if(!sel||!sel.options||sel.selectedIndex<0)return '';
 var opt=sel.options[sel.selectedIndex];
 return opt?String(opt.textContent||'').replace(/\s*\(current\)\s*$/i,'').trim():'';
}
function detectClient(root,meta){
 if(meta&&meta.client)return String(meta.client).trim();
 if(root&&typeof root.querySelector==='function'){
  var localSel=root.querySelector('#vr-rpt-gpp-client,#vr-rpt-fhp-client,#vod-client,#vp-client,[data-st="client"]');
  if(localSel){var t=selectedText(localSel);if(t)return t}
 }
 if(typeof document.querySelector==='function'){
  var hdrSel=document.querySelector('#fhp select');
  if(hdrSel){var h=selectedText(hdrSel);if(h)return h}
 }
 try{if(typeof window!=='undefined'&&typeof window.gppActiveName==='function'){var g=window.gppActiveName();if(g)return String(g).trim()}}catch(e){}
 return '';
}
function cleanTextOf(el){
 if(!el)return '';
 if(typeof el.cloneNode==='function'){
  var c=el.cloneNode(true);
  if(typeof c.querySelectorAll==='function'){
   var drop=c.querySelectorAll('.rpi,.rpi-t,.vr-i,[data-st-resize]');
   for(var i=0;i<drop.length;i++)removeEl(drop[i]);
  }
  return String(c.textContent||'').replace(/\s+/g,' ').trim();
 }
 return String(el.textContent||'').replace(/\s+/g,' ').trim();
}
function detectTitle(root,meta){
 if(meta&&meta.title)return String(meta.title).trim();
 if(root&&typeof root.querySelector==='function'){
  var h=root.querySelector('[data-rpx] h2, #hyt, .st-scen-head h2, #fh-ht, h2, h1');
  if(h){var t=cleanTextOf(h);if(t)return t}
 }
 return 'Portfolio Report';
}
function extractSummary(root){
 if(!root||typeof root.querySelector!=='function')return '';
 var items=[];
 var aph=root.querySelector('.vr-aph .vr-sum');
 if(aph&&typeof aph.querySelectorAll==='function'){
  var sp=aph.querySelectorAll(':scope > span:not(.vr-sn)');
  for(var i=0;i<sp.length;i++){var tx=cleanTextOf(sp[i]);if(tx)items.push('<span>'+escHtml(tx)+'</span>')}
 }
 if(!items.length){
  var rsum=root.querySelector('.rsum');
  if(rsum&&typeof rsum.querySelectorAll==='function'){
   var divs=rsum.querySelectorAll(':scope > div');
   for(var j=0;j<divs.length;j++){
    var k=cleanTextOf(divs[j].querySelector('.mu')),v=cleanTextOf(divs[j].querySelector('b'));
    if(k&&v)items.push('<span><small>'+escHtml(k)+'</small> <b>'+escHtml(v)+'</b></span>');
   }
  }
 }
 if(!items.length){
  var hyc=root.querySelector('.hyc');
  if(hyc){var ht=cleanTextOf(hyc);if(ht)items.push('<span>'+escHtml(ht)+'</span>')}
 }
 if(!items.length){
  var sub=root.querySelector('.st-scen-sub');
  if(sub){var st=cleanTextOf(sub);if(st)items.push('<span>'+escHtml(st)+'</span>')}
 }
 return items.length?'<div class="vr-pdf-sum">'+items.join('')+'</div>':'';
}
function isHiddenNode(el){
 if(!el)return false;
 if(el.hidden)return true;
 if(el.classList&&el.classList.contains('vr-skip'))return true;
 if(el.style&&el.style.display==='none')return true;
 try{
  if(typeof getComputedStyle==='function'){
   var cs=getComputedStyle(el);
   if(cs&&cs.display==='none')return true;
  }
 }catch(e){}
 return false;
}
function sanitizeSubtree(node){
 if(!node||typeof node.querySelectorAll!=='function')return;
 var bad=node.querySelectorAll('script,iframe,object,embed,style,.rpi,.rpi-t,.vr-i,[data-st-resize],.st-col-resizer');
 for(var i=0;i<bad.length;i++)removeEl(bad[i]);
 var all=node.querySelectorAll('*');
 for(var j=0;j<all.length;j++){
  var el=all[j];
  if(el.attributes){
   var attrs=[];
   for(var k=0;k<el.attributes.length;k++)attrs.push(el.attributes[k].name);
   for(var m=0;m<attrs.length;m++){
    var nm=attrs[m];
    if(/^on/i.test(nm)||nm==='tabindex'||nm==='aria-sort')el.removeAttribute(nm);
   }
  }
 }
}
function clonePrintableTable(liveTbl){
 if(!liveTbl||typeof liveTbl.cloneNode!=='function')return '';
 var clone=liveTbl.cloneNode(true);
 resetTable(clone);
 if(clone.classList)clone.classList.remove('nsn','st-resized');

 // Match live rows/cells against cloned rows/cells so CSS-hidden rows (vr-skip) and columns (vr-view-hold/inc) are omitted
 var liveRows=liveTbl.querySelectorAll?liveTbl.querySelectorAll('tr'):[];
 var cloneRows=clone.querySelectorAll?clone.querySelectorAll('tr'):[];
 for(var r=cloneRows.length-1;r>=0;r--){
  var lr=liveRows[r],cr=cloneRows[r];
  if(!cr)continue;
  if(lr&&isHiddenNode(lr)){removeEl(cr);continue}
  if(lr&&lr.cells&&cr.cells&&lr.cells.length===cr.cells.length){
   for(var c=cr.cells.length-1;c>=0;c--){
    if(isHiddenNode(lr.cells[c]))removeEl(cr.cells[c]);
   }
  }
 }

 sanitizeSubtree(clone);

 // Unwrap interactive <button> inside <th> while keeping line breaks (<br>) and subtitles (.rt-sub)
 if(typeof clone.querySelectorAll==='function'){
  var thBtns=clone.querySelectorAll('th button');
  for(var b=0;b<thBtns.length;b++){
   var btn=thBtns[b],parent=btn.parentNode;
   if(!parent)continue;
   var span=document.createElement('span');
   span.className='vr-pdf-th';
   span.innerHTML=btn.innerHTML.replace(/\s*[▲▼]\s*$/,'');
   parent.replaceChild(span,btn);
  }
 }

 // Ensure the header row lives in a <thead> so headers repeat cleanly on every printed page
 var hasThead=clone.querySelector&&clone.querySelector('thead');
 if(!hasThead&&clone.querySelector&&typeof document.createElement==='function'){
  var firstRow=clone.querySelector('tr');
  if(firstRow&&firstRow.querySelector&&firstRow.querySelector('th')&&!firstRow.querySelector('td')){
   var thead=document.createElement('thead');
   thead.appendChild(firstRow);
   if(clone.firstChild)clone.insertBefore(thead,clone.firstChild);
   else clone.appendChild(thead);
  }
 }

 return clone.outerHTML||'';
}
function clonePrintablePanel(panel){
 if(!panel||typeof panel.cloneNode!=='function')return '';
 var clone=panel.cloneNode(true);
 sanitizeSubtree(clone);
 if(typeof clone.querySelectorAll==='function'){
  var btns=clone.querySelectorAll('button,.sx-act,.fh-tabs');
  for(var i=0;i<btns.length;i++)removeEl(btns[i]);
 }
 return clone.outerHTML||'';
}
function buildPrintDocument(opts){
 var title=escHtml(opts.title||'Portfolio Report');
 var client=escHtml(opts.client||'');
 var when=escHtml(opts.generatedOn||formatToday());
 var accent=/^#[0-9a-f]{3,8}$/i.test(String(opts.accent||''))?opts.accent:'#0f2a4a';
 var docTitle='Vriddhi - '+title+(client?' - '+client:'');
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+docTitle+'</title><style>'
  +':root{--ac:'+accent+';--tx:#0c1524;--mu:#4b586e;--bd:#cbd5e1;--soft:#f4f6f9;--card:#ffffff;--ok:#0f766e;--er:#b91c1c}'
  +'@page{size:A4 landscape;margin:9mm}'
  +'*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
  +'html,body{margin:0;padding:0;background:#fff;color:var(--tx);font:11.5px/1.38 "Plus Jakarta Sans",Inter,-apple-system,"Segoe UI",Roboto,Arial,"Noto Sans Devanagari",sans-serif}'
  +'.vr-pdf-page{width:100%;max-width:100%;padding:0}'
  +'.vr-pdf-head{display:flex;align-items:flex-end;justify-content:space-between;gap:14px;padding:0 0 8px;margin:0 0 9px;border-bottom:2px solid var(--ac)}'
  +'.vr-pdf-brand{font-size:9.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--ac);margin:0 0 2px}'
  +'.vr-pdf-head h1{margin:0;font-size:17px;font-weight:800;letter-spacing:-.02em;line-height:1.2;color:var(--tx)}'
  +'.vr-pdf-meta{text-align:right;font-size:10.5px;color:var(--mu);line-height:1.45;white-space:nowrap;font-variant-numeric:tabular-nums}'
  +'.vr-pdf-meta b{color:var(--tx)}'
  +'.vr-pdf-sum{display:flex;flex-wrap:wrap;gap:6px 16px;padding:6px 10px;margin:0 0 9px;border:1px solid var(--bd);border-radius:6px;background:var(--soft);font-size:10.5px;font-variant-numeric:tabular-nums}'
  +'.vr-pdf-sum small{color:var(--mu);font-weight:600;margin-right:3px;text-transform:uppercase;font-size:9.5px;letter-spacing:.03em}.vr-pdf-sum b{color:var(--tx);font-weight:700}'
  +'#vr-pdf-wrap{width:100%;overflow:hidden}'
  +'table{width:100%;min-width:0!important;max-width:none!important;border-collapse:collapse;table-layout:auto;font-size:10.5px;font-variant-numeric:tabular-nums lining-nums}'
  +'thead{display:table-header-group}tfoot{display:table-row-group}tr{break-inside:avoid;page-break-inside:avoid}'
  +'th{background:color-mix(in srgb,var(--ac) 11%,#ffffff);color:var(--tx);font-weight:700;text-align:left;vertical-align:bottom;padding:5.5px 4.5px;border:1px solid var(--bd);border-bottom:2px solid var(--ac);white-space:normal;overflow-wrap:break-word;line-height:1.2;font-size:9.5px;letter-spacing:.025em;text-transform:uppercase}'
  +'th:nth-child(-n+3),td:nth-child(-n+3){text-align:left}'
  +'td{padding:4px 4.5px;border:1px solid var(--bd);text-align:left;vertical-align:top;line-height:1.25;white-space:nowrap;color:var(--tx)}'
  +'td.l,td:last-child,th:last-child,td.hz-w,th.hz-w,table.vp-sumt td{white-space:normal;overflow-wrap:break-word;text-align:left}'
  +'td.l:last-child,td.hz-w{max-width:140px}'
  +'tbody tr:nth-child(even) td{background:#f8fafc}'
  +'tr.sel td,tr.st-sel td{background:color-mix(in srgb,var(--ac) 14%,#ffffff)!important;font-weight:600}'
  +'tr.vr-ret td,tr.st-base td{background:color-mix(in srgb,var(--ac) 9%,#ffffff)}'
  +'tr.vr-tot td,tr.itot td,tr.hz-tot td,tr.t td,tfoot tr td{background:color-mix(in srgb,var(--ac) 10%,#ffffff)!important;border-top:1.5px solid var(--ac);border-bottom:3px double var(--ac);font-weight:700}'
  +'.rt-sub{display:block;font-size:8.5px;font-weight:500;color:var(--mu);line-height:1.15;text-transform:none;letter-spacing:0}'
  +'.rtg,.vr-tdy,.st-ch,.vp-chip{display:inline-block;padding:0 5px;border-radius:4px;font-size:8.5px;font-weight:700;border:1px solid var(--bd);background:#fff;color:var(--ac);margin-top:2px}'
  +'.rtg,.st-ch.ok,.hz-income,.dz-o{color:var(--ok)}.st-ch.bad,.neg,.hz-expense,.dz-b{color:var(--er)}.dz-w{color:#b45309}.hz-ev{font-style:italic;color:#0f766e}'
  +'.st-mb{display:none}.st-sv{display:flex;align-items:center;justify-content:flex-start;gap:4px}'
  +'table.pdf-tight th{padding:4px 3px;font-size:9px}table.pdf-tight td{padding:3.5px 3px;font-size:9.5px}'
  +'table.pdf-ultra th{padding:3px 2px;font-size:8.2px;line-height:1.1}table.pdf-ultra td{padding:2.5px 2px;font-size:8.5px;line-height:1.15}'
  +'table.pdf-ultra td.l:last-child,table.pdf-ultra td.hz-w{max-width:115px}'
  +'.sx-hero,.sx-pill,.sx-b,.pt{border:1px solid var(--bd);border-radius:6px;padding:8px 10px;margin-bottom:8px;break-inside:avoid}'
  +'.sx-pills,.sx-big{display:flex;flex-wrap:wrap;gap:8px}.sx-pill{flex:1 1 120px}.sx-tl{list-style:none;padding:0;margin:0}'
  +'.vr-pdf-foot{margin-top:8px;padding-top:6px;border-top:1px solid var(--bd);display:flex;justify-content:space-between;font-size:9px;color:var(--mu)}'
  +'</style></head><body><div class="vr-pdf-page">'
  +'<header class="vr-pdf-head"><div><div class="vr-pdf-brand">Vriddhi · Wealth &amp; Retirement Planner</div><h1>'+title+'</h1></div>'
  +'<div class="vr-pdf-meta">'+(client?'<div>Client: <b>'+client+'</b></div>':'')+'<div>Generated: <b>'+when+'</b></div></div></header>'
  +(opts.summaryHtml||'')
  +'<div id="vr-pdf-wrap">'+(opts.bodyHtml||'')+'</div>'
  +'<footer class="vr-pdf-foot"><span>Vriddhi · Private Financial Report</span><span>Estimates only, not financial advice · Amounts in ₹</span></footer>'
  +'</div></body></html>';
}
function fitPrintIframeDoc(doc){
 if(!doc||typeof doc.getElementById!=='function')return;
 var w=doc.getElementById('vr-pdf-wrap');
 var t=w&&typeof w.querySelector==='function'&&w.querySelector('table');
 if(!w||!t)return;
 if(t.style)t.style.zoom='';
 if(t.classList)t.classList.remove('pdf-tight','pdf-ultra');
 var avail=w.clientWidth||980;
 var need=Math.max(t.scrollWidth||0,t.offsetWidth||0);
 if(need>avail+1&&t.classList){t.classList.add('pdf-tight');need=Math.max(t.scrollWidth||0,t.offsetWidth||0)}
 if(need>avail+1&&t.classList){t.classList.add('pdf-ultra');need=Math.max(t.scrollWidth||0,t.offsetWidth||0)}
 if(need>avail+1&&t.style){
  var z=Math.max(0.35,Math.min(1,Math.floor(((avail-2)/need)*1000)/1000));
  t.style.zoom=String(z);
 }
}
function printHtmlInIframe(htmlDoc,isTable){
 if(!document.body||typeof document.body.appendChild!=='function')return false;
 var prev=document.getElementById('vr-pdf-frame');
 if(prev)removeEl(prev);
 var frame=document.createElement('iframe');
 frame.id='vr-pdf-frame';
 frame.setAttribute('aria-hidden','true');
 frame.setAttribute('title','Printable report');
 if(frame.style)frame.style.cssText='position:fixed;left:-10000px;top:0;width:1020px;height:740px;border:0;opacity:0;pointer-events:none';
 document.body.appendChild(frame);
 var cleaned=false;
 function cleanup(){if(cleaned)return;cleaned=true;removeEl(frame)}
 try{
  var win=frame.contentWindow,doc=frame.contentDocument||(win&&win.document);
  if(!win||!doc)throw new Error('Print frame unavailable');
  doc.open();
  doc.write(htmlDoc);
  doc.close();
  var trigger=function(){
   try{
    if(isTable)fitPrintIframeDoc(doc);
    if(typeof win.addEventListener==='function')win.addEventListener('afterprint',cleanup,{once:true});
    if(typeof win.focus==='function')win.focus();
    win.print();
   }catch(err){
    cleanup();
    notify('Could not open print dialog for PDF export.');
   }
   if(typeof setTimeout==='function')setTimeout(cleanup,60000);
  };
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(function(){requestAnimationFrame(trigger)});
  else trigger();
  return true;
 }catch(e){
  cleanup();
  notify('Could not prepare PDF export.');
  return false;
 }
}
function exportReportPDF(root,meta){
 if(!root)return false;
 var opts=meta||{};
 var tbl=null;
 if(typeof root.querySelectorAll==='function'){
  var all=root.querySelectorAll('table.rt,table.vp-t,table.st-t,table.sx-t');
  for(var i=0;i<all.length;i++){if(!isHiddenNode(all[i])){tbl=all[i];break}}
 }
 var bodyHtml='',isTable=false;
 if(root.id==='dg'&&typeof root.querySelector==='function'){
  var sum=root.querySelector('#fh-s-summary:not([hidden])');
  var ms=root.querySelector('#fh-s-milestones:not([hidden])');
  var panel=sum||ms;
  if(panel){bodyHtml=clonePrintablePanel(panel);isTable=false}
 }
 if(!bodyHtml&&tbl){
  bodyHtml=clonePrintableTable(tbl);
  isTable=true;
 }
 if(!bodyHtml){
  notify('No report content available to export.');
  return false;
 }
 var htmlDoc=buildPrintDocument({
  title:detectTitle(root,opts),
  client:detectClient(root,opts),
  generatedOn:formatToday(),
  summaryHtml:extractSummary(root),
  bodyHtml:bodyHtml,
  accent:pickAccent(),
  isTable:isTable
 });
 return printHtmlInIframe(htmlDoc,isTable);
}

function syncRetirement(){
 var d=document.getElementById('dg'),sum=document.getElementById('fh-s-summary'),ms=document.getElementById('fh-s-milestones'),add=document.getElementById('fh-sx-add'),
 rep=!!(d&&sum&&ms&&(!sum.hidden||!ms.hidden)),btn=document.getElementById('fh-max');
 if(d){d.classList.toggle('fh-full',rep&&pref);fitContainer(d,rep&&pref)}
 if(!add){syncPdfBtn('fh-pdf','',null,null,false);return}
 if(!btn){var ed=document.getElementById('fh-hedit');btn=mk('fh-max',((ed&&ed.className)||add.className||'').trim()+' vr-ib vr-ib-max');var hx=document.getElementById('fh-hx');if(hx&&hx.parentNode)hx.parentNode.insertBefore(btn,hx);else add.insertAdjacentElement('afterend',btn)}
 btn.hidden=!rep;paint(btn,rep&&pref);
 syncPdfBtn('fh-pdf','vr-ib vr-ib-pdf fh-pdf',btn.parentNode,btn,rep&&pref)}
var lastBgTheme='',lastBgVal='';
function isCompactViewport(){
 return typeof window!=='undefined'&&typeof window.innerWidth==='number'&&window.innerWidth<=1040;
}
function syncPage(){
 var m=document.getElementById('m'),host=m&&m.querySelector('[data-rpx]'),btn=document.getElementById('rp-max');
 if(!m)return;
 if(!host){
  if(m.classList.contains('vr-rmax')){m.classList.remove('vr-rmax');clearContainer(m)}
  syncPdfBtn('rp-pdf','',null,null,false);
  return;
 }
 if(btn&&!host.contains(btn)){btn.remove();btn=null}
 if(!btn){btn=mk('rp-max','vr-ib vr-ib-max rp-max');host.appendChild(btn)}
 if(m.classList.contains('vr-rmax')!==pref)m.classList.toggle('vr-rmax',pref);
 var de=document.documentElement;
 var thKey=de?((de.getAttribute&&de.getAttribute('data-theme')||'')+'|'+(de.dataset&&de.dataset.pal||'')):'';
 if(!lastBgVal||thKey!==lastBgTheme){lastBgTheme=thKey;lastBgVal=(typeof getComputedStyle==='function'&&document.body)?getComputedStyle(document.body).backgroundColor:''}
 if(m.style&&m.style.getPropertyValue&&m.style.getPropertyValue('--vr-bg')!==lastBgVal)m.style.setProperty('--vr-bg',lastBgVal);
 paint(btn,pref);
 syncPdfBtn('rp-pdf','vr-ib vr-ib-pdf rp-pdf',host,btn,pref);
 fitContainer(m,pref)}
function syncPopup(){
 var d=document.getElementById('hydlg');if(!d)return;
 d.classList.toggle('hy-full',d.open&&pref);if(!d.open){clearContainer(d);syncPdfBtn('hy-pdf','',null,null,false);return}
 var x=d.querySelector('[data-hyx]'),btn=document.getElementById('hy-max');if(!x)return;
 if(!btn||!d.contains(btn)){if(btn)btn.remove();btn=mk('hy-max','vr-ib vr-ib-max hy-max');x.insertAdjacentElement('beforebegin',btn)}
 paint(btn,pref);
 syncPdfBtn('hy-pdf','vr-ib vr-ib-pdf hy-pdf',btn.parentNode,btn,pref);
 fitContainer(d,pref)}
function sync(){raf=0;syncRetirement();syncPage();syncPopup()}
function queue(){if(!raf)raf=requestAnimationFrame(sync)}
function hasChildClass(el,tag,cls){
 var ch=el&&el.children;
 if(!ch||!ch.length)return false;
 for(var i=0;i<ch.length;i++){
  if((!tag||ch[i].tagName===tag)&&ch[i].classList&&ch[i].classList.contains(cls))return true;
 }
 return false;
}
function hydrateReportPart(rr,part){
 if(!rr||typeof window.repRows!=='function')return;
 var h=window.repRows(part);
 if(!h)return;
 if(part==='table'&&typeof rr.insertAdjacentHTML==='function')rr.insertAdjacentHTML('afterbegin',h);
 else if(part==='rc'&&typeof rr.insertAdjacentHTML==='function')rr.insertAdjacentHTML('beforeend',h);
 else rr.innerHTML=window.repRows();
 if(window.RCOLS&&typeof window.RCOLS.apply==='function'&&typeof UI!=='undefined')window.RCOLS.apply(rr,UI.rv||'year');
 if(typeof window.vrMarkRetired==='function')window.vrMarkRetired(false);
}
function toggle(){
 if(raf&&typeof cancelAnimationFrame==='function'){cancelAnimationFrame(raf);raf=0}
 if(fitTimer&&typeof clearTimeout==='function'){clearTimeout(fitTimer);fitTimer=0}
 pref=!pref;
 try{localStorage.setItem(KEY,pref?'1':'0')}catch(x){}
 sync();
 if(typeof document!=='undefined'){
  var m=document.getElementById('m'),rr=document.getElementById('rr');
  if(m&&rr&&!document.getElementById('ap-mob-host')){
   var hasTbl=hasChildClass(rr,'TABLE','rt'),hasRc=hasChildClass(rr,'DIV','rc')||hasChildClass(rr,'DIV','vr-sc');
   if(!pref&&isCompactViewport()&&hasTbl&&!hasRc){
    hydrateReportPart(rr,'rc');
   }else if(pref&&!hasTbl&&hasRc){
    hydrateReportPart(rr,'table');
    fitContainer(m,true);
   }
  }
  var hzRows=document.getElementById('hz-rows');
  if(m&&hzRows&&typeof window.hzHydratePart==='function'){
   var hasHzTbl=hasChildClass(hzRows,'DIV','hz-wrap'),hasHzRc=hasChildClass(hzRows,'DIV','hz-cards');
   if(!pref&&isCompactViewport()&&hasHzTbl&&!hasHzRc){
    window.hzHydratePart('rc');
   }else if(pref&&!hasHzTbl&&hasHzRc){
    window.hzHydratePart('table');
    fitContainer(m,true);
   }
  }
  var entBody=document.getElementById('ent-body');
  if(m&&entBody&&typeof window.entHydratePart==='function'){
   var hasEntTbl=!!entBody.querySelector('table.ent-t'),hasEntRc=!!entBody.querySelector('.ent-cards');
   if(!pref&&isCompactViewport()&&hasEntTbl&&!hasEntRc){
    window.entHydratePart('rc');
   }else if(pref&&!hasEntTbl&&hasEntRc){
    window.entHydratePart('table');
    fitContainer(m,true);
   }
  }
   var vodBody=document.getElementById('vod-body');
   if(m&&vodBody&&typeof window.vodHydratePart==='function'){
    var hasVodTbl=!!vodBody.querySelector('table.vod-table'),hasVodRc=!!vodBody.querySelector('.vod-cards');
    if(!pref&&isCompactViewport()&&hasVodTbl&&!hasVodRc){
     window.vodHydratePart('rc');
    }else if(pref&&!hasVodTbl&&hasVodRc){
     window.vodHydratePart('table');
     fitContainer(m,true);
    }
   }
   var vpBody=document.getElementById('vpr');
   if(m&&vpBody&&typeof window.vpHydratePart==='function'){
    var hasVpTbl=!!vpBody.querySelector('table.vp-t'),hasVpRc=!!vpBody.querySelector('.vp-cards');
    if(!pref&&isCompactViewport()&&hasVpTbl&&!hasVpRc){
     window.vpHydratePart('rc');
    }else if(pref&&!hasVpTbl&&hasVpRc){
     window.vpHydratePart('table');
     fitContainer(m,true);
    }
   }
  }
 }
document.addEventListener('click',function(e){
 var pdfBtn=e.target&&e.target.closest&&e.target.closest('#rp-pdf,#hy-pdf,#fh-pdf');
 if(pdfBtn){
  e.preventDefault();e.stopPropagation();
  var targetRoot=pdfBtn.id==='hy-pdf'?document.getElementById('hydlg'):pdfBtn.id==='fh-pdf'?document.getElementById('dg'):document.getElementById('m');
  exportReportPDF(targetRoot);
  return;
 }
 var b=e.target&&e.target.closest&&e.target.closest('#fh-max,#rp-max,#hy-max');
 if(b){e.preventDefault();e.stopPropagation();toggle();return}
 if(pref&&e.target&&e.target.closest&&e.target.closest('[data-aph-cols],[data-aph-years],[data-hzca],[data-msda],[data-vp="rtype"]'))scheduleFit(50);
},true);
document.addEventListener('keydown',function(e){if(e.key!=='Escape'||!pref)return;var m=document.getElementById('m');
 if(!m||!m.classList.contains('vr-rmax')||document.querySelector('dialog[open]')||document.querySelector('.msd-p:not([hidden])'))return;
 e.preventDefault();toggle()});
function allNodesMatch(list,sel){if(!list||!list.length)return true;for(var j=0;j<list.length;j++){var n=list[j];if(!n||n.nodeType!==1||!n.matches||!n.matches(sel))return false}return true}
new MutationObserver(function(recs){
 if(window.__vrStashingRr)return;
 var IGNORE='#vr-side,#vr-drawer,#vr-drawer-backdrop,#vr-side-bc,#toast,#vr-pdf-frame,.nb,.rtg,.vr-i,.vr-tdy,.vpg,.vsub,.vflt,#ap-mob-host,.vr-aph,.vr-rpt-client,#fzs,#rp-max,#rp-pdf,#fh-max,#fh-pdf,#hy-max,#hy-pdf,.kv';
 for(var i=0;i<recs.length;i++){
  var r=recs[i],t=r.target;
  if(t&&t.nodeType===3)t=t.parentElement;
  if(t&&t.closest&&t.closest(IGNORE))continue;
  if(r.type==='childList'&&((r.addedNodes&&r.addedNodes.length)||(r.removedNodes&&r.removedNodes.length))&&allNodesMatch(r.addedNodes,IGNORE)&&allNodesMatch(r.removedNodes,IGNORE))continue;
  queue();break;
 }
}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','open']});
document.addEventListener('close',queue,true);
if(typeof window!=='undefined'){
 if(window.addEventListener)window.addEventListener('resize',function(){if(pref)scheduleFit(40,true)});
 window.vrReportFit=fitAll;
 window.vrExportReportPDF=exportReportPDF;
 window.__vrPdfBuilder={buildPrintDocument:buildPrintDocument,clonePrintableTable:clonePrintableTable,escHtml:escHtml};
}
queue();
})();
