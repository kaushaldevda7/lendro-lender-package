/**
 * The only thing the site ever sends: one anonymous step signal.
 * A signal is an event name from a fixed list, and for file events a form name and a tax year from fixed lists.
 * Anything else is refused, so no document, name or number can travel this way.
 */

export const EVENTS = ["visit", "upload", "review", "loan", "results", "price", "file_read", "file_unreadable"];
export const FORMS = ["1040", "1120", "1120-S", "1065", "K-1", "other"];
export const FIRST_YEAR = 2020;
export const LAST_YEAR = 2035;

/**
 * Turns a request body into a counter key such as "review" or "file_read:1120-S:2025".
 * Returns null when the body is not an allowed signal.
 */
export function signalKey(body) {
  if (body === null || typeof body !== "object" || Array.isArray(body)) return null;
  const allowed = ["e", "form", "year"];
  if (Object.keys(body).some((key) => !allowed.includes(key))) return null;
  if (typeof body.e !== "string" || !EVENTS.includes(body.e)) return null;

  const isFileEvent = body.e === "file_read" || body.e === "file_unreadable";
  if (!isFileEvent) {
    return body.form === undefined && body.year === undefined ? body.e : null;
  }
  if (typeof body.form !== "string" || !FORMS.includes(body.form)) return null;
  if (!Number.isInteger(body.year) || body.year < FIRST_YEAR || body.year > LAST_YEAR) return null;
  return `${body.e}:${body.form}:${body.year}`;
}
