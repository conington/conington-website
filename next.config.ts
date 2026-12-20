import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    // Shaun's portfolio: plain static files in public/portfolio.
    return [{ source: "/portfolio", destination: "/portfolio/index.html" }];
  },
  async headers() {
    // The Gaming Calendar's service worker must never be cached, or phones
    // would keep running an old copy after a deploy.
    return [
      {
        source: "/gaming-calendar-sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/bingo", destination: "/fall-fest", permanent: true },
      { source: "/bingo/host", destination: "/fall-fest", permanent: true },
    ];
  },
};

export default nextConfig;
