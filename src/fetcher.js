import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const USER_AGENT = "FlyRankInternshipA9/1.0 (+https://github.com/your-username/scraper)";
const TIMEOUT_MS = 8000;
const CACHE_DIR = fileURLToPath(new URL("../cache/", import.meta.url));

/**
 * Fetches a URL politely and caches the HTML on disk.
 * - Reads from cache if it already exists (no network call, no delay needed).
 * - Otherwise sends an honest user-agent, applies a timeout, checks the
 *   status code, and saves the HTML before returning it.
 *
 * @param {string} url - the page to fetch
 * @param {string} cacheFileName - e.g. "catalogue-page-1.html"
 * @returns {Promise<{ html: string, fromCache: boolean, status: number|null }>}
 */
export async function fetchAndCache(url, cacheFileName) {
  const cachePath = path.join(CACHE_DIR, cacheFileName);

  // 1. Check cache first — the site should feel each request only once.
  try {
    const cached = await fs.readFile(cachePath, "utf-8");
    console.log(`CACHE HIT  ${cacheFileName}  (${cached.length} bytes)`);
    return { html: cached, fromCache: true, status: null };
  } catch {
    // Not cached yet — fall through to a real fetch.
  }

  // 2. Real network request — polite: user-agent + timeout.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response;
  try {
    response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  // 3. Only status 200 means "here is your page."
  if (response.status !== 200) {
    const err = new Error(`Fetch failed for ${url} — status ${response.status}`);
    err.status = response.status;
    throw err;
  }

  const html = await response.text();

  // 4. Save to cache so the next run reads from disk instead of the network.
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(cachePath, html, "utf-8");

  console.log(`FETCH      ${cacheFileName}  (${html.length} bytes)  status=${response.status}`);
  return { html, fromCache: false, status: response.status };
}

/** Waits `ms` milliseconds. Used only before real (non-cached) requests. */
export function politeDelay(ms = 500) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
