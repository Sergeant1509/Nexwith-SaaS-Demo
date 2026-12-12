'use strict';
const crypto = require('node:crypto');
const fail = (status, message) => { throw Object.assign(new Error(message), {status}); };
const money = n => Math.round(n * 100) / 100;
const TTL = 300000;

function config() {
  const key = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.CANCELLATION_EMAIL_FROM || '').trim();
  const to = (process.env.FOUNDER_APPROVAL_EMAIL || '').split(',').map(x => x.trim()).filter(Boolean);
  const secret = process.env.CANCELLATION_OTP_SECRET || '';
  if (!key || !from || !to.length || to.length > 5 || to.some(x => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)) || secret.length < 32)
    fail(503, 'Founder approval email is not configured. Cancellation is blocked.');
  return {key, from, to, secret};
}

function select(branch, type, target) {
  const open = o => !o.paid && o.status !== 'Cancelled';
  let orders = [], bill = null;
  if (type === 'order') {
    const order = branch.orders.find(o => o.id === target);
    if (!order || !open(order) || order.status === 'Served') fail(409, 'Order cannot be cancelled. Review the current bill.');
    orders = [order];
  } else if (type === 'table') {
    if (!branch.tables.some(t => t.id === target)) fail(404, 'Table not found');
    orders = branch.orders.filter(o => o.table === target && open(o));
  } else if (type === 'pickup') {
    orders = branch.orders.filter(o => !o.table && o.id === target && open(o));
  } else if (type === 'invoice') {
    bill = branch.bills.find(b => b.id === target);
    if (!bill || bill.voidedAt) fail(409, 'Invoice not found or already voided');
  } else fail(400, 'Invalid cancellation type');
  if (!bill && !orders.length) fail(409, 'No open orders to cancel');
  const subtotal = money(orders.reduce((sum,o) => sum + o.items.reduce((n,i) => n + i.price*i.qty,0),0));
  const service = money(subtotal * branch.service / 100);
  const total = bill ? bill.total : money(subtotal + service + money((subtotal + service) * branch.tax / 100));
  const label = bill ? bill.number : type === 'table' ? branch.tables.find(t => t.id === target).name : 'Order #' + orders[0].number;
  const fingerprint = crypto.createHash('sha256').update(JSON.stringify({
    type, target, total, orders: orders.map(o => [o.id,o.status,o.items]).sort((a,b) => a[0].localeCompare(b[0])),
    invoice: bill ? [bill.id,bill.total,bill.orderIds,bill.method] : null
  })).digest('hex');
  return {orders,bill,total,label,fingerprint};
}

const digest = (secret,id,otp) => crypto.createHmac('sha256',secret).update(id+':'+otp).digest('hex');

function create({branch,actor,type,target,reason,selected,secret,now=Date.now()}) {
  const id = crypto.randomUUID();
  const otp = String(crypto.randomInt(0,1_000_000)).padStart(6,'0');
  const challenge = {id,actorId:actor.id,branchId:branch.id,type,target,reason,
    fingerprint:selected.fingerprint,total:selected.total,createdAt:now,expiresAt:now+TTL,digest:digest(secret,id,otp)};
  const message = [
    'Founder approval required — '+branch.name,
    'Requested by: '+actor.name+' ('+actor.role+')',
    'Action: '+(type==='invoice'?'Void settled invoice (no automatic refund)':'Cancel '+type),
    'Reference: '+selected.label,
    'Amount: INR '+selected.total.toFixed(2),
    'Reason: '+reason,
    'Approval code: '+otp,
    'Expires in 5 minutes. Share only if you approve this exact cancellation.',
    'If you did not authorize this, do not share the code.'
  ].join('\n');
  return {challenge,message};
}

function verify(challenge,{branch,actor,selected,otp,secret,now=Date.now()}) {
  if (!challenge || challenge.actorId!==actor.id || challenge.branchId!==branch.id ||
      challenge.expiresAt<=now || challenge.fingerprint!==selected.fingerprint)
    fail(409,'Approval expired or the bill changed. Request a new code.');
  if (typeof otp!=='string' || !/^\d{6}$/.test(otp) ||
      !crypto.timingSafeEqual(Buffer.from(challenge.digest,'hex'),Buffer.from(digest(secret,challenge.id,otp),'hex')))
    fail(403,'Incorrect approval code.');
}

function apply(branch,actor,challenge,selected,now=new Date().toISOString()) {
  const audit={approvalId:challenge.id,approvedAt:now,requestedBy:actor.id,requestedByName:actor.name,
    reason:challenge.reason,amount:selected.total,type:challenge.type,reference:selected.label,approvalMethod:'founder-email-otp'};
  if (selected.bill) {
    selected.bill.voidedAt=now;
    selected.bill.cancellation=audit;
    // Keep the original payment and order history. No automatic refund or reopening.
    for (const o of branch.orders) if(o.billId===selected.bill.id) o.invoiceVoidedAt=now;
  } else {
    for (const o of selected.orders) {
      o.status='Cancelled';o.updatedAt=now;o.billRequested=false;o.cancellation=audit;
    }
  }
  return audit;
}

async function send(settings,id,message) {
  let response;
  try {
    response=await fetch('https://api.resend.com/emails',{
      method:'POST',headers:{Authorization:'Bearer '+settings.key,'Content-Type':'application/json','Idempotency-Key':'cancellation/'+id},
      body:JSON.stringify({from:settings.from,to:settings.to,subject:'Restaurant OS: cancellation approval required',text:message}),
      redirect:'error',signal:AbortSignal.timeout(8000)
    });
  } catch { fail(503,'Approval email could not be sent. No bill was cancelled.'); }
  if (!response.ok) fail(503,'Approval email could not be sent. No bill was cancelled.');
}
module.exports={config,select,create,verify,apply,send};
