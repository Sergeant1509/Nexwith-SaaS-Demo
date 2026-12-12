'use strict';
const http=require('node:http'), fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const os = require('node:os');
const { promisify } = require('node:util');
const cancellation = require('./cancellation');
const { serveStatic } = require('./http/static');
const { readJson, setSecurityHeaders, pruneExpired, validToken } = require('./http/security');
const projectRoot = path.join(__dirname, '..');
const publicDir = path.join(projectRoot, 'frontend', 'public');
const scrypt = promisify(crypto.scrypt);
const {AsyncLocalStorage}=require('node:async_hooks'), cloud=require('./cloud-store');
const requestState=new AsyncLocalStorage();
const QR=require('./vendor/QRCode'), QRLevel=require('./vendor/QRCode/QRErrorCorrectLevel');
const PORT=Number(process.env.PORT||3000), DB=process.env.DATA_FILE||path.join(projectRoot,'data','store.json');
const photoDir=process.env.PHOTO_DIR||path.join(publicDir,'food');
const seedMenu=JSON.parse(fs.readFileSync(path.join(__dirname,'menu-seed.json'),'utf8'));
const referencePaths=new Map(seedMenu.map(m=>[m.image,'/food/'+m.id+'.jpg']));
referencePaths.set("https://upload.wikimedia.org/wikipedia/commons/d/d6/Pakora.JPG","/food/M2.jpg");
const localPhotoPaths=new Set(referencePaths.values());
const withPhoto=m=>({...m,photoAvailable:!!m.image&&(!localPhotoPaths.has(m.image)||fs.existsSync(path.join(photoDir,path.basename(m.image))))});
const id=()=>crypto.randomUUID(), token=()=>crypto.randomBytes(32).toString('hex'), now=()=>new Date().toISOString(), day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const money=n=>Math.round(n*100)/100;
const hash=(p,s)=>crypto.scryptSync(p,s,64).toString('hex');
function account(name,email,password,role,branches){
  let salt=token();
  return {id:id(),name,email,role,branches,salt,hash:hash(password,salt)}
}
const cleanUser=({salt,hash,...u})=>u;
// Seed and local/cloud persistence. The existing state schema is unchanged.
function seed(){
  const password=cloud.enabled?cloud.initialPassword():'Demo1234!';
  const branch={id:'main',name:'Janta Dhaba Sidhauli',location:'Biswah Chauraha, Sidhauli, Sitapur, Uttar Pradesh',tax:5,service:0,secret:token(),tables:Array.from({length:12},(_,i)=>({id:'T'+(i+1),name:'Table '+(i+1),seats:i%3===0?6:4,kind:'table'})),menu:[],orders:[],bills:[]};
  branch.menu=seedMenu.map(m=>({...m,image:referencePaths.get(m.image)}));
  function make(n,table,status,items,ago){
    return {id:id(),number:n,table,channel:table?'Dine-in':'Pickup',customer:table?'Walk-in':'Demo guest',status,createdAt:new Date(Date.now()-ago*60000).toISOString(),items:items.map(([m,q])=>({id:id(),menuId:m.id,name:m.name,station:m.station,qty:q,price:m.price,cost:m.cost,variant:'',addons:[],notes:''})),paid:false,estimate:20,notes:''}
  };
  branch.orders=[make(1042,'T2','Pending',[[branch.menu[0],2],[branch.menu[8],2]],4),make(1041,'T5','Cooking',[[branch.menu[4],1],[branch.menu[7],4]],9),make(1040,null,'Ready',[[branch.menu[5],1],[branch.menu[6],1]],16),make(1039,'T8','Served',[[branch.menu[3],2],[branch.menu[7],4]],25)];
  let bills=[];
  for(let i=0;i<7;i++){
    let d=new Date(Date.now()-i*86400000);
    for(let j=0;j<(i===0?5:7+i%3);j++){
      let m=branch.menu[(i+j)%branch.menu.length],subtotal=m.price*(j%3+2);
      bills.push({id:id(),number:'INV-'+(1000+i*10+j),createdAt:d.toISOString(),table:null,channel:j%2?'Pickup':'Dine-in',method:j%3?'Cash':'UPI at counter',subtotal,tax:money(subtotal*.05),service:0,total:money(subtotal*1.05),items:[{name:m.name,menuId:m.id,qty:j%3+2,price:m.price,cost:m.cost}],orderIds:[]});
    }
  }branch.bills=bills;
  return {branches:[branch],users:[account('Restaurant Owner','owner@nexwith.demo',password,'Owner',['*']),account('Kitchen Team','chef@nexwith.demo',password,'Chef',['main']),account('Floor Captain','floor@nexwith.demo',password,'Floor',['main']),account('Manager','manager@nexwith.demo',password,'Manager',['main'])],sessions:{},guests:{},nextOrder:1043};
}
let localDb;
const current=()=>requestState.getStore()?.state||localDb;
const db=new Proxy({}, {get:(_,k)=>current()[k],set:(_,k,v)=>{
    current()[k]=v;
    return true
  }});
if(!cloud.enabled){
  try{
    localDb=JSON.parse(fs.readFileSync(DB,'utf8'))
  }catch(e){
    if(e.code!=='ENOENT')throw e;
    localDb=seed();
    save()
  }
  let migrated=false;
  for(const b of localDb.branches)for(const m of b.menu){
    if(referencePaths.has(m.image)){
      m.image=referencePaths.get(m.image);
      migrated=true
    }
  }
  if(migrated)save();
}
function save(){
  const ctx=requestState.getStore();
  if(ctx){
    ctx.dirty=true;
    return
  }fs.mkdirSync(path.dirname(DB),{recursive:true});
  fs.writeFileSync(DB+'.tmp',JSON.stringify(localDb,null,2));
  fs.renameSync(DB+'.tmp',DB)
}
// Table access and session authorization.
const code=(b,t)=>String(crypto.createHmac('sha256',b.secret).update(day()+':'+t+':'+(b.tables.find(x=>x.id===t)?.rotation||'initial')).digest().readUInt32BE(0)%1000).padStart(3,'0');
const rotateCode=(b,t)=>{
  let table=b.tables.find(x=>x.id===t);
  if(table){
    let old=code(b,t);
    do{
      table.rotation=token()
    }
    while(code(b,t)===old)
  }
};
const scanKey=(b,t)=>crypto.createHmac('sha256',b.secret).update('scan:'+t).digest('hex');
const validScan=(b,t,k)=>typeof k==='string'&&/^[0-9a-f]{64}$/.test(k)&&crypto.timingSafeEqual(Buffer.from(k,'utf8'),Buffer.from(scanKey(b,t),'utf8'));
const activeGuests=(b,t)=>Object.values(db.guests).filter(g=>g.branch===b.id&&g.table===t&&!g.closed&&g.exp>Date.now());
const networkOrigins=()=>process.env.VERCEL?[]:[...new Set(Object.values(os.networkInterfaces()).flat().filter(x=>x&&x.family==='IPv4'&&!x.internal).map(x=>'http://'+x.address+':'+PORT))];
const total=o=>money(o.items.reduce((s,i)=>s+i.qty*i.price,0));
const billTotals=(b,orders)=>{
  let subtotal=money(orders.reduce((s,o)=>s+total(o),0)),service=money(subtotal*b.service/100),tax=money((subtotal+service)*b.tax/100);
  return {subtotal,service,tax,total:money(subtotal+service+tax)}
};
const publicBranch=b=>({id:b.id,name:b.name,location:b.location,tax:b.tax,service:b.service});
const fail=(status,message)=>{
  throw Object.assign(new Error(message),{status})
};
function getBranch(key){
  let b=db.branches.find(x=>x.id===key);
  if(!b)fail(404,'Restaurant not found');
  return b
}
function staff(req){
  let k=req.headers.authorization?.replace(/^Bearer /,'');
  if(!validToken(k))fail(401,'Please sign in');
  let s=db.sessions[k];
  if(!s||s.exp<Date.now())fail(401,'Please sign in');
  let u=db.users.find(x=>x.id===s.user);
  if(!u)fail(401,'Account removed');
  return u
}
function allow(u,roles){
  if(!roles.includes(u.role))fail(403,'You do not have permission for this action')
}
function branchStaff(req,key){
  let u=staff(req),b=getBranch(key);
  if(!u.branches.includes('*')&&!u.branches.includes(key))fail(403,'Branch access denied');
  return [u,b]
}
function guest(req,b,table){
  let key=req.headers['x-guest-token'],g=validToken(key)?db.guests[key]:null;
  if(!g||g.closed||g.exp<Date.now()||g.branch!==b.id||g.table!==table)fail(403,'Enter the current table code again');
  return g
}
// Validate user-controlled order and menu fields on the server.
function string(v,n=120){
  return String(v??'').trim().slice(0,n)
}
function number(v,min,max){
  v=Number(v);
  if(!Number.isFinite(v)||v<min||v>max)fail(400,'Invalid numeric value');
  return v
}
function lineItems(b,items){
  if(!Array.isArray(items)||!items.length||items.length>60||items.some(i=>!i||typeof i!=='object'||Array.isArray(i)))fail(400,'Add at least one dish');
  return items.map(i=>{
    let m=b.menu.find(x=>x.id===i.menuId&&x.available);
    if(!m)fail(400,'A selected dish is no longer available');
    let qty=number(i.qty,1,99);
    if(!Number.isInteger(qty))fail(400,'Invalid quantity');
    let v=m.variants.find(x=>x.name===i.variant);
    if(m.variants.length&&!v)fail(400,'Choose a portion');
    let a=Array.isArray(i.addons)?[...new Set(i.addons)].map(n=>m.addons.find(x=>x.name===n)):[];
    if(a.some(x=>!x))fail(400,'Invalid add-on');
    return {id:id(),menuId:m.id,name:m.name,station:m.station,qty,price:money((v?v.price:m.price)+a.reduce((s,x)=>s+x.price,0)),cost:m.cost,variant:v?.name||'',addons:a.map(x=>x.name),notes:string(i.notes,250)}
  })
}
function makeOrder(b,d,table){
  if(table&&!b.tables.some(t=>t.id===table))fail(404,'Table not found');
  if(!table&&!string(d.customer))fail(400,'Enter a pickup name');
  const items=lineItems(b,d.items);
  const estimate=Math.round(number(d.estimate||20,5,180));
  let o={id:id(),number:db.nextOrder++,table:table||null,channel:table?(b.tables.find(t=>t.id===table).kind==='room'?'Room service':'Dine-in'):'Pickup',customer:string(d.customer)||'Table guest',status:'Pending',createdAt:now(),items,paid:false,estimate,notes:string(d.notes,250),pickupAt:string(d.pickupAt,40)};
  b.orders.unshift(o);
  save();
  return o
}
const attempts=new Map();
let nextRateCleanup=0;
function limit(key,max,window){
  const ctx=requestState.getStore(),time=Date.now();
  let a;
  if(ctx){
    const rates=ctx.state.rateLimits??={};
    for(const k of Object.keys(rates))if(rates[k].until<=time)delete rates[k];
    key=crypto.createHash('sha256').update(key).digest('hex');
    a=rates[key]||{n:0,until:time+window};
    a.n++;
    rates[key]=a;
    ctx.rateDirty=true
  }else{
    if(time>=nextRateCleanup){
      for(const [k,v] of attempts)if(v.until<=time)attempts.delete(k);
      nextRateCleanup=time+60000
    }a=attempts.get(key)||{n:0,until:time+window};
    if(a.until<=time)a={n:0,until:time+window};
    a.n++;
    attempts.set(key,a)
  }
  if(a.n>max)fail(429,'Too many attempts. Try again later.')
}
function menuItem(d){
  let name=string(d.name),category=string(d.category);
  if(!name||!category)fail(400,'Name and category are required');
  let options=(arr)=>Array.isArray(arr)?arr.slice(0,20).map(x=>({name:string(x.name),price:money(number(x.price,0,100000))})).filter(x=>x.name):[];
  let image=string(d.image,450000);
  if(image&&!localPhotoPaths.has(image)&&!/^https?:\/\//i.test(image)&&!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image))fail(400,'Use a photo URL or upload a JPEG photo');
  return {name,category,price:money(number(d.price,0,100000)),cost:money(number(d.cost||0,0,100000)),diet:d.diet==='nonveg'?'nonveg':'veg',station:string(d.station)||'Main kitchen',description:string(d.description,400),image,priceNote:string(d.priceNote,120),available:d.available!==false,variants:options(d.variants),addons:options(d.addons)}
}
function json(res,status,data){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify(data))
}
const body = readJson;
// API routing: public guest endpoints followed by role-scoped staff endpoints.
async function api(req,res,url,parsedBody){
  let p=url.pathname.split('/').filter(Boolean), method=req.method,d=parsedBody??(['POST','PATCH','DELETE'].includes(method)?await body(req):{}),ip=String(process.env.VERCEL?(req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress):req.socket?.remoteAddress).split(',')[0].trim();
  if(p[1]==='login'&&method==='POST'){
    limit('login:'+ip,30,600000);
    let u=db.users.find(x=>x.email===string(d.email).toLowerCase());
    if(typeof d.password!=='string'||!d.password||d.password.length>200)fail(401,'Incorrect email or password');
    const candidate=await scrypt(d.password,u?.salt||'invalid-account-salt',64);
    const expected=u?Buffer.from(u.hash,'hex'):Buffer.alloc(64);
    if(!crypto.timingSafeEqual(expected,candidate)||!u)fail(401,'Incorrect email or password');
    pruneExpired(db.sessions);
    let k=token();
    db.sessions[k]={user:u.id,exp:Date.now()+86400000};
    save();
    return json(res,200,{token:k,user:cleanUser(u)})
  }
  if(p[1]==='logout'&&method==='POST'){
    delete db.sessions[req.headers.authorization?.replace(/^Bearer /,'')];
    save();
    return json(res,200,{ok:true})
  }
  if(p[1]==='me'){
    let u=staff(req);
    return json(res,200,{user:cleanUser(u),branches:db.branches.filter(b=>u.branches.includes('*')||u.branches.includes(b.id)).map(publicBranch)})
  }
  if(p[1]==='public'){
    let b=getBranch(p[2]),action=p[3],table=url.searchParams.get('table')||d.table||null;
    if(action==='scan'&&method==='GET'){
      let t=b.tables.find(x=>x.id===table);
      if(!t||!validScan(b,table,url.searchParams.get('scan')))fail(403,'Scan the official QR code at your table to begin.');
      return json(res,200,{branch:publicBranch(b),table:{id:t.id,name:t.name,seats:t.seats,kind:t.kind}})
    }
    if(action==='menu'&&method==='GET'){
      if(table){
        guest(req,b,table);
        if(!b.tables.some(t=>t.id===table))fail(404,'Table not found')
      }
      return json(res,200,{branch:publicBranch(b),table:b.tables.find(t=>t.id===table)?{id:table,name:b.tables.find(t=>t.id===table).name}:null,menu:b.menu.filter(m=>m.available).map(({cost,...m})=>withPhoto(m))})
    }
    if(action==='join'&&method==='POST'){
      limit('join:'+ip+':'+b.id+':'+table,10,300000);
      if(!table||!b.tables.some(t=>t.id===table)||!validScan(b,table,d.scan)||code(b,table)!==String(d.code))fail(403,'Invalid QR link or table access code');
      pruneExpired(db.guests);
      let k=token();
      db.guests[k]={branch:b.id,table,exp:Date.now()+4*3600000,joinedAt:now()};
      save();
      return json(res,200,{token:k})
    }
    if(action==='session'&&method==='GET'){
      let key=req.headers['x-guest-token'],g=validToken(key)?db.guests[key]:null;
      if(!g||g.exp<Date.now()||g.branch!==b.id||g.table!==table)fail(403,'Dining session expired. Please scan again.');
      if(g.closed){
        let bill=b.bills.find(x=>x.id===g.billId);
        return json(res,200,{state:'closed',receipt:bill?{voided:!!bill.voidedAt,number:bill.number,createdAt:bill.createdAt,method:bill.method,subtotal:bill.subtotal,tax:bill.tax,service:bill.service,total:bill.total,items:bill.items.map(({cost,...i})=>i)}:null})
      }
      return json(res,200,{state:'active'})
    }
    if(action==='service'&&method==='POST'){
      guest(req,b,table);
      let kind=string(d.kind);
      if(!['Waiter','Water','Cutlery'].includes(kind))fail(400,'Invalid service request');
      b.requests??=[];
      if(!b.requests.some(r=>r.table===table&&r.kind===kind&&!r.done)){
        b.requests.unshift({id:id(),table,kind,createdAt:now(),done:false});
        save()
      }
      return json(res,200,{ok:true})
    }
    if(action==='order'&&method==='POST'){
      limit('order:'+ip,60,60000);
      if(table)guest(req,b,table);
      let o=makeOrder(b,d,table);
      let {items,...safe}=o;
      return json(res,201,{...safe,items:items.map(({cost,...i})=>i)})
    }
    if(action==='tab'&&method==='GET'){
      if(!table)fail(400,'Table required');
      guest(req,b,table);
      let orders=b.orders.filter(o=>o.table===table&&!o.paid&&o.status!=='Cancelled').map(o=>({...o,items:o.items.map(({cost,...i})=>i)}));
      return json(res,200,{orders,requests:(b.requests||[]).filter(r=>r.table===table&&!r.done),...billTotals(b,orders)})
    }
    if(action==='track'&&method==='GET'){
      let o=b.orders.find(x=>x.id===p[4]&&!x.table);
      if(!o)fail(404,'Pickup order not found');
      return json(res,200,{number:o.number,status:o.status,estimate:o.estimate,paid:o.paid,invoiceVoided:!!o.invoiceVoidedAt,pickupAt:o.pickupAt})
    }
    if(action==='request-bill'&&method==='POST'){
      guest(req,b,table);
      let os=b.orders.filter(o=>o.table===table&&!o.paid&&o.status!=='Cancelled');
      if(!os.length)fail(400,'No open orders');
      os.forEach(o=>o.billRequested=true);
      save();
      return json(res,200,{ok:true})
    }
    fail(404,'Not found')
  }
  if(p[1]==='branches'&&method==='POST'&&!p[2]){
    let u=staff(req);
    allow(u,['Owner']);
    let name=string(d.name);
    if(!name)fail(400,'Name required');
    let b={id:id().slice(0,8),name,location:string(d.location),tax:5,service:0,secret:token(),tables:[],menu:[],orders:[],bills:[]};
    db.branches.push(b);
    save();
    return json(res,201,publicBranch(b))
  }
  if(p[1]==='branches'){
    let [u,b]=branchStaff(req,p[2]),a=p[3],key=p[4],manager=['Owner','Manager'],ops=['Owner','Manager','Floor'];
    if(a==='state'&&method==='GET'){
      let out={branch:publicBranch(b),networkOrigins:ops.includes(u.role)?networkOrigins():[],requests:ops.includes(u.role)?(b.requests||[]).filter(r=>!r.done):[],tables:b.tables.map(({rotation,...t})=>({...t,...(u.role==='Chef'?{}:{code:code(b,t.id),scan:scanKey(b,t.id),guests:activeGuests(b,t.id).length})})),menu:b.menu.map(m=>withPhoto(manager.includes(u.role)?m:(({cost,...x})=>x)(m))),orders:b.orders.map(o=>manager.includes(u.role)?o:({...o,items:o.items.map(({cost,...x})=>x)})),bills:manager.includes(u.role)?b.bills:[],staff:manager.includes(u.role)?db.users.filter(x=>x.branches.includes('*')||x.branches.includes(b.id)).map(cleanUser):[]};
      return json(res,200,out)
    }
    if(a==='requests'&&method==='PATCH'){
      allow(u,ops);
      let r=(b.requests||[]).find(x=>x.id===key);
      if(!r)fail(404,'Request not found');
      r.done=true;
      save();
      return json(res,200,{ok:true})
    }
    if(a==='release'&&method==='POST'){
      allow(u,ops);
      if(!b.tables.some(t=>t.id===key))fail(404,'Table not found');
      if(b.orders.some(o=>o.table===key&&!o.paid&&o.status!=='Cancelled'))fail(400,'Settle the open bill first');
      for(let g of activeGuests(b,key))g.closed=true;
      rotateCode(b,key);
      for(let r of b.requests||[])if(r.table===key)r.done=true;
      save();
      return json(res,200,{ok:true})
    }
    // All cancellation decisions are made server-side; no staff role bypasses OTP.
    if (a === 'cancellations' && method === 'POST') {
      allow(u, manager);
      const settings = cancellation.config();
      if (key === 'request') {
        const type = string(d.type,20), target = string(d.target,120), reason = string(d.reason,300);
        if (reason.length < 5) fail(400,'Enter a cancellation reason (at least 5 characters).');
        const selected = cancellation.select(b,type,target);
        limit('cancel-send:'+b.id+':'+type+':'+target,1,60000);
        limit('cancel-send-user:'+b.id+':'+u.id,10,3600000);
        limit('cancel-send-branch:'+b.id,30,3600000);
        const {challenge,message}=cancellation.create({branch:b,actor:u,type,target,reason,selected,secret:settings.secret});
        b.cancellationChallenges ??= {};
        for (const [cid,old] of Object.entries(b.cancellationChallenges)) {
          if (old.expiresAt<=Date.now() || (old.type===type && old.target===target)) delete b.cancellationChallenges[cid];
        }
        b.cancellationChallenges[challenge.id]=challenge;
        save();
        const deliver=()=>cancellation.send(settings,challenge.id,message);
        const ctx=requestState.getStore();
        // Email only after a successful cloud CAS write, never on CAS retries.
        if(ctx)ctx.afterCommit=deliver;
        else await deliver();
        return json(res,201,{approvalId:challenge.id,expiresAt:challenge.expiresAt});
      }
      if (key === 'confirm') {
        const cid=string(d.approvalId,80);
        if (!/^[0-9a-f-]{36}$/.test(cid)) fail(400,'Invalid approval request.');
        const challenge=b.cancellationChallenges?.[cid];
        if (!challenge || challenge.actorId!==u.id || challenge.branchId!==b.id) fail(403,'Approval request not found for this account.');
        limit('cancel-verify:'+cid,5,300000);
        limit('cancel-verify-user:'+b.id+':'+u.id,30,3600000);
        const selected=cancellation.select(b,challenge.type,challenge.target);
        cancellation.verify(challenge,{branch:b,actor:u,selected,otp:d.otp,secret:settings.secret});
        cancellation.apply(b,u,challenge,selected);
        delete b.cancellationChallenges[cid];
        save();
        return json(res,200,{ok:true,type:challenge.type});
      }
      fail(404,'Unknown cancellation action');
    }
    if(a==='orders'&&method==='POST'){
      allow(u,ops);
      const order=makeOrder(b,d,d.table||null);
      return json(res,201,manager.includes(u.role)?order:{...order,items:order.items.map(({cost,...item})=>item)})
    }
    if(a==='orders'&&method==='PATCH'){
      let o=b.orders.find(x=>x.id===key);
      if(!o)fail(404,'Order not found');
      let next={Pending:'Cooking',Cooking:'Ready',Ready:'Served'}[o.status];
      if(d.status==='Cancelled'){
        allow(u,manager);
        fail(403,'Founder approval is required. Use the cancellation approval workflow.')
      }else if(d.status!==next)fail(400,'Invalid status change');
      else if(u.role==='Chef'&&d.status==='Served')fail(403,'Floor staff must confirm service');
      else if(u.role==='Floor'&&d.status!=='Served')fail(403,'Kitchen staff must prepare orders');
      o.status=d.status;
      o.updatedAt=now();
      save();
      return json(res,200,manager.includes(u.role)?o:{...o,items:o.items.map(({cost,...item})=>item)})
    }
    if(a==='menu'&&['POST','PATCH','DELETE'].includes(method)){
      allow(u,manager);
      let m=b.menu.find(x=>x.id===key);
      if(method==='POST'){
        m={id:id(),...menuItem(d)};
        b.menu.push(m)
      }else {
        if(!m)fail(404,'Dish not found');
        if(method==='DELETE')b.menu=b.menu.filter(x=>x.id!==key);
        else Object.assign(m,menuItem({...m,...d}))
      }save();
      return json(res,200,{ok:true})
    }
    if(a==='tables'&&method==='POST'){
      allow(u,manager);
      let name=string(d.name),tid=string(d.id,40);
      if(!name||!/^[-\w]+$/.test(tid)||b.tables.some(t=>t.id===tid))fail(400,'Use a unique table ID and name');
      b.tables.push({id:tid,name,seats:Math.round(number(d.seats,1,100)),kind:d.kind==='room'?'room':'table'});
      save();
      return json(res,201,{ok:true})
    }
    if(a==='tables'&&method==='DELETE'){
      allow(u,manager);
      if(b.orders.some(o=>o.table===key&&!o.paid&&o.status!=='Cancelled'))fail(400,'Settle open orders first');
      for(let g of activeGuests(b,key))g.closed=true;
      rotateCode(b,key);
      for(let r of b.requests||[])if(r.table===key)r.done=true;
      b.tables=b.tables.filter(t=>t.id!==key);
      save();
      return json(res,200,{ok:true})
    }
    if(a==='settle'&&method==='POST'){
      allow(u,manager);
      let os=b.orders.filter(o=>!o.paid&&o.status!=='Cancelled'&&(d.table?o.table===d.table:o.id===d.orderId&&!o.table));
      if(!os.length)fail(400,'No unpaid orders');
      if(os.some(o=>o.status!=='Served'))fail(400,'Mark all orders served before settlement');
      if(!['Cash','UPI at counter','Card at counter'].includes(d.method))fail(400,'Choose a verified counter payment method');
      let bill={id:id(),number:'INV-'+Date.now(),createdAt:now(),table:d.table||null,channel:os[0].channel,method:d.method,...billTotals(b,os),items:os.flatMap(o=>o.items),orderIds:os.map(o=>o.id)};
      os.forEach(o=>{
        o.paid=true;
        o.billId=bill.id
      });
      if(d.table){
        rotateCode(b,d.table);
        for(let g of activeGuests(b,d.table)){
          g.closed=true;
          g.billId=bill.id;
        }
        for(let r of b.requests||[])if(r.table===d.table)r.done=true;
      }b.bills.unshift(bill);
      save();
      return json(res,201,bill)
    }
    if(a==='settings'&&method==='PATCH'){
      allow(u,manager);
      let name=string(d.name);
      if(!name)fail(400,'Name required');
      let tax=number(d.tax,0,100),service=number(d.service,0,100);
      Object.assign(b,{name,location:string(d.location),tax,service});
      save();
      return json(res,200,{ok:true})
    }
    if(a==='staff'&&method==='POST'){
      allow(u,manager);
      let email=string(d.email).toLowerCase(),name=string(d.name),pw=String(d.password||'');
      if(!name||!/^\S+@\S+\.\S+$/.test(email)||pw.length<8||pw.length>120||db.users.some(x=>x.email===email)||!['Manager','Chef','Floor'].includes(d.role)||(u.role==='Manager'&&d.role==='Manager'))fail(400,'Check name, unique email, password (8+ characters) and role');
      db.users.push(account(name,email,pw,d.role,[b.id]));
      save();
      return json(res,201,{ok:true})
    }
    if(a==='qr'&&method==='GET'){
      allow(u,ops);
      let t=b.tables.find(x=>x.id===key);
      if(!t)fail(404,'Table not found');
      let target=string(url.searchParams.get('url'),600);
      let parsed;
      try{
        parsed=new URL(target)
      }catch{fail(400,'Invalid URL')};
      if(!['https:','http:'].includes(parsed.protocol))fail(400,'Invalid URL');
      let targetUrl=new URL('/guest',parsed.origin);
      targetUrl.searchParams.set('branch',b.id);
      targetUrl.searchParams.set('table',t.id);
      targetUrl.searchParams.set('scan',scanKey(b,t.id));
      let q=new QR(-1,QRLevel.M);
      q.addData(targetUrl.href);
      q.make();
      let n=q.getModuleCount(),parts=[];
      for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))parts.push(`M${x+4},${y+4}h1v1h-1z`);
      res.writeHead(200,{'Content-Type':'image/svg+xml','Cache-Control':'no-store'});
      return res.end(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n+8} ${n+8}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="${parts.join('')}" fill="black"/></svg>`)
    }
  }fail(404,'Not found')
}
// Buffer the API response until optimistic database writes succeed.
async function cloudApi(req,res,url){
  const data=['POST','PATCH','DELETE'].includes(req.method)?await body(req):{};
  const result=await cloud.execute(seed, async ctx=>requestState.run(ctx,async()=>{
    let status=500,headers={},payload;
    const buffered={writeHead(code,h){
        status=code;
        headers=h||{};
        return this
      },end(value){
        payload=value;
        return this
      }};
    try{
      await api(req,buffered,url,data)
    }catch(e){
      if(!e.status)throw e;
      json(buffered,e.status,{error:e.message})
    }
    return {status,headers,payload,afterCommit:status<400?ctx.afterCommit:undefined};
  }));
  if(result.afterCommit)await result.afterCommit();
  res.writeHead(result.status,result.headers);
  res.end(result.payload);
}
// HTTP entry point: preserve existing public URLs and API routes.
async function handler(req, res) {
  setSecurityHeaders(req, res);
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      return cloud.enabled ? await cloudApi(req, res, url) : await api(req, res, url);
    }
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.setHeader('Allow', 'GET, HEAD');
      return json(res, 405, { error: 'Method not allowed' });
    }
    if (url.pathname === '/demo') {
      res.writeHead(302, { Location: '/welcome', 'Cache-Control': 'no-store' });
      return res.end();
    }
    if (serveStatic(req, res, url.pathname, { publicDir, photoDir, localPhotoPaths })) return;
    return json(res, 404, { error: 'Not found' });
  } catch (error) {
    if (!error.status || error.status >= 500) console.error('Request failed:', error.message);
    if (!res.headersSent) {
      const status = error.status || 500;
      json(res, status, { error: status >= 500 ? 'Service temporarily unavailable' : error.message });
    } else res.end();
  }
}

handler.start = () => http.createServer(handler).listen(PORT, '0.0.0.0', () => {
  console.log('Janta Dhaba: http://localhost:' + PORT + '/welcome');
});
module.exports = handler;
if (!process.env.VERCEL && require.main === module) handler.start();
