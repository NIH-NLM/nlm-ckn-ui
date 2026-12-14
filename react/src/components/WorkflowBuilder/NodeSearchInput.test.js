import { fireEvent, render, screen } from "@testing-library/react";
import NodeSearchInput from "./NodeSearchInput";

const mockSearch = {
  query: "t cell",
  setQuery: jest.fn(),
  results: [],
  isOpen: true,
  setIsOpen: jest.fn(),
  isLoading: false,
  error: false,
  highlightedIndex: -1,
  containerRef: { current: null },
  clearSearch: jest.fn(),
  handleKeyDown: jest.fn(),
};
const initialSearch = { ...mockSearch };

jest.mock("hooks", () => ({
  useSearch: () => mockSearch,
  useSearchCombobox: jest.requireActual("hooks/useSearchCombobox").useSearchCombobox,
}));
jest.mock("utils", () => ({
  collectionBadgeStyle: jest.requireActual("utils/colors").collectionBadgeStyle,
  getBadges: () => [],
  getCollectionColor: () => "#336699",
  getCollectionDisplayName: (name) => name,
  getLabel: (item) => item.label || item._id,
  getMatchReason: (item) => item.reason ?? null,
  highlightMatch: jest.requireActual("utils/highlightMatch").highlightMatch,
}));

describe("NodeSearchInput", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = jest.fn();
  });

  afterEach(() => {
    delete Element.prototype.scrollIntoView;
    Object.assign(mockSearch, initialSearch);
  });

  const withResults = () => {
    mockSearch.results = [
      { _id: "CL/1", label: "T cell" },
      { _id: "CL/2", label: "B cell" },
    ];
  };

  it("is a combobox whose options mark the nodes already in the phase", () => {
    withResults();
    mockSearch.highlightedIndex = 1;
    render(<NodeSearchInput onSelectNode={jest.fn()} existingNodeIds={["CL/2"]} />);

    const input = screen.getByRole("combobox", { name: "Search for an origin node" });
    expect(input).toHaveAttribute("aria-controls", screen.getByRole("listbox").id);
    const [added, existing] = screen.getAllByRole("option");
    expect(input).toHaveAttribute("aria-activedescendant", existing.id);
    expect(added).toHaveAttribute("aria-disabled", "false");
    expect(existing).toHaveAttribute("aria-disabled", "true");
    expect(existing).toHaveAttribute("aria-selected", "true");
  });

  it("marks the query in each label and says why a result matched", () => {
    mockSearch.results = [
      { _id: "CL/1", label: "T cell", reason: "Synonym: T-lymphocyte" },
      { _id: "CL/2", label: "B cell" },
    ];
    render(<NodeSearchInput onSelectNode={jest.fn()} />);

    const [withReason, without] = screen.getAllByRole("option");
    expect([...withReason.querySelectorAll("mark")].map((m) => m.textContent)).toEqual(["T cell"]);
    expect(withReason).toHaveAccessibleDescription("Synonym: T-lymphocyte");
    expect(withReason).toHaveAccessibleName("CL T cell CL/1");
    expect(without).not.toHaveAttribute("aria-describedby");
  });

  it("keeps the last results listed while loading, and scrolls to the highlight on reopening", () => {
    withResults();
    Object.assign(mockSearch, { isOpen: false, isLoading: true, highlightedIndex: 1 });
    const { rerender } = render(<NodeSearchInput onSelectNode={jest.fn()} />);
    mockSearch.isOpen = true;
    rerender(<NodeSearchInput onSelectNode={jest.fn()} />);
    const option = screen.getAllByRole("option")[1];
    expect(screen.getByRole("combobox")).toHaveAttribute("aria-expanded", "true");
    expect(screen.queryByText("Searching...")).not.toBeInTheDocument();
    expect(Element.prototype.scrollIntoView.mock.instances).toEqual([option]);
  });

  it("adds by click or by Enter on the first result, but not a node already in the phase", () => {
    withResults();
    const add = jest.fn();
    const { rerender } = render(<NodeSearchInput onSelectNode={add} existingNodeIds={["CL/2"]} />);
    fireEvent.click(screen.getByRole("option", { name: /B cell/ }));
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" });
    fireEvent.click(screen.getByRole("option", { name: /T cell/ }));
    rerender(<NodeSearchInput onSelectNode={add} existingNodeIds={["CL/1"]} />);
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" });
    expect(add.mock.calls).toEqual([["CL/1"], ["CL/1"]]);
  });

  it("shows the failure message and no empty state when the search errored", () => {
    mockSearch.error = true;
    render(<NodeSearchInput onSelectNode={jest.fn()} />);

    expect(screen.getByText("Search failed. Try again.", { ignore: "output" })).toBeInTheDocument();
    expect(screen.queryByText("No results found")).not.toBeInTheDocument();
  });

  it("shows the empty state after a completed empty search", () => {
    render(<NodeSearchInput onSelectNode={jest.fn()} />);

    expect(screen.getByText("No results found", { ignore: "output" })).toBeInTheDocument();
    expect(screen.queryByText("Search failed. Try again.")).not.toBeInTheDocument();
  });

  it("keeps a polite live region that announces the settled state", () => {
    render(<NodeSearchInput onSelectNode={jest.fn()} />);
    const region = screen.getByRole("status");
    expect(region).toHaveAttribute("aria-live", "polite");
    expect(region).toHaveTextContent("No results found");
  });

  it("announces nothing while loading", () => {
    mockSearch.isLoading = true;
    render(<NodeSearchInput onSelectNode={jest.fn()} />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    mockSearch.isLoading = false;
  });
});
