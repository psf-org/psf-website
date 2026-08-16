import "./AssociationsList.css";

export default function AssociationsList({ associations = [], clusterName }) {
  return (
    <div>
      <div style={{ marginBottom: "var(--s-5)" }}>
        <h2>Member associations</h2>
        <p style={{ color: "var(--psf-ink-600)", marginTop: 8 }}>
          {associations.length} association
          {associations.length === 1 ? "" : "s"} active under the {clusterName}{" "}
          cluster.
        </p>
      </div>

      <div className="assoc-list">
        {associations.map((a) => (
          <div key={a.association_id} className="assoc-card">
            <div className="assoc-card__head">
              <h3 className="assoc-card__name">
                {a.association_name}
                {a.association_code && (
                  <span className="assoc-card__code">{a.association_code}</span>
                )}
              </h3>
              {a.is_featured && (
                <span className="assoc-card__featured">★ Featured</span>
              )}
            </div>

            {a.description && (
              <p className="assoc-card__desc">{a.description}</p>
            )}

            <div className="assoc-card__leader">
              <div className="assoc-card__leader-name">{a.leader_name}</div>
              <div className="assoc-card__leader-pos">
                {a.leader_position}
                {a.company_name && <> · {a.company_name}</>}
              </div>
            </div>

            <div className="assoc-card__contact">
              {a.email && <a href={`mailto:${a.email}`}>{a.email}</a>}
              {a.telephone && <a href={`tel:${a.telephone}`}>{a.telephone}</a>}
              {a.website_url && (
                <a
                  href={a.website_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Website ↗
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
