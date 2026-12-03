const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Splits `text` into segments, marking where it matches a search `query`.
 * The whole query is marked wherever the text contains it, ignoring case and
 * extra spaces. Otherwise each query word of two or more characters is marked,
 * so "t cell" does not mark every "t".
 * @param {string} text - Text to split, e.g. a result label.
 * @param {string} query - The search query.
 * @returns {Array<{text: string, match: boolean}>} Segments whose texts join to `text`.
 */
export const highlightMatch = (text, query) => {
  const words = String(query ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const phrase = new RegExp(words.map(escapeRegExp).join("\\s+"), "gi");
  const longWords = words.filter((w) => w.length > 1).sort((a, b) => b.length - a.length);
  const pattern =
    words.length > 0 && text.search(phrase) >= 0
      ? phrase
      : longWords.length > 0 && new RegExp(longWords.map(escapeRegExp).join("|"), "gi");
  if (!pattern) return [{ text, match: false }];

  const segments = [];
  let last = 0;
  for (const m of text.matchAll(pattern)) {
    if (m.index > last) segments.push({ text: text.slice(last, m.index), match: false });
    segments.push({ text: m[0], match: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last), match: false });
  return segments;
};
