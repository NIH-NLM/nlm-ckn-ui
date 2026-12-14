import NodeLabel from "components/NodeLabel";
import SearchAnnouncement from "components/SearchAnnouncement";
import { DEFAULT_GRAPH_TYPE } from "constants/index";
import { useSearch, useSearchCombobox } from "hooks";
import { useCallback, useEffect, useMemo, useRef } from "react";
import {
  collectionBadgeStyle,
  getCollectionColor,
  getCollectionDisplayName,
  getLabel,
  getMatchReason,
} from "utils";

const NodeSearchInput = ({ onSelectNode, existingNodeIds = [] }) => {
  const search = useSearch(DEFAULT_GRAPH_TYPE);
  const {
    query,
    setQuery,
    results,
    isOpen,
    setIsOpen,
    isLoading,
    error,
    highlightedIndex,
    containerRef,
    clearSearch,
  } = search;

  const existingSet = useMemo(() => new Set(existingNodeIds), [existingNodeIds]);

  // A node already in the phase stays listed but is not added again.
  const handleSelect = useCallback(
    (nodeId) => {
      if (existingSet.has(nodeId)) return;
      onSelectNode(nodeId);
      clearSearch();
    },
    [existingSet, onSelectNode, clearSearch],
  );

  const { inputProps, listboxId, optionId } = useSearchCombobox(search, (result) =>
    handleSelect(result._id),
  );

  // Keys move the highlight, not focus: keep it in view, also on reopening.
  // Instant: the app's smooth scrolling falls behind a held arrow key.
  const highlightedRef = useRef(null);
  useEffect(() => {
    if (isOpen && highlightedIndex >= 0) {
      highlightedRef.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
  }, [highlightedIndex, isOpen]);

  return (
    <div className="node-search-input" ref={containerRef}>
      <input
        type="text"
        {...inputProps}
        aria-label="Search for an origin node"
        placeholder="Search by name (e.g., dendritic cell)..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => {
          if (results.length > 0) setIsOpen(true);
        }}
      />
      <SearchAnnouncement query={query} results={results} isLoading={isLoading} error={error} />
      {isOpen && (
        <div className="node-search-dropdown">
          {isLoading && !results.length && <div className="node-search-status">Searching...</div>}
          {error && <div className="node-search-status">Search failed. Try again.</div>}
          {!isLoading && !error && results.length === 0 && query.trim() && (
            <div className="node-search-status">No results found</div>
          )}
          {results.length > 0 && (
            <div
              id={listboxId}
              role="listbox"
              aria-label="Search results"
              // Browsers put a scrollable element in the tab order; the
              // combobox input already moves through the list.
              tabIndex={-1}
              className="node-search-listbox"
            >
              {results.map((item, index) => {
                const nodeId = item._id;
                const alreadyAdded = existingSet.has(nodeId);
                const color = getCollectionColor(nodeId);
                const collectionName = getCollectionDisplayName(nodeId?.split("/")[0] || "");
                const label = getLabel(item);
                const reason = getMatchReason(item);
                const reasonId = `${optionId(index)}-reason`;
                return (
                  // Keys reach the option through the combobox input
                  // (aria-activedescendant), so the option never takes focus.
                  // biome-ignore lint/a11y/useKeyWithClickEvents: see above
                  // biome-ignore lint/a11y/useFocusableInteractive: see above
                  <div
                    key={nodeId}
                    id={optionId(index)}
                    ref={index === highlightedIndex ? highlightedRef : null}
                    role="option"
                    aria-selected={index === highlightedIndex}
                    aria-disabled={alreadyAdded}
                    aria-describedby={reason ? reasonId : undefined}
                    className={`node-search-result ${alreadyAdded ? "already-added" : ""} ${index === highlightedIndex ? "highlighted" : ""}`}
                    onClick={() => handleSelect(nodeId)}
                  >
                    <span
                      className="node-search-collection-badge"
                      style={collectionBadgeStyle(color)}
                    >
                      {collectionName}
                    </span>
                    <span className="node-search-text">
                      <span className="node-search-label" title={label}>
                        <NodeLabel item={item} highlight={query} />
                      </span>
                      {/* Read as the option's description, not again in its name. */}
                      {reason && (
                        <span id={reasonId} className="node-search-reason" aria-hidden="true">
                          {reason}
                        </span>
                      )}
                    </span>
                    <span className="node-search-id" title={nodeId}>
                      {nodeId}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default NodeSearchInput;
