import { useCallback } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { Link } from "react-router-dom";
import { addNodesToSlice, toggleNodesSliceItem } from "../../store/nodesSlice";
import { useToast } from "../Toast";

/**
 * Graph origin nodes, with a toast whenever one is added.
 * `toggle` adds or removes a node; `add` only adds, and says so if the node is
 * already an origin.
 */
export const useOriginNodes = () => {
  const dispatch = useDispatch();
  const store = useStore();
  const { showToast } = useToast();
  const originNodeIds = useSelector((state) => state.nodesSlice.originNodeIds);

  const showAdded = useCallback(
    () =>
      showToast(
        <>
          Added as origin. <Link to="/graph">View Graph</Link>
        </>,
      ),
    [showToast],
  );

  const toggle = useCallback(
    (nodeId) => {
      if (!originNodeIds.includes(nodeId)) showAdded();
      dispatch(toggleNodesSliceItem(nodeId));
    },
    [dispatch, originNodeIds, showAdded],
  );

  // Reads the store at call time, so a second call before this hook rerenders
  // sees the first one's node.
  const add = useCallback(
    (nodeId) => {
      if (store.getState().nodesSlice.originNodeIds.includes(nodeId)) {
        showToast("Already an origin.");
        return;
      }
      showAdded();
      dispatch(addNodesToSlice(nodeId));
    },
    [dispatch, store, showAdded, showToast],
  );

  return { originNodeIds, toggle, add };
};

/**
 * A  button to add or remove a node from the graph list.
 * It displays an icon-only state by default, with option for text passed in props.
 * @param {string} nodeId - The ID of the node this button controls.
 * @param {string} [text] - Optional text to display next to the icon.
 * Other props (e.g. tabIndex, aria-hidden) go to the button.
 */
const AddToGraphButton = ({ nodeId, text, ...buttonProps }) => {
  const { originNodeIds, toggle } = useOriginNodes();
  const isAdded = originNodeIds.includes(nodeId);

  const handleToggle = (e) => {
    // Stop the click from propagating to a parent link or element.
    e.preventDefault();
    e.stopPropagation();
    toggle(nodeId);
  };

  // Adjust class if text is present.
  const buttonClass = `add-to-graph-button ${isAdded ? "added" : ""} ${text ? "has-text" : ""}`;

  return (
    <button
      {...buttonProps}
      type="button"
      className={buttonClass}
      onClick={handleToggle}
      title={isAdded ? "Remove as origin" : "Add as origin"}
    >
      {/* Icon target */}
      <span className="icon-container" />
      {/* Render text if prop provided */}
      {text && <span className="text-container">{text}</span>}
    </button>
  );
};

export default AddToGraphButton;
