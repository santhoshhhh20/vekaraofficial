/* eslint-disable @typescript-eslint/no-require-imports */
"use strict";

const net = require("node:net");
const tls = require("node:tls");

const KEY_PREFIX = "vekara:nc:";
const TAGS_HASH_KEY = `${KEY_PREFIX}tags`;
const memoryFallback = new Map();
const localTagRevalidatedAt = new Map();

function encodeResp(args) {
  let out = `*${args.length}\r\n`;
  for (const arg of args) {
    const str = String(arg);
    const byteLen = Buffer.byteLength(str, "utf8");
    out += `$${byteLen}\r\n${str}\r\n`;
  }
  return out;
}

function parseRespValue(buffer, offset = 0) {
  if (offset >= buffer.length) return null;
  const prefix = String.fromCharCode(buffer[offset]);
  const crlf = buffer.indexOf("\r\n", offset);
  if (crlf === -1) return null;

  const line = buffer.slice(offset + 1, crlf).toString("utf8");
  let next = crlf + 2;

  if (prefix === "+" || prefix === "-") {
    if (prefix === "-") throw new Error(line);
    return { value: line, next };
  }
  if (prefix === ":") {
    return { value: Number(line), next };
  }
  if (prefix === "$") {
    const len = Number(line);
    if (len === -1) return { value: null, next };
    if (buffer.length < next + len + 2) return null;
    const val = buffer.slice(next, next + len).toString("utf8");
    return { value: val, next: next + len + 2 };
  }
  if (prefix === "*") {
    const count = Number(line);
    if (count === -1) return { value: null, next };
    const items = [];
    for (let i = 0; i < count; i += 1) {
      const child = parseRespValue(buffer, next);
      if (!child) return null;
      items.push(child.value);
      next = child.next;
    }
    return { value: items, next };
  }
  throw new Error(`Unsupported RESP type: ${prefix}`);
}

function sendRedisCommand(redisUrl, args, timeoutMs = 1500) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(redisUrl);
    const useTls = parsed.protocol === "rediss:";
    const host = parsed.hostname || "127.0.0.1";
    const port = Number(parsed.port || (useTls ? 6380 : 6379));
    const password = parsed.password ? decodeURIComponent(parsed.password) : "";
    const username = parsed.username ? decodeURIComponent(parsed.username) : "";
    const dbIndex = parsed.pathname && parsed.pathname.length > 1 ? Number(parsed.pathname.slice(1)) : 0;

    const commands = [];
    if (password) {
      commands.push(username ? ["AUTH", username, password] : ["AUTH", password]);
    }
    if (Number.isInteger(dbIndex) && dbIndex > 0) {
      commands.push(["SELECT", String(dbIndex)]);
    }
    commands.push(args);

    const payload = commands.map(encodeResp).join("");
    let settled = false;
    let recv = Buffer.alloc(0);

    const finish = (err, val) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (err) reject(err);
      else resolve(val);
    };

    const connectOpts = { host, port, rejectUnauthorized: true };
    const socket = useTls ? tls.connect(connectOpts) : net.createConnection({ host, port });

    socket.setTimeout(timeoutMs);
    socket.once("timeout", () => finish(new Error("Redis cache timeout")));
    socket.once("error", (err) => finish(err));

    socket.once(useTls ? "secureConnect" : "connect", () => {
      socket.write(payload);
    });

    socket.on("data", (chunk) => {
      recv = Buffer.concat([recv, chunk]);
      try {
        let pos = 0;
        const responses = [];
        for (let i = 0; i < commands.length; i += 1) {
          const parsedResp = parseRespValue(recv, pos);
          if (!parsedResp) return;
          responses.push(parsedResp.value);
          pos = parsedResp.next;
        }
        finish(null, responses[responses.length - 1]);
      } catch (err) {
        finish(err);
      }
    });
  });
}

class RedisCacheHandler {
  constructor() {
    this.redisUrl = process.env.REDIS_URL || "";
  }

  async get(key) {
    try {
      let entry = null;
      if (this.redisUrl) {
        const raw = await sendRedisCommand(this.redisUrl, ["GET", `${KEY_PREFIX}${key}`]);
        if (typeof raw === "string") {
          entry = JSON.parse(raw);
        }
      } else {
        entry = memoryFallback.get(key) ?? null;
      }

      if (!entry) return null;

      // Validate whether any tag associated with this entry was invalidated after lastModified.
      const tags = Array.isArray(entry.tags) ? entry.tags : [];
      if (tags.length > 0 && typeof entry.lastModified === "number") {
        if (this.redisUrl) {
          const tagTimes = await sendRedisCommand(this.redisUrl, ["HMGET", TAGS_HASH_KEY, ...tags]);
          if (Array.isArray(tagTimes)) {
            for (const rawTs of tagTimes) {
              const ts = rawTs ? Number(rawTs) : 0;
              if (ts > entry.lastModified) return null;
            }
          }
        } else {
          for (const tag of tags) {
            if ((localTagRevalidatedAt.get(tag) ?? 0) > entry.lastModified) {
              return null;
            }
          }
        }
      }

      return entry;
    } catch {
      const fallback = memoryFallback.get(key) ?? null;
      if (!fallback) return null;
      const tags = Array.isArray(fallback.tags) ? fallback.tags : [];
      for (const tag of tags) {
        if ((localTagRevalidatedAt.get(tag) ?? 0) > (fallback.lastModified ?? 0)) {
          return null;
        }
      }
      return fallback;
    }
  }

  async set(key, data, ctx) {
    if (!data) {
      memoryFallback.delete(key);
      if (this.redisUrl) {
        await sendRedisCommand(this.redisUrl, ["DEL", `${KEY_PREFIX}${key}`]).catch(() => {});
      }
      return;
    }

    const tags = Array.isArray(ctx?.tags) ? ctx.tags : [];
    const payload = {
      value: data,
      lastModified: Date.now(),
      tags,
    };

    memoryFallback.set(key, payload);
    if (this.redisUrl) {
      const ttlSeconds =
        typeof data?.revalidate === "number" && data.revalidate > 0
          ? Math.min(86400, Math.max(60, Math.round(data.revalidate)))
          : 3600;
      await sendRedisCommand(this.redisUrl, [
        "SET",
        `${KEY_PREFIX}${key}`,
        JSON.stringify(payload),
        "EX",
        String(ttlSeconds),
      ]).catch(() => {});
    }
  }

  async revalidateTag(tags) {
    const tagList = Array.isArray(tags) ? tags : [tags];
    const now = Date.now();
    const args = ["HSET", TAGS_HASH_KEY];
    for (const tag of tagList) {
      if (!tag) continue;
      localTagRevalidatedAt.set(tag, now);
      args.push(String(tag), String(now));
    }
    if (this.redisUrl && args.length > 2) {
      await sendRedisCommand(this.redisUrl, args).catch(() => {});
    }
  }

  resetRequestCache() {
    // No per-request memory buffer retained across requests.
  }
}

module.exports = RedisCacheHandler;
