import React from "react";

/**
 * Official SimpulWarga / SiagaLawu brand logomark.
 * Supports `reversed` (Forest Pine rounded badge for headers/favicons)
 * and `only` (transparent light-surface logomark).
 */
export default function BrandLogo({ className = "h-11 w-11", variant = "reversed" }) {
  const src = variant === "only" ? "/logo_only.png" : "/logo_reversed.png";
  return (
    <img
      src={src}
      alt="Logo SimpulWarga SiagaLawu"
      className={`object-contain rounded-[12px] ${className}`}
    />
  );
}
