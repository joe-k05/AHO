import type {NextConfig} from "next";
const development=process.env.NODE_ENV!=="production";
const csp=[
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com"+(development?" 'unsafe-eval'":""),
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self'",
  "connect-src 'self' https://*.razorpay.com"+(development?" ws:":""),
  "frame-src https://*.razorpay.com",
  "media-src 'self' https:",
  "worker-src 'self'",
  ...(process.env.VERCEL_ENV==="production"?["upgrade-insecure-requests"]:[])
].join("; ");
const config:NextConfig={
  poweredByHeader:false,
  async headers() {
    return [{source:"/:path*",headers:[
      {key:"X-Content-Type-Options",value:"nosniff"},
      {key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},
      {key:"X-Frame-Options",value:"DENY"},
      {key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=()"},
      {key:"Content-Security-Policy",value:csp},
      ...(process.env.VERCEL_ENV==="production"?[{key:"Strict-Transport-Security",value:"max-age=31536000"}]:[])
    ]}];
  }
};
export default config;
