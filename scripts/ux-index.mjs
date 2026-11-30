import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

// One slug per card, in page order. The IDs are structural, so every locale
// gets the same anchors while the link text stays translated.
const CARD_SLUGS = [
  "banking-onboarding",
  "error-unknown-cause",
  "flight-cancellation",
  "fire-alert",
  "expired-card",
  "fake-name",
  "contact-lens-subscription",
  "truck-driver-delay",
  "car-buying-location",
  "app-crash-recovery",
  "grocery-subscription-promo",
  "incorrect-email",
  "sports-fan-promo",
  "concert-promotion",
  "rivalry-score",
];

const SECTION_SLUGS = [
  ["ux-content-patterns", /<h2 class="fw-bold mb-3" style="color: #ffffff;">/],
  ["classroom-hall-passes", /<h2 class="display-6 fw-bold mb-2" style="color: #1f3850;">/],
];

// English-only blurbs, one per card, then the two supporting sections.
const BLURBS = [
  "Onboarding and bill-pay copy at 45/100/25 characters.",
  "Error copy for an unrecoverable crash.",
  "Alert copy for a disrupted itinerary.",
  "High-stakes alert copy with a clear next step.",
  "Recovery path for a declined payment method.",
  "Validation copy that asks for a real name.",
  "Subscription title and meta copy within limits.",
  "Delay alert for a logistics driver.",
  "Permission prompt for location access.",
  "Recovery copy after an app crash.",
  "Promotional copy for recurring delivery.",
  "Correction copy for a mistyped address.",
  "Promotional copy for a fan app.",
  "Promotional copy for a ticketed event.",
  "Score update copy for a rivalry game.",
  "Reusable error, alert, and subscription copy.",
  "Spidey and Hulk print designs.",
];

// Heading labels are the only new strings; the item text comes from each page.
const INDEX_LABEL = {
  en: "Project index",
  es: "Índice de proyectos",
  fr: "Index des projets",
  ar: "فهرس المشاريع",
  zh: "项目索引",
  ja: "プロジェクト一覧",
  hi: "परियोजना सूची",
};

const FILES = [
  ["en", "uxwriting.html"],
  ...["es", "fr", "ar", "zh", "ja", "hi"].map((l) => [l, `${l}/uxwriting.html`]),
];

const CARD_H2 = /<h2 class="h5 card-title"(?: id="[^"]*")?>/g;

function addCardIds(html) {
  let index = 0;
  return html.replace(CARD_H2, (tag) => {
    const slug = CARD_SLUGS[index++];
    if (tag.includes(" id=")) return tag;
    return `<h2 class="h5 card-title" id="${slug}">`;
  });
}

// The Content Patterns section already carries its own id, so the heading must
// not copy it. Strip any id this script added to those headings first.
function normalizeSectionIds(html) {
  let out = html;
  for (const [slug] of SECTION_SLUGS) {
    out = out.replace(
      new RegExp(`(<h2[^>]*?) id="${slug}"([^>]*>)`, "g"),
      "$1$2"
    );
  }
  return out;
}

function addSectionIds(html) {
  let out = html;
  for (const [slug, pattern] of SECTION_SLUGS) {
    // Skip when an enclosing element already provides the anchor.
    if (out.includes(`id="${slug}"`)) continue;
    out = out.replace(pattern, (tag) => `${tag.slice(0, -1)} id="${slug}">`);
  }
  return out;
}

function cardTexts(html) {
  return [...html.matchAll(/<h2 class="h5 card-title"[^>]*>([\s\S]*?)<\/h2>/g)].map(
    (m) => m[1].trim()
  );
}

function sectionText(html, slug) {
  const re = new RegExp(`<h2[^>]*id="${slug}"[^>]*>([\\s\\S]*?)</h2>`);
  const m = html.match(re);
  return m ? m[1].trim() : null;
}

function stripIndex(html) {
  return html.replace(
    /\r?\n?<section id="project-index"[\s\S]*?<\/section>/,
    ""
  );
}

function buildIndex(html, locale, eol = "\n") {
  const items = [];
  const texts = cardTexts(html);
  if (texts.length !== CARD_SLUGS.length) {
    throw new Error(`expected ${CARD_SLUGS.length} cards, found ${texts.length}`);
  }

  CARD_SLUGS.forEach((slug, i) => {
    const blurb = locale === "en" ? `: ${BLURBS[i]}` : "";
    items.push(`    <li><a href="#${slug}">${texts[i]}</a>${blurb}</li>`);
  });

  SECTION_SLUGS.forEach(([slug], i) => {
    const text = sectionText(html, slug) ?? slug;
    const blurb = locale === "en" ? `: ${BLURBS[CARD_SLUGS.length + i]}` : "";
    items.push(`    <li><a href="#${slug}">${text}</a>${blurb}</li>`);
  });

  return [
    `<section id="project-index" class="text-start mt-4 mx-auto w-75">`,
    `  <h2 class="h5 text-uppercase fw-bold">${INDEX_LABEL[locale]}</h2>`,
    `  <ul class="mb-0">`,
    ...items,
    `  </ul>`,
    `</section>`,
  ].join(eol);
}

function transform(source, locale) {
  const eol = source.includes("\r\n") ? "\r\n" : "\n";
  let html = stripIndex(source);
  html = addCardIds(html);
  html = normalizeSectionIds(html);
  html = addSectionIds(html);
  const close = html.indexOf("</h1>");
  if (close === -1) throw new Error("no </h1> found");
  let at = close + "</h1>".length;
  // The copy control sits between the h1 and the index; keep it first.
  const control = html.slice(at).match(/^\s*<div class="page-llm-actions">[\s\S]*?<\/div>/);
  if (control) at += control[0].length;
  // The hero intro stays beside the title. The index follows it, so the page
  // opens on the title and summary instead of a wall of links.
  const intro = html
    .slice(at)
    .match(/^\s*<div class="row justify-content-center">\s*<div class="col-lg-8 text-center intro-text text-white">[\s\S]*?<\/div>\s*<\/div>/);
  if (intro) at += intro[0].length;
  const index = buildIndex(html, locale, eol);
  return html.slice(0, at) + eol + index + html.slice(at);
}

const check = process.argv.includes("--check");
let changed = 0;
for (const [locale, rel] of FILES) {
  const file = path.join(ROOT, rel);
  const source = fs.readFileSync(file, "utf8");
  const next = transform(source, locale);
  if (next === source) continue;
  changed += 1;
  if (check) console.log(`would change: ${rel}`);
  else {
    fs.writeFileSync(file, next, "utf8");
    console.log(`updated: ${rel}`);
  }
}
console.log(`${check ? "check" : "apply"}: ${FILES.length} pages, ${changed} ${check ? "pending" : "updated"}`);
if (check && changed > 0) process.exit(1);
