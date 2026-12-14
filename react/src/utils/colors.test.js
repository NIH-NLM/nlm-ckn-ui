import { collectionBadgeStyle } from "./colors";

describe("collectionBadgeStyle", () => {
  // Collection colours like PR's #aaffc3 are too light to read as text on their
  // own tint (1.15:1), so the colour stays in the tint and border.
  it("tints the badge with the collection colour and keeps the text readable", () => {
    expect(collectionBadgeStyle("#aaffc3")).toEqual({
      backgroundColor: "#aaffc320",
      borderColor: "#aaffc3",
      color: "var(--color-text)",
    });
  });
});
