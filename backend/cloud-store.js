'use strict';
// Shared Supabase state for the demo. Version-checked writes prevent lost updates
// when several Vercel instances handle simultaneous orders.
const enabled=Boolean(process.env.VERCEL||process.env.SUPABASE_URL||process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY);
const failure=message=>Object.assign(new Error(message),{status:503});
function initialPassword(){
  const password=process.env.DEMO_PASSWORD||'';
  if(password.length<12||password.length>120||password==='Demo1234!')throw failure('Set a private DEMO_PASSWORD (12–120 characters) before initializing the restaurant workspace.');
  return password;
}
function config(){
  const key=(process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||'').trim();
  let url;
  try{
    url=new URL((process.env.SUPABASE_URL||'').trim())
  }catch{throw failure('SUPABASE_URL must be your Supabase project HTTPS URL.')}
  if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||!(/^[a-z0-9-]+\.supabase\.co$/i.test(url.hostname))||(url.pathname!=='/'&&url.pathname!=='/rest/v1'&&url.pathname!=='/rest/v1/'))throw failure('SUPABASE_URL must be https://your-project-id.supabase.co, not the dashboard or database connection URL.');
  if(!(/^(sb_secret_[A-Za-z0-9_-]+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.test(key)))throw failure('SUPABASE_SECRET_KEY must be the server-only secret API key, not the publishable key or database password.');
  return {base:url.origin+'/rest/v1/nexwith_demo_state',key};
}
async function call(query,method='GET',data,prefer){
  const {base,key}=config();
  const headers={apikey:key,'Content-Type':'application/json',Accept:'application/json'};
  if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
  if(prefer)headers.Prefer=prefer;
  let response, raw;
  try{
    response=await fetch(base+query,{method,headers,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000),...(data===undefined?{}:{body:JSON.stringify(data)})});
    raw=await response.text();
  }catch(e){
    const code=String(e.cause?.code||e.code||e.name||'UNKNOWN').replace(/[^A-Za-z0-9_-]/g,'').slice(0,60);
    console.error('Supabase network failure:',method,code);
    throw failure('Cannot reach Supabase. Verify the project URL and that the Supabase project is active. ('+code+')');
  }
  let parsed=null;
  if(raw){
    try{
      parsed=JSON.parse(raw)
    }catch{console.error('Supabase returned non-JSON:',method,response.status);
      throw failure('Supabase returned an unexpected response. Check the project URL and Data API settings.')}
  }
  if(!response.ok){
    const code=typeof parsed?.code==='string'&&/^[A-Za-z0-9_-]{1,30}$/.test(parsed.code)?parsed.code:'UNKNOWN';
    console.error('Supabase state request failed:',method,response.status,code);
    if(code==='PGRST205'||code==='42P01'||response.status===404)throw failure('Supabase table not found. Run supabase/schema.sql in SQL Editor and enable the public schema in the Data API.');
    if(code==='42501'||response.status===401||response.status===403)throw failure('Supabase denied access. Verify the secret API key belongs to this project and run the schema grants.');
    throw failure('Supabase database request failed (HTTP '+response.status+', '+code+'). Check Vercel runtime logs.');
  }
  return parsed;
}
const rowQuery='?id=eq.main&select=version,state';
async function read(seed){
  let rows=await call(rowQuery);
  if(!Array.isArray(rows))throw failure('Unexpected Supabase database response. Check the Data API settings.');
  if(!rows.length){
    await call('?on_conflict=id','POST',{id:'main',version:0,state:seed()},'resolution=ignore-duplicates,return=minimal');
    rows=await call(rowQuery);
  }
  if(!Array.isArray(rows)||rows.length!==1||!rows[0].state||!Number.isSafeInteger(rows[0].version))throw failure('Invalid database state.');
  return rows[0];
}
async function execute(seed,run){
  for(let attempt=0;attempt<10;attempt++){
    const row=await read(seed);
    const ctx={state:structuredClone(row.state),dirty:false,rateDirty:false};
    const result=await run(ctx);
    // Failed validation must not commit partial order mutations; retain rate limits.
    if(result.status>=400){
      if(!ctx.rateDirty)return result;
      row.state.rateLimits=ctx.state.rateLimits;
      ctx.state=row.state
    }
    else if(!ctx.dirty&&!ctx.rateDirty)return result;
    const saved=await call('?id=eq.main&version=eq.'+row.version+'&select=version','PATCH',{state:ctx.state,version:row.version+1},'return=representation');
    if(!Array.isArray(saved))throw failure('Unexpected Supabase update response.');
    if(saved.length===1)return result;
    await new Promise(resolve=>setTimeout(resolve,15+Math.random()*45));
  }
  throw failure('The restaurant is busy. Please try again.');
}
module.exports={enabled,initialPassword,execute};
