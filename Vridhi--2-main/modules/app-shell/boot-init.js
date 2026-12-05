(function(){
document.documentElement.setAttribute('data-skin','enterprise');
/* Purge legacy persistent auth tokens from localStorage; sessions stay scoped to the active tab only. */
try{localStorage.removeItem('vr-sb-remember');localStorage.removeItem('vr-rm')}catch(e){}
var locked=true;
try{locked=sessionStorage.getItem('fs-auth')!=='1'}catch(e){locked=true}
if(locked){
  document.documentElement.classList.add('lk');
  document.documentElement.setAttribute('data-theme','light');
}else{
  try{var m=localStorage.getItem('vr-theme-mode');if(m==='light'||m==='dark')document.documentElement.setAttribute('data-theme',m)}catch(e){}
}
})();
