"use client";

import { useEffect, useState } from "react";
import { useShowRw } from "./RwFields";
import dynamic from "next/dynamic";
import "@uiw/react-md-editor/markdown-editor.css";
import "./prose.css";

// MDEditor accesses window/navigator, so it must be client-side only
const MDEditor = dynamic(() => import("@uiw/react-md-editor"), { ssr: false });

// The preview uses the public site's prose style (prose.css is the same file in web-apex),
// and, like the public site, ignores raw HTML.
const notRaw = (p) => (Array.isArray(p) ? p[0] : p)?.name !== "rehypeRaw";
export const PREVIEW = {
  className: "psf-prose",
  skipHtml: true,
  pluginsFilter: (type, plugins) => (type === "rehype" ? plugins.filter(notRaw) : plugins),
};

/** One Markdown field (single language) with the same live preview as the public page. */
export function MarkdownField({ value, onChange, height = 320, placeholder = "" }) {
  return (
    <div data-color-mode="light" className="psf-md-field">
      <MDEditor
        value={value || ""}
        onChange={(v) => onChange(v ?? "")}
        height={height}
        preview="live"
        previewOptions={PREVIEW}
        textareaProps={{ placeholder }}
      />
    </div>
  );
}

export default function MarkdownEditor({
  values, // { en: "", rw: "", fr: "" }
  onChange, // (newValues) => void
  uploadImage, // async (file) => { url, ... }   used by the toolbar button
  required = false,
  minHeight = 360,
}) {
  const [activeLang, setActiveLang] = useState("en");
  const [showRw] = useShowRw();
  useEffect(() => { if (!showRw && activeLang === "rw") setActiveLang("en"); }, [showRw, activeLang]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);

  function setLang(lang, value) {
    onChange({ ...values, [lang]: value ?? "" });
  }

  // Custom toolbar command that triggers our upload flow and inserts the
  // resulting markdown image syntax at the current cursor position.
  const imageUploadCommand = {
    name: "uploadImage",
    keyCommand: "uploadImage",
    buttonProps: {
      "aria-label": "Insert image (upload)",
      title: "Insert image (upload)",
    },
    icon: (
      <svg width="13" height="13" viewBox="0 0 20 20">
        <path
          fill="currentColor"
          d="M16 3H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1zM4 4h12v8.59l-3.3-3.3a1 1 0 0 0-1.4 0L8 12.59l-1.3-1.3a1 1 0 0 0-1.4 0L4 12.59V4zm0 12v-2l2-2 4 4H4zm12 0h-5.59l1.59-1.59L13.3 13.3l3.3 3.3V16z"
        />
      </svg>
    ),
    execute: async (state, api) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/jpeg,image/png,image/webp";
      input.onchange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadError(null);
        setUploading(true);
        try {
          const result = await uploadImage(file);
          const insertion = `![image](${result.url})`;
          api.replaceSelection(insertion);
        } catch (err) {
          setUploadError(
            err?.body?.detail || err?.message || "Image upload failed",
          );
        } finally {
          setUploading(false);
        }
      };
      input.click();
    },
  };

  return (
    <div className="psf-multilang" style={{ gridColumn: "1 / -1" }}>
      <div className="psf-md-editor__lang-tabs">
        {[
          { code: "en", label: "🇬🇧 English" + (required ? " (required)" : "") },
          { code: "rw", label: "🇷🇼 Kinyarwanda" },
          { code: "fr", label: "🇫🇷 Français" },
        ].map(({ code, label }) => (
          <button
            key={code}
            type="button"
            data-lang={code}
            className={`psf-md-editor__tab ${activeLang === code ? "psf-md-editor__tab--active" : ""}`}
            onClick={() => setActiveLang(code)}
          >
            {label}
          </button>
        ))}
        {uploading && (
          <span className="psf-md-editor__uploading">Uploading…</span>
        )}
      </div>

      {uploadError && (
        <div
          className="psf-auth__alert psf-auth__alert--error"
          style={{ margin: 0 }}
        >
          {uploadError}
        </div>
      )}

      <div data-color-mode="light">
        {["en", "rw", "fr"].map((code) => (
          <div
            key={code}
            data-lang={code}
            style={{ display: activeLang === code ? "block" : "none" }}
          >
            <MDEditor
              value={values?.[code] || ""}
              onChange={(val) => setLang(code, val)}
              height={minHeight}
              preview="live"
              previewOptions={PREVIEW}
              extraCommands={uploadImage ? [imageUploadCommand] : undefined}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
