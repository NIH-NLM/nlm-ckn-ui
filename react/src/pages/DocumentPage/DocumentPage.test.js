import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { fetchDocument } from "services";
import DocumentPage from "./DocumentPage";

// One dispatch for every render: DocumentPage lists dispatch as an effect
// dependency, so a new function per render would re-run the fetch.
jest.mock("react-redux", () => {
  const dispatch = jest.fn();
  return { useDispatch: () => dispatch };
});
jest.mock("services", () => ({ fetchDocument: jest.fn() }));
jest.mock("store", () => ({
  initializeGraph: jest.fn(() => ({ type: "graph/init" })),
}));
jest.mock("components/GraphWorkspace", () => () => <div data-testid="workspace" />);

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/collections/:coll/:id" element={<DocumentPage />} />
      </Routes>
    </MemoryRouter>,
  );

describe("DocumentPage", () => {
  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("shows the loading message while the document is being fetched", () => {
    fetchDocument.mockReturnValue(new Promise(() => {}));
    renderAt("/collections/CS/pending");
    expect(screen.getByText("Loading document details...")).toBeInTheDocument();
  });

  it("shows the not-found message when the fetch fails", async () => {
    // A key that no longer exists, e.g. a link saved before the ETL re-keyed
    // cell sets, answers 404 and fetchDocument throws.
    fetchDocument.mockRejectedValue(new Error("Request failed: 404 Not Found"));
    renderAt("/collections/CS/stale-key");
    expect(await screen.findByText(/Document not found/)).toBeInTheDocument();
    expect(screen.queryByText("Loading document details...")).not.toBeInTheDocument();
  });
});
