/**
 * Turns "£51.77" into 51.77 (a real number).
 * Returns NaN if the text has no usable number — the schema validator
 * will catch that and reject the record.
 */
export function normalizePrice(priceText) {
  const cleaned = priceText.replace(/[^0-9.]/g, "");
  return parseFloat(cleaned);
}
