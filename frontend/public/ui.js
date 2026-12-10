'use strict';
/* Shared theme and motion, independent of the restaurant data layer. */
const JDUI=(()=>{
  const root=document.documentElement;
  const moon='<svg class="moon-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.9 13.4A9 9 0 1 1 10.6 3.1a7 7 0 0 0 10.3 10.3Z"/></svg>';
  const sun='<svg class="sun-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2m10-10 2-2"/></svg>';
  const themeButton=()=>'<button type="button" class="theme-toggle" data-theme-toggle aria-label="Toggle light and dark theme" title="Toggle light and dark theme">'+moon+sun+'</button>';
  function setTheme(mode,persist=true){
    root.dataset.theme=mode==='dark'?'dark':'light';
    if(persist)try{
      localStorage.setItem('jd-theme',root.dataset.theme)
    }catch{}
  }
  let saved;
  try{
    saved=localStorage.getItem('jd-theme')
  }catch{}
  setTheme(saved==='dark'||saved==='light'?saved:(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'),false);
  function toggle(){
    setTheme(root.dataset.theme==='dark'?'light':'dark')
  }
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-theme-toggle]'))toggle()
  });
  window.addEventListener('storage',e=>{
    if(e.key==='jd-theme'&&(e.newValue==='dark'||e.newValue==='light'))setTheme(e.newValue,false)
  });
  const indicator=document.createElement('div');
  indicator.className='request-indicator';
  indicator.setAttribute('role','status');
  indicator.innerHTML='<span class="spin-ring" aria-hidden="true"></span><span>Working…</span>';
  document.body.append(indicator);
  let count=0;
  async function trackedFetch(url,options={}){
    const visible=(options.method||'GET').toUpperCase()!=='GET'||String(url).includes('/qr/');
    if(!visible)return window.fetch(url,options);
    const active=document.activeElement,button=active?.tagName==='BUTTON'?active:null,wasDisabled=button?.disabled,wasBusy=button?.getAttribute('aria-busy');
    if(button){
      button.disabled=true;
      button.setAttribute('aria-busy','true')
    }
    count++;
    indicator.classList.add('active');
    try{
      return await window.fetch(url,options)
    }finally{
      if(button){
        button.disabled=wasDisabled;
        if(wasBusy===null)button.removeAttribute('aria-busy');
        else button.setAttribute('aria-busy',wasBusy)
      }
      if(--count===0)indicator.classList.remove('active')
    }
  }
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const timerHTML=(start,estimate,status)=>{
    const ms=Date.parse(start),limit=Math.max(1,Number(estimate)||20)*60;
    const elapsed=Math.max(0,Math.floor((Date.now()-(Number.isFinite(ms)?ms:Date.now()))/1000));
    return '<div class="clock-wrap"><div class="clock-ring'+(elapsed>limit&&status!=='Ready'?' overdue':'')+'" data-clock="'+esc(start)+'" data-limit="'+limit+'" data-status="'+esc(status)+'" style="--progress:'+Math.min(100,elapsed/limit*100)+'%" aria-label="Time since order"><span>'+format(elapsed)+'</span></div><small>Elapsed</small></div>';
  };
  const format=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
  function tick(){
    document.querySelectorAll('[data-clock]').forEach(el=>{
      const start=Date.parse(el.dataset.clock);
      if(!Number.isFinite(start))return;
      const seconds=Math.max(0,Math.floor((Date.now()-start)/1000)),limit=Math.max(60,Number(el.dataset.limit)||1200);
      el.style.setProperty('--progress',Math.min(100,seconds/limit*100)+'%');
      el.classList.toggle('overdue',seconds>limit&&el.dataset.status!=='Ready');
      el.querySelector('span').textContent=format(seconds)
    })
  }
  setInterval(tick,1000);
  function orderProgress(status){
    const steps=['Pending','Cooking','Ready','Served'],labels=['Received','Cooking','Ready','Served'],idx=steps.indexOf(status);
    if(idx<0)return '<div class="stage-cancelled">Order cancelled</div>';
    return '<div class="order-progress" aria-label="Order status: '+esc(status)+'"><div class="stage-ring" style="--progress:'+((idx+1)*25)+'%"><span>'+(idx+1)+'/4</span></div><div class="stage-list">'+labels.map((l,i)=>'<span class="stage '+(i<idx||idx===3?'complete':i===idx?'current':'')+'">'+l+'</span>').join('')+'</div></div>';
  }
  function accountEmail(value){
    const v=String(value||'').trim().toLowerCase();
    return ['owner','manager','chef','floor'].includes(v)?v+'@nexwith.demo':v
  }
  const accountLabel=value=>/^(owner|manager|chef|floor)@nexwith\.demo$/i.test(value)?value.split('@')[0]:value;
  const customer=value=>value==='Demo guest'?'Walk-in guest':value;
  return {themeButton,toggle,tick,timerHTML,orderProgress,fetch:trackedFetch,accountEmail,accountLabel,customer};
})();
