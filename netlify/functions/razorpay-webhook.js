// Razorpay -> server confirmation (works even if the user closed the browser before verify-payment ran)
const L = require('./_lib');
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return L.bad('POST only', 405);
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
  if (!secret) return L.bad('Webhook secret not configured', 500);
  const sig = event.headers['x-razorpay-signature'] || event.headers['X-Razorpay-Signature'] || '';
  const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : (event.body || '');
  if (!L.safeEqual(L.hmac(secret, raw), sig)) return L.bad('Bad signature', 401);
  let body; try { body = JSON.parse(raw); } catch { return L.bad('Bad JSON'); }
  const sb = L.admin();
  const pay = body.payload && body.payload.payment && body.payload.payment.entity;
  if ((body.event === 'payment.captured' || body.event === 'order.paid') && pay && pay.order_id) {
    const { data: order } = await sb.from('orders').select('*').eq('razorpay_order_id', pay.order_id).single();
    if (order) await L.fulfil(sb, order, pay.id, 'razorpay');
  } else if (body.event === 'payment.failed' && pay && pay.order_id) {
    await sb.from('orders').update({ review_note: 'Gateway: ' + (pay.error_description || 'payment failed') }).eq('razorpay_order_id', pay.order_id).eq('status', 'created');
  }
  return L.json(200, { ok: true });
};
