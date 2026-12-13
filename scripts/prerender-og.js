import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import slugify from "slugify";

const SITE_URL = (process.env.SITE_URL || "https://1502properties.com").replace(
  /\/$/,
  "",
);

const API_BASE = `${SITE_URL}/api`;
const DEFAULT_IMAGE = `${SITE_URL}/openg.png`;
const DIST = path.resolve("dist");

const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

const clean = (html) =>
  String(html ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

function absoluteImage(src) {
  if (
    typeof src !== "string" ||
    !src ||
    /\.(mp4|webm|ogg)(\?.*)?$/i.test(src)
  ) {
    return DEFAULT_IMAGE;
  }

  try {
    return new URL(src, `${SITE_URL}/`).href;
  } catch {
    return DEFAULT_IMAGE;
  }
}

async function fetchRows(endpoint) {
  const response = await fetch(`${API_BASE}/${endpoint}`, {
    headers: {
      Accept: "application/json",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(
      `prerender-og: could not fetch ${endpoint} (${response.status}).`,
    );
  }

  const rows = await response.json();

  if (!Array.isArray(rows)) {
    throw new Error(`prerender-og: invalid response from /api/${endpoint}.`);
  }

  return rows;
}

function buildHead(template, m) {
  // Remove the generic tags from index.html so crawlers don't see duplicates.
  let html = template
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<link\s+rel="canonical"[^>]*>/gi, "")
    .replace(/<meta\s+name="description"[\s\S]*?\/>/gi, "")
    .replace(/<meta\s+property="og:(?!site_name|locale)[\s\S]*?\/>/gi, "")
    .replace(
      /<meta\s+name="twitter:(?:title|description|image|site|card)"[\s\S]*?\/>/gi,
      "",
    );

  const tags = `
    <title>${esc(m.title)}</title>
    <meta name="description" content="${esc(m.description)}" />
    <link rel="canonical" href="${esc(m.url)}" />
    <meta property="og:type" content="${m.type}" />
    <meta property="og:title" content="${esc(m.title)}" />
    <meta property="og:description" content="${esc(m.description)}" />
    <meta property="og:url" content="${esc(m.url)}" />
    <meta property="og:image" content="${esc(m.image)}" />
    <meta property="og:image:alt" content="${esc(m.title)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(m.title)}" />
    <meta name="twitter:description" content="${esc(m.description)}" />
    <meta name="twitter:image" content="${esc(m.image)}" />
  `;

  return html.replace("</head>", `${tags}</head>`);
}

async function writePage(dir, slug, html) {
  // Keep the slug as a single, safe path segment.
  if (!slug || /[\\/]|\.\./.test(slug) || /[<>:"|?*]/.test(slug)) {
    return false;
  }

  const target = path.join(DIST, dir, slug);

  await fs.mkdir(target, { recursive: true });
  await fs.writeFile(path.join(target, "index.html"), html, "utf8");

  return true;
}

const template = await fs.readFile(path.join(DIST, "index.html"), "utf8");

// Fetch records from the PHP API instead of Supabase.
const [blogs, properties] = await Promise.all([
  fetchRows("blogs"),
  fetchRows("properties"),
]);

let blogCount = 0;

for (const blog of blogs) {
  if (!blog.title) continue;

  const slug = slugify(blog.title, {
    lower: true,
    strict: true,
  });

  const paragraphs = [
    ...String(blog.content ?? "").matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi),
  ]
    .map((match) => clean(match[1]))
    .filter(Boolean);

  const description = (paragraphs[0] || blog.title).slice(0, 200);

  const html = buildHead(template, {
    title: `${blog.title} | 1502 Properties`,
    description,
    url: `${SITE_URL}/blog/${slug}`,
    image: absoluteImage(blog.images?.[0]),
    type: "article",
  });

  if (await writePage("blog", slug, html)) {
    blogCount++;
  }
}

let propCount = 0;

for (const property of properties) {
  if (!property.title) continue;

  // Must match the app's route: navigate(`/expandPropertyDetails/${slugify(title)}`)
  const slug = slugify(property.title);
  const rawPrice = property.price == null ? "" : String(property.price);

  const price = rawPrice
    ? rawPrice.startsWith("₦") || rawPrice.startsWith("Contact")
      ? rawPrice
      : `₦ ${rawPrice}`
    : "";

  const description = [price, property.location].filter(Boolean).join(" | ");

  const html = buildHead(template, {
    title: `${property.title} | 1502 Properties`,
    description: description || property.title,
    url: `${SITE_URL}/expandPropertyDetails/${slug}`,
    image: absoluteImage(property.src?.[0]),
    type: "website",
  });

  if (await writePage("expandPropertyDetails", slug, html)) {
    propCount++;
  }
}

console.log(
  `prerender-og: wrote ${blogCount} blog and ${propCount} property pages.`,
);
