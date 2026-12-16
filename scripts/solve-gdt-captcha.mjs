#!/usr/bin/env node
/**
 * Bản mẫu giải captcha cổng CQT. Agent port các hàm export sang ngôn ngữ của app.
 *
 * Không dùng thư viện OCR hay parser SVG. Chỉ thư viện chuẩn Node.js 18:
 * fetch, node:fs, node:path, node:url, crypto.randomUUID.
 * Bảng chữ: gdt-captcha-glyphs.json (cùng thư mục).
 *
 *   node scripts/solve-gdt-captcha.mjs
 *   node scripts/solve-gdt-captcha.mjs --retries 4
 *   node scripts/solve-gdt-captcha.mjs --svg ./captcha.svg --key <ckey>
 *
 * stdout: JSON. stderr: lỗi. exit 0 = giải được; 1 = thất bại.
 * Import được solveSvgCaptcha; CLI chỉ chạy khi gọi file trực tiếp.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const GDT_BASE_URL = "https://hoadondientu.gdt.gov.vn";
const DEFAULT_RETRIES = 4;

const glyphs = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), "gdt-captcha-glyphs.json"), "utf8"),
);

const glyphsBySignature = (() => {
  const map = new Map();
  for (const glyph of glyphs) {
    const bucket = map.get(glyph.sig);
    if (bucket) bucket.push(glyph);
    else map.set(glyph.sig, [glyph]);
  }
  return map;
})();

function parseArgs(argv) {
  const out = { retries: DEFAULT_RETRIES, svgPath: null, key: null, saveSvg: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--retries") out.retries = Math.max(1, Number(argv[++i]) || DEFAULT_RETRIES);
    else if (arg === "--svg") out.svgPath = argv[++i];
    else if (arg === "--key") out.key = argv[++i];
    else if (arg === "--save-svg") out.saveSvg = argv[++i];
    else if (arg === "--help" || arg === "-h") out.help = true;
    else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return out;
}

function extractCaptchaCharPaths(svg) {
  const out = [];
  for (const match of svg.matchAll(/<path\b([^>]*?)\/?>/g)) {
    const attrs = match[1] ?? "";
    if (/\bstroke\s*=/.test(attrs)) continue;
    const d = /\bd\s*=\s*"([^"]+)"/.exec(attrs)?.[1];
    if (d) out.push(d);
  }
  return out;
}

function pathSignature(d) {
  return d.replace(/[^A-Za-z]/g, "");
}

function pathBounds(d) {
  const nums = d.match(/-?\d+(?:\.\d+)?/g);
  if (!nums || nums.length < 2) return null;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = Number(nums[i]);
    const y = Number(nums[i + 1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, w: maxX - minX, h: maxY - minY };
}

function matchGlyph(d) {
  const bucket = glyphsBySignature.get(pathSignature(d));
  if (!bucket?.length) return null;
  if (bucket.length === 1) return bucket[0].char;

  const bounds = pathBounds(d);
  if (!bounds) return null;

  let best = bucket[0];
  let bestDistance = Infinity;
  for (const glyph of bucket) {
    const distance = Math.abs(glyph.w - bounds.w) + Math.abs(glyph.h - bounds.h);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = glyph;
    }
  }
  return best.char;
}

export function solveSvgCaptcha(svg) {
  if (!svg?.includes("<path")) return null;

  const decoded = [];
  for (const d of extractCaptchaCharPaths(svg)) {
    const bounds = pathBounds(d);
    const char = matchGlyph(d);
    if (!bounds || !char) return null;
    decoded.push({ x: bounds.minX, char });
  }
  if (!decoded.length) return null;
  decoded.sort((a, b) => a.x - b.x);
  return decoded.map((item) => item.char).join("");
}

function collectSetCookie(res) {
  const headers = res.headers;
  const list =
    typeof headers.getSetCookie === "function"
      ? headers.getSetCookie()
      : (() => {
          const single = headers.get("set-cookie");
          return single ? [single] : [];
        })();

  return list
    .map((row) => row.split(";")[0]?.trim())
    .filter(Boolean)
    .join("; ");
}

async function fetchGdtCaptcha() {
  const res = await fetch(`${GDT_BASE_URL}/api/captcha`, {
    method: "GET",
    headers: {
      accept: "application/json, text/plain, */*",
      "end-point": "/",
      "request-id": crypto.randomUUID(),
      Origin: GDT_BASE_URL,
      Referer: `${GDT_BASE_URL}/`,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`GET /api/captcha failed: HTTP ${res.status}`);
  }

  const json = await res.json();
  if (!json?.key || !json?.content) {
    throw new Error("Captcha response missing key/content");
  }

  return {
    key: json.key,
    content: json.content,
    cookie: collectSetCookie(res),
  };
}

function printHelp() {
  process.stdout.write(`Usage:
  node scripts/solve-gdt-captcha.mjs [--retries 4] [--save-svg captcha.svg]
  node scripts/solve-gdt-captcha.mjs --svg captcha.svg --key <ckey>

stdout JSON:
  { "ok": true, "ckey": "...", "cvalue": "...", "cookie": "..." }
`);
}

async function solveOnce(args) {
  if (args.svgPath) {
    const svg = readFileSync(args.svgPath, "utf8");
    const cvalue = solveSvgCaptcha(svg);
    if (!cvalue) throw new Error("Could not solve SVG captcha");
    return {
      ok: true,
      ckey: args.key || null,
      cvalue,
      cookie: "",
    };
  }

  const captcha = await fetchGdtCaptcha();
  if (args.saveSvg) {
    const { writeFileSync } = await import("node:fs");
    writeFileSync(args.saveSvg, captcha.content);
  }
  const cvalue = solveSvgCaptcha(captcha.content);
  if (!cvalue) {
    const err = new Error("Could not solve SVG captcha");
    err.ckey = captcha.key;
    throw err;
  }
  return {
    ok: true,
    ckey: captcha.key,
    cvalue,
    cookie: captcha.cookie,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  let lastError = null;
  const attempts = args.svgPath ? 1 : args.retries;
  for (let i = 0; i < attempts; i += 1) {
    try {
      const result = await solveOnce(args);
      process.stdout.write(`${JSON.stringify(result)}\n`);
      return;
    } catch (err) {
      lastError = err;
    }
  }

  const message = lastError instanceof Error ? lastError.message : String(lastError);
  process.stderr.write(`${message}\n`);
  process.stdout.write(`${JSON.stringify({ ok: false, error: message })}\n`);
  process.exitCode = 1;
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isCli) {
  await main();
}
