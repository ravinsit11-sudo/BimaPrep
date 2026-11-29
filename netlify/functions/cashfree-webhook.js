// Cashfree -> server confirmation (unlocks even if the candidate closed the browser)
const crypto = require('crypto');
const L = require('./_lib');
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return L.bad('POST only', 405);
  const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : (event.body || '');
  const ts = event.headers['x-webhook-timestamp'] || '', sig = event.headers['x-webhook-signature'] || '';
  const expected = crypto.createHmac('sha256', process.env.CASHFREE_SECRET_KEY || '').update(ts + raw).digest('base64');
  if (!L.safeEqual(expected, sig)) return L.bad('Bad signature', 401);
  let body; try { body = JSON.parse(raw); } catch { return L.bad('Bad JSON'); }
  const d = body.data || {}; const orderId = d.order && d.order.order_id; const pay = d.payment || {};
  if (!orderId) return L.json(200, { ok: true });
  const sb = L.admin();
  const { data: order } = await sb.from('orders').select('*').eq('id', orderId).single();
  if (order && pay.payment_status === 'SUCCESS') await L.fulfil(sb, order, String(pay.cf_payment_id || ''), 'cashfree');
  else if (order && pay.payment_status === 'FAILED') await sb.from('orders').update({ review_note: 'Gateway: ' + (pay.payment_message || 'payment failed') }).eq('id', orderId).eq('status', 'created');
  return L.json(200, { ok: true });
};
