import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    return [{ source: "/:lang(de|en)/demo", destination: "/:lang/signs", permanent: true }];
  },
};

export default nextConfig;
