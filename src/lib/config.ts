import "server-only";

export const supabaseConfigured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY);
export const appUrl = process.env.APP_URL || "http://localhost:3048";
export const indexable = process.env.SITE_INDEXABLE === "true" && (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production");

export function paymentConfig() {
  const mode = process.env.RAZORPAY_MODE;
  const key = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  const webhook = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!key || !secret || !webhook) return null;
  if (mode === "test" && key.startsWith("rzp_test_") && process.env.VERCEL_ENV !== "production") return {key,secret,webhook,mode};
  if (mode === "live" && key.startsWith("rzp_live_") && process.env.RAZORPAY_LIVE_APPROVED === "true" && process.env.RAZORPAY_WEBHOOK_VERIFIED === "true" && process.env.RAZORPAY_REFUNDS_VERIFIED === "true"
      && (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production")
      && process.env.NODE_ENV === "production" && appUrl.startsWith("https://")) return {key,secret,webhook,mode};
  return null;
}
