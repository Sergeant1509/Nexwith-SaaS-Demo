'use strict';
const $=s=>document.querySelector(s), esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), ru=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2}), fmtDate=x=>new Date(x).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}), age=x=>Math.max(0,Math.floor((Date.now()-new Date(x))/60000)), total=o=>o.items.reduce((a,i)=>a+i.qty*i.price,0), day=x=>new Date(x).toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const paths={dashboard:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',orders:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6M9 11h6M9 15h4"/>',kitchen:'<path d="M6 15a4 4 0 0 1-1-7 5 5 0 0 1 14 0 4 4 0 0 1-1 7v5H6zM6 17h12"/>',tables:'<rect x="4" y="5" width="16" height="7" rx="2"/><path d="M7 12v7m10-7v7M2 9h2m16 0h2"/>',menu:'<path d="M4 3h14a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2V3zm0 14h16M8 7h8m-8 4h6"/>',billing:'<path d="M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2zM9 9h6m-6 4h6"/>',analytics:'<path d="M4 19V5m0 14h16M8 15v-4m5 4V7m5 8v-6"/>',staff:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M10 3h4l1 3 3 1 3 3-1 3 1 3-3 3-3-1-1 3h-4l-1-3-3 1-3-3 1-3-1-3 3-3 3-1z"/>',plus:'<path d="M12 5v14M5 12h14"/>',external:'<path d="M13 5h6v6m0-6-9 9m7 0v5H5V7h5"/>',logout:'<path d="M10 4H5v16h5m4-4 4-4-4-4m-5 4h9"/>',chevron:'<path d="m9 6 6 6-6 6"/>',cash:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',check:'<path d="m5 12 4 4L19 6"/>',bag:'<path d="M5 8h14l1 13H4zM9 9V6a3 3 0 0 1 6 0v3"/>',qr:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h4v4h-7v-4"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2m10-10 2-2"/>',hamburger:'<path d="M4 6h16M4 12h16M4 18h16"/>'};
const icon=n=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[n]||paths.orders}</svg>`;
let auth=localStorage.getItem('nx-token')||'', user,branches=[],bid=localStorage.getItem('nx-branch')||'main',S,view=new URLSearchParams(location.search).get('view')||'dashboard',filter='All',query='',station='All stations',dark=false,last='',mobile=false;
const managers=()=>['Owner','Manager'].includes(user?.role),ops=()=>user?.role!=='Chef';
async function api(path,method='GET',data){
  let r=await JDUI.fetch('/api/'+path,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+auth},...(data?{body:JSON.stringify(data)}:{})});
  let j=await r.json();
  if(!r.ok)throw Error(j.error||'Request failed');
  return j
}
const B=(path,method='GET',data)=>api('branches/'+bid+'/'+path,method,data);
function toast(s,error=false){
  let t=$('#toast');
  t.textContent=s;
  t.className='show'+(error?' err':'');
  clearTimeout(toast.t);
  toast.t=setTimeout(()=>t.className='',3400)
}
const brand=()=>`<div class="brand"><img class="brandmark" src="/brand-logo.webp" alt="Janta Dhaba · Pakoda King"><div><strong>Janta Dhaba</strong><small>Sidhauli, Uttar Pradesh</small></div></div>`;
const navs=[['dashboard','Overview'],['orders','Orders'],['kitchen','Kitchen display'],['tables','Tables & rooms'],['menu','Menu management'],['billing','Billing'],['analytics','Analytics'],['staff','Team & access'],['settings','Settings']];
const allowed=()=>user.role==='Chef'?['kitchen']:user.role==='Floor'?['orders','tables','kitchen']:navs.map(n=>n[0]);
function login(){
  document.body.className='';
  $('#app').innerHTML='<div class="login-screen"><div class="login-left"><div class="login-inner"><div class="login-brand-row">'+brand()+JDUI.themeButton()+'</div><div class="eyebrow">Staff workspace</div><h1>Welcome back.</h1><form class="form" id="login"><label>Account<input name="email" type="text" autocomplete="username" value="owner" placeholder="Username or email" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label><button class="btn primary">Sign in '+icon('chevron')+'</button></form><a class="login-back" href="/welcome">Back to Janta Dhaba</a></div></div><div class="login-art"><img class="login-logo" src="/brand-logo.webp" alt="Pakoda King"><div class="eyebrow">SIDHAULI, UTTAR PRADESH</div><h1>Janta Dhaba.</h1><p>Restaurant operations</p></div></div>';
  $('#login').onsubmit=async e=>{
    e.preventDefault();
    let f=e.target;
    if(f.dataset.busy)return;
    let d=Object.fromEntries(new FormData(f));
    d.email=JDUI.accountEmail(d.email);
    f.dataset.busy='true';
    let b=f.querySelector('button');
    b.disabled=true;
    b.setAttribute('aria-busy','true');
    try{
      let j=await api('login','POST',d);
      auth=j.token;
      localStorage.setItem('nx-token',auth);
      await init()
    }catch(e){
      toast(e.message,true)
    }finally{
      delete f.dataset.busy;
      b.disabled=false;
      b.removeAttribute('aria-busy')
    }
  }
}
async function init(){
  try{
    let r=await api('me');
    user=r.user;
    branches=r.branches;
    if(!branches.some(b=>b.id===bid))bid=branches[0]?.id;
    localStorage.setItem('nx-branch',bid);
    if(!allowed().includes(view))view=allowed()[0];
    await refresh(true)
  }catch(e){
    auth='';
    localStorage.removeItem('nx-token');
    login()
  }
}
async function refresh(force=false){
  let s=await B('state');
  let serialized=JSON.stringify(s);
  S=s;
  if(force||serialized!==last){
    last=serialized;
    render()
  }else JDUI.tick()
}
function badge(s){
  return `<span class="badge ${s.toLowerCase().replace(/ /g,'-')}">${esc(s)}</span>`
}
const openOrders=()=>S.orders.filter(o=>!o.paid&&o.status!=='Cancelled');
const tableOrders=t=>openOrders().filter(o=>o.table===t);
const occupancy=t=>tableOrders(t).some(o=>o.billRequested)?'Payment pending':(tableOrders(t).length||S.tables.find(x=>x.id===t)?.guests)?'Occupied':'Available';
let qrOrigin='';
function guestLink(t,origin=location.origin){
  let u=new URL('/guest',origin);
  u.searchParams.set('branch',bid);
  if(t){
    u.searchParams.set('table',t);
    u.searchParams.set('scan',S.tables.find(x=>x.id===t)?.scan||'')
  }
  return u.href
}
const btn=(label,action,cls='',ico='')=>`<button class="btn ${cls}" data-action="${esc(action)}">${ico?icon(ico):''}${esc(label)}</button>`;
function render(){
  if(!S)return;
  document.body.className='';
  let nav=(list)=>list.filter(n=>allowed().includes(n[0])).map(([key,name])=>`<button data-nav="${key}" class="${view===key?'active':''}">${icon(key)}${name}${key==='orders'&&openOrders().length?`<span class="count">${openOrders().length}</span>`:''}</button>`).join('');
  $('#app').innerHTML=`<div class="app-shell"><aside class="sidebar ${mobile?'open':''}">${brand()}<div class="workspace"><div class="avatar">${esc(S.branch.name[0])}</div><div style="flex:1;min-width:0"><small class="tiny">Workspace</small><select id="branch" aria-label="Branch">${branches.map(b=>`<option value="${esc(b.id)}" ${b.id===bid?'selected':''}>${esc(b.id===bid?S.branch.name:b.name)}</option>`).join('')}</select></div></div><div class="nav-label">OPERATIONS</div><nav class="nav">${nav(navs.slice(0,6))}</nav><div class="nav-label">MANAGEMENT</div><nav class="nav">${nav(navs.slice(6))}</nav><div class="sidebar-bottom"><nav class="nav">${ops()?`<button data-action="guest">${icon('external')}Guest menu preview</button>`:''}</nav><div class="user"><div class="avatar">${esc(user.name.split(' ').map(x=>x[0]).slice(0,2).join(''))}</div><div><b>${esc(user.name)}</b><small>${esc(user.role)}</small></div><button data-action="logout" title="Sign out">${icon('logout')}</button></div></div></aside><main class="main"><header class="topbar"><div class="breadcrumb"><button class="mobile-toggle" data-action="mobile">${icon('hamburger')}</button><span class="crumb-base">Workspace</span>${icon('chevron')}<b>${esc(navs.find(n=>n[0]===view)?.[1])}</b></div><div class="top-actions">${JDUI.themeButton()}<span class="online"><i class="dot"></i>Live workspace</span>${ops()?btn('Guest menu','guest','','external'):''}${ops()?btn('New order','new-order','primary','plus'):''}</div></header><section class="content">${({dashboard,orders,kitchen,tables,menu,billing,analytics,staff:team,settings}[view])()}</section></main></div>`;
  let select=$('#branch');
  if(select)select.onchange=async()=>{
    bid=select.value;
    localStorage.setItem('nx-branch',bid);
    filter='All';
    query='';
    await refresh(true)
  };
  let search=$('#search');
  if(search)search.oninput=()=>{
    query=search.value;
    const position=search.selectionStart;
    render();
    $('#search')?.focus();
    $('#search')?.setSelectionRange(position,position)
  }
}
function head(title,sub,actions='',eye=''){
  return `<div class="pagehead"><div>${eye?`<div class="eyebrow">${eye}</div>`:''}<h1>${title}</h1><p class="sub">${sub}</p></div><div class="actions">${actions}</div></div>`
}
function metrics(){
  let today=day(Date.now()),bills=S.bills.filter(b=>!b.voidedAt&&day(b.createdAt)===today),revenue=bills.reduce((a,b)=>a+b.total,0),active=openOrders(),occ=S.tables.filter(t=>tableOrders(t.id).length).length;
  return [["Today's revenue",ru(revenue),'cash',`${bills.length} settled bills`],['Active orders',active.length,'orders',`${active.filter(o=>o.status==='Pending').length} awaiting preparation`],['Occupied tables',`${occ} / ${S.tables.length}`,'tables',`${S.tables.length-occ} available now`],['Average bill',ru(bills.length?revenue/bills.length:0),'analytics','Based on today’s settled bills']]
}
function metricCards(){
  return `<div class="cards">${metrics().map(([label,v,ico,foot])=>`<div class="card"><div class="card-top">${label}<span class="metric-icon">${icon(ico)}</span></div><div class="metric-value">${v}</div><div class="metric-foot">${foot}</div></div>`).join('')}</div>`
}
function chart(){
  let ds=Array.from({length:7},(_,i)=>{
    let d=new Date(Date.now()-(6-i)*86400000);
    return {name:d.toLocaleDateString('en-IN',{weekday:'short',timeZone:'Asia/Kolkata'}),val:S.bills.filter(b=>!b.voidedAt&&day(b.createdAt)===day(d)).reduce((s,b)=>s+b.total,0)}
  }),max=Math.max(1000,Math.ceil(Math.max(...ds.map(d=>d.val))/1000)*1000);
  return `<div class="panel"><div class="panel-head"><div><h2>Revenue overview</h2><p>Settled sales · last 7 days</p></div><span class="filter">Last 7 days</span></div><div class="chart"><div class="chart-labels">${[1,.75,.5,.25,0].map(x=>`<span>${ru(max*x)}</span>`).join('')}</div><div class="chart-body">${ds.map((d,i)=>`<div class="bar-col"><div class="bar ${i===6?'today':''}" style="height:${Math.max(d.val/max*100,1)}%" title="${ru(d.val)}"></div><span>${d.name}</span></div>`).join('')}</div></div><div class="legend"><span><i></i>Today</span><span><i style="background:#deb49b"></i>Previous days</span></div></div>`
}
function kitchenStatus(){
  let os=openOrders(),states=[['Pending','clock'],['Cooking','kitchen'],['Ready','check'],['Served','tables']];
  return `<div class="panel"><div class="panel-head"><div><h2>Kitchen activity</h2><p>Live order pipeline</p></div><button class="link" data-nav="kitchen">View kitchen →</button></div><div class="status-stack">${states.map(([s,i])=>{let n=os.filter(o=>o.status===s).length;return `<div class="status-row"><span class="status-icon ${s.toLowerCase()}">${icon(i)}</span><div class="status-info"><b>${s}</b><div class="progress"><i style="width:${os.length?n/os.length*100:0}%"></i></div></div><strong>${n}</strong></div>`}).join('')}</div></div>`
}
function orderTable(os,compact=false){
  return `<div class="table-wrap"><table><thead><tr><th>Order</th><th>Source</th><th>Items</th><th>Time</th><th>Status</th><th>Amount</th><th></th></tr></thead><tbody>${os.length?os.map(o=>`<tr><td><b>#${o.number}</b><br><small>${esc(JDUI.customer(o.customer))}</small></td><td>${esc(o.table?S.tables.find(t=>t.id===o.table)?.name||o.table:'Pickup')}</td><td>${o.items.reduce((n,i)=>n+i.qty,0)} items</td><td>${age(o.createdAt)}m ago</td><td>${badge(o.status)}${o.paid?' <small>Paid</small>':''}</td><td><b>${ru(total(o))}</b></td><td><button class="link" data-action="order:${o.id}">View →</button></td></tr>`).join(''):`<tr><td colspan="7" class="empty">No orders found.</td></tr>`}</tbody></table></div>`
}
function dashboard(){
  return head('Overview','',`<span class="filter">${new Date().toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'long',year:'numeric'})}</span>`,'RESTAURANT OPERATIONS')+`<section class="dashboard-banner"><div><div class="eyebrow">JANTA DHABA · SIDHAULI</div><h2>Service overview</h2></div><div class="actions">${btn('Table service','go-tables','','qr')}${btn('Kitchen','go-kitchen','','kitchen')}<a class="btn" href="/welcome">Home</a></div></section>`+metricCards()+`<div class="dashboard-grid">${chart()}${kitchenStatus()}</div><div class="panel"><div class="panel-head"><div><h2>Recent orders</h2><p></p></div><button class="link" data-nav="orders">All orders →</button></div>${orderTable(S.orders.slice(0,6),true)}</div>`
}
function filters(values){
  return `<div class="filters">${values.map(v=>`<button class="filter ${filter===v?'active':''}" data-filter="${esc(v)}">${esc(v)}</button>`).join('')}</div>`
}
const search=(text='Search…')=>`<input id="search" value="${esc(query)}" placeholder="${text}" aria-label="Search">`;
function orders(){
  let os=S.orders.filter(o=>(filter==='All'||filter===o.status||filter===o.channel)&&(!query||`${o.number} ${o.customer} ${o.table||''}`.toLowerCase().includes(query.toLowerCase())));
  return head('Orders','Manage dine-in, pickup and room-service orders.',btn('New order','new-order','primary','plus'))+`<div class="toolbar">${filters(['All','Pending','Cooking','Ready','Served','Pickup','Cancelled'])}${search('Search order or guest')}</div><div class="panel">${orderTable(os)}</div>`
}
function nextStatus(o){
  let n={Pending:'Cooking',Cooking:'Ready',Ready:'Served'}[o.status];
  return n&&!(user.role==='Chef'&&n==='Served')&&!(user.role==='Floor'&&n!=='Served')?n:''
}
function kitchen(){
  let os=openOrders().filter(o=>station==='All stations'||o.items.some(i=>i.station===station)),stations=['All stations',...new Set(S.menu.map(m=>m.station))];
  return head('Kitchen display','Live tickets · orders update automatically.','')+`<div class="toolbar"><div class="online"><i class="dot"></i>Live kitchen feed</div><select id="station" aria-label="Kitchen station">${stations.map(s=>`<option ${s===station?'selected':''}>${esc(s)}</option>`).join('')}</select></div><div class="kanban">${['Pending','Cooking','Ready'].map(s=>`<div class="lane"><div class="lane-title"><span>${badge(s)}</span><span>${os.filter(o=>o.status===s).length}</span></div>${os.filter(o=>o.status===s).map(o=>`<article class="ticket"><div class="ticket-head"><div><h3>#${o.number} · ${esc(o.table||'Pickup')}</h3><small>${esc(JDUI.customer(o.customer))}${o.pickupAt?' · '+esc(o.pickupAt):''}</small></div>${JDUI.timerHTML(o.createdAt,o.estimate,o.status)}</div><ul>${o.items.map(i=>`<li><b>${i.qty} ×</b> ${esc(i.name)} <small>${esc([i.station,i.variant,...i.addons,i.notes].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul>${o.notes?`<p class="sub">Note: ${esc(o.notes)}</p>`:''}${nextStatus(o)?btn({Cooking:'Start cooking',Ready:'Mark ready',Served:'Mark served'}[nextStatus(o)],`status:${o.id}:${nextStatus(o)}`,'primary'):''}</article>`).join('')||'<div class="empty">No tickets</div>'}</div>`).join('')}</div><p class="sub" style="margin-top:14px">Station filter shows matching tickets; status changes apply to the entire order.</p>`
}
function tables(){
  return head('Tables & rooms','Manage the floor, guest sessions, service requests and running tabs.',managers()?btn('Add table / room','add-table','primary','plus'):'')+`${(S.requests||[]).length?`<div class="panel" style="margin-bottom:16px"><div class="panel-head"><h2>Guest requests · ${S.requests.length}</h2></div>${S.requests.map(r=>`<div class="cart-line"><div><b>${esc(S.tables.find(t=>t.id===r.table)?.name||r.table)}</b><small>${esc(r.kind)} requested</small></div>${btn('Mark handled','request-done:'+r.id,'sm')}</div>`).join('')}</div>`:''}<div class="toolbar">${filters(['All','Available','Occupied','Payment pending'])}<div class="legend"><span><i></i> ${S.tables.filter(t=>occupancy(t.id)==='Available').length} available</span></div></div><div class="table-grid">${S.tables.filter(t=>filter==='All'||occupancy(t.id)===filter).map(t=>{let state=occupancy(t.id),os=tableOrders(t.id);return `<article class="table-card ${state==='Occupied'?'occupied':state==='Payment pending'?'requested':''}"><div class="table-title"><b>${esc(t.name)}</b><span class="badge ${state==='Available'?'served':state==='Occupied'?'ready':'payment'}">${state}</span></div><div class="table-icon">${icon('tables')}</div><div class="table-bottom"><span>${t.seats} seats · ${esc(t.kind)}</span><b>${ru(os.reduce((a,o)=>a+total(o),0))}</b></div><div class="table-bottom"><span>${t.guests||0} connected guest(s) · code</span><b>${esc(t.code)}</b></div><div class="actions">${btn('Open tab','table:'+t.id,'sm')}${btn('QR','qr:'+t.id,'sm','qr')}${t.guests&&!os.length?btn('Release','release:'+t.id,'sm'):''}</div></article>`}).join('')||'<div class="empty">No tables in this view.</div>'}</div>`
}
function menu(){
  let cats=['All',...new Set(S.menu.map(m=>m.category))],ms=S.menu.filter(m=>(filter==='All'||m.category===filter)&&m.name.toLowerCase().includes(query.toLowerCase()));
  return head('Menu management','Dishes, prices and availability.',btn('Add dish','add-dish','primary','plus'))+`<div class="toolbar">${filters(cats)}${search('Search dishes')}</div><div class="menu-grid">${ms.map(m=>`<article class="dish"><div class="dish-top">${m.image&&m.photoAvailable!==false?`<img class="dish-image" src="${esc(m.image)}" alt="${esc(m.name)}" loading="lazy" referrerpolicy="no-referrer">`:``}<div class="dish-info"><small><span class="diet ${m.diet}"></span>${esc(m.category)}</small><h3>${esc(m.name)}</h3><b>${ru(m.price)}</b></div></div><p>${esc(m.description)}</p><div class="dish-foot"><div class="row"><button class="switch ${m.available?'on':''}" data-action="toggle:${m.id}" aria-label="Toggle availability"></button><small>${m.available?'Available':'Sold out'}</small></div><button class="link" data-action="dish:${m.id}">Edit →</button></div></article>`).join('')||'<div class="empty">No dishes found.</div>'}</div>`
}
function billing(){
  let open=openOrders(),groups=[...new Set(open.map(o=>o.table||o.id))];
  return head('Billing & payments','Settle table tabs and pickup orders. Counter payments are recorded after verification.')+`<div class="panel" style="margin-bottom:16px"><div class="panel-head"><div><h2>Open bills</h2><p>Only fully served orders can be settled.</p></div></div><div class="table-wrap"><table><thead><tr><th>Source</th><th>Orders</th><th>Subtotal</th><th>Status</th><th></th></tr></thead><tbody>${groups.map(g=>{let os=open.filter(o=>(o.table||o.id)===g),t=os[0].table;return `<tr><td><b>${esc(t?S.tables.find(x=>x.id===t)?.name||t:'Pickup #'+os[0].number)}</b></td><td>${os.length}</td><td>${ru(os.reduce((a,o)=>a+total(o),0))}</td><td>${os.some(o=>o.billRequested)?badge('Payment pending'):os.every(o=>o.status==='Served')?badge('Ready'):badge('Cooking')}</td><td>${btn('Review bill',t?'table:'+t:'pickup:'+g,'sm')}</td></tr>`}).join('')||'<tr><td colspan="5" class="empty">No open bills.</td></tr>'}</tbody></table></div></div><div class="panel"><div class="panel-head"><div><h2>Payment history</h2><p>Settled transactions and printable receipts</p></div>${btn('Export CSV','export','','orders')}</div><div class="table-wrap"><table><thead><tr><th>Invoice</th><th>Date</th><th>Method</th><th>Channel</th><th>Total</th><th></th></tr></thead><tbody>${S.bills.map(b=>`<tr><td>${esc(b.number)} ${b.voidedAt?badge("Cancelled"):""}</td><td>${fmtDate(b.createdAt)}</td><td>${esc(b.method)}</td><td>${esc(b.channel)}</td><td><b>${ru(b.total)}</b></td><td><button class="link" data-action="receipt:${b.id}">Receipt →</button> ${!b.voidedAt&&managers()?btn("Void invoice","void-invoice:"+b.id,"danger sm"):""}</td></tr>`).join('')||'<tr><td colspan="6" class="empty">No settled bills.</td></tr>'}</tbody></table></div></div>`
}
function analytics(){
  let items={},channels={},hours=Array(24).fill(0);
  for(let b of S.bills.filter(b=>!b.voidedAt)){
    channels[b.channel]=(channels[b.channel]||0)+b.total;
    hours[Number(new Date(b.createdAt).toLocaleString('en-GB',{hour:'2-digit',hourCycle:'h23',timeZone:'Asia/Kolkata'}))]+=b.total;
    for(let i of b.items){
      let k=items[i.menuId]||={name:i.name,qty:0,revenue:0,margin:0};
      k.qty+=i.qty;
      k.revenue+=i.qty*i.price;
      k.margin+=i.qty*(i.price-(i.cost||0))
    }
  }
  let arr=Object.values(items).sort((a,b)=>b.revenue-a.revenue),sum=S.bills.filter(b=>!b.voidedAt).reduce((a,b)=>a+b.total,0);
  return head('Analytics','Understand sales, channel performance and estimated food margins.')+metricCards()+`<div class="dashboard-grid">${chart()}<div class="panel"><div class="panel-head"><div><h2>Sales by channel</h2><p>All settled receipts</p></div></div>${Object.entries(channels).map(([k,v])=>`<div style="margin:20px 0"><div class="row" style="justify-content:space-between;margin-bottom:8px"><b>${esc(k)}</b><span>${ru(v)}</span></div><div class="progress"><i style="width:${sum?v/sum*100:0}%"></i></div></div>`).join('')||'<div class="empty">No sales yet</div>'}<p class="sub">Peak settlement hour: ${sum?hours.indexOf(Math.max(...hours))+':00 IST':'—'}</p></div></div><div class="panel"><div class="panel-head"><div><h2>Menu performance</h2><p>Estimated food margin excludes tax, overhead and service charges.</p></div></div><div class="table-wrap"><table><thead><tr><th>Dish</th><th>Units sold</th><th>Food revenue</th><th>Estimated margin</th></tr></thead><tbody>${arr.map(x=>`<tr><td><b>${esc(x.name)}</b></td><td>${x.qty}</td><td>${ru(x.revenue)}</td><td>${ru(x.margin)}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">No sales data</td></tr>'}</tbody></table></div></div>`
}
function team(){
  return head('Team & access','Give staff access to the tools they need.',btn('Add team member','add-staff','primary','plus'))+`<div class="panel"><div class="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Access</th></tr></thead><tbody>${S.staff.map(u=>`<tr><td><b>${esc(u.name)}</b></td><td>${esc(JDUI.accountLabel(u.email))}</td><td>${badge(u.role)}</td><td>${u.branches.includes('*')?'All branches':'This branch'}</td></tr>`).join('')}</tbody></table></div></div><div class="panel" style="margin-top:16px"><h2>Role permissions</h2><p class="sub">Owner: all branches and settings. Manager: branch administration and settlement. Chef: prepare tickets. Floor: place orders, manage table links and mark served.</p></div>`
}
function settings(){
  return head('Settings','Manage your restaurant details, billing rules and locations.',user.role==='Owner'?btn('Add branch','add-branch','primary','plus'):'')+`<div class="split"><div class="panel"><h2>Restaurant profile</h2><form id="settings-form" class="form" style="margin-top:18px"><label>Restaurant name<input name="name" value="${esc(S.branch.name)}" required></label><label>Location<input name="location" value="${esc(S.branch.location)}"></label><div class="field-row"><label>Tax (%)<input type="number" name="tax" value="${S.branch.tax}" min="0" max="100" step=".01" required></label><label>Service charge (%)<input type="number" name="service" value="${S.branch.service}" min="0" max="100" step=".01" required></label></div><button class="btn primary">Save settings</button></form></div><div class="panel"><h2>Guest ordering links</h2><p class="sub">Share the pickup link with customers. Table QR links require the current visit access code. NFC tags can be written with the same table URL using a separate NFC writer.</p><p style="overflow-wrap:anywhere;margin:18px 0"><a href="${esc(guestLink())}" target="_blank" rel="noopener">${esc(guestLink())}</a></p>${btn('Copy pickup link','copy-pickup')}<p class="sub" style="margin-top:20px">For phones, access this dashboard using the server’s LAN IP or deployed HTTPS domain before generating QR codes. localhost only works on this device.</p><hr style="border:0;border-top:1px solid var(--line);margin:20px 0"><h2>Payment configuration</h2><p class="sub">Cash, UPI and card at counter are supported as manual verified records. Online Razorpay settlement is not connected in this build.</p></div></div>`
}
function modal(title,html,wide=false){
  $('#modal').innerHTML=`<div class="modal-overlay"><section class="modal ${wide?'wide':''}" role="dialog" aria-modal="true"><div class="modal-head"><h2>${esc(title)}</h2><button class="close" data-action="close" aria-label="Close">×</button></div>${html}</section></div>`
}
function close(){
  $('#modal').innerHTML='';
}
const field=(label,name,value='',type='text',extra='')=>`<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
const selectField=(label,name,opts,selected)=>`<label>${label}<select name="${name}">${opts.map(x=>{let [v,l]=Array.isArray(x)?x:[x,x];return `<option value="${esc(v)}" ${selected===v?'selected':''}>${esc(l)}</option>`}).join('')}</select></label>`;
const submit=(label='Save')=>`<div class="modal-foot"><button type="button" class="btn" data-action="close">Cancel</button><button class="btn primary">${label}</button></div>`;
function bindForm(fn){
  $('#modal form').onsubmit=async e=>{
    e.preventDefault();
    let form=e.target,b=form.querySelector('button:not([type=button])');
    if(b)b.disabled=true;
    try{
      await fn(Object.fromEntries(new FormData(form)),form);
      close();
      await refresh(true);
      toast('Saved successfully')
    }catch(e){
      toast(e.message,true);
      if(b)b.disabled=false
    }
  }
}
function dishForm(m={}){
  const opt=x=>(x||[]).map(a=>a.name+':'+a.price).join(', ');
  modal(m.id?'Edit dish':'Add dish',`<form class="form">${field('Dish name','name',m.name,'text','required')}<div class="field-row">${field('Category','category',m.category,'text','required')}${field('Kitchen station','station',m.station||'Main kitchen','text','required')}</div><div class="field-row">${field('Base price (₹)','price',m.price??0,'number','required min="0" step=".01"')}${field('Food cost (₹)','cost',m.cost??0,'number','min="0" step=".01"')}</div>${selectField('Diet','diet',[['veg','Vegetarian'],['nonveg','Non-vegetarian']],m.diet)}<label>Description<textarea name="description" rows="2">${esc(m.description)}</textarea></label>${field('Photo URL or local path (optional)','image',m.image?.startsWith('data:')?'':m.image,'text')}<label>Upload restaurant food photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"><small>Optional. Image is resized and stored with the menu.</small></label>${field('Price note','priceNote',m.priceNote?.replace(/^Demo(?:nstration)? price/i,'Price to confirm')||'')}${field('Portions (name:price, comma separated)','variants',opt(m.variants))}${field('Add-ons (name:price, comma separated)','addons',opt(m.addons))}<div class="row" style="justify-content:space-between">${m.id?btn('Delete dish','delete-dish:'+m.id,'danger'):''}</div>${submit(m.id?'Save dish':'Create dish')}</form>`);
  const parse=s=>s.split(',').filter(x=>x.trim()).map(x=>{
    let i=x.lastIndexOf(':');
    if(i<1||!x.slice(i+1).trim())throw Error('Options must use name:price format');
    return {name:x.slice(0,i).trim(),price:Number(x.slice(i+1))}
  });
  bindForm(async(d,form)=>{
    let photo=form.elements.photo.files[0];
    delete d.photo;
    if(photo)d.image=await photoData(photo);
    else if(!d.image&&m.image?.startsWith('data:'))d.image=m.image;
    return B('menu'+(m.id?'/'+m.id:''),m.id?'PATCH':'POST',{...d,variants:parse(d.variants),addons:parse(d.addons)})
  })
}
function details(o){
  let n=nextStatus(o);
  modal('Order #'+o.number,`<div class="row" style="justify-content:space-between"><span>${esc(o.table||'Pickup')} · ${esc(JDUI.customer(o.customer))}</span>${badge(o.status)}</div><p class="sub">${fmtDate(o.createdAt)} · ${o.estimate} min estimate</p>${o.notes?`<p class="sub">${esc(o.notes)}</p>`:''}<div style="margin:16px 0">${o.items.map(i=>`<div class="cart-line"><div><b>${i.qty} × ${esc(i.name)}</b><small>${esc([i.variant,...i.addons,i.notes].filter(Boolean).join(' · '))}</small></div><b>${ru(i.price*i.qty)}</b></div>`).join('')}</div><div class="total-row final"><span>Subtotal</span><span>${ru(total(o))}</span></div><div class="modal-foot">${managers()&&!o.paid&&!['Served','Cancelled'].includes(o.status)?btn('Cancel order','cancel:'+o.id,'danger'):''}${n?btn({Cooking:'Start cooking',Ready:'Mark ready',Served:'Mark served'}[n],`status:${o.id}:${n}`,'primary'):''}${managers()&&!o.table&&!o.paid&&o.status==='Served'?btn('Settle','pickup:'+o.id,'primary'):''}</div>`)
}
function tab(t,orderId){
  let os=t?tableOrders(t):openOrders().filter(o=>o.id===orderId),subtotal=os.reduce((a,o)=>a+total(o),0),service=subtotal*S.branch.service/100,tax=(subtotal+service)*S.branch.tax/100;
  modal(t?S.tables.find(x=>x.id===t)?.name||t:'Pickup bill',`<div class="row" style="justify-content:space-between"><b>${os.length} open orders</b>${t?btn('Add order','new-order:'+t,'sm','plus'):''}</div>${os.map(o=>`<div class="cart-line"><div><button class="link" data-action="order:${o.id}">#${o.number}</button> ${badge(o.status)}<small>${esc(o.items.map(i=>i.qty+'× '+i.name).join(', '))}</small></div><b>${ru(total(o))}</b></div>`).join('')||'<div class="empty">No active orders.</div>'}<div style="margin-top:16px"><div class="total-row"><span>Subtotal</span><span>${ru(subtotal)}</span></div><div class="total-row"><span>Service (${S.branch.service}%)</span><span>${ru(service)}</span></div><div class="total-row"><span>Tax (${S.branch.tax}%)</span><span>${ru(tax)}</span></div><div class="total-row final"><span>Total due</span><span>${ru(subtotal+service+tax)}</span></div></div>${managers()&&os.length?`<form class="form" style="margin-top:18px">${selectField('Verified payment method','method',['Cash','UPI at counter','Card at counter'])}<button class="btn primary" ${os.every(o=>o.status==='Served')?'':'disabled'}>Confirm payment received</button>${os.every(o=>o.status==='Served')?'':'<small>All orders must be served before payment.</small>'}</form>`:''}${managers()&&os.length?`<div class="modal-foot">${btn("Cancel bill · OTP required",t?"cancel-table:"+t:"cancel-pickup:"+orderId,"danger")}</div>`:""}${t&&!os.length&&managers()?`<div class="modal-foot">${btn('Remove table','delete-table:'+t,'danger')}</div>`:''}`);
  let form=$('#modal form');
  if(form)form.onsubmit=async e=>{
    e.preventDefault();
    if(!confirm('Confirm that payment has been received?'))return;
    try{
      let b=await B('settle','POST',{table:t,orderId,method:new FormData(form).get('method')});
      await refresh(true);
      receipt(b);
      toast('Payment recorded')
    }catch(e){
      toast(e.message,true)
    }
  }
}
// Founder OTP is never returned to the browser. Staff can only submit it.
function cancellationForm(type,target){
  const branchId=bid;
  const endpoint=(action,data)=>api('branches/'+encodeURIComponent(branchId)+'/cancellations/'+action,'POST',data);
  modal(type==='invoice'?'Void settled invoice':'Cancel '+(type==='order'?'order':'bill'),
    '<p class="sub">Founder approval is mandatory. '+(type==='invoice'?'The original payment record remains; no refund is issued automatically.':'The current order(s) remain active until approved.')+'</p><form id="cancel-request" class="form"><label>Cancellation reason<textarea name="reason" minlength="5" maxlength="300" required rows="3"></textarea></label><button class="btn primary">Send OTP to founder</button></form>');
  const request=$('#cancel-request');
  request.onsubmit=async e=>{
    e.preventDefault();
    const button=request.querySelector('button');if(button.disabled)return;
    button.disabled=true;
    try{
      const result=await endpoint('request',{type,target,reason:new FormData(request).get('reason')});
      if(!request.isConnected)return;
      modal('Verify founder approval','<p class="sub">The email service accepted the request. Ask the founder to review the cancellation details and provide the 6-digit code. It expires after 5 minutes.</p><form id="cancel-confirm" class="form"><label>Founder approval code<input name="otp" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label><button class="btn primary">Verify and '+(type==='invoice'?'void invoice':'cancel')+'</button></form><p class="sub">No change has been made yet. Close this dialog to abandon the request.</p>');
      const form=$('#cancel-confirm');
      form.onsubmit=async event=>{
        event.preventDefault();const confirmButton=form.querySelector('button');if(confirmButton.disabled)return;
        confirmButton.disabled=true;
        try{
          await endpoint('confirm',{approvalId:result.approvalId,otp:new FormData(form).get('otp')});
          close();await refresh(true);toast(type==='invoice'?'Invoice voided with founder approval':'Cancellation approved');
        }catch(error){toast(error.message,true);confirmButton.disabled=false}
      };
    }catch(error){toast(error.message,true);button.disabled=false}
  };
}
function receipt(b){
  modal(b.voidedAt?'Voided invoice':'Payment receipt',`<div class="receipt print-area"><h2>${esc(S.branch.name)}</h2><p style="text-align:center">${esc(S.branch.location)}<br>${esc(b.number)}<br>${fmtDate(b.createdAt)}</p><hr>${b.items.map(i=>`<div class="total-row"><span>${i.qty} × ${esc(i.name)} ${esc(i.variant||'')}</span><span>${ru(i.qty*i.price)}</span></div>`).join('')}<hr><div class="total-row"><span>Subtotal</span><span>${ru(b.subtotal)}</span></div><div class="total-row"><span>Service</span><span>${ru(b.service)}</span></div><div class="total-row"><span>Tax</span><span>${ru(b.tax)}</span></div><div class="total-row final"><span>${b.voidedAt?"VOIDED":"PAID"}</span><span>${ru(b.total)}</span></div><p>Method: ${esc(b.method)}</p>${b.voidedAt?`<p><b>VOIDED — not a valid paid receipt.</b></p><p>Reason: ${esc(b.cancellation?.reason||"")}</p><p>Approved at: ${fmtDate(b.voidedAt)} · Requested by ${esc(b.cancellation?.requestedByName||"")}</p><p>No automatic refund was issued.</p>`:""}<p style="margin-top:15px;text-align:center">Thank you for dining with us.</p><p style="margin-top:8px;font-size:10px">Counter payment record · Not a GST tax invoice.</p></div><div class="modal-foot">${btn('Print / Save as PDF','print','primary')}</div>`)
}
async function qr(t){
  let table=S.tables.find(x=>x.id===t),origins=[...new Set([location.origin,...(S.networkOrigins||[])])];
  if(!qrOrigin||!origins.includes(qrOrigin))qrOrigin=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)?(origins.find(o=>o!==location.origin)||location.origin):location.origin;
  let url=guestLink(t,qrOrigin);
  modal('Table QR · '+table.name,`<label class="form">Phone connection<select id="qr-origin">${origins.map(o=>`<option value="${esc(o)}" ${o===qrOrigin?'selected':''}>${esc(o)}${o===location.origin?' (current device)':''}</option>`).join('')}</select></label><div class="qr-print print-area"><h2>${esc(S.branch.name)}</h2><h3 style="margin:8px 0">${esc(table.name)}</h3><img id="qr-img" alt="QR code"/><p>Scan with your phone camera to join this table</p><div class="code-display">${esc(table.code)}</div><p>Current visit code</p></div><p class="sub" style="overflow-wrap:anywhere">${esc(url)}</p><div class="modal-foot"><a class="btn" href="${esc(guestLink(t))}" target="_blank" rel="noopener">Laptop preview</a>${btn('Copy phone link','copy-phone:'+t)}${btn('Print QR','print','primary')}</div><p class="sub">Use the public HTTPS address when deployed, or the reachable LAN address on the same Wi-Fi for a local connection. Keep the visit code separate from permanent QR cards.</p>`);
  $('#qr-origin').onchange=e=>{
    qrOrigin=e.target.value;
    qr(t).catch(e=>toast(e.message,true))
  };
  let r=await JDUI.fetch('/api/branches/'+bid+'/qr/'+encodeURIComponent(t)+'?url='+encodeURIComponent(url),{headers:{Authorization:'Bearer '+auth}});
  if(!r.ok)throw Error('Could not generate QR');
  let blob=await r.blob();
  let el=$('#qr-img');
  if(el)el.src=URL.createObjectURL(blob)
}
function newOrder(t=''){
  let basket=[];
  modal('Create order',`<form class="form" id="order-form">${selectField('Order source','table',[['','Pickup / counter'],...S.tables.map(t=>[t.id,t.name])],t)}${field('Guest name (required for pickup)','customer')}${field('Estimated preparation (minutes)','estimate',20,'number','min="5" max="180" required')}<div class="field-row" style="grid-template-columns:1fr auto">${selectField('Select dish','dish',S.menu.filter(m=>m.available).map(m=>[m.id,m.name+' · '+ru(m.price)]))}<div style="align-self:end">${btn('Add','basket-add','primary')}</div></div><div id="basket"></div><label>Order notes<textarea name="notes" rows="2"></textarea></label>${submit('Send to kitchen')}</form>`,true);
  let form=$('#order-form');
  let draw=()=>{
    $('#basket').innerHTML=basket.map((i,n)=>{
      let m=S.menu.find(x=>x.id===i.menuId);
      return `<div class="cart-line" style="display:block"><div class="row" style="justify-content:space-between"><b>${esc(m.name)}</b><button type="button" class="link" data-remove="${n}">Remove</button></div><div class="field-row" style="margin-top:8px"><label>Quantity<input type="number" min="1" max="99" value="${i.qty}" data-idx="${n}" data-prop="qty"></label>${m.variants.length?`<label>Portion<select data-idx="${n}" data-prop="variant">${m.variants.map(v=>`<option ${v.name===i.variant?'selected':''}>${esc(v.name)}</option>`).join('')}</select></label>`:''}</div>${m.addons.map(a=>`<label style="display:flex;margin-top:6px"><input type="checkbox" data-idx="${n}" data-addon="${esc(a.name)}" ${i.addons.includes(a.name)?'checked':''}>${esc(a.name)} (+${ru(a.price)})</label>`).join('')}<input style="width:100%;margin-top:6px" placeholder="Item notes" value="${esc(i.notes)}" data-idx="${n}" data-prop="notes"></div>`
    }).join('')||'<p class="sub">No items added yet.</p>'
  };
  draw();
  form.querySelector('[data-action="basket-add"]').type='button';
  form.querySelector('[data-action="basket-add"]').onclick=e=>{
    e.stopPropagation();
    let m=S.menu.find(x=>x.id===form.dish.value);
    if(!m)return;
    basket.push({menuId:m.id,qty:1,variant:m.variants[0]?.name||'',addons:[],notes:''});
    draw()
  };
  $('#basket').onclick=e=>{
    let b=e.target.closest('[data-remove]');
    if(b){
      basket.splice(Number(b.dataset.remove),1);
      draw()
    }
  };
  $('#basket').oninput=e=>{
    let x=e.target,i=basket[x.dataset.idx];
    if(!i)return;
    if(x.dataset.addon){
      i.addons=x.checked?[...new Set([...i.addons,x.dataset.addon])]:i.addons.filter(a=>a!==x.dataset.addon)
    }else i[x.dataset.prop]=x.dataset.prop==='qty'?Number(x.value):x.value
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    try{
      let d=Object.fromEntries(new FormData(form));
      await B('orders','POST',{...d,items:basket});
      close();
      await refresh(true);
      toast('Order sent to kitchen')
    }catch(e){
      toast(e.message,true)
    }
  }
}
async function action(a){
  let [cmd,x,y]=a.split(':');
  switch(cmd){
    case 'go-tables':view='tables';
    filter='All';
    render();
    break;
    case 'go-kitchen':view='kitchen';
    filter='All';
    render();
    break;
    case 'close':close();
    break;
    case 'mobile':mobile=!mobile;
    render();
    break;
    case 'logout':await api('logout','POST');
    localStorage.removeItem('nx-token');
    auth='';
    S=null;
    user=null;
    view='dashboard';
    close();
    login();
    break;
    case 'guest':window.open(guestLink(x),'_blank','noopener');
    break;
    case 'dark':JDUI.toggle();
    break;
    case 'print':window.print();
    break;
    case 'copy-phone':case 'copy':case 'copy-pickup':{let url=guestLink(x,cmd==='copy-phone'?qrOrigin:location.origin);
      try{
        await navigator.clipboard.writeText(url);
        toast('Link copied')
      }catch{prompt('Copy this link',url)}break}case 'new-order':newOrder(x);
    break;
    case 'order':details(S.orders.find(o=>o.id===x));
    break;
    case 'status':await B('orders/'+x,'PATCH',{status:y});
    close();
    await refresh(true);
    toast('Order updated');
    break;
    case 'cancel': cancellationForm('order',x); break;
    case 'cancel-table': cancellationForm('table',x); break;
    case 'cancel-pickup': cancellationForm('pickup',x); break;
    case 'void-invoice': cancellationForm('invoice',x); break;
    case 'table':tab(x);
    break;
    case 'pickup':tab(null,x);
    break;
    case 'qr':await qr(x);
    break;
    case 'request-done':await B('requests/'+x,'PATCH',{});
    await refresh(true);
    toast('Guest request handled');
    break;
    case 'release':if(confirm('End this dining session?')){
      await B('release/'+x,'POST',{});
      await refresh(true);
      toast('Table released')
    }break;
    case 'receipt':receipt(S.bills.find(b=>b.id===x));
    break;
    case 'toggle':{let m=S.menu.find(m=>m.id===x);
      await B('menu/'+x,'PATCH',{available:!m.available});
      await refresh(true);
      toast(m.available?'Dish marked sold out':'Dish available');
      break}case 'add-dish':dishForm();
    break;
    case 'dish':dishForm(S.menu.find(m=>m.id===x));
    break;
    case 'delete-dish':if(confirm('Delete this dish?')){
      await B('menu/'+x,'DELETE');
      close();
      await refresh(true);
      toast('Dish deleted')
    }break;
    case 'delete-table':if(confirm('Remove this table?')){
      await B('tables/'+x,'DELETE');
      close();
      await refresh(true);
      toast('Table removed')
    }break;
    case 'add-table':modal('Add table or room',`<form class="form">${field('Unique ID (e.g. T13 or R402)','id','','text','required')}${field('Display name','name','','text','required')}${field('Seats / capacity','seats',4,'number','required min="1" max="100"')}${selectField('Type','kind',[['table','Dining table'],['room','Hotel room']])}${submit('Create table')}</form>`);
    bindForm(d=>B('tables','POST',d));
    break;
    case 'add-staff':modal('Add team member',`<form class="form">${field('Full name','name','','text','required')}${field('Email','email','','email','required')}${field('Temporary password (min. 8)','password','','password','required minlength="8"')}${selectField('Role','role',user.role==='Owner'?['Manager','Chef','Floor']:['Chef','Floor'])}${submit('Create account')}</form>`);
    bindForm(d=>B('staff','POST',d));
    break;
    case 'add-branch':modal('Add branch',`<form class="form">${field('Restaurant / branch name','name','','text','required')}${field('Location','location')}${submit('Create branch')}</form>`);
    bindForm(async d=>{
      let b=await api('branches','POST',d);
      branches.push(b);
      bid=b.id;
      localStorage.setItem('nx-branch',bid)
    });
    break;
    case 'export':{let csv=[['Invoice','Date','Method','Channel','Original total','Status','Voided at','Cancellation reason','Requested by'],...S.bills.map(b=>[b.number,b.createdAt,b.method,b.channel,b.total,b.voidedAt?'Voided':'Paid',b.voidedAt||'',b.cancellation?.reason||'',b.cancellation?.requestedByName||''])].map(r=>r.map(x=>'"'+String(x).replace(/^\s*[=+@-]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\n');
      let url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
      let a=document.createElement('a');
      a.href=url;
      a.download='janta-dhaba-bills.csv';
      a.click();
      URL.revokeObjectURL(url);
      break}
  }
}
document.addEventListener('click',async e=>{
  let nav=e.target.closest('[data-nav]'),f=e.target.closest('[data-filter]'),a=e.target.closest('[data-action]');
  try{
    if(nav){
      view=nav.dataset.nav;
      filter='All';
      query='';
      mobile=false;
      render();
      window.scrollTo(0,0)
    }else if(f){
      filter=f.dataset.filter;
      render()
    }else if(a){
      if(a.closest('form')&&!a.hasAttribute('type'))e.preventDefault();
      await action(a.dataset.action)
    }else if(e.target.classList.contains('modal-overlay'))close()
  }catch(e){
    toast(e.message,true)
  }
});
document.addEventListener('change',e=>{
  if(e.target.id==='station'){
    station=e.target.value;
    render()
  }
});
document.addEventListener('submit',async e=>{
  if(e.target.id==='settings-form'){
    e.preventDefault();
    try{
      await B('settings','PATCH',Object.fromEntries(new FormData(e.target)));
      await refresh(true);
      toast('Settings saved')
    }catch(e){
      toast(e.message,true)
    }
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')close()
});
// Bootstrap staff UI
if(auth)init();
else login();
let pollingOwner=false;
setInterval(async()=>{
  if(document.hidden||pollingOwner||!auth||!S||$('#modal').innerHTML||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;
  pollingOwner=true;
  try{
    await refresh()
  }catch(e){
    if(e.message==='Please sign in'){
      auth='';
      localStorage.removeItem('nx-token');
      login()
    }
  }finally{
    pollingOwner=false
  }
},3000);

async function photoData(file){
  if(file.size>15000000)throw Error('Choose an image under 15 MB');
  let bitmap=await createImageBitmap(file);
  let canvas=document.createElement('canvas'),scale=Math.min(1,720/Math.max(bitmap.width,bitmap.height));
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));
  canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  let data=canvas.toDataURL('image/jpeg',.78);
  if(data.length>450000)throw Error('Photo too large after resizing');
  return data;
}

document.addEventListener('error',e=>{
  if(e.target instanceof HTMLImageElement&&e.target.classList.contains('dish-image')){
    const img=e.target;
    const note=document.createElement('div');
    note.className='photo-unavailable';
    img.remove();
  }
},true);
