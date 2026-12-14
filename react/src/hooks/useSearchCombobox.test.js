import { renderHook } from "@testing-library/react";
import { useSearchCombobox } from "./useSearchCombobox";

const results = [{ _id: "CL/1" }, { _id: "CL/2" }];
const search = (overrides = {}) => ({
  query: "cell",
  results,
  isOpen: true,
  isLoading: false,
  highlightedIndex: -1,
  handleKeyDown: jest.fn(),
  ...overrides,
});
const keyDown = (key, extra = {}) => ({
  key,
  preventDefault: jest.fn(),
  nativeEvent: { isComposing: false },
  ...extra,
});
const render = (s, onChoose = jest.fn()) =>
  renderHook(() => useSearchCombobox(s, onChoose)).result.current;

describe("useSearchCombobox", () => {
  it("points the combobox at the listbox and the highlighted option", () => {
    const { inputProps, listboxId, optionId } = render(search({ highlightedIndex: 1 }));
    expect(inputProps).toMatchObject({
      role: "combobox",
      "aria-expanded": true,
      "aria-controls": listboxId,
      "aria-autocomplete": "list",
      "aria-activedescendant": optionId(1),
    });
  });

  it.each([
    ["closed", { isOpen: false }],
    ["empty query", { query: " " }],
    ["no results", { results: [] }],
  ])("is collapsed with no references when %s", (_, overrides) => {
    const { inputProps } = render(search({ highlightedIndex: 0, ...overrides }));
    expect(inputProps["aria-expanded"]).toBe(false);
    expect(inputProps["aria-controls"]).toBeUndefined();
    expect(inputProps["aria-activedescendant"]).toBeUndefined();
  });

  it.each([
    ["the highlighted result", 1, "CL/2"],
    ["the first result when none is highlighted", -1, "CL/1"],
  ])("Enter chooses %s", (_, highlightedIndex, id) => {
    const onChoose = jest.fn();
    const event = keyDown("Enter");
    render(search({ highlightedIndex }), onChoose).inputProps.onKeyDown(event);
    expect(onChoose).toHaveBeenCalledWith(expect.objectContaining({ _id: id }), event);
    expect(event.preventDefault).toHaveBeenCalled();
  });

  it.each([
    ["while loading", search({ isLoading: true }), keyDown("Enter")],
    ["when collapsed", search({ isOpen: false }), keyDown("Enter")],
    [
      "when it confirms IME text",
      search(),
      keyDown("Enter", { nativeEvent: { isComposing: true } }),
    ],
  ])("Enter chooses nothing %s", (_, s, event) => {
    const onChoose = jest.fn();
    render(s, onChoose).inputProps.onKeyDown(event);
    expect(onChoose).not.toHaveBeenCalled();
    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it("passes other keys to the search hook", () => {
    const s = search();
    const event = keyDown("ArrowDown");
    render(s).inputProps.onKeyDown(event);
    expect(s.handleKeyDown).toHaveBeenCalledWith(event);
  });
});
