import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/bingo", destination: "/fall-fest", permanent: true },
      { source: "/bingo/host", destination: "/fall-fest", permanent: true },
    ];
  },
};

export default nextConfig;
