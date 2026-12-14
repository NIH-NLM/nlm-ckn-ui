import { useId } from "react";

/**
 * Wires a search input as a WAI-ARIA combobox that controls a listbox of
 * results: https://www.w3.org/WAI/ARIA/apg/patterns/combobox/
 *
 * `search` is a useSearch object; its handleKeyDown keeps the arrow keys and
 * Escape. Enter calls `onChoose(result, event)` with the highlighted result, or
 * the first one when none is highlighted. Spread `inputProps` on the input,
 * give the listbox `listboxId` and each option `optionId(index)`.
 */
export const useSearchCombobox = (search, onChoose) => {
  const { query, results, isOpen, isLoading, highlightedIndex, handleKeyDown } = search;
  const listboxId = useId();
  const optionId = (index) => `${listboxId}-option-${index}`;
  const expanded = isOpen && query.trim() !== "" && results.length > 0;

  const onKeyDown = (e) => {
    if (e.key !== "Enter") {
      handleKeyDown(e);
      return;
    }
    // An Enter that confirms IME text (e.g. Japanese) is not a selection.
    if (e.nativeEvent.isComposing || isLoading || !expanded) return;
    const result = results[Math.max(highlightedIndex, 0)];
    if (!result) return;
    e.preventDefault();
    onChoose(result, e);
  };

  return {
    listboxId,
    optionId,
    inputProps: {
      role: "combobox",
      "aria-expanded": expanded,
      "aria-controls": expanded ? listboxId : undefined,
      "aria-autocomplete": "list",
      "aria-activedescendant":
        expanded && highlightedIndex >= 0 ? optionId(highlightedIndex) : undefined,
      onKeyDown,
    },
  };
};
