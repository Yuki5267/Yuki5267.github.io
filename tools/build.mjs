#!/usr/bin/env node
// Static site builder — zero dependencies. Run:  node tools/build.mjs [--private] [--out <dir>]
//   Reads content/site.json, src/styles.css, src/main.js and writes the deployable site.
//   --private  also renders gallery items marked "approved": false (portraits of other people).
//              Use it ONLY for local review; never commit that output.
//   --out DIR  write somewhere other than the repo root (used for private previews).
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, cpSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const PRIVATE = args.includes("--private");
const outIdx = args.indexOf("--out");
const OUT = outIdx > -1 ? resolve(args[outIdx + 1]) : root;
const data = JSON.parse(readFileSync(join(root, "content/site.json"), "utf8"));
const S = data.site;

const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const write = (rel, body) => { const p = join(OUT, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, body); };

// ---------- shared pieces ----------
const gallery = data.interests.photography.gallery.filter((g) => g.approved || PRIVATE);
const hasGallery = gallery.length > 0;

function head({ title, description, path, depth, ogImage = true, extra = "" }) {
  const up = "../".repeat(depth);
  const url = S.url + "/" + path;
  const img = S.url + "/" + S.ogImage;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta name="theme-color" content="#F5F3ED">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Qi You">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
${ogImage ? `<meta property="og:image" content="${esc(img)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="YUKI in large letters beside a portrait of Qi You">
<meta name="twitter:card" content="summary_large_image">` : ""}
<link rel="icon" href="${up}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${up}favicon.ico" sizes="48x48">
<link rel="preload" href="${up}assets/fonts/archivo-black-latin.woff" as="font" type="font/woff" crossorigin>
<link rel="preload" href="${up}assets/fonts/dm-sans-latin.woff" as="font" type="font/woff" crossorigin>
<link rel="stylesheet" href="${up}assets/site.css">
<script>try{if(!matchMedia("(prefers-reduced-motion: reduce)").matches&&!sessionStorage.getItem("yuki-settled")){document.documentElement.className+=" settle";sessionStorage.setItem("yuki-settled","1")}}catch(e){}</script>
${extra}
</head>`;
}

function header(depth, active) {
  const up = "../".repeat(depth) || "./";
  const h = depth ? up : "";
  const nav = [["About", "#about"], ["Work", "#work"], ["Interests", "#interests"], ["Contact", "#contact"]];
  return `<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap">
    <a class="brand" href="${depth ? up : "#top"}" aria-label="Qi You, home">Qi You</a>
    <nav class="nav" aria-label="Main">
      ${nav.map(([l, a]) => `<a href="${h}${a}">${l}</a>`).join("\n      ")}
    </nav>
    <a class="resume-link" href="${depth ? up : ""}print/">Résumé</a>
  </div>
</header>`;
}

function footer(depth) {
  return `<footer class="footer">
  <div class="wrap">
    <span>© ${new Date().getFullYear()} Qi You</span>
    <span>Set in Archivo Black and DM Sans (SIL OFL). No cookies, no trackers.</span>
  </div>
</footer>
<script src="${"../".repeat(depth)}assets/site.js" defer></script>`;
}

const photoTag = (p, { sizes, eager }) => `<picture>
        <source type="image/webp" srcset="${p.srcset.map((s) => `${s.src} ${s.w}w`).join(", ")}" sizes="${sizes}">
        <img src="${p.src}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" style="object-position:${p.objectPosition}">
      </picture>`;

// ---------- home ----------
function renderHome() {
  const h = data.hero;
  const letters = ["Y", "U", "K", "I"].map((c, i) => `<span class="l${i === 2 ? " off" : ""}" style="--i:${i}">${c}</span>`).join("");
  const p = h.photo;

  const exp = data.experience.map((e) => `
      <article class="row">
        <p class="when"><time>${esc(e.start)}</time> – <time>${esc(e.end)}</time></p>
        <div class="who">
          <h4>${esc(e.role)}</h4>
          <p class="org">${esc(e.org)}<small>${esc(e.place)}</small></p>
        </div>
        <div class="what">
          <p>${esc(e.summary)}</p>
          <details class="more"><summary>Details</summary>
            <ul>${e.details.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
          </details>
        </div>
      </article>`).join("");

  const edu = data.education.map((e) => `
      <article class="row edu">
        <p class="when"><time>${esc(e.start)}</time> – <time>${esc(e.end)}</time></p>
        <div class="who"><h4>${esc(e.degree)}</h4></div>
        <div class="what"><p class="org">${esc(e.school)}<small>${esc(e.place)}</small></p></div>
      </article>`).join("");

  const work = data.work.map((w, i) => `
      <article class="case">
        <p class="no">${String(i + 1).padStart(2, "0")}</p>
        <div class="ttl">
          <h4><a href="${w.slug}/">${esc(w.title)}</a></h4>
          <span class="tag">${esc(w.kicker)}</span>
        </div>
        <div class="sum">
          <p>${esc(w.summary)}</p>
          <ul class="proof" aria-label="Evidence">${w.proof.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
          <span class="go" aria-hidden="true">Read the case <span class="arr">→</span></span>
        </div>
      </article>`).join("");

  const skills = data.skills.map((g) => `
        <section><h4>${esc(g.label)}</h4><ul>${g.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></section>`).join("");

  const ph = data.interests.photography;
  const pv = hasGallery ? { thumb: gallery[0].thumb, w: gallery[0].w, h: gallery[0].h, alt: gallery[0].alt, href: "photography/", cap: 'One frame from the portrait work. <a href="photography/">See the gallery</a>' }
    : ph.preview ? { thumb: ph.preview.thumb, w: ph.preview.w, h: ph.preview.h, alt: ph.preview.alt, cap: esc(ph.preview.caption) } : null;
  const pvImg = pv ? `<img src="${pv.thumb}" alt="${esc(pv.alt)}" width="640" height="${Math.round(640 * pv.h / pv.w)}" loading="lazy" decoding="async">` : "";
  const preview = pv ? `
          <figure class="preview">${pv.href ? `<a href="${pv.href}">${pvImg}</a>` : pvImg}<figcaption>${pv.cap}</figcaption></figure>` : "";
  const gm = data.interests.games;
  const games = gm.items.map((g) => `
              <li><h4>${g.url ? `<a href="${esc(g.url)}" target="_blank" rel="noopener noreferrer">${esc(g.title)}<span class="sr-only"> (opens in a new tab)</span></a>` : esc(g.title)}</h4>
                <p>${esc(g.desc)}</p><p class="why">${esc(g.why)}</p>${g.note ? `<p class="note">${esc(g.note)}</p>` : ""}</li>`).join("");

  const c = data.contact;
  const elsewhere = c.elsewhere.map((e) => `
          <li><span class="k">${esc(e.label)}</span>
            ${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${esc(e.value)}<span class="sr-only"> (opens in a new tab)</span></a>` : `<span${/[^\x00-\x7f]/.test(e.value) ? ' lang="zh-Hans"' : ""} id="xhs">${esc(e.value)}</span>`}
            ${e.copy ? `<button class="copy-btn" type="button" data-copy="${esc(e.value)}" data-label="${esc(e.label)} handle">Copy</button>` : "<span></span>"}</li>`).join("");

  const ld = {
    "@context": "https://schema.org", "@type": "Person", name: S.name, alternateName: [S.nickname, S.chineseName], url: S.url,
    alumniOf: { "@type": "CollegeOrUniversity", name: "New York University" },
    sameAs: [c.elsewhere.find((e) => e.url).url]
  };

  return `${head({ title: S.title, description: S.description, path: "", depth: 0, extra: `<script type="application/ld+json">${JSON.stringify(ld)}</script>` })}
<body class="home">
${header(0)}
<main id="main">

<section class="hero" id="top" aria-labelledby="hero-name">
  <div class="wrap">
    <p class="hero-kicker"><span><span class="mark">${esc(S.name)}</span> · <span lang="zh-Hans">${esc(S.chineseName)}</span></span><span class="kk-mid">${esc(h.kicker)}</span><span>${esc(S.location)}</span></p>
    <h1 class="wordmark" id="hero-name" aria-label="${esc(S.nickname)} (${esc(S.name)})">${letters}</h1>
    <div class="hero-body grid">
      <div class="hero-copy">
        <p class="hello">${esc(h.hello)} <span>${esc(h.helloAlt)}</span></p>
        <p class="hero-intro">${h.intro}</p>
        <p class="hero-meta">${esc(h.meta)}</p>
        <div class="cta-row">
          <a class="btn primary" href="${h.ctaPrimary.href}">${esc(h.ctaPrimary.label)} <span class="arr" aria-hidden="true">↓</span></a>
          <a class="btn" href="${h.ctaSecondary.href}">${esc(h.ctaSecondary.label)}</a>
        </div>
      </div>
      <div class="hero-side">
        <details class="sidenote">
          <summary><span class="ast" aria-hidden="true">*</span><span class="lbl">${esc(h.sideNoteLabel)}</span></summary>
          <p>${esc(h.sideNote)}</p>
        </details>
        <p class="margin-note" aria-hidden="true"><span>${esc(h.marginNote)}</span>
          <svg viewBox="0 0 64 48" fill="none" stroke="#D24B3B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 40 C 14 44, 36 40, 46 16"/><path d="M36 20 L 47 13 L 52 26"/></svg></p>
      </div>
      <figure class="hero-photo">
        <span class="block" aria-hidden="true"></span>
        <div class="frame">${photoTag(p, { sizes: "(max-width: 760px) 80vw, 30vw", eager: true })}</div>
      </figure>
    </div>
  </div>
</section>

<section class="section about" id="about" aria-labelledby="about-h">
  <div class="wrap grid">
    <div class="sec-head"><p class="eyebrow"><span class="ast" aria-hidden="true">*</span>The short version</p><h2 class="big" id="about-h">About</h2></div>
    <div class="about-text">
      ${data.about.paragraphs.map((t) => `<p>${esc(t)}</p>`).join("\n      ")}
      <dl class="facts">${data.about.facts.map((f) => `<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join("")}</dl>
    </div>
  </div>
</section>

<section class="section" id="work" aria-labelledby="work-h">
  <div class="wrap">
    <div class="sec-head"><p class="eyebrow"><span class="ast" aria-hidden="true">*</span>The main story</p><h2 class="big" id="work-h">Work</h2></div>
    <div class="stack"><h3 class="sub">Experience <span>Most recent first</span></h3>${exp}
    </div>
    <div class="stack"><h3 class="sub">Education</h3>${edu}
    </div>
    <div class="stack" id="selected"><h3 class="sub">Selected work <span>Four cases, written up in plain text</span></h3>${work}
    </div>
    <div class="stack"><h3 class="sub">Skills &amp; languages</h3>
      <div class="skills" style="margin-top:28px">${skills}
      </div>
    </div>
  </div>
</section>

<section class="section interests" id="interests" aria-labelledby="int-h">
  <div class="wrap">
    <div class="sec-head"><p class="eyebrow"><span class="ast" aria-hidden="true">*</span>${esc(data.interests.kicker)}</p><h2 class="big" id="int-h">${esc(data.interests.title)}</h2></div>
    <div class="grid int-grid">
      <div class="int-card">
        <p class="label">${esc(ph.label)}</p>
        <h3>${esc(ph.title)}</h3>${preview}
        <p>${esc(ph.copy)}</p>
        <a class="text-link" href="${esc(ph.instagram.url)}" target="_blank" rel="noopener noreferrer">${esc(ph.instagram.handle)} on Instagram <span aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span></a>
      </div>
      <div class="int-card">
        <p class="label">${esc(gm.label)}</p>
        <h3>${esc(gm.title)}</h3>
        <p>${esc(gm.copy)}</p>
        <a class="text-link" href="${esc(gm.url)}" target="_blank" rel="noopener noreferrer">Visit Unnecessary Club <span aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span></a>
        <details class="more games-list-wrap" style="margin-top:1.4rem"><summary>${esc(gm.listLabel)}</summary>
          <ul class="games-list">${games}
          </ul>
        </details>
      </div>
    </div>
  </div>
</section>

<section class="contact on-cobalt" id="contact" aria-labelledby="contact-h">
  <div class="wrap">
    <p class="eyebrow"><span class="ast" aria-hidden="true">*</span>Contact</p>
    <h2 id="contact-h">${esc(c.title)}</h2>
    <div class="grid">
      <p class="contact-copy">${esc(c.copy)}</p>
      <div class="contact-links">
        <a class="mail" href="mailto:${esc(S.email)}">${esc(S.email)}</a>
        <p class="copy-line"><button class="copy-btn" type="button" data-copy="${esc(S.email)}" data-label="Email address">Copy email address</button></p>
        <ul>
          <li><span class="k">Résumé</span><a href="print/">One-page résumé</a><span></span></li>${elsewhere}
        </ul>
        <p class="copy-status" id="copy-status" role="status" aria-live="polite"></p>
      </div>
    </div>
  </div>
</section>
</main>
${footer(0)}
</body>
</html>
`;
}

// ---------- case pages ----------
function renderCase(w, idx) {
  const prev = data.work[(idx + data.work.length - 1) % data.work.length];
  const next = data.work[(idx + 1) % data.work.length];
  const item = (title, body) => `
    <div class="item"><h2>${title}</h2><div class="content">${body}</div></div>`;
  return `${head({ title: `${w.title} · Qi You`, description: w.summary, path: `${w.slug}/`, depth: 1 })}
<body class="case-body-page">
${header(1)}
<main id="main" class="case-page">
  <div class="wrap">
    <a class="back" href="../#selected"><span aria-hidden="true">←&nbsp;</span> Selected work</a>
    <p class="eyebrow"><span class="ast" aria-hidden="true" style="color:var(--tomato)">*</span>${esc(w.kicker)}</p>
    <h1>${esc(w.title)}</h1>
    <p class="lede">${esc(w.summary)}</p>
    <div class="case-body grid">${
      item("Context", `<p>${esc(w.context)}</p>`) +
      item("My role", `<p>${esc(w.role)}</p>`) +
      item("What I did", `<ul>${w.actions.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>`) +
      item("Outcome & evidence", `<div class="proof-box"><ul class="proof">${w.proof.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div><p style="margin-top:1rem">${esc(w.outcome)}</p>`) +
      item("Skills", `<p>${w.skills.map(esc).join(" · ")}</p>`)
    }
    </div>
    <nav class="pager" aria-label="More cases">
      <a class="btn" href="../${prev.slug}/"><span aria-hidden="true">←</span> ${esc(prev.title)}</a>
      <a class="btn" href="../${next.slug}/">${esc(next.title)} <span aria-hidden="true">→</span></a>
    </nav>
  </div>
</main>
${footer(1)}
</body>
</html>
`;
}

// ---------- résumé ----------
function renderResume() {
  const entries = data.experience.map((e) => `
    <div class="entry"><header><span>${esc(e.role)}, ${esc(e.org)}</span><span>${esc(e.start)} – ${esc(e.end)}</span></header>
      <div class="sub-l"><span>${esc(e.place)}</span></div>
      <ul>${e.resumeDetails.map((d) => `<li>${esc(d)}</li>`).join("")}</ul></div>`).join("");
  const edu = data.education.map((e) => `
    <div class="entry"><header><span>${esc(e.degree)}, ${esc(e.school)}</span><span>${esc(e.start)} – ${esc(e.end)}</span></header>
      <div class="sub-l"><span>${esc(e.place)}</span></div>
      <ul><li>Relevant coursework: ${esc(e.coursework)}</li></ul></div>`).join("");
  const work = data.work.map((w) => `<li><b>${esc(w.title)}.</b> ${esc(w.summary)} ${esc(w.proof.join("; "))}.</li>`).join("");
  const skills = data.skills.map((g) => `<p class="skills-line"><b>${esc(g.label)}:</b> ${esc(g.items.join(", "))}</p>`).join("");
  return `${head({ title: `Résumé · ${S.name}`, description: `One-page résumé for ${S.name} (${S.nickname}).`, path: "print/", depth: 1, ogImage: false })}
<body class="resume-body">
${header(1)}
<main id="main" class="resume-page">
  <div class="toolbar no-print"><button class="btn primary" type="button" id="print-btn" hidden>Print or save as PDF</button><a class="btn" href="../">Back to the site</a></div>
  <h1>${esc(S.name)}</h1>
  <p class="contact-line">${esc(S.location)} · <a href="mailto:${esc(S.email)}">${esc(S.email)}</a> · ${esc(S.url.replace("https://", ""))}</p>
  <h2>Summary</h2><p>${esc(data.resumeSummary)}</p>
  <h2>Professional experience</h2>${entries}
  <h2>Education</h2>${edu}
  <h2>Skills &amp; languages</h2>${skills}
  <h2>Selected projects</h2><ul class="entry">${work}</ul>
</main>
${footer(1)}
</body>
</html>
`;
}

// ---------- photography gallery (renders only when there are approved items, or with --private) ----------
function renderGallery() {
  const items = gallery.map((g, i) => `
      <li><button class="thumb" type="button" data-full="../${g.full}" data-w="${g.w}" data-h="${g.h}" data-alt="${esc(g.alt)}"><img src="../${g.thumb}" alt="${esc(g.alt)}" width="640" height="${Math.round(640 * g.h / g.w)}" loading="${i < 3 ? "eager" : "lazy"}" decoding="async"></button></li>`).join("");
  return `${head({ title: `Photography · ${S.name}`, description: "Selected portrait photography by Akiii Studio.", path: "photography/", depth: 1, ogImage: false, extra: PRIVATE ? '<meta name="robots" content="noindex">' : "" })}
<style>.gal{columns:3 260px;column-gap:var(--gap);margin-top:32px}.gal li{break-inside:avoid;margin-bottom:var(--gap)}.thumb{display:block;width:100%;padding:0;border:0;background:var(--mist);cursor:zoom-in;outline-offset:4px}.thumb img{width:100%;height:auto;transition:opacity .2s}.thumb:hover img{opacity:.88}</style>
<body>
${header(1)}
<main id="main" class="case-page"><div class="wrap">
  <a class="back" href="../#interests"><span aria-hidden="true">←&nbsp;</span> Outside of work</a>
  <p class="eyebrow">Akiii Studio</p>
  <h1>Photography</h1>
  <p class="lede">A few favorite frames from my years as a freelance portrait photographer. More on <a href="${esc(data.interests.photography.instagram.url)}" target="_blank" rel="noopener noreferrer">Instagram</a>.</p>
  <ul class="gal">${items}</ul>
</div></main>
<dialog class="lightbox" id="lightbox" aria-label="Photo viewer">
  <div class="lb-inner">
    <button class="lb-btn lb-close" type="button" id="lb-close">Close</button>
    <img id="lb-img" alt="" src="">
    <div class="lb-bar"><button class="lb-btn" type="button" id="lb-prev" aria-label="Previous photo">←</button><span id="lb-cap"></span><button class="lb-btn" type="button" id="lb-next" aria-label="Next photo">→</button></div>
  </div>
</dialog>
${footer(1)}
</body>
</html>
`;
}

function render404() {
  return `${head({ title: `Page not found · ${S.name}`, description: "This page doesn’t exist.", path: "404.html", depth: 0, ogImage: false })}
<body>
${header(0).replace('href="#top"', 'href="/"').replace(/href="#/g, 'href="/#')}
<main id="main" class="case-page"><div class="wrap">
  <p class="eyebrow"><span class="ast" aria-hidden="true" style="color:var(--tomato)">*</span>404</p>
  <h1>Off script.</h1>
  <p class="lede">That page doesn’t exist, but the main story is a click away.</p>
  <a class="btn primary" href="/">Back to the homepage</a>
</div></main>
</body>
</html>
`;
}

// ---------- write ----------
mkdirSync(join(OUT, "assets"), { recursive: true });
copyFileSync(join(root, "src/styles.css"), join(OUT, "assets/site.css"));
copyFileSync(join(root, "src/main.js"), join(OUT, "assets/site.js"));
if (OUT !== root) {
  cpSync(join(root, "assets/fonts"), join(OUT, "assets/fonts"), { recursive: true });
  cpSync(join(root, "assets/img"), join(OUT, "assets/img"), { recursive: true });
  for (const f of ["favicon.svg", "favicon.ico"]) if (existsSync(join(root, f))) copyFileSync(join(root, f), join(OUT, f));
  if (existsSync(join(root, "private"))) cpSync(join(root, "private"), join(OUT, "private"), { recursive: true });
}
write("index.html", renderHome());
write("print/index.html", renderResume());
data.work.forEach((w, i) => write(`${w.slug}/index.html`, renderCase(w, i)));
write("404.html", render404());
if (hasGallery) write("photography/index.html", renderGallery());
console.log(`Built ${OUT}${PRIVATE ? " (PRIVATE preview: includes unapproved gallery items)" : ""} — ${data.work.length} cases, gallery items: ${gallery.length}`);
