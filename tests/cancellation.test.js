'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const c=require('../backend/cancellation');
const secret='test-only-secret-'.repeat(4);
const actor={id:'staff-1',name:'Manager',role:'Manager'};
function fixture(){return {id:'main',name:'Restaurant',tax:5,service:0,tables:[{id:'T1',name:'Table 1'}],orders:[{id:'o1',number:1,table:'T1',status:'Served',paid:false,items:[{price:100,qty:2}]}],bills:[]}}
test('approval is bound to staff, target, bill contents and expiry; no plaintext stored',()=>{
  const branch=fixture(),selected=c.select(branch,'table','T1');
  const {challenge,message}=c.create({branch,actor,type:'table',target:'T1',reason:'Duplicate order',selected,secret,now:1000});
  const otp=message.match(/Approval code: (\d{6})/)[1];
  assert.equal(challenge.otp,undefined);assert.equal(challenge.message,undefined);
  assert.throws(()=>c.verify(challenge,{branch,actor,selected,otp:otp==='000000'?'000001':'000000',secret,now:1001}),{status:403});
  assert.throws(()=>c.verify(challenge,{branch,actor:{id:'other'},selected,otp,secret,now:1001}),{status:409});
  assert.throws(()=>c.verify(challenge,{branch,actor,selected,otp,secret,now:301000}),{status:409});
  branch.orders[0].items[0].qty++;
  assert.throws(()=>c.verify(challenge,{branch,actor,selected:c.select(branch,'table','T1'),otp,secret,now:1001}),{status:409});
  branch.orders[0].items[0].qty--;
  c.verify(challenge,{branch,actor,selected,otp,secret,now:1001});
  c.apply(branch,actor,challenge,selected);
  assert.equal(branch.orders[0].status,'Cancelled');assert.equal(branch.orders[0].cancellation.reason,'Duplicate order');
  assert.throws(()=>c.select(branch,'table','T1'),{status:409});
});
test('settled invoice is voided without deleting payment or reopening orders',()=>{
  const branch=fixture();branch.orders[0].paid=true;branch.orders[0].billId='b1';
  branch.bills.push({id:'b1',number:'INV1',total:210,method:'Cash',orderIds:['o1']});
  const selected=c.select(branch,'invoice','b1');
  const {challenge}=c.create({branch,actor,type:'invoice',target:'b1',reason:'Duplicate invoice',selected,secret});
  c.apply(branch,actor,challenge,selected);
  assert.ok(branch.bills[0].voidedAt);assert.equal(branch.bills[0].total,210);assert.equal(branch.orders[0].paid,true);
  assert.ok(branch.orders[0].invoiceVoidedAt);
  assert.throws(()=>c.select(branch,'invoice','b1'),{status:409});
});
test('email sends only to server-configured recipient and rejects delivery errors',async()=>{
  const original=global.fetch;try{
    let request;global.fetch=async(url,opts)=>{request={url,opts};return {ok:true}};
    await c.send({key:'test',from:'sender@example.com',to:['founder@example.com']},'abc','Approval code: 123456');
    assert.equal(request.url,'https://api.resend.com/emails');
    assert.deepEqual(JSON.parse(request.opts.body).to,['founder@example.com']);
    global.fetch=async()=>({ok:false});
    await assert.rejects(c.send({key:'test',from:'sender@example.com',to:['founder@example.com']},'abc','test'),{status:503});
  }finally{global.fetch=original}
});

test('HTTP workflow blocks direct cancellation, verifies email OTP once and retains invoice audit',async()=>{
  const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cancel-approval-'));
  const original=global.fetch,env={...process.env};
  let server;
  try {
    for(const key of ['VERCEL','SUPABASE_URL','SUPABASE_SECRET_KEY','SUPABASE_SERVICE_ROLE_KEY'])delete process.env[key];
    Object.assign(process.env,{DATA_FILE:path.join(dir,'store.json'),RESEND_API_KEY:'mock-key',
      CANCELLATION_EMAIL_FROM:'sender@example.com',FOUNDER_APPROVAL_EMAIL:'founder@example.com',CANCELLATION_OTP_SECRET:secret});
    const sent=[];
    global.fetch=async(url,options)=>{if(String(url)==='https://api.resend.com/emails'){
      sent.push(JSON.parse(options.body));return {ok:true};
    }return original(url,options)};
    const handler=require('../backend/server');
    server=http.createServer(handler);
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const base='http://127.0.0.1:'+server.address().port+'/api/';
    let auth='';
    async function req(route,method='GET',data,status=200,token=auth){
      const response=await original(base+route,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(data?{body:JSON.stringify(data)}:{})});
      const result=await response.json();
      assert.equal(response.status,status,route+': '+JSON.stringify(result));return result;
    }
    auth=(await req('login','POST',{email:'owner@nexwith.demo',password:'Demo1234!'})).token;
    const state=()=>req('branches/main/state');
    const first=await state(),order=first.orders.find(o=>o.status==='Pending');
    const endpoint='branches/main/cancellations/';
    await req('branches/main/orders/'+order.id,'PATCH',{status:'Cancelled'},403);
    delete process.env.RESEND_API_KEY;
    await req(endpoint+'request','POST',{type:'order',target:order.id,reason:'Duplicate order'},503);
    process.env.RESEND_API_KEY='mock-key';
    const approval=await req(endpoint+'request','POST',{type:'order',target:order.id,reason:'Duplicate order'},201);
    assert.deepEqual(Object.keys(approval).sort(),['approvalId','expiresAt']);
    assert.equal(sent.length,1);assert.deepEqual(sent[0].to,['founder@example.com']);
    const otp=sent[0].text.match(/Approval code: (\d{6})/)[1];
    assert.equal((await state()).orders.find(o=>o.id===order.id).status,'Pending');
    const manager=(await req('login','POST',{email:'manager@nexwith.demo',password:'Demo1234!'})).token;
    await req(endpoint+'confirm','POST',{approvalId:approval.approvalId,otp},403,manager);
    await req(endpoint+'confirm','POST',{approvalId:approval.approvalId,otp:otp==='000000'?'000001':'000000'},403);
    await req(endpoint+'confirm','POST',{approvalId:approval.approvalId,otp});
    await req(endpoint+'confirm','POST',{approvalId:approval.approvalId,otp},403);
    const after=await state();assert.equal(after.orders.find(o=>o.id===order.id).status,'Cancelled');
    const bill=after.bills[0];
    const invoice=await req(endpoint+'request','POST',{type:'invoice',target:bill.id,reason:'Duplicate receipt'},201);
    const invoiceOtp=sent[1].text.match(/Approval code: (\d{6})/)[1];
    await req(endpoint+'confirm','POST',{approvalId:invoice.approvalId,otp:invoiceOtp});
    const voided=(await state()).bills.find(b=>b.id===bill.id);
    assert.equal(voided.total,bill.total);assert.ok(voided.voidedAt);assert.equal(voided.cancellation.reason,'Duplicate receipt');
  }finally{
    if(server)await new Promise(resolve=>server.close(resolve));
    global.fetch=original;for(const key of Object.keys(process.env))if(!(key in env))delete process.env[key];
    Object.assign(process.env,env);fs.rmSync(dir,{recursive:true,force:true});
  }
});
