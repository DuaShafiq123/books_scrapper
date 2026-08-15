import fs from "node:fs/promises";
import { fetchAndCache, politeDelay } from "./fetcher.js";
import { parseCataloguePage, parseBookDetail } from "./parser.js";
import { normalizePrice } from "./normalize.js";
import { bookSchema } from "./schema.js";

const START_URL = "https://books.toscrape.com/catalogue/page-1.html";
const MAX_PAGES = 3; // assignment scope: only the first 3 catalogue pages

// A safe filename for each cached detail page, made from its URL.
function cacheNameFor(url) {
  const parts = url.split("/").filter(Boolean);
  let last = parts.pop();
  if (last === "index.html") last = parts.pop();
  const slug = last.replace(/\.html$/, "");
  return `book-${slug}.html`;
}

// Fetches one detail page, retrying once on a timeout or 5xx server error.
// Never retries a 404 (page truly missing) or 403 (site said no).
async function fetchDetailWithRetry(url) {
  try {
    return await fetchAndCache(url, cacheNameFor(url));
  } catch (err) {
    const isRetryable = !err.status || err.status >= 500;
    if (!isRetryable) throw err;

    console.log(`RETRY      ${url}  (${err.message})`);
    await politeDelay(1000);
    return await fetchAndCache(url, cacheNameFor(url));
  }
}

async function main() {
  const startTime = Date.now();

  // ---------- Stage 2: discover catalogue links ----------
  const allBookUrls = [];
  let pageUrl = START_URL;
  let pageNumber = 1;
  let cacheHitsSoFar = 0;

  while (pageUrl && pageNumber <= MAX_PAGES) {
    const cacheFileName = `catalogue-page-${pageNumber}.html`;
    const { html, fromCache } = await fetchAndCache(pageUrl, cacheFileName);
    if (fromCache) cacheHitsSoFar++;
    if (!fromCache) await politeDelay(500);

    const { bookUrls, nextPageUrl } = parseCataloguePage(html, pageUrl);
    for (const url of bookUrls) {
      allBookUrls.push({ url, sourcePage: pageUrl });
    }

    pageUrl = nextPageUrl;
    pageNumber++;
  }

  const catalogueEntries = Array.from(
    new Map(allBookUrls.map((e) => [e.url, e])).values()
  );

  console.log(`catalogue_pages=${pageNumber - 1}`);
  console.log(`discovered=${allBookUrls.length}`);
  console.log(`unique_urls=${catalogueEntries.length}`);

  // Stage 5 proof: deliberately add one fake book URL, only when asked.
  if (process.env.TEST_BROKEN_PAGE === "1") {
    catalogueEntries.push({
      url: "https://books.toscrape.com/catalogue/this-book-does-not-exist/index.html",
      sourcePage: START_URL,
    });
    console.log("TEST MODE: added 1 deliberately broken URL");
  }

  // ---------- Stage 3 + 4: extract, normalize, validate ----------
  const validRecords = [];
  const errors = [];
  let failedPages = 0;

  for (const { url, sourcePage } of catalogueEntries) {
    let html, fromCache;
    try {
      ({ html, fromCache } = await fetchDetailWithRetry(url));
    } catch (err) {
      failedPages++;
      errors.push({ url, reason: err.message });
      continue; // one bad page must not kill the run
    }

    if (!fromCache) await politeDelay(500);

    const raw = parseBookDetail(html, url, sourcePage);
    const candidate = {
      ...raw,
      price_gbp: normalizePrice(raw.price_text),
    };

    const result = bookSchema.safeParse(candidate);
    if (result.success) {
      validRecords.push(result.data);
    } else {
      errors.push({
        url,
        reason: result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      });
    }
  }

  // De-duplicate by canonical URL so reruns stay idempotent (60, never 120).
  const uniqueValidRecords = Array.from(
    new Map(validRecords.map((r) => [r.product_url, r])).values()
  );

  // ---------- Stage 6 prep: write output files ----------
  await fs.mkdir("output", { recursive: true });
  await fs.writeFile(
    "output/books.json",
    JSON.stringify(uniqueValidRecords, null, 2)
  );
  await fs.writeFile("output/errors.json", JSON.stringify(errors, null, 2));

  const report = {
    start_time: new Date(startTime).toISOString(),
    duration_ms: Date.now() - startTime,
    catalogue_pages_fetched: pageNumber - 1,
    detail_pages_attempted: catalogueEntries.length,
    cache_hits: cacheHitsSoFar,
    valid_records: uniqueValidRecords.length,
    invalid_records: errors.length,
    failed_pages: failedPages,
  };
  await fs.writeFile(
    "output/run-report.json",
    JSON.stringify(report, null, 2)
  );

  console.log("---");
  console.log(`valid_records=${uniqueValidRecords.length}`);
  console.log(`errors=${errors.length}`);
  console.log(`failed_pages=${failedPages}`);
  console.log("Wrote output/books.json, output/errors.json, output/run-report.json");
}

main().catch((err) => {
  console.error("Run failed:", err.message);
  process.exit(1);
});
