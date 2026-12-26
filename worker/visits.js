// Turns a request into a row for the log. Pure, apart from the hash.
import { stageOf } from "./rooms.js";

export const RETENTION_DAYS = 30;

// Addresses this site has never had, that vulnerability scanners ask for.
const SCANNER = /^\/(?:.*\/)?(?:\.(?:env|git|aws|ssh|svn|vscode)(?:[./-].*)?|wp-(?:admin|login|content|includes|json)(?:[./].*)?|phpmyadmin(?:\/.*)?|[^/]+\.(?:php\d?|aspx?|jsp|cgi|sql|bak))$/i;

// Which trap a path belongs to, or null when the visit is not logged.
export function trapOf(pathname) {
  if (pathname === "/robots.txt") return { trap: "robots", stage: null };
  const stage = stageOf(pathname);
  if (stage === "ledger") return { trap: "map", stage };
  if (stage) return { trap: "backroom", stage };
  return SCANNER.test(pathname) ? { trap: "scanner", stage: null } : null;
}

// A keyed hash that changes every calendar month, so visits can be grouped without keeping
// the address. Without a secret nothing is stored: a plain hash of an IP is easy to reverse.
export async function visitorHash(secret, ip, now) {
  if (!secret || !ip) return null;
  const bytes = (text) => new TextEncoder().encode(text);
  const key = await crypto.subtle.importKey("raw", bytes(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, bytes(`${now.toISOString().slice(0, 7)}|${ip}`));
  return [...new Uint8Array(signature).slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function cutoff(now) {
  return new Date(now.getTime() - RETENTION_DAYS * 86_400_000).toISOString();
}
