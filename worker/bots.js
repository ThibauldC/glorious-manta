// Who is knocking? Pure functions: match a user agent to a known bot, then check the
// address against the ranges its operator publishes. Order matters: first match wins.
export const BOTS = [
  { name: "GPTBot", ranges: "https://openai.com/gptbot.json" },
  { name: "OAI-SearchBot", ranges: "https://openai.com/searchbot.json" },
  { name: "ChatGPT-User", ranges: "https://openai.com/chatgpt-user.json" },
  { name: "ClaudeBot", ranges: "https://claude.com/crawling/bots.json" },
  { name: "Claude-SearchBot", ranges: "https://claude.com/crawling/bots.json" },
  { name: "Claude-User", ranges: "https://claude.com/crawling/bots.json" },
  { name: "PerplexityBot", ranges: "https://www.perplexity.ai/perplexitybot.json" },
  { name: "Perplexity-User", ranges: "https://www.perplexity.ai/perplexity-user.json" },
  { name: "Googlebot", ranges: "https://developers.google.com/static/crawling/ipranges/common-crawlers.json" },
  { name: "bingbot", ranges: "https://www.bing.com/toolbox/bingbot.json" },
  { name: "Applebot", ranges: "https://search.developer.apple.com/applebot.json" },
  { name: "CCBot", ranges: "https://index.commoncrawl.org/ccbot.json" },
  { name: "DuckAssistBot", ranges: "https://duckduckgo.com/duckassistbot.json" },
  { name: "MistralAI-User", ranges: "https://mistral.ai/mistralai-user-ips.json" },
  { name: "GoogleOther" },
  { name: "Amazonbot" },
  { name: "Bytespider" },
  { name: "meta-externalagent" },
  { name: "meta-externalfetcher" },
];

export const FEEDS = [...new Set(BOTS.map((bot) => bot.ranges).filter(Boolean))];

export function identify(userAgent) {
  const ua = String(userAgent || "").toLowerCase();
  return BOTS.find((bot) => ua.includes(bot.name.toLowerCase())) || null;
}

// An address as { bits, value }, or null when it is not an IP address.
export function parseIp(ip) {
  const text = String(ip || "").toLowerCase();
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(text)) {
    const parts = text.split(".").map(Number);
    if (parts.some((n) => n > 255)) return null;
    return { bits: 32, value: parts.reduce((acc, n) => (acc << 8n) | BigInt(n), 0n) };
  }
  if (!text.includes(":") || !/^[0-9a-f:]+$/.test(text)) return null;
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const [head, tail] = halves.map((half) => (half ? half.split(":") : []));
  const missing = 8 - head.length - (tail?.length || 0);
  if (tail ? missing < 1 : missing !== 0) return null;
  const groups = [...head, ...Array(missing).fill("0"), ...(tail || [])];
  if (groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
  return { bits: 128, value: groups.reduce((acc, g) => (acc << 16n) | BigInt(`0x${g}`), 0n) };
}

export function inRange(ip, cidr) {
  const [base, length] = String(cidr).split("/");
  const address = typeof ip === "object" ? ip : parseIp(ip);
  const network = parseIp(base);
  if (!address || !network || address.bits !== network.bits) return false;
  const prefix = length === undefined ? network.bits : Number(length);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > network.bits) return false;
  const shift = BigInt(network.bits - prefix);
  return address.value >> shift === network.value >> shift;
}

// The published feeds all share Google's shape: { prefixes: [{ ipv4Prefix | ipv6Prefix }] }.
export function parseFeed(feed) {
  return (feed?.prefixes || []).map((p) => p.ipv4Prefix || p.ipv6Prefix).filter(Boolean);
}

// "verified", "spoofed", or "unverified" when there is nothing to check against.
export function verify(ip, cidrs) {
  const address = parseIp(ip);
  if (!address || !cidrs?.length) return "unverified";
  return cidrs.some((cidr) => inRange(address, cidr)) ? "verified" : "spoofed";
}
