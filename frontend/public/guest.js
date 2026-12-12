'use strict';
const $=s=>document.querySelector(s),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),ru=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});
const p=new URLSearchParams(location.search),bid=p.get('branch')||'main',table=p.get('table')||'',scan=p.get('scan')||'',key='nx-guest-'+bid+'-'+table;
let token=scan?sessionStorage.getItem(key)||'':'',S,session=null,scanInfo=null,cart=[],filter='All',query='',tab=null,trackId=localStorage.getItem('nx-pickup-'+bid)||'',track=null,customer='',pickupAt='',notes='';
async function api(path,method='GET',d){
  let r=await JDUI.fetch('/api/public/'+encodeURIComponent(bid)+'/'+path,{method,headers:{'Content-Type':'application/json','X-Guest-Token':token},...(d?{body:JSON.stringify(d)}:{})});
  let j=await r.json();
  if(!r.ok)throw Object.assign(Error(j.error||'Request failed'),{status:r.status});
  return j
}
function toast(s,error=false){
  let t=$('#toast');
  t.textContent=s;
  t.className='show'+(error?' err':'');
  clearTimeout(toast.t);
  toast.t=setTimeout(()=>t.className='',3500)
}
const price=(m,i)=>(m.variants.find(v=>v.name===i.variant)?.price??m.price)+m.addons.filter(a=>i.addons.includes(a.name)).reduce((s,a)=>s+a.price,0);
const dish=i=>S.menu.find(m=>m.id===i.menuId);
const subtotal=()=>cart.reduce((s,i)=>s+price(dish(i),i)*i.qty,0);
const guestPaths={grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-3-5.5 3 1-6.2L3 9.6l6.2-.9z"/>',cup:'<path d="M4 8h13v5a6.5 6.5 0 0 1-13 0zM17 9h2a2.5 2.5 0 0 1 0 5h-2M3 21h16M7 3v2m4-2v2"/>',food:'<path d="M3 14h18a9 9 0 0 1-18 0ZM12 5v4m-5-3 2 3m8-3-2 3M5 21h14"/>',bread:'<path d="M5 11a7 7 0 0 1 14 0v7H5zM9 11l2-3m3 4 2-3"/>',snack:'<path d="M4 19 12 4l8 15zM9 15l2-2m2 4 2-2"/>',bag:'<path d="M5 8h14l1 13H4zM9 9V6a3 3 0 0 1 6 0v3"/>',bill:'<path d="M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2zM9 9h6m-6 4h6"/>',bell:'<path d="M3 17h18M5 17a7 7 0 0 1 14 0M12 7V4M10 4h4M3 21h18"/>',water:'<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/>',cutlery:'<path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M17 3c-3 3-3 8 0 10h3V3h-3zm3 10v8"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',pin:'<path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>'};
const gi=n=>'<svg class="guest-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(guestPaths[n]||guestPaths.food)+'</svg>';
const categoryIcon=c=>c==='All'?'grid':c==='Featured'?'star':/beverage|drink|tea|coffee/i.test(c)?'cup':/bread|roti|naan/i.test(c)?'bread':/snack|breakfast|starter/i.test(c)?'snack':'food';
function categoryTile(c){
  const m=S.menu.find(m=>m.category===c&&m.photoAvailable&&m.image);
  return '<button type="button" class="filter '+(filter===c?'active':'')+'" data-filter="'+esc(c)+'" aria-pressed="'+(filter===c)+'"><span class="category-art">'+gi(categoryIcon(c))+(m?'<img src="'+esc(m.image)+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">':'')+'</span><span>'+esc(c)+'</span></button>'
}
function cartHTML(){
  let sub=subtotal(),service=Math.round(sub*S.branch.service)/100,tax=Math.round((sub+service)*S.branch.tax)/100;
  return `<div class="panel cart"><div class="panel-head"><div><h2>Your order</h2><p>${cart.reduce((a,i)=>a+i.qty,0)} items in this round</p></div><span class="demo-tag">Live cart</span></div>${cart.length?cart.map((i,n)=>`<div class="cart-line"><div><b>${esc(dish(i).name)}</b><small>${esc([i.variant,...i.addons,i.notes].filter(Boolean).join(' · '))}</small><div class="qty" style="margin-top:7px"><button data-qty="${n}:-1" aria-label="Decrease">${gi('minus')}</button><span>${i.qty}</span><button data-qty="${n}:1" aria-label="Increase">${gi('plus')}</button></div></div><b>${ru(price(dish(i),i)*i.qty)}</b></div>`).join(''):'<div class="empty">Your cart is empty.<br>Explore the menu and add a dish.</div>'}${cart.length?`<div style="margin-top:12px"><div class="total-row"><span>Subtotal</span><span>${ru(sub)}</span></div><div class="total-row"><span>Service & tax</span><span>${ru(service+tax)}</span></div><div class="total-row final"><span>Estimated total</span><span>${ru(sub+service+tax)}</span></div></div><form class="form" id="checkout">${!table?`<label>Your name<input name="customer" value="${esc(customer)}" required></label><label>Preferred pickup time (optional)<input type="datetime-local" name="pickupAt" value="${esc(pickupAt)}"></label>`:''}<label>Order notes<textarea name="notes" rows="2">${esc(notes)}</textarea></label><button class="btn primary">${table&&!token?'Enter table code':'Place order'}</button><small>${table?'Orders are added to your table tab.':'Pay at the counter when collecting your order.'}</small></form>`:''}</div>`
}
function tabHTML(){
  return table&&token?`<div class="panel" id="table-tab" style="margin-top:14px"><div class="panel-head"><div><h2>Shared table tab</h2><p>${esc(S.table.name)} · Live updates</p></div><button class="link" data-action="refresh">Refresh</button></div>${tab?.orders?.length?tab.orders.map(o=>`<div class="cart-line"><div><b>#${o.number}</b> · <span class="badge ${o.status.toLowerCase()}">${esc(o.status)}</span><small>${esc(o.items.map(i=>i.qty+'× '+i.name).join(', '))}</small>${JDUI.orderProgress(o.status)}</div><b>${ru(o.items.reduce((a,i)=>a+i.price*i.qty,0))}</b></div>`).join('')+`<div class="total-row final"><span>Running bill</span><span>${ru(tab.total)}</span></div><button class="btn primary" style="width:100%" data-action="request-bill">${tab.orders.some(o=>o.billRequested)?'Bill requested · pay at counter':'Request bill / pay at counter'}</button>`:'<div class="empty">No open orders on this tab.</div>'}</div>`:''
}
function trackHTML(){
  return !table&&track?`<div class="panel" style="margin-bottom:15px"><div class="panel-head"><div><h2>Pickup #${track.number}</h2><p>Estimated prep: ${track.estimate} min ${esc(track.pickupAt||'')}</p></div><span class="badge ${track.status.toLowerCase()}">${esc(track.status)}</span></div>${JDUI.orderProgress(track.status)}<p class="sub">${track.status==='Ready'?'Your order is ready for collection.':track.status==='Served'?'Your order has been collected.':track.status==='Cancelled'?'This order was cancelled.':'Your order is with the restaurant.'} ${track.invoiceVoided?'Invoice voided. Contact staff about payment or refund.':track.paid?'Payment recorded.':''}</p></div>`:''
}
function gate(){
  let info=scanInfo||S;
  $('#guest').innerHTML=`<main class="scan-welcome"><div class="scan-card"><div class="gate-tools">${JDUI.themeButton()}</div><img class="brandmark" src="/brand-logo.webp" alt="Janta Dhaba · Pakoda King"><div class="eyebrow">JANTA DHABA · SIDHAULI</div><h1>${session?.state==='closed'?'Thank you for dining with us.':'Welcome to your table.'}</h1>${session?.state==='closed'?`<p>Your dining session is complete.</p>${session.receipt?`<div class="session-receipt"><h2>${session.receipt.voided?'Voided receipt':'Paid receipt'}</h2>${session.receipt.voided?'<p>This invoice has been voided. Contact restaurant staff about any payment or refund.</p>':''}<p>${esc(session.receipt.number)} · ${esc(session.receipt.method)}</p>${session.receipt.items.map(i=>`<div class="total-row"><span>${i.qty} × ${esc(i.name)}</span><b>${ru(i.qty*i.price)}</b></div>`).join('')}<div class="total-row"><span>Tax & service</span><span>${ru(session.receipt.tax+session.receipt.service)}</span></div><div class="total-row final"><span>${session.receipt.voided?'Original total':'Paid total'}</span><b>${ru(session.receipt.total)}</b></div></div><button class="btn" data-action="print-receipt">Print receipt</button>`:''}<button class="btn primary" data-action="new-session">Start a new visit</button>`:info?`<span class="session-chip">${esc(info.table.name)} · QR verified</span><p>Enter the three-digit code from your table.</p><form id="join" class="form"><label>Table access code<input name="code" inputmode="numeric" autocomplete="off" pattern="[0-9]{3}" maxlength="3" placeholder="•••" required></label><button class="btn primary">Join table</button></form><small>One table. One bill.</small>`:`<p>Scan the official QR code on your table using your phone camera. Ask our team if you need help.</p>`}<footer>Janta Dhaba · Sidhauli</footer></div></main>`;
  let f=$('#join');
  if(f)f.onsubmit=async e=>{
    e.preventDefault();
    let button=f.querySelector('button');
    button.disabled=true;
    button.setAttribute('aria-busy','true');
    try{
      let j=await api('join','POST',{table,scan,code:new FormData(f).get('code')});
      token=j.token;
      sessionStorage.setItem(key,token);
      session={state:'active'};
      S=await api('menu?table='+encodeURIComponent(table));
      await loadStatus();
      render();
      toast('Welcome! Your table is connected.')
    }catch(e){
      toast(e.message,true);
      button.disabled=false;
      button.removeAttribute('aria-busy')
    }
  }
}
function serviceHTML(){
  return table&&token?`<nav class="dining-nav" aria-label="Dining shortcuts"><button data-action="browse">${gi('grid')}<span>Menu</span></button><button data-action="basket">${gi('bag')}<span>Cart (${cart.reduce((n,i)=>n+i.qty,0)})</span></button><button data-action="my-tab">${gi('bill')}<span>Orders & bill</span></button><button data-action="help">${gi('bell')}<span>Service</span></button></nav><section class="guest-services" id="service-section"><div><span class="session-chip">● Connected to ${esc(S.table.name)}</span><h2>How can we help?</h2></div><div class="service-buttons">${['Waiter','Water','Cutlery'].map(k=>`<button class="btn" data-action="service-${k}" ${tab?.requests?.some(r=>r.kind===k)?'disabled':''}>${gi(k==='Waiter'?'bell':k==='Water'?'water':'cutlery')}${tab?.requests?.some(r=>r.kind===k)?'Requested: ':k==='Waiter'?'Call ': 'Request '}${k}</button>`).join('')}</div></section>`:''
}
function render(){
  if(table&&(!token||session?.state==='closed'||!S)){
    gate();
    return
  }
  if(!S)return;
  let cats=['Featured','All',...new Set(S.menu.map(m=>m.category))],items=S.menu.filter(m=>(filter==='All'||(filter==='Featured'?m.photoAvailable:m.category===filter))&&(!query||m.name.toLowerCase().includes(query.toLowerCase())));
  if(!S.menu.some(m=>m.photoAvailable)&&filter==='Featured'){
    filter='All';
    items=S.menu.filter(m=>!query||m.name.toLowerCase().includes(query.toLowerCase()))
  };
  $('#guest').innerHTML=`<header class="guest-header"><div class="brand"><img class="brandmark" src="/brand-logo.webp" alt="Janta Dhaba · Pakoda King"><div><strong>${esc(S.branch.name)}</strong><small>${esc(S.branch.location)}</small></div></div><div class="row">${JDUI.themeButton()}<span class="badge ready">${table?esc(S.table.name):'Pickup menu'}</span>${table&&!token?'<button class="btn sm" data-action="join">Join table</button>':''}</div></header><main class="guest-main"><section class="guest-hero"><div class="retro-kicker">${gi('pin')} ${esc(S.branch.location||'Sidhauli')}</div><div class="retro-ribbon"><img src="/brand-logo.webp" alt="" class="retro-logo"><h1>${esc(S.branch.name)}</h1></div><p class="retro-tag">PAKODA KING OF INDIA</p><p class="retro-mode">${gi(table?'grid':'bag')} ${table?'Order at your table':'Order ahead · Collect at the counter'}</p></section><div class="retro-tab"><span>${gi(table?'grid':'bag')} ${table?esc(S.table.name):'Pickup orders'}</span><button type="button" data-action="${table?'my-tab':'basket'}">${gi(table?'bill':'bag')} ${table?'Tab '+ru(tab?.total||0)+' · View':'Cart '+ru(subtotal())} ${gi('arrow')}</button></div>${trackHTML()}${serviceHTML()}${table&&!token?'<div class="panel" style="margin-bottom:15px"><div class="row" style="justify-content:space-between"><div><h3>Join your table</h3><p class="sub">Ask a team member for the current 3-digit code.</p></div><button class="btn primary" data-action="join">Enter code</button></div></div>':''}<div class="guest-layout"><section class="retro-menu-panel"><div class="retro-menu-heading"><h2>Today’s Menu</h2><p>Prices subject to confirmation · Tap ADD to pick</p></div><div class="retro-search">${gi('search')}<input class="guest-search" id="menu-search" aria-label="Search menu" placeholder="Find your favourite dish…" value="${esc(query)}"></div><div class="toolbar"><div class="filters">${cats.map(categoryTile).join('')}</div></div><div class="guest-menu">${(filter==='Featured'?['Featured dishes']:[...new Set(items.map(m=>m.category))]).map(cat=>`<h2 class="guest-category">${esc(cat)}</h2>${items.filter(m=>filter==='Featured'||m.category===cat).map(m=>`<article class="guest-dish ${m.photoAvailable?'':'text-only'}">${m.image&&m.photoAvailable?`<img class="dish-image" src="${esc(m.image)}" alt="${esc(m.name)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:``}<div class="dish-info"><small><span class="diet ${m.diet}"></span>${m.diet==='veg'?'Vegetarian':'Non-vegetarian'}</small><h3>${esc(m.name)}</h3><p>${esc(m.description)}</p><b>${m.variants.length?'From ':''}${ru(m.variants.length?Math.min(...m.variants.map(v=>v.price)):m.price)}</b>${m.priceNote?.startsWith('Demo')?'<small class="price-note">Price to confirm</small>':''}</div><button class="btn sm primary" data-add="${esc(m.id)}" aria-label="Add ${esc(m.name)}">${gi('plus')} ADD</button></article>`).join('')}`).join('')||'<div class="empty">No dishes found.</div>'}</div></section><aside id="cart-section">${cartHTML()}${tabHTML()}</aside></div><footer class="guest-footer">Janta Dhaba, Sidhauli · <a href="/photo-credits" target="_blank" rel="noopener">Image sources</a></footer></main>${cart.length?`<button class="guest-basket-jump" data-action="basket"><span>${cart.reduce((a,i)=>a+i.qty,0)} items · ${ru(subtotal())}</span><span>View order ${gi('arrow')}</span></button>`:''}`;
  let search=$('#menu-search');
  if(search)search.oninput=()=>{
    query=search.value;
    filter='All';
    const pos=search.selectionStart;
    render();
    $('#menu-search')?.focus();
    $('#menu-search')?.setSelectionRange(pos,pos)
  };
  let f=$('#checkout');
  if(f){
    f.oninput=()=>{
      let d=new FormData(f);
      customer=d.get('customer')||'';
      pickupAt=d.get('pickupAt')||'';
      notes=d.get('notes')||''
    };
    f.onsubmit=async e=>{
      e.preventDefault();
      if(table&&!token){
        join();
        return
      }
      let b=f.querySelector('button');
      b.disabled=true;
      b.setAttribute('aria-busy','true');
      try{
        let o=await api('order','POST',{table:table||null,customer,notes,pickupAt,items:cart});
        cart=[];
        notes='';
        if(!table){
          trackId=o.id;
          localStorage.setItem('nx-pickup-'+bid,trackId)
        }await loadStatus();
        render();
        toast('Order #'+o.number+' received');
        if(table)document.querySelector('#table-tab')?.scrollIntoView({behavior:'smooth',block:'start'})
      }catch(e){
        toast(e.message,true);
        b.disabled=false;
        b.removeAttribute('aria-busy')
      }
    }
  }
}
function modal(title,html){
  $('#modal').innerHTML=`<div class="modal-overlay"><section class="modal" role="dialog" aria-modal="true"><div class="modal-head"><h2>${esc(title)}</h2><button class="close" data-action="close" aria-label="Close">${gi('close')}</button></div>${html}</section></div>`
}
const close=()=>$('#modal').innerHTML='';
function join(){
  gate()
}
function add(m){
  modal(m.name,`<form id="customize" class="form">${m.photoAvailable?`<img class="customize-photo" src="${esc(m.image)}" alt="${esc(m.name)}" style="width:100%;height:150px;object-fit:cover;border-radius:10px">`:''}<p class="sub">${esc(m.description)}</p>${m.variants.length?`<label>Portion<select name="variant">${m.variants.map(v=>`<option value="${esc(v.name)}">${esc(v.name)} · ${ru(v.price)}</option>`).join('')}</select></label>`:''}${m.addons.length?`<div><h3>Add-ons</h3>${m.addons.map(a=>`<label style="display:flex;align-items:center;margin:7px 0"><input type="checkbox" name="addon" value="${esc(a.name)}">${esc(a.name)} (+${ru(a.price)})</label>`).join('')}</div>`:''}<label>Quantity<input type="number" name="qty" value="1" min="1" max="99" required></label><label>Special instructions<textarea name="notes" placeholder="e.g. less spicy" rows="2"></textarea></label><button class="btn primary">Add to order · ${ru(m.variants[0]?.price??m.price)}</button></form>`);
  let f=$('#customize');
  let item=()=>{
    let d=new FormData(f);
    return {menuId:m.id,variant:d.get('variant')||'',addons:d.getAll('addon'),qty:Number(d.get('qty')),notes:d.get('notes')}
  };
  f.oninput=()=>{
    let i=item();
    f.querySelector('button').textContent='Add to order · '+ru(price(m,i)*i.qty)
  };
  f.onsubmit=e=>{
    e.preventDefault();
    cart.push(item());
    close();
    render();
    toast('Added to your order')
  }
}
async function loadStatus(){
  if(table&&token){
    try{
      session=await api('session?table='+encodeURIComponent(table));
      if(session.state==='closed'){
        cart=[];
        tab=null;
        close();
        return
      }tab=await api('tab?table='+encodeURIComponent(table));
    }catch(e){
      if(e.status===403){
        token='';
        sessionStorage.removeItem(key);
        tab=null;
        cart=[];
        session=null;
        close()
      }else throw e
    }
  }
  if(!table&&trackId){
    try{
      track=await api('track/'+encodeURIComponent(trackId))
    }catch{track=null}
  }
}
document.addEventListener('click',async e=>{
  let a=e.target.closest('[data-action]'),q=e.target.closest('[data-qty]'),f=e.target.closest('[data-filter]'),m=e.target.closest('[data-add]');
  try{
    if(m)add(S.menu.find(x=>x.id===m.dataset.add));
    else if(f){
      const scroll=f.closest('.filters')?.scrollLeft||0;
      filter=f.dataset.filter;
      render();
      const list=$('.retro-menu-panel .filters');
      if(list)list.scrollLeft=scroll;
    }else if(q){
      let [n,d]=q.dataset.qty.split(':').map(Number);
      cart[n].qty=Math.min(99,cart[n].qty+d);
      if(cart[n].qty<=0)cart.splice(n,1);
      render()
    }else if(a){
      switch(a.dataset.action){
        case 'print-receipt':window.print();
        break;
        case 'new-session':token='';
        sessionStorage.removeItem(key);
        session=null;
        S=null;
        cart=[];
        gate();
        break;
        case 'service-Waiter':case 'service-Water':case 'service-Cutlery':await api('service','POST',{table,kind:a.dataset.action.slice(8)});
        await loadStatus();
        render();
        toast('Our team has received your request.');
        break;
        case 'browse':$('#menu-search')?.scrollIntoView({behavior:'smooth',block:'center'});
        break;
        case 'my-tab':$('#table-tab')?.scrollIntoView({behavior:'smooth',block:'start'});
        break;
        case 'help':$('#service-section')?.scrollIntoView({behavior:'smooth',block:'start'});
        break;
        case 'basket':$('#cart-section')?.scrollIntoView({behavior:'smooth',block:'start'});
        break;
        case 'join':join();
        break;
        case 'close':close();
        break;
        case 'refresh':await loadStatus();
        render();
        break;
        case 'request-bill':await api('request-bill','POST',{table});
        toast('Bill requested. Please pay at the desk.');
        await loadStatus();
        render();
        break
      }
    }else if(e.target.classList.contains('modal-overlay'))close()
  }catch(e){
    toast(e.message,true)
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')close()
});
// Bootstrap guest UI
(async()=>{
  try{
    if(table){
      scanInfo=await api('scan?table='+encodeURIComponent(table)+'&scan='+encodeURIComponent(scan));
      if(token){
        await loadStatus();
        if(token&&session?.state==='active')S=await api('menu?table='+encodeURIComponent(table));
      }render()
    }else{
      S=await api('menu');
      await loadStatus();
      render()
    }
  }catch(e){
    $('#guest').innerHTML=`<main class="scan-welcome"><div class="scan-card"><div class="gate-tools">${JDUI.themeButton()}</div><img class="brandmark" src="/brand-logo.webp" alt="Janta Dhaba · Pakoda King"><h1>Join your table</h1><p>${esc(e.message)}</p><p>Scan the official QR code at your table or ask our staff for assistance.</p></div></main>`
  }
})();
let polling=false;
setInterval(async()=>{
  if(document.hidden||polling||(!table&&!trackId)||(!token&&table)||(!S&&!token))return;
  if($('#modal').innerHTML||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;
  polling=true;
  try{
    let before=JSON.stringify([token,session,tab,track]);
    await loadStatus();
    if(before!==JSON.stringify([token,session,tab,track]))render()
  }catch(e){
    /* Keep session on transient network errors. */
  }finally{
    polling=false
  }
},3000);

document.addEventListener('error',e=>{
  if(e.target instanceof HTMLImageElement&&e.target.closest('.category-art')){
    e.target.remove();
    return
  }
  if(e.target instanceof HTMLImageElement&&e.target.classList.contains('dish-image')){
    const img=e.target;
    const note=document.createElement('div');
    note.className='photo-unavailable';
    img.closest('article')?.classList.add('text-only');
    img.remove();
  }
},true);
