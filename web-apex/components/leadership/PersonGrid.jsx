import PersonCard from "./PersonCard";
import "./PersonGrid.css";
// variant: "default" (staff), "board" (Board members) or "lead" (CEO / Deputy CEO). See PersonCard.css.
export default function PersonGrid({ people = [], cols = 3, variant = "default" }) {
if (!people || people.length === 0) return null;
return (
<div className={`pg pg--cols-${cols}`}>
{people.map((p, i) => (
<PersonCard
key={p.user_id || p.username || `${p.name}-${i}`}
person={p}
variant={variant}
/>
))}
</div>
);
}
