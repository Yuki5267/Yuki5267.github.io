#!/usr/bin/env node
// Static checks over the built site. Run after building:  node tools/verify.mjs
// - every internal link / asset / #anchor resolves
// - every <img> has alt, width and height; exactly one <h1> per page
// - nothing from the exclusion list (see README) appears anywhere in deployable files
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, resolve, extname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SKIP = new Set([".git", "private", "node_modules", "tools", "src", "content"]);
const files = [];
(function walk(d) {
  for (const n of readdirSync(d)) {
    if (SKIP.has(n)) continue;
    const p = join(d, n);
    statSync(p).isDirectory() ? walk(p) : files.push(p);
  }
})(root);

const problems = [];
const bad = (f, m) => problems.push(`${f.replace(root + "/", "")}: ${m}`);
const html = files.filter((f) => f.endsWith(".html"));

const resolveLocal = (from, ref) => {
  const clean = ref.split("#")[0].split("?")[0];
  let target = clean === "" ? from : resolve(dirname(from), clean);
  if (clean.startsWith("/")) target = join(root, clean);
  if (existsSync(target) && statSync(target).isDirectory()) target = join(target, "index.html");
  return existsSync(target) ? target : null;
};

for (const f of html) {
  const src = readFileSync(f, "utf8");
  const ids = new Set([...src.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  const h1s = (src.match(/<h1[\s>]/g) || []).length;
  if (h1s !== 1) bad(f, `expected exactly one <h1>, found ${h1s}`);
  for (const m of src.matchAll(/<img\b[^>]*>/g)) {
    const t = m[0];
    if (!/\salt="/.test(t)) bad(f, `img without alt: ${t.slice(0, 80)}`);
    if (!/\swidth="\d+"/.test(t) || !/\sheight="\d+"/.test(t)) bad(f, `img without width/height: ${t.slice(0, 80)}`);
  }
  for (const m of src.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const ref = m[1];
    if (/^(https?:|mailto:|tel:|data:)/.test(ref)) {
      if (/^http:/.test(ref)) bad(f, `insecure link ${ref}`);
      continue;
    }
    const target = resolveLocal(f, ref);
    if (!target) { bad(f, `broken reference ${ref}`); continue; }
    const hash = ref.split("#")[1];
    if (hash && target.endsWith(".html")) {
      const tids = target === f ? ids : new Set([...readFileSync(target, "utf8").matchAll(/\sid="([^"]+)"/g)].map((x) => x[1]));
      if (!tids.has(hash)) bad(f, `missing anchor #${hash} in ${ref}`);
    }
  }
  for (const m of src.matchAll(/target="_blank"[^>]*/g)) if (!/noopener/.test(m[0])) bad(f, "target=_blank without rel=noopener");
  for (const m of src.matchAll(/srcset="([^"]+)"/g)) for (const part of m[1].split(",")) {
    const u = part.trim().split(/\s+/)[0];
    if (u && !resolveLocal(f, u)) bad(f, `broken srcset ${u}`);
  }
}

// exclusion / wrong-name scan across every deployable text file
const banned = [
  [/e-?commerce|cross-border|dropship|supplier|inventory|\bsourcing\b|product catalogu/i, "excluded business topic"],
  [/\bnovel(s|ist)?\b|romance (book|novel)|\bauthor\b/i, "excluded writing/author claim"],
  [/Harrison|\bNJ\b|New Jersey|Manhattan/i, "exact or unsupported location"],
  [/游琪|Yifan|Chenqian/i, "wrong personal name"],
  [/UA-\d+|googletagmanager|google-analytics|gtag\(/i, "tracking"],
  [/immigra|\bvisa\b|\bOPT\b|H-?1B|green card/i, "immigration"],
  [/open to (marketing )?opportunit|job[- ]?search|seeking (a )?(role|job|position)/i, "job-seeking framing"],
  [/currently (working|employed)|\bat NYU\b.*(employ|staff)/i, "implied current employment"],
  [/role="progressbar"|class="[^"]*progress|>\s*\d{2}\s?%\s*</i, "skill bars / percentages"],
  [/fonts\.googleapis|cdnjs|unpkg|jsdelivr|unicons|font-?awesome|bootstrap/i, "third-party asset"],
  [/lorem ipsum|TODO|FIXME|placeholder/i, "placeholder text"]
];
const textExt = new Set([".html", ".css", ".js", ".svg", ".txt", ".xml"]);
for (const f of files) {
  if (!textExt.has(extname(f))) continue;
  if (/[/\\]assets[/\\]fonts[/\\]OFL/.test(f)) continue;
  const s = readFileSync(f, "utf8");
  for (const [re, why] of banned) { const m = s.match(re); if (m) bad(f, `${why}: “${m[0]}”`); }
}

if (problems.length) { console.error(problems.join("\n")); console.error(`\n${problems.length} problem(s).`); process.exit(1); }
console.log(`OK: ${html.length} pages checked, ${files.length} deployable files scanned, no problems.`);
