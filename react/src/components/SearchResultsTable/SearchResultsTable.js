import collMaps from "assets/nlm-ckn-collection-maps.json";
import AddToGraphButton from "components/AddToGraphButton";
import NodeLabel from "components/NodeLabel";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getColorForCollection, getMatchReason } from "utils";

/**
 * SearchResultsTable component.
 * Displays a list of search results as the listbox of the search combobox.
 */

const SearchResultsTable = ({
  searchResults,
  isLoading = false,
  error = false,
  highlightedIndex = -1,
  listboxId,
  optionId = () => undefined,
  query = "",
}) => {
  const navigate = useNavigate();
  const collectionMaps = useMemo(() => new Map(collMaps.maps), []);
  const expandAmount = 20;
  const [displayLimit, setDisplayLimit] = useState(expandAmount);

  const listRef = useRef(null);
  const reasonIdPrefix = useId();

  // Before paint, so the new results never show at the old scroll position.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset display when results change
  useLayoutEffect(() => {
    setDisplayLimit(expandAmount);
    // jsdom has no scrollTo. Instant: every element scrolls smoothly by default.
    listRef.current?.scrollTo?.({ top: 0, behavior: "instant" });
  }, [searchResults]);

  // The highlight can move past the rows shown so far; show up to it.
  const highlightedRef = useRef(null);
  const visibleCount = Math.max(displayLimit, highlightedIndex + 1);
  useEffect(() => {
    if (highlightedIndex < 0) return;
    setDisplayLimit((limit) => Math.max(limit, highlightedIndex + 1));
    // Instant: the app's smooth scrolling falls behind a held arrow key.
    highlightedRef.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [highlightedIndex]);

  const handleScroll = (e) => {
    const { scrollTop, scrollHeight, clientHeight } = e.target;
    const threshold = 20;

    if (searchResults && searchResults.length > 0 && displayLimit < searchResults.length) {
      if (scrollHeight - scrollTop - clientHeight < threshold) {
        const newLimit = Math.min(displayLimit + expandAmount, searchResults.length);
        setDisplayLimit(newLimit);
      }
    }
  };

  if (!Array.isArray(searchResults) || searchResults.length === 0) {
    let message = "No results found";
    if (error) message = "Search failed. Try again.";
    else if (isLoading) message = "Searching...";
    return <div className="no-results-message">{message}</div>;
  }

  return (
    <div
      ref={listRef}
      id={listboxId}
      role="listbox"
      aria-label="Search results"
      // Browsers put a scrollable element in the tab order; the combobox
      // input already moves through the list.
      tabIndex={-1}
      className="unified-search-results-list"
      onScroll={handleScroll}
    >
      {searchResults.slice(0, visibleCount).map((item, index) => {
        let collectionKey = "";
        let collectionDisplayName = "Unknown";

        if (item._id && typeof item._id === "string") {
          const parts = item._id.split("/");
          if (parts.length > 0) {
            collectionKey = parts[0];
            collectionDisplayName =
              collectionMaps.get(collectionKey)?.display_name || collectionKey;
          }
        }

        const tagBackgroundColor = getColorForCollection(collectionKey);

        const isDarkBackground = (color) => {
          if (!color) return false;
          const hex = color.replace("#", "");
          if (hex.length !== 3 && hex.length !== 6) return false;
          const r = Number.parseInt(
            hex.length === 3 ? hex.substring(0, 1).repeat(2) : hex.substring(0, 2),
            16,
          );
          const g = Number.parseInt(
            hex.length === 3 ? hex.substring(1, 2).repeat(2) : hex.substring(2, 4),
            16,
          );
          const b = Number.parseInt(
            hex.length === 3 ? hex.substring(2, 3).repeat(2) : hex.substring(4, 6),
            16,
          );
          return r * 0.299 + g * 0.587 + b * 0.114 < 140;
        };

        const tagTextColor = isDarkBackground(tagBackgroundColor)
          ? "var(--color-text-on-dark, #ffffff)"
          : "var(--color-text, #212121)";

        const reason = getMatchReason(item);
        const reasonId = `${reasonIdPrefix}-reason-${index}`;

        return (
          // The row is the pointer target. Keys reach the option through the
          // combobox input (aria-activedescendant), so nothing here takes focus,
          // and the actions sit beside the option because an option may not
          // contain controls.
          // biome-ignore lint/a11y/useKeyWithClickEvents: see above
          // biome-ignore lint/a11y/noStaticElementInteractions: see above
          <div
            key={item._id || index}
            ref={index === highlightedIndex ? highlightedRef : null}
            className={`result-item-row-link ${index === highlightedIndex ? "highlighted" : ""}`}
            onClick={() => navigate(`/collections/${item._id}`)}
          >
            <div className="item-text">
              {/* biome-ignore lint/a11y/useFocusableInteractive: see above */}
              <div
                role="option"
                id={optionId(index)}
                aria-selected={index === highlightedIndex}
                aria-describedby={reason ? reasonId : undefined}
                className="item-label-area"
              >
                <NodeLabel item={item} highlight={query} />
              </div>
              {reason && (
                <div id={reasonId} className="item-match-reason">
                  {reason}
                </div>
              )}
            </div>
            <div className="item-meta-actions" aria-hidden="true">
              <Link
                to={`/collections/${collectionKey}`}
                className="item-collection-tag"
                style={{
                  backgroundColor: tagBackgroundColor,
                  color: tagTextColor,
                  textDecoration: "none",
                }}
                onClick={(e) => e.stopPropagation()}
                tabIndex={-1}
              >
                {collectionDisplayName}
              </Link>
              <AddToGraphButton nodeId={item._id} tabIndex={-1} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default SearchResultsTable;
