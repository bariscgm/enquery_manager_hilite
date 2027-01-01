/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["@whiskeysockets/baileys", "pino"],
};

export default nextConfig;
