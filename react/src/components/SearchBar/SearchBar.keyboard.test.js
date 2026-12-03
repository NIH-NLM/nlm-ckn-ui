import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import SearchBar from "./SearchBar";

const mockAdd = jest.fn();
jest.mock("../AddToGraphButton", () => ({
  __esModule: true,
  default: () => null,
  useOriginNodes: () => ({ add: mockAdd }),
}));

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

const input = () => screen.getByRole("combobox");
const press = (key, init) => fireEvent.keyDown(input(), { key, ...init });
const path = () => screen.getByTestId("path").textContent;
const row = (name) => screen.getByRole("option", { name }).closest(".result-item-row-link");

describe("SearchBar keyboard navigation", () => {
  beforeEach(() => {
    mockAdd.mockReset();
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
    expect(screen.queryByRole("option", { name: "cell 24" })).not.toBeInTheDocument();
    update({ highlightedIndex: 24 });
    expect(row("cell 24")).toHaveClass("highlighted");
    expect(Element.prototype.scrollIntoView.mock.instances).toEqual([row("cell 24")]);
    update({ highlightedIndex: 0 });
    expect(screen.getByRole("option", { name: "cell 24" })).toBeInTheDocument();
  });

  it("is a combobox that controls a listbox of options", () => {
    renderBar();
    const listbox = screen.getByRole("listbox", { name: "Search results" });
    expect(input()).toHaveAttribute("aria-expanded", "true");
    expect(input()).toHaveAttribute("aria-autocomplete", "list");
    expect(input()).toHaveAttribute("aria-controls", listbox.id);
    expect(screen.getAllByRole("option")).toHaveLength(20);
    expect(input()).toHaveAccessibleDescription(/Shift\+Enter adds it to the graph/);
    expect(input()).toHaveAttribute("aria-keyshortcuts", "Shift+Enter");
    expect(input()).toHaveAccessibleName("Search");
  });

  it("points aria-activedescendant at the highlighted option", () => {
    const { update } = renderBar();
    expect(input()).not.toHaveAttribute("aria-activedescendant");
    update({ highlightedIndex: 1 });
    const option = screen.getByRole("option", { name: "cell 1" });
    expect(input()).toHaveAttribute("aria-activedescendant", option.id);
    expect(option).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("option", { name: "cell 0" })).toHaveAttribute(
      "aria-selected",
      "false",
    );
  });

  it("is collapsed with no active option while the dropdown is closed", () => {
    renderBar({ isOpen: false, highlightedIndex: 1 });
    expect(input()).toHaveAttribute("aria-expanded", "false");
    expect(input()).not.toHaveAttribute("aria-activedescendant");
  });

  it("keeps the row's actions outside the option, the tab order and the accessibility tree", () => {
    renderBar();
    const actions = row("cell 0").querySelector(".item-meta-actions");
    expect(actions).toHaveAttribute("aria-hidden", "true");
    expect(actions.querySelector("a")).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("option", { name: "cell 0" })).not.toContainElement(actions);
    expect(screen.getByRole("listbox")).toHaveAttribute("tabindex", "-1");
  });

  it("adds the highlighted result to the graph on Shift+Enter and stays open", () => {
    const { search } = renderBar({ highlightedIndex: 3 });
    press("Enter", { shiftKey: true });
    expect(mockAdd).toHaveBeenCalledWith("CL/3");
    expect(path()).toBe("/");
    expect(search.setIsOpen).not.toHaveBeenCalled();
  });

  it("adds the first result on Shift+Enter when none is highlighted", () => {
    renderBar();
    press("Enter", { shiftKey: true });
    expect(mockAdd).toHaveBeenCalledWith("CL/0");
  });

  it.each([
    ["loading", { isLoading: true }, {}],
    ["closed", { isOpen: false }, {}],
    ["composing text (IME)", {}, { isComposing: true }],
  ])("ignores Shift+Enter while %s", (_, overrides, init) => {
    renderBar(overrides);
    press("Enter", { shiftKey: true, ...init });
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it("marks the query in each result's label", () => {
    renderBar({ query: "cell 1" });
    const marks = (name) => [...row(name).querySelectorAll("mark")].map((m) => m.textContent);
    expect(marks("cell 1")).toEqual(["cell 1"]);
    // "1" is too short to mark alone, so only "cell" is marked here.
    expect(marks("cell 0")).toEqual(["cell"]);
  });
});
