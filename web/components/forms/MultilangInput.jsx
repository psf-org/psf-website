"use client";

export default function MultilangInput({
  label,
  type = "text",
  values,
  onChange,
  required = false,
  rows = 4,
}) {
  function setLang(lang, value) {
    onChange({ ...values, [lang]: value });
  }

  return (
    <div className="psf-multilang" style={{ gridColumn: "1 / -1" }}>
      <div className="psf-multilang__label">
        {label} {required && <span className="psf-multilang__required">*</span>}
      </div>
      {[
        { code: "en", flag: "🇬🇧", label: "English" },
        { code: "rw", flag: "🇷🇼", label: "Kinyarwanda" },
        { code: "fr", flag: "🇫🇷", label: "Français" },
      ].map(({ code, flag, label: langLabel }) => (
        <div key={code} className="psf-multilang__row">
          <div className="psf-multilang__flag">
            {flag} {code.toUpperCase()}
          </div>
          {type === "textarea" ? (
            <textarea
              className="fabric-input"
              rows={rows}
              placeholder={`${langLabel}${code === "en" && required ? " (required)" : " (optional)"}`}
              value={values?.[code] || ""}
              onChange={(e) => setLang(code, e.target.value)}
            />
          ) : (
            <input
              type={type}
              className="fabric-input"
              placeholder={`${langLabel}${code === "en" && required ? " (required)" : " (optional)"}`}
              value={values?.[code] || ""}
              onChange={(e) => setLang(code, e.target.value)}
            />
          )}
        </div>
      ))}
    </div>
  );
}
