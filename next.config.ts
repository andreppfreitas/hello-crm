import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  // O modelo do contrato é lido do disco em runtime: precisa ir junto no deploy
  outputFileTracingIncludes: {
    "/api/leads/*/contract": ["./templates/**/*"],
  },
};

export default nextConfig;
