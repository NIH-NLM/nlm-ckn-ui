import { highlightMatch } from "./highlightMatch";

const marked = (segments) => segments.filter((s) => s.match).map((s) => s.text);
const joined = (segments) => segments.map((s) => s.text).join("");

describe("highlightMatch", () => {
  it("marks the query, ignoring case, and keeps the text unchanged", () => {
    const segments = highlightMatch("Lung and LUNG", "lung");
    expect(marked(segments)).toEqual(["Lung", "LUNG"]);
    expect(joined(segments)).toBe("Lung and LUNG");
  });

  it("treats regex metacharacters literally", () => {
    expect(marked(highlightMatch("CD4+ T cell (naive)", "cd4+ t cell ("))).toEqual([
      "CD4+ T cell (",
    ]);
    expect(marked(highlightMatch("a.b", "."))).toEqual(["."]);
  });

  it("marks the whole phrase when the text contains it", () => {
    expect(marked(highlightMatch("alpha-beta T cell", "t  cell"))).toEqual(["T cell"]);
  });

  it("otherwise marks each word of two or more letters", () => {
    expect(marked(highlightMatch("cancer of the lung", "lung cancer"))).toEqual(["cancer", "lung"]);
    expect(marked(highlightMatch("T lymphocyte of the thymus", "t cell"))).toEqual([]);
  });

  it("returns the text as one unmarked segment when nothing matches", () => {
    expect(highlightMatch("kidney", "lung")).toEqual([{ text: "kidney", match: false }]);
  });

  it.each([[""], ["   "], [null], [undefined]])("marks nothing for the query %p", (query) => {
    expect(highlightMatch("lung", query)).toEqual([{ text: "lung", match: false }]);
  });
});
