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
