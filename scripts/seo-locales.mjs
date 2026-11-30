"use strict";

// Normalizes the <head> of every published page: self-canonical, seven
// hreflang alternates plus x-default, and a noindex on the search pages.
//
// Run once to apply, then with --check in CI to catch drift. The script edits
// only <link rel="canonical">, <link rel="alternate" hreflang="...">, the robots
// meta, and the <html lang> attribute on search pages. Every script block,
// DocSearch container, and Artie rule survives untouched.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const ROOT = path.resolve(__dirname, "..");
const BASE = "https://pvega62.github.io";

// The one code scheme the site publishes.
const LOCALES = [
  ["en", "en-US"],
  ["es", "es"],
  ["fr", "fr-FR"],
  ["ar", "ar"],
  ["zh", "zh-Hans"],
  ["ja", "ja"],
  ["hi", "hi"],
];

const CONTENT_PAGES = [
  "index",
  "aboutme",
  "articles",
  "technical-writing-hardware",
  "uxwriting",
];
const SEARCH_PAGE = "search";

function urlFor(locale, key) {
  const prefix = locale === "en" ? "" : `/${locale}`;
  if (key === "index") {
    return locale === "en" ? `${BASE}/` : `${BASE}/${locale}/`;
  }
  return `${BASE}${prefix}/${key}`;
}

function pages() {
  const found = [];
  for (const locale of LOCALES.map(([code]) => code)) {
    const dir = locale === "en" ? ROOT : path.join(ROOT, locale);
    if (!fs.existsSync(dir)) continue;
    for (const key of [...CONTENT_PAGES, SEARCH_PAGE]) {
      const file = path.join(dir, `${key}.html`);
      if (fs.existsSync(file)) found.push({ locale, key, file });
    }
  }
  return found;
}

function canonicalBlock(locale, key, indent, nl) {
  const canonical = urlFor(locale, key);
  const lines = [`<link rel="canonical" href="${canonical}">`];
  for (const [code, hreflang] of LOCALES) {
    lines.push(
      `<link rel="alternate" hreflang="${hreflang}" href="${urlFor(code, key)}">`
    );
  }
  lines.push(
    `<link rel="alternate" hreflang="x-default" href="${urlFor("en", key)}">`
  );
  return lines.map((line) => indent + line).join(nl);
}

// Removes the tags this script owns so a rerun rebuilds the same block.
// Line-based on purpose: a character class like [^>]* crosses newlines and
// swallows neighbouring tags.
function stripOwned(head) {
  return head
    .split(/\r?\n/)
    .filter((line) => {
      const trimmed = line.trim();
      if (/^<link\b/i.test(trimmed) && /rel="canonical"/i.test(trimmed)) return false;
      if (/^<link\b/i.test(trimmed) && /hreflang=/i.test(trimmed)) return false;
      if (/^<meta\b/i.test(trimmed) && /name="robots"/i.test(trimmed)) return false;
      return true;
    })
    .join(head.includes("\r\n") ? "\r\n" : "\n");
}

// The <html lang> the content pages already use, so a repaired search page
// matches its siblings. This is not the hreflang scheme above.
const PAGE_LANG = {
  en: "en",
  es: "es",
  fr: "fr",
  ar: "ar",
  zh: "zh-Hans",
  ja: "ja",
  hi: "hi",
};

function fixHtmlLang(text, locale, key) {
  if (key !== SEARCH_PAGE) return text;
  const want = PAGE_LANG[locale];
  return text.replace(/<html\b([^>]*)>/i, (match, attrs) => {
    if (/\blang\s*=/i.test(attrs)) {
      return `<html${attrs.replace(/\blang\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i, `lang="${want}"`)}>`;
    }
    return `<html lang="${want}"${attrs}>`;
  });
}

// index.html quotes "</head>" inside a Vale comment, so the head boundaries must
// be found with comments blanked out first. Blanking keeps character offsets.
function maskComments(text) {
  return text.replace(/<!--[\s\S]*?-->/g, (comment) => " ".repeat(comment.length));
}

function transform(source, locale, key) {
  let text = fixHtmlLang(source, locale, key);

  const masked = maskComments(text);
  const headStart = masked.search(/<head\b[^>]*>/i);
  const headEnd = masked.search(/<\/head>/i);
  if (headStart === -1 || headEnd === -1 || headEnd < headStart) {
    throw new Error("no <head> found");
  }

  const head = text.slice(headStart, headEnd);
  const maskedHead = masked.slice(headStart, headEnd);
  const titleMatch = maskedHead.match(/^([ \t]*)<title>.*?<\/title>[ \t]*$/im);
  if (!titleMatch) {
    throw new Error("no <title> found in <head>");
  }

  const indent = titleMatch[1] || "  ";
  const nl = head.includes("\r\n") ? "\r\n" : "\n";
  const cleaned = stripOwned(head);
  const extras = [canonicalBlock(locale, key, indent, nl)];
  if (key === SEARCH_PAGE) {
    extras.push(`${indent}<meta name="robots" content="noindex, follow">`);
  }

  // Re-find the title inside the cleaned head; the strip can shift it.
  const titleInCleaned = maskComments(cleaned).match(
    /^([ \t]*)<title>.*?<\/title>[ \t]*$/im
  );
  const at = titleInCleaned.index + titleInCleaned[0].length;
  const newHead =
    cleaned.slice(0, at) + nl + extras.join(nl) + cleaned.slice(at);

  return text.slice(0, headStart) + newHead + text.slice(headEnd);
}

const check = process.argv.includes("--check");
const all = pages();
let changed = 0;
const failures = [];

for (const { locale, key, file } of all) {
  const source = fs.readFileSync(file, "utf8");
  let next;
  try {
    next = transform(source, locale, key);
  } catch (err) {
    failures.push(`${path.relative(ROOT, file)}: ${err.message}`);
    continue;
  }
  if (next === source) continue;
  changed += 1;
  if (check) {
    console.log(`would change: ${path.relative(ROOT, file).replace(/\\/g, "/")}`);
  } else {
    fs.writeFileSync(file, next, "utf8");
  }
}

const rel = (p) => p.replace(/\\/g, "/");
console.log(
  `${check ? "check" : "apply"}: ${all.length} pages, ${changed} ${
    check ? "pending" : "updated"
  }`
);
for (const fault of failures) console.error(`FAIL ${fault}`);

if (failures.length > 0) process.exit(1);
if (check && changed > 0) process.exit(1);
