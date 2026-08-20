import PersonCard from "./PersonCard";
import "./PersonGrid.css";

/**
 * Responsive grid of person cards.
 *  cols: 2 | 3 (default 3)
 */
export default function PersonGrid({ people = [], cols = 3 }) {
  if (people.length === 0) return null;
  return (
    <div className={`pg pg--cols-${cols}`}>
      {people.map((p, i) => (
        <PersonCard key={`${p.name}-${i}`} person={p} />
      ))}
    </div>
  );
}
