import { getBadges, getLabel, getTitle, highlightMatch } from "utils";

/**
 * An item's label, or its collection-prefixed title, followed by its badges.
 * Use it wherever the full name renders as markup; places that need plain text
 * (graph canvas labels, aria labels) keep calling getLabel.
 * `highlight` marks a search query in the label.
 */
const NodeLabel = ({ item, asTitle = false, highlight = "" }) => {
  const text = asTitle ? getTitle(item) : getLabel(item);
  return (
    <>
      {highlight
        ? highlightMatch(text, highlight).map((s, i) =>
            // biome-ignore lint/suspicious/noArrayIndexKey: segments never reorder
            s.match ? <mark key={i}>{s.text}</mark> : s.text,
          )
        : text}
      {getBadges(item).map((badge) => (
        <span key={badge.key} className="node-badge" title={badge.tooltip}>
          {badge.text}
        </span>
      ))}
    </>
  );
};

export default NodeLabel;
