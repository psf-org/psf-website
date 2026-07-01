import Image from "next/image";
import Icon from "@/components/common/Icon";
import "./PersonCard.css";

export default function PersonCard({ person, variant = "default" }) {
  return (
    <div className={`pc pc--${variant}`}>
      <div className="pc__photo-wrap">
        {person.photo ? (
          <Image
            src={person.photo}
            alt={person.name}
            width={220}
            height={220}
            className="pc__photo"
          />
        ) : (
          <div className="pc__photo pc__photo--blank">
            <Icon name="user" size={56} color="#94a3b8" />
          </div>
        )}
      </div>
      <h3 className="pc__name">{person.name}</h3>
      <p className="pc__position">{person.position}</p>
      {person.bio && variant === "expanded" && (
        <p className="pc__bio">{person.bio}</p>
      )}
    </div>
  );
}
