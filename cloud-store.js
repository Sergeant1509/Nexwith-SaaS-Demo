'use strict';
// Shared Supabase state for the demo. Version-checked writes prevent lost updates
// when several Vercel instances handle simultaneous orders.
const enabled=Boolean(process.env.VERCEL||process.env.SUPABASE_URL||process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY);
const failure=message=>Object.assign(new Error(message),{status:503});
function initialPassword(){
  const password=process.env.DEMO_PASSWORD||'';
  if(password.length<12||password.length>120||password==='Demo1234!')throw failure('Set a private DEMO_PASSWORD (12–120 characters) before initializing the demo.');
  return password;
}
function config(){
  const key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
  let url;try{url=new URL(process.env.SUPABASE_URL)}catch{throw failure('Configure SUPABASE_URL and SUPABASE_SECRET_KEY on the server.')}
  if(url.protocol!=='https:'||!key||!(key.startsWith('sb_secret_')||key.startsWith('eyJ')))throw failure('Configure a valid Supabase URL and server-only secret key.');
  return {base:url.origin+'/rest/v1/nexwith_demo_state',key};
}
async function call(query,method='GET',data,prefer){
  const {base,key}=config();
  const headers={apikey:key,'Content-Type':'application/json',Accept:'application/json'};
  if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
  if(prefer)headers.Prefer=prefer;
  const response=await fetch(base+query,{method,headers,cache:'no-store',signal:AbortSignal.timeout(10000),...(data===undefined?{}:{body:JSON.stringify(data)})});
  if(!response.ok){console.error('Supabase state request failed:',method,response.status);throw failure('Database unavailable. Check the Supabase schema and server environment variables.')}
  const raw=await response.text();return raw?JSON.parse(raw):null;
}
const rowQuery='?id=eq.main&select=version,state';
async function read(seed){
  let rows=await call(rowQuery);
  if(!rows.length){
    await call('?on_conflict=id','POST',{id:'main',version:0,state:seed()},'resolution=ignore-duplicates,return=minimal');
    rows=await call(rowQuery);
  }
  if(rows.length!==1||!rows[0].state||!Number.isSafeInteger(rows[0].version))throw failure('Invalid database state.');
  return rows[0];
}
async function execute(seed,run){
  for(let attempt=0;attempt<10;attempt++){
    const row=await read(seed);
    const ctx={state:structuredClone(row.state),dirty:false,rateDirty:false};
    const result=await run(ctx);
    // Failed validation must not commit partial order mutations; retain rate limits.
    if(result.status>=400){if(!ctx.rateDirty)return result;row.state.rateLimits=ctx.state.rateLimits;ctx.state=row.state}
    else if(!ctx.dirty&&!ctx.rateDirty)return result;
    const saved=await call('?id=eq.main&version=eq.'+row.version+'&select=version','PATCH',{state:ctx.state,version:row.version+1},'return=representation');
    if(saved.length===1)return result;
    await new Promise(resolve=>setTimeout(resolve,15+Math.random()*45));
  }
  throw failure('The restaurant is busy. Please try again.');
}
module.exports={enabled,initialPassword,execute};
