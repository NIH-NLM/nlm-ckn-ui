import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import SearchBar from "./SearchBar";

jest.mock("../AddToGraphButton", () => () => null);

const results = Array.from({ length: 25 }, (_, i) => ({ _id: `CL/${i}`, label: `cell ${i}` }));

const Path = () => <output data-testid="path">{useLocation().pathname}</output>;

const renderBar = (overrides = {}) => {
  const search = {
    query: "cell",
    setQuery: jest.fn(),
    results,
    isOpen: true,
    setIsOpen: jest.fn(),
    isLoading: false,
    error: false,
    highlightedIndex: -1,
    handleKeyDown: jest.fn(),
    containerRef: { current: null },
    ...overrides,
  };
  const ui = (props) => (
    <MemoryRouter>
      <SearchBar search={{ ...search, ...props }} />
      <Path />
    </MemoryRouter>
  );
  const { rerender } = render(ui());
  return { search, update: (props) => rerender(ui(props)) };
};

const press = (key, init) =>
  fireEvent.keyDown(screen.getByPlaceholderText("Search NLM-CKN..."), { key, ...init });
const path = () => screen.getByTestId("path").textContent;
const row = (name) => screen.getByText(name).closest("button.result-item-row-link");

describe("SearchBar keyboard navigation", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = jest.fn();
  });

  afterEach(() => {
    delete Element.prototype.scrollIntoView;
  });

  it("passes other keys to the search hook", () => {
    const { search } = renderBar();
    press("ArrowDown");
    press("Escape");
    expect(search.handleKeyDown.mock.calls.map(([e]) => e.key)).toEqual(["ArrowDown", "Escape"]);
  });

  it("opens the highlighted result on Enter and closes the dropdown", () => {
    const { search } = renderBar({ highlightedIndex: 2 });
    press("Enter");
    expect(path()).toBe("/collections/CL/2");
    expect(search.setIsOpen).toHaveBeenCalledWith(false);
  });

  it("opens the first result on Enter when none is highlighted", () => {
    renderBar();
    press("Enter");
    expect(path()).toBe("/collections/CL/0");
  });

  it.each([
    ["loading", { isLoading: true }, {}],
    ["closed", { isOpen: false }, {}],
    ["empty", { results: [] }, {}],
    ["composing text (IME)", {}, { isComposing: true }],
  ])("ignores Enter while %s", (_, overrides, init) => {
    const { search } = renderBar(overrides);
    press("Enter", init);
    expect(path()).toBe("/");
    expect(search.setIsOpen).not.toHaveBeenCalled();
  });

  it("marks and scrolls to the highlighted row", () => {
    const { update } = renderBar();
    update({ highlightedIndex: 1 });
    expect(row("cell 1")).toHaveClass("highlighted");
    expect(row("cell 0")).not.toHaveClass("highlighted");
    expect(Element.prototype.scrollIntoView.mock.instances).toEqual([row("cell 1")]);
  });

  it("shows rows past the first page once the highlight reaches them, and keeps them", () => {
    const { update } = renderBar();
    expect(screen.queryByText("cell 24")).not.toBeInTheDocument();
    update({ highlightedIndex: 24 });
    expect(row("cell 24")).toHaveClass("highlighted");
    expect(Element.prototype.scrollIntoView.mock.instances).toEqual([row("cell 24")]);
    update({ highlightedIndex: 0 });
    expect(screen.getByText("cell 24")).toBeInTheDocument();
  });
});
