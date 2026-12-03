import { configureStore } from "@reduxjs/toolkit";
import { fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import nodesReducer from "../../store/nodesSlice";
import { ToastProvider } from "../Toast";
import AddToGraphButton, { useOriginNodes } from "./AddToGraphButton";

const NODE_ID = "CL/001";

const createTestStore = (nodeIds = []) =>
  configureStore({
    reducer: { nodesSlice: nodesReducer },
    preloadedState: { nodesSlice: { originNodeIds: nodeIds } },
  });

const AddByKey = () => {
  const { add } = useOriginNodes();
  return (
    <button type="button" onClick={() => add(NODE_ID)}>
      add by key
    </button>
  );
};

const renderButton = (store, ui = <AddToGraphButton nodeId={NODE_ID} />) =>
  render(
    <Provider store={store}>
      <MemoryRouter>
        <ToastProvider>{ui}</ToastProvider>
      </MemoryRouter>
    </Provider>,
  );

describe("AddToGraphButton", () => {
  afterEach(() => {
    const root = document.getElementById("toast-root");
    root?.parentNode?.removeChild(root);
  });

  it("titles the button 'Add as origin' when the node is not staged", () => {
    const store = createTestStore([]);
    renderButton(store);

    expect(screen.getByRole("button")).toHaveAttribute("title", "Add as origin");
  });

  it("titles the button 'Remove as origin' when the node is already staged", () => {
    const store = createTestStore([NODE_ID]);
    renderButton(store);

    expect(screen.getByRole("button")).toHaveAttribute("title", "Remove as origin");
  });

  it("shows a toast with a /graph link when adding a node", () => {
    const store = createTestStore([]);
    renderButton(store);

    fireEvent.click(screen.getByRole("button", { name: /add as origin/i }));

    expect(screen.getByText("Added as origin.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /view graph/i })).toHaveAttribute("href", "/graph");
  });

  it("does NOT show a toast when removing a node", () => {
    const store = createTestStore([NODE_ID]);
    renderButton(store);

    fireEvent.click(screen.getByRole("button", { name: /remove as origin/i }));

    expect(screen.queryByText("Added as origin.")).not.toBeInTheDocument();
  });

  it("passes extra props to the button", () => {
    renderButton(
      createTestStore([]),
      <AddToGraphButton nodeId={NODE_ID} tabIndex={-1} aria-hidden />,
    );

    const button = document.querySelector(".add-to-graph-button");
    expect(button).toHaveAttribute("tabindex", "-1");
    expect(button).toHaveAttribute("aria-hidden", "true");
  });

  it("add() leaves an already staged node in place and says so", () => {
    const store = createTestStore([NODE_ID]);
    renderButton(store, <AddByKey />);

    fireEvent.click(screen.getByText("add by key"));

    expect(store.getState().nodesSlice.originNodeIds).toEqual([NODE_ID]);
    expect(screen.getByText(/Already an origin/)).toBeInTheDocument();
  });

  it("add() never removes, even when called twice before a rerender", () => {
    const store = createTestStore([]);
    const AddTwice = () => {
      const { add } = useOriginNodes();
      return (
        <button type="button" onClick={() => [add(NODE_ID), add(NODE_ID)]}>
          add twice
        </button>
      );
    };
    renderButton(store, <AddTwice />);

    fireEvent.click(screen.getByText("add twice"));

    expect(store.getState().nodesSlice.originNodeIds).toEqual([NODE_ID]);
    expect(screen.getAllByText(/Added as origin/)).toHaveLength(1);
    expect(screen.getByText("Already an origin.")).toBeInTheDocument();
  });
});
