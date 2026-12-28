import "dotenv/config";

function sanitizeHost(rawHost = "") {
  return rawHost
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^wss?:\/\//i, "")
    .replace(/\/+$/, "")
    .split("/")[0];
}

function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === "") return fallback;
  return ["true", "1", "yes", "on"].includes(String(value).trim().toLowerCase());
}

function parseNumber(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export const config = {
  discordToken: (process.env.DISCORD_TOKEN || "").trim(),
  clientId: (process.env.CLIENT_ID || "").trim(),
  guildId: (process.env.GUILD_ID || "").trim(),

  lavalink: {
    id: process.env.LAVALINK_NODE_ID || "railway-main",
    host: sanitizeHost(process.env.LAVALINK_HOST || "lavalink.railway.internal"),
    port: parseNumber(process.env.LAVALINK_PORT, 2333),
    authorization: (process.env.LAVALINK_PASSWORD || "youshallnotpass").trim(),
    secure: parseBoolean(process.env.LAVALINK_SECURE, false),
  },

  defaultSearchPlatform: (process.env.DEFAULT_SEARCH_PLATFORM || "ytmsearch").trim(),
  defaultVolume: Math.min(100, Math.max(1, parseNumber(process.env.DEFAULT_VOLUME, 80))),
  idleDisconnectMs: Math.max(30_000, parseNumber(process.env.IDLE_DISCONNECT_MS, 180_000)),
  port: parseNumber(process.env.PORT, 3000),
};

export function validateConfig() {
  const missing = [];
  if (!config.discordToken) missing.push("DISCORD_TOKEN");
  if (!config.clientId) missing.push("CLIENT_ID");
  if (!config.lavalink.host) missing.push("LAVALINK_HOST");
  if (!config.lavalink.authorization) missing.push("LAVALINK_PASSWORD");

  if (missing.length > 0) {
    throw new Error(
      `Faltan variables de entorno obligatorias: ${missing.join(", ")}. Configúralas en Railway -> Variables o en tu archivo .env.`
    );
  }
}
