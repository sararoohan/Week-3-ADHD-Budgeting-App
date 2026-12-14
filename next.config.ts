import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Content-Security-Policy for MVP #1 (T-6 AC1 / TA-1). Kept deliberately pragmatic:
//   - style-src 'unsafe-inline': MUI/Emotion injects styles at runtime, so blocking
//     inline styles would render the app unstyled.
//   - script-src 'unsafe-inline': covers Next.js's inline bootstrap. Dev additionally
//     needs 'unsafe-eval' for React Fast Refresh (HMR); production does not.
//   - connect-src reaches the Supabase project over HTTPS and realtime websockets.
//   - In dev only, allow the HMR websocket/eval so local development keeps working.
// This is defense-in-depth, not a hard XSS wall — a nonce-based policy would be
// stronger but is disproportionate for a class project (see docs/decision-log.md).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self'",
  `connect-src 'self' https://*.supabase.co wss://*.supabase.co${isDev ? " ws://localhost:* http://localhost:*" : ""}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // Force HTTPS for two years, subdomains included (ignored by browsers on
  // http://localhost, enforced on the Vercel-served production domain).
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
];

const nextConfig: NextConfig = {
  // Note: `cacheComponents` and `partialPrefetching` are new Next.js 16 defaults
  // from create-next-app. Disabled for MVP #1 to keep Supabase cookie/auth
  // handling simple later. Flip back to `true` if you want to adopt them.
  cacheComponents: false,
  partialPrefetching: false,

  // T-6 AC1: secure headers + a content security policy on every response.
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
