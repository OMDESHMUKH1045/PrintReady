// Protects the server's Sarvam credits. pack.mjs places this file before
// server.mjs in the bundle.
const WINDOW = { uses: 60_000, wrong: 600_000 };
const PER_MINUTE = 10;
const WRONG_CODES = 10;
export const MIN_CODE_LENGTH = 12;

export const freshUsage = () => ({ day: 0, used: 0, seen: new Map() });
// Days follow Indian Standard Time.
const today = (now) => Math.floor((now + 19_800_000) / 86_400_000);

// Decides whether one request may continue, and counts it. `daily` is the cap
// for requests that spend the server's credits, or null for a visitor's own key.
export function admit(usage, { client, wrong, daily }, now = Date.now()) {
  if (usage.day !== today(now)) {
    usage.day = today(now);
    usage.used = 0;
  }
  for (const [id, entry] of usage.seen)
    if (entry.until <= now) usage.seen.delete(id);
  const entry = (kind) =>
    usage.seen.get(kind + client) || { count: 0, until: now + WINDOW[kind] };
  const add = (kind) => {
    const e = entry(kind);
    e.count++;
    usage.seen.set(kind + client, e);
  };
  // Checked first, so a correct guess is refused too once guessing is blocked.
  if (entry("wrong").count >= WRONG_CODES) return "guessing";
  if (wrong) {
    add("wrong");
    return "wrong";
  }
  if (entry("uses").count >= PER_MINUTE) return "minute";
  if (daily !== null && usage.used >= daily) return "day";
  add("uses");
  if (daily !== null) usage.used++;
  return "ok";
}

// Compares digests so that timing does not reveal how much of a code matched.
export async function sameCode(a, b) {
  const digest = async (s) =>
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    );
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]), 0) === 0;
}

// Cloudflare Durable Object: one shared counter for every server instance.
export class UsageLimiter {
  constructor(ctx) {
    this.ctx = ctx;
    this.usage = freshUsage();
    ctx.blockConcurrencyWhile(async () => {
      Object.assign(this.usage, await ctx.storage.get("daily"));
    });
  }
  async fetch(req) {
    const result = admit(this.usage, await req.json());
    const { day, used } = this.usage;
    if (result === "ok") await this.ctx.storage.put("daily", { day, used });
    return Response.json(result);
  }
}

// A single Node.js process can keep its counters in memory.
const localUsage = freshUsage();
export async function checkUse(env, rule) {
  if (!env.LIMITER) return admit(localUsage, rule);
  const limiter = env.LIMITER.get(env.LIMITER.idFromName("usage"));
  const r = await limiter.fetch("https://limiter/", {
    method: "POST",
    body: JSON.stringify(rule),
  });
  if (!r.ok) throw Error("Limiter unavailable");
  return r.json();
}
