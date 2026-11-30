import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Keeps sitemap.xml honest:
//  - drops the seven search pages (they carry noindex in their heads)
//  - drops the acme_manuals mock PDFs, which are not public samples
//  - fixes the pnr filename casing, which 404s on case-sensitive Pages
//  - adds the ADA conversion text version

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const FILE = path.join(ROOT, "sitemap.xml");

const PREFIX = "https://pvega62.github.io";
const GROWTH_PAGE = `${PREFIX}/samples/technical-writing/hardware/ada-conversion-guide`;
const ANCHOR = `${PREFIX}/samples/technical-writing/hardware/ada-conversion-ADRD18H34.pdf`;

function isSearch(loc) {
  return /^https:\/\/pvega62\.github\.io(\/(es|fr|ar|zh|ja|hi))?\/search$/.test(loc);
}

function isAcme(loc) {
  return loc.includes("/hardware/acme_manuals/");
}

function fixCase(loc) {
  return loc.replace(
    "/samples/technical-writing/hardware/pnr-Instructions.pdf",
    "/samples/technical-writing/hardware/pnr-instructions.pdf"
  );
}

export function parse(xml) {
  const locs = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  return locs;
}

export function render(locs) {
  const body = locs
    .map((loc) => `  <url>\n    <loc>${loc}</loc>\n  </url>`)
    .join("\n");
  return `<?xml version="1.0" ?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function fix(xml) {
  const before = parse(xml);
  const seen = new Set();
  const kept = [];

  for (const loc of before) {
    if (isSearch(loc) || isAcme(loc)) continue;
    const fixed = fixCase(loc);
    if (seen.has(fixed)) continue;
    seen.add(fixed);
    kept.push(fixed);
  }

  if (!seen.has(GROWTH_PAGE)) {
    const at = kept.indexOf(ANCHOR);
    const position = at === -1 ? kept.length : at + 1;
    kept.splice(position, 0, GROWTH_PAGE);
  }

  return { xml: render(kept), before: before.length, after: kept.length };
}

const check = process.argv.includes("--check");
const source = fs.readFileSync(FILE, "utf8");
const { xml, before, after } = fix(source);

if (xml === source) {
  console.log(`[sitemap] ${check ? "check" : "apply"}: ${after} URLs, no change`);
  process.exit(0);
}
if (check) {
  console.log(`[sitemap] would change: ${before} -> ${after} URLs`);
  process.exit(1);
}
fs.writeFileSync(FILE, xml, "utf8");
console.log(`[sitemap] apply: ${before} -> ${after} URLs`);
