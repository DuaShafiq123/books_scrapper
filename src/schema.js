import { z } from "zod";

/**
 * The shape of one finished, validated book record.
 * - description is optional/nullable — not every book has one.
 * - price_gbp must be a real, non-negative number (catches bad price parsing).
 * - product_url is used as the record's canonical identity, so it must be
 *   a real absolute URL.
 */
export const bookSchema = z.object({
  title: z.string().min(1),
  product_url: z.string().url(),
  price_text: z.string().min(1),
  price_gbp: z.number().nonnegative(),
  availability_text: z.string().min(1),
  rating_text: z.string().nullable(),
  description: z.string().nullable(),
  source_page: z.string().url(),
  fetched_at: z.string().datetime(),
});
