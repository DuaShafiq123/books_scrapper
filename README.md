# The Polite Scraper — FlyRank Internship, Backend Track, W5 · A9

A small, polite scraping pipeline that downloads the first 3 catalogue pages of
[Books to Scrape](https://books.toscrape.com), visits all 60 book pages, and turns
the messy HTML into clean, schema-validated JSON — without hammering the site.

## Target classification

- **Site:** [books.toscrape.com](https://books.toscrape.com) — a public practice
  sandbox built by the "Books to Scrape" / ScrapingClub project specifically so
  people can learn and practise web scraping on it. It is not a real bookstore.
- **Why this site:** it exists for exactly this purpose, has no login, no
  paywall, and no real user data.
- **Scope:** only the **first 3 catalogue pages** (`page-1.html`, `page-2.html`,
  `page-3.html`) and the ~60 individual book pages linked from them. No other
  pages or sites are touched.
- **Data collected:** title, product URL, price, availability, star rating, and
  description for each book — all publicly displayed on the page itself.
- **robots.txt result:** requested `https://books.toscrape.com/robots.txt` once
  → **404 Not Found — no robots file found.** A missing file is not permission,
  it's just a missing file, so this scraper stays polite regardless (honest
  user-agent, delay between requests, timeout, respects status codes).
- **Why this is appropriate here:** the site is an intentional scraping
  sandbox, the scope is small and fixed (3 pages, 60 books), and the scraper
  only reads data already shown to any visitor's browser.

> I will not reuse this code on another site without checking its rules and
> terms first.

## Status

- [x] Stage 0 — classify target
- [x] Stage 1 — fetch and cache HTML
- [x] Stage 2 — discover three catalogue pages
- [x] Stage 3 — extract book details
- [x] Stage 4 — validate normalized records
- [x] Stage 5 — survive failures, report the run
- [ ] Stage 6 — publish scraper evidence

## How to run

```bash
npm install
npm start
```

Test the failure path (adds one deliberately broken book URL):

```bash
# PowerShell
$env:TEST_BROKEN_PAGE="1"; npm start

# bash/mac/linux
TEST_BROKEN_PAGE=1 npm start
```

Outputs land in `output/`: `books.json` (valid records), `errors.json`
(rejected records + reason), `run-report.json` (run summary).

## Record schema

Each valid record in `books.json` has:

| Field | Type | Notes |
|---|---|---|
| `title` | string | |
| `product_url` | string (URL) | canonical identity of the record |
| `price_text` | string | raw text, e.g. `"£51.77"` |
| `price_gbp` | number | normalized from `price_text` |
| `availability_text` | string | raw text, e.g. `"In stock (22 available)"` |
| `rating_text` | string \| null | e.g. `"Three"` |
| `description` | string \| null | some books have none |
| `source_page` | string (URL) | which catalogue page it was found on |
| `fetched_at` | string (ISO datetime) | when it was fetched |

## Politeness rules followed

- Every real request sends an identifying `User-Agent`
  (`FlyRankInternshipA9/1.0`).
- Every request has an 8-second timeout.
- At least 500 ms delay between real (non-cached) requests.
- Only a `200` status is treated as success; `404`/`403` are never retried,
  timeouts/`5xx` are retried once.
- Development reads from `cache/` instead of re-fetching.

## Limitation

Ratings and prices are read from the HTML exactly as the site renders them
today; if the site's markup changes, the CSS selectors in `parser.js` would
need updating.
