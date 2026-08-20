"use client";

import Link from "next/link";
import Icon from "@/components/common/Icon";
import "./MegaMenu.css";

export default function MegaMenu({ item, onClose }) {
  return (
    <div className="mm" role="menu">
      <div className="mm__inner">
        {item.columns.map((col, ci) => (
          <div key={ci} className="mm__col">
            <h4 className="mm__col-title">{col.title}</h4>
            <ul className="mm__items">
              {col.items.map((it, ii) => (
                <li key={ii} className="mm__item">
                  {it.external ? (
                    <a
                      href={it.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mm__link"
                      onClick={onClose}
                    >
                      <span className="mm__link-label">{it.label}</span>
                      <Icon name="arrowUpRight" size={14} />
                    </a>
                  ) : it.comingSoon ? (
                    <span className="mm__link mm__link--disabled">
                      <span className="mm__link-label">{it.label}</span>
                      <span className="mm__badge">Coming soon</span>
                    </span>
                  ) : (
                    <Link href={it.href} className="mm__link" onClick={onClose}>
                      <span className="mm__link-label">{it.label}</span>
                      <Icon name="chevronRight" size={14} />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
