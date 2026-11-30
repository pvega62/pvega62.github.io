"use strict";

// Writes llms.txt for the English site and its six locales.
//
// The hardware list comes from the published cards, so the file cannot claim a
// sample the page does not link. URLs come from sitemap.xml. The mock PDFs under
// acme_manuals/ and the Word sources never enter the index.
//
// Run with --check to detect drift without writing.

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const SITE = "https://pvega62.github.io";
const HARDWARE_PAGE = path.join(ROOT, "technical-writing-hardware.html");
const GUIDE = "samples/technical-writing/hardware/ada-conversion-guide.html";

// One line per card, keyed by the PDF the card opens.
const BLURBS = {
  "vaccine-refrigerator-user-manual.pdf":
    "Featured. Temperature monitoring and alarm logic for clinical storage.",
  "warming-and-cooling-drawer.pdf": "Temperature control and Sabbath mode.",
  "breast-milk-freezer-user-manual.pdf": "CDC-aligned storage and hazard warnings.",
  "handle-installation-instructions-FFBF279SSX-H72.pdf": "Handle installation for FFBF279SSX-H72.",
  "SEH1536SSADA-User-Manual.pdf": "Installation and compliance for ADA-compliant range hoods.",
  "innogear-aromatherapy-diffuser-manual.pdf": "Rewrite of an ambiguous translation.",
  "remote-switch-installation-guide.pdf": "Remote switch installation for ADA wall-mounted range hoods.",
  "ada-conversion-ADRD18H34.pdf":
    "Removes the base to lower the refrigerator to 32 in for ADA-compliant counters.",
  "pnr-instructions.pdf": "Commercial kitchen equipment.",
  "bat-pole-project.pdf": "Bonus installation guide.",
};

const LOCALES = [
  ["en", "English", ""],
  ["es", "Español", "es"],
  ["fr", "Français", "fr"],
  ["ar", "العربية", "ar"],
  ["zh", "普通话", "zh"],
  ["ja", "日本語", "ja"],
  ["hi", "हिन्दी", "hi"],
];

const PAGES = [
  ["index", "/", ""],
  ["aboutme", "/aboutme", "aboutme"],
  ["technical-writing-hardware", "/technical-writing-hardware", "technical-writing-hardware"],
  ["uxwriting", "/uxwriting", "uxwriting"],
  ["articles", "/articles", "articles"],
];

const LOCALE_COPY = {
  es: {
    pages: "Páginas",
    samples: "Muestras",
    note: "Los PDF de muestra están en inglés.",
    languages: "Idiomas",
  },
  fr: {
    pages: "Pages",
    samples: "Exemples",
    note: "Les PDF d’exemple sont en anglais.",
    languages: "Langues",
  },
  ar: {
    pages: "الصفحات",
    samples: "النماذج",
    note: "ملفات PDF النموذجية متوفرة بالإنجليزية.",
    languages: "اللغات",
  },
  zh: {
    pages: "页面",
    samples: "示例",
    note: "示例 PDF 文件为英文。",
    languages: "语言",
  },
  ja: {
    pages: "ページ",
    samples: "サンプル",
    note: "サンプルの PDF は英語で提供されています。",
    languages: "言語",
  },
  hi: {
    pages: "पृष्ठ",
    samples: "नमूने",
    note: "नमूना PDF अंग्रेज़ी में हैं।",
    languages: "भाषाएँ",
  },
};

function titleFor(locale, key) {
  const file = path.join(ROOT, locale, `${key}.html`);
  const html = fs.readFileSync(file, "utf8");
  const match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
  return match[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

function hardwareCards() {
  const html = fs.readFileSync(HARDWARE_PAGE, "utf8");
  const cards = [
    ...html.matchAll(/data-pdf="([^"]+)"\s+aria-label="Open ([^"]+)"/g),
  ].map(([, pdf, label]) => ({ pdf, label }));
  if (cards.length !== 10) {
    throw new Error(`expected 10 hardware cards, found ${cards.length}`);
  }
  for (const card of cards) {
    const name = path.basename(card.pdf);
    if (!BLURBS[name]) throw new Error(`no description for ${name}`);
    if (!fs.existsSync(path.join(ROOT, card.pdf))) {
      throw new Error(`card points at a missing file: ${card.pdf}`);
    }
  }
  return cards;
}

function spanishEditions() {
  const dir = path.join(ROOT, "samples/technical-writing/hardware/es");
  return fs.readdirSync(dir).filter((name) => name.endsWith(".pdf")).length;
}

// Count from the sitemap, not the folder: pop-philosophy.pdf is a blog asset and
// the folder holds it alongside the ten published article samples.
function articleCount() {
  const xml = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
  return [...xml.matchAll(/<loc>[^<]*\/samples\/articles-and-essays\/[^<]*<\/loc>/g)].length;
}

function languageLinks(indent = "") {
  return LOCALES.map(([, label, prefix]) => {
    const url = prefix ? `${SITE}/${prefix}/` : `${SITE}/`;
    return `${indent}- [${label}](${url})`;
  }).join("\n");
}

function rootFile() {
  const cards = hardwareCards();
  const hardware = cards.map((card) => {
    const name = path.basename(card.pdf);
    return `- [${card.label}](${SITE}/${card.pdf}): ${BLURBS[name]}`;
  });

  return [
    "# Pedro Vega — Technical Writer",
    "",
    "> Hardware manuals built from CAD drawings and schematics, plus developer documentation for APIs, SDKs, CLIs, and MCP servers. Published in seven languages.",
    "",
    "## Start here",
    `- [Portfolio home](${SITE}/)`,
    `- [Software documentation](${SITE}/software/docs/intro)`,
    `- [Hardware samples](${SITE}/technical-writing-hardware)`,
    `- [UX writing samples](${SITE}/uxwriting)`,
    `- [Articles](${SITE}/articles)`,
    `- [About](${SITE}/aboutme)`,
    `- [Resume](${SITE}/Pedro%20Vega%20Resume.pdf)`,
    "",
    "## Hardware documentation",
    ...hardware,
    `- [ADA conversion as a web page](${SITE}/${GUIDE}): Text version of the ADA card.`,
    `- [Spanish editions](${SITE}/technical-writing-hardware): ${spanishEditions()} hardware manuals translated into Spanish.`,
    "",
    "## UX writing",
    `- [Project index](${SITE}/uxwriting#project-index): 15 case studies with copy, rationale, and outcome.`,
    `- [Banking app onboarding](${SITE}/uxwriting#banking-onboarding): 45/100/25-character limits.`,
    `- [Error states](${SITE}/uxwriting#error-unknown-cause): Unknown cause, crash recovery, expired card, rejected email, fake name.`,
    `- [Content patterns](${SITE}/uxwriting#ux-content-patterns): Reusable error, alert, and subscription copy.`,
    `- [Classroom hall passes](${SITE}/uxwriting#classroom-hall-passes): Spidey and Hulk print designs.`,
    "",
    "## Articles",
    `- [${articleCount()} published pieces](${SITE}/articles) on technology, aid policy, and health.`,
    "",
    "## Languages",
    languageLinks(),
  ].join("\n");
}

function localeFile(locale) {
  const copy = LOCALE_COPY[locale];
  const pages = PAGES.map(([key, suffix]) => {
    const title = titleFor(locale, key);
    return `- [${title}](${SITE}/${locale}${suffix})`;
  });
  return [
    "# Pedro Vega — Technical Writer",
    "",
    `## ${copy.pages}`,
    ...pages,
    "",
    `## ${copy.samples}`,
    `- ${copy.note}`,
    `- [${copy.samples}](${SITE}/${locale}/technical-writing-hardware)`,
    "",
    `## ${copy.languages}`,
    languageLinks(),
  ].join("\n");
}

const check = process.argv.includes("--check");
const targets = [["llms.txt", rootFile()]];
for (const [locale] of LOCALES.slice(1)) {
  targets.push([`${locale}/llms.txt`, localeFile(locale)]);
}

let changed = 0;
for (const [rel, content] of targets) {
  const file = path.join(ROOT, rel);
  const current = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
  const next = `${content}\n`;
  if (current === next) continue;
  changed += 1;
  if (check) console.log(`would change: ${rel}`);
  else {
    fs.writeFileSync(file, next, "utf8");
    console.log(`updated: ${rel}`);
  }
}
console.log(`[build-llms] ${check ? "check" : "apply"}: ${targets.length} files, ${changed} ${check ? "pending" : "updated"}`);
if (check && changed > 0) process.exit(1);
