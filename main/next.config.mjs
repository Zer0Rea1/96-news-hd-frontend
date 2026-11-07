import path from "node:path";
export default { poweredByHeader: false, async rewrites() { return [{ source: "/api/:path*", destination: `${process.env.API_URL || (process.env.NODE_ENV === "development" ? "http://127.0.0.1:3001" : "https://api.96newshd.com")}/api/:path*` }]; }, htmlLimitedBots: /.*/,  turbopack: { root: path.resolve(import.meta.dirname, "..") } };
