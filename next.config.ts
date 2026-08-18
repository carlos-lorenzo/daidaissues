import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next.js blocks cross-origin requests to dev-only assets by default
  // (only localhost/127.0.0.1 are trusted out of the box). Without this,
  // opening the dev server from another device on the LAN never actually
  // hydrates — no client JS runs at all, so forms silently fall back to
  // native HTML submission (GET, values in the query string) instead of
  // the app's real POST handlers. Update this if your machine's LAN IP
  // changes (DHCP). Only affects `next dev`; irrelevant on Vercel.
  allowedDevOrigins: ["192.168.1.59"],

  // `unpdf` (PDF text extraction, used by app/api/projects/[id]/documents)
  // dynamically resolves files inside pdfjs-dist at runtime. Left to the
  // default bundler it can get mangled/miss files when packaged into a
  // Vercel serverless function, so it's opted out of bundling and left as a
  // plain Node `require` instead (same treatment Next gives other
  // PDF/native-ish packages like @react-pdf/renderer by default).
  serverExternalPackages: ["unpdf"],
};

export default nextConfig;
