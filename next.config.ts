import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./lib/i18n/request.ts");

/** `npm run dev` also prints a network address. Without this, buttons do nothing there. */
const ownAddresses = Object.values(networkInterfaces()).flatMap((list) =>
  (list ?? []).map((entry) => entry.address),
);

const nextConfig: NextConfig = {
  allowedDevOrigins: ownAddresses,
  reactStrictMode: true,
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default withNextIntl(nextConfig);
