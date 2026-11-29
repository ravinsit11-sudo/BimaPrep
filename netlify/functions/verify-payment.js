// Browser reports a completed checkout: confirm with the gateway and unlock immediately.
const L = require('./_lib');
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return L.bad('POST only', 405);
  const user = await L.userFromRequest(event); if (!user) return L.bad('Sign in first', 401);
  const b = L.parse(event); const { orderId } = b;
  if (!orderId) return L.bad('Missing order');
  const sb = L.admin();
  const { data: order } = await sb.from('orders').select('*').eq('id', orderId).eq('user_id', user.id).single();
  if (!order) return L.bad('Order not found');
  if (order.status === 'paid') return L.json(200, { ok: true, pack: order.pack, reference: L.reference(order.id) });
  let paymentId = null, source = null;
  if (b.gateway === 'cashfree' && L.cfEnabled()) {
    const pay = await L.cfOrderPaid(order.id);
    if (!pay) return L.bad('Payment not confirmed yet by the gateway. If money was deducted, the paper will unlock automatically within a few minutes.');
    paymentId = String(pay.cf_payment_id); source = 'cashfree';
  } else if (b.razorpay_order_id && b.razorpay_payment_id && b.razorpay_signature) {
    const expected = L.hmac(L.env('RAZORPAY_KEY_SECRET'), b.razorpay_order_id + '|' + b.razorpay_payment_id);
    if (!L.safeEqual(expected, b.razorpay_signature)) return L.bad('Payment signature did not match. If money was deducted it will be refunded automatically, or email support@bimaprep.in with the payment id.');
    if (order.razorpay_order_id !== b.razorpay_order_id) return L.bad('Order mismatch');
    paymentId = b.razorpay_payment_id; source = 'razorpay';
  } else return L.bad('Missing payment details');
  await L.fulfil(sb, order, paymentId, source);
  return L.json(200, { ok: true, pack: order.pack, reference: L.reference(order.id) });
};
