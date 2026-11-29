// Public configuration for the browser (only values that are safe to expose)
const { json } = require('./_lib');
exports.handler = async () => json(200, {
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
  upiId: process.env.UPI_ID || '',
  upiName: process.env.UPI_NAME || 'BimaPrep',
  gateway: (process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY) ? 'cashfree' : ((process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) ? 'razorpay' : null),
  paymentsLive: (process.env.PAYMENTS_LIVE || 'false') === 'true',
});
