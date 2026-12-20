import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    // Shaun's portfolio: plain static files in public/portfolio.
    return [{ source: "/portfolio", destination: "/portfolio/index.html" }];
  },
  async redirects() {
    return [
      { source: "/bingo", destination: "/fall-fest", permanent: true },
      { source: "/bingo/host", destination: "/fall-fest", permanent: true },
    ];
  },
};

export default nextConfig;
