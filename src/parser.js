import * as cheerio from "cheerio";

/**
 * Parses a catalogue page's HTML and returns:
 *  - bookUrls: absolute URLs to every book on this page
 *  - nextPageUrl: absolute URL of the "next" page, or null if there isn't one
 *
 * @param {string} html - the catalogue page's HTML
 * @param {string} pageUrl - the URL this HTML was fetched from (needed as a
 *   base to resolve relative links into absolute ones)
 */
export function parseCataloguePage(html, pageUrl) {
  const $ = cheerio.load(html);

  // Every book on a catalogue page sits inside <article class="product_pod">
  // and its title link is the <h3><a href="..."></a></h3>.
  const bookUrls = $("article.product_pod h3 a")
    .map((_, el) => $(el).attr("href"))
    .get()
    // Relative -> absolute, using the URL constructor (never string-gluing).
    .map((href) => new URL(href, pageUrl).href);

  // The catalogue's own pagination tells us if there's a next page.
  const nextHref = $("li.next a").attr("href");
  const nextPageUrl = nextHref ? new URL(nextHref, pageUrl).href : null;

  return { bookUrls, nextPageUrl };
}

/**
 * Parses a single book's detail page into the raw 8-field record described
 * in Stage 3. Never invents data — a missing description becomes null.
 *
 * @param {string} html - the book detail page's HTML
 * @param {string} bookUrl - the absolute URL this page was fetched from
 * @param {string} sourcePage - the catalogue page this book was discovered on
 */
export function parseBookDetail(html, bookUrl, sourcePage) {
  const $ = cheerio.load(html);
  const main = $(".product_main");

  const title = $("div.product_main h1").text().trim();
  const price_text = main.find(".price_color").first().text().trim();

  // Availability text has extra whitespace/newlines in the real HTML —
  // collapse it to a single clean line.
  const availability_text = main
    .find(".availability")
    .text()
    .replace(/\s+/g, " ")
    .trim();

  // Star rating is stored as a second CSS class, e.g. class="star-rating Three".
  const ratingClasses = main.find("p.star-rating").attr("class") || "";
  const rating_text = ratingClasses.replace("star-rating", "").trim() || null;

  // Description sits in the paragraph right after #product_description.
  // Some books genuinely have none — store null, never invent text.
  const descriptionEl = $("#product_description").next("p");
  const description = descriptionEl.length ? descriptionEl.text().trim() : null;

  return {
    title,
    product_url: bookUrl,
    price_text,
    availability_text,
    rating_text,
    description,
    source_page: sourcePage,
    fetched_at: new Date().toISOString(),
  };
}
