import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import slugify from "slugify";

const SITE_URL = (process.env.SITE_URL || "https://1502properties.com").replace(
  /\/$/,
  "",
);

const API_BASE = `${SITE_URL}/api`;

const staticPaths = [
  "/",
  "/ourservices",
  "/contact",
  "/blogs",
  "/ukproperties",
  "/careers",
  "/termsandconditions",
  "/privacy-policy",
];

// /service/:propertyType and /service/:propertyType/:subtype
const serviceSubtypes = {
  sale: ["lfs", "afs", "hfs", "cfs"],
  rent: ["lfl", "ls", "afl", "hfl", "cfl"],
  "joint-ventures": [],
  shortlet: [],
  "off-plan": [],
};

for (const [type, subtypes] of Object.entries(serviceSubtypes)) {
  staticPaths.push(`/service/${type}`);

  for (const subtype of subtypes) {
    staticPaths.push(`/service/${type}/${subtype}`);
  }
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function makeUrlEntry(url, lastmod) {
  let date = "";

  if (lastmod) {
    const parsedDate = new Date(lastmod);

    if (!Number.isNaN(parsedDate.getTime())) {
      date = `\n    <lastmod>${parsedDate.toISOString().slice(0, 10)}</lastmod>`;
    }
  }

  return `  <url>
    <loc>${escapeXml(url)}</loc>${date}
  </url>`;
}

async function fetchPublicRows(endpoint) {
  const response = await fetch(`${API_BASE}/${endpoint}`, {
    headers: {
      Accept: "application/json",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(
      `Could not fetch ${endpoint} for sitemap (${response.status}).`,
    );
  }

  const rows = await response.json();

  if (!Array.isArray(rows)) {
    throw new Error(`Invalid response received from /api/${endpoint}.`);
  }

  return rows;
}

const urls = new Map();

for (const route of staticPaths) {
  urls.set(`${SITE_URL}${route}`, null);
}

// Include currently defined career-detail routes from the project's data file.
try {
  const careersSource = await fs.readFile("src/Data/careers.data.ts", "utf8");

  const careerSlugs = [
    ...careersSource.matchAll(/slug:\s*["']([^"']+)["']/g),
  ].map((match) => match[1]);

  for (const slug of careerSlugs) {
    urls.set(`${SITE_URL}/careers/${encodeURIComponent(slug)}`, null);
  }
} catch {
  console.warn("Could not read career data; skipping career-detail URLs.");
}

// Fetch dynamic records from the PHP API instead of Supabase.
const [properties, blogs] = await Promise.all([
  fetchPublicRows("properties"),
  fetchPublicRows("blogs"),
]);

for (const property of properties) {
  if (!property.title) continue;

  // Matches the existing app's property URL slug format.
  const slug = slugify(property.title);

  if (!slug) continue;

  urls.set(
    `${SITE_URL}/expandPropertyDetails/${encodeURIComponent(slug)}`,
    property.created_at || null,
  );
}

for (const blog of blogs) {
  if (blog.title === undefined || blog.title === null) continue;

  const slug = slugify(blog.title, {
    lower: true,
    strict: true,
  });

  if (!slug) continue;

  urls.set(
    `${SITE_URL}/blog/${encodeURIComponent(slug)}`,
    blog.created_at || null,
  );
}

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...urls.entries()]
  .map(([url, lastmod]) => makeUrlEntry(url, lastmod))
  .join("\n")}
</urlset>
`;

const outputPath = path.resolve("dist/sitemap.xml");

await fs.mkdir(path.dirname(outputPath), { recursive: true });
await fs.writeFile(outputPath, xml, "utf8");

console.log(`Generated ${outputPath} with ${urls.size} URLs.`);
