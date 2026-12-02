import os from "node:os";
import path from "node:path";

const lanHosts = Object.values(os.networkInterfaces())
  .flat()
  .filter((info) => info && info.family === "IPv4" && !info.internal)
  .map((info) => info.address);

export default {
  allowedDevOrigins: ["127.0.0.1", "localhost", ...lanHosts],
  poweredByHeader: false,
  async redirects() {
    return [
      { source: "/:path*", has: [{ type: "host", value: "96newshd.com" }], destination: "https://www.96newshd.com/:path*", permanent: true },
      { source: "/:path*", has: [{ type: "header", key: "x-forwarded-host", value: "96newshd.com" }], destination: "https://www.96newshd.com/:path*", permanent: true },
    ];
  },
  async rewrites() { return [{ source: "/api/:path*", destination: `${process.env.API_URL || (process.env.NODE_ENV === "development" ? "http://127.0.0.1:3001" : "https://api.96newshd.com")}/api/:path*` }]; },
  htmlLimitedBots: /.*/,
  turbopack: { root: path.resolve(import.meta.dirname, "..") },
};
