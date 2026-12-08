'use strict';
const assert=require('node:assert/strict');
process.env.SUPABASE_URL='https://example.supabase.co';
process.env.SUPABASE_SECRET_KEY='sb_secret_test';
process.env.DEMO_PASSWORD='private-test-password';
const cloud=require('./cloud-store');
let row=null,conflicts=0;
global.fetch=async (url,opt)=>{
  assert.equal(opt.headers.apikey,'sb_secret_test');assert.equal(opt.headers.Authorization,undefined);
  const u=new URL(url),data=opt.body?JSON.parse(opt.body):null;
  await new Promise(r=>setTimeout(r,3));
  if(opt.method==='GET')return Response.json(row?[row]:[]);
  if(opt.method==='POST'){if(!row)row=data;return new Response(null,{status:201})}
  if(u.searchParams.get('version')!=='eq.'+row.version){conflicts++;return Response.json([])}
  row={...row,...data};return Response.json([{version:row.version}]);
};
(async()=>{
  const seed=()=>({orders:[],rateLimits:{}});
  const add=n=>cloud.execute(seed,async ctx=>{ctx.state.orders.push(n);ctx.dirty=true;return {status:201}});
  await Promise.all([add(1),add(2),add(3)]);
  assert.deepEqual([...row.state.orders].sort(),[1,2,3]);assert.ok(conflicts>0);
  await cloud.execute(seed,async ctx=>{ctx.state.orders.push(99);ctx.dirty=true;ctx.state.rateLimits.x={n:1};ctx.rateDirty=true;return {status:403}});
  assert.equal(row.state.orders.includes(99),false);assert.equal(row.state.rateLimits.x.n,1);
  const version=row.version;await cloud.execute(seed,async()=>({status:200}));assert.equal(row.version,version);
  assert.equal(cloud.initialPassword(),'private-test-password');
  const originalFetch=global.fetch, originalUrl=process.env.SUPABASE_URL;
  process.env.SUPABASE_URL='https://supabase.com/dashboard/project/test';
  await assert.rejects(()=>cloud.execute(seed,async()=>({status:200})),/SUPABASE_URL must be/);
  process.env.SUPABASE_URL=originalUrl;
  global.fetch=async()=>{throw Object.assign(new Error('mock network failure'),{cause:{code:'ENOTFOUND'}})};
  await assert.rejects(()=>cloud.execute(seed,async()=>({status:200})),/Cannot reach Supabase.*ENOTFOUND/);
  global.fetch=async()=>Response.json({code:'PGRST205'},{status:404});
  await assert.rejects(()=>cloud.execute(seed,async()=>({status:200})),/table not found/);
  global.fetch=async()=>Response.json({message:'Invalid API key'},{status:401});
  await assert.rejects(()=>cloud.execute(seed,async()=>({status:200})),/denied access/);
  global.fetch=async()=>new Response('<html>Not an API</html>',{status:200});
  await assert.rejects(()=>cloud.execute(seed,async()=>({status:200})),/unexpected response/);
  global.fetch=originalFetch;
  console.log('PASS: mocked Supabase initialization, concurrent CAS writes, rejected mutation rollback, persisted limits, read-only request.');
})().catch(e=>{console.error(e);process.exitCode=1});
