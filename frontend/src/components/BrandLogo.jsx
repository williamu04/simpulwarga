import React from "react";

/**
 * Custom civic-tech SVG logomark for SimpulWarga:
 * Three Mount Lawu peaks (Hargo Dumilah, Hargo Dalem, Hargo Dumiling)
 * interlaced with a continuous woven knot (simpul) and central assembly node.
 */
export default function BrandLogo({ className = "h-10 w-10" }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Logo SimpulWarga SiagaLawu"
    >
      <rect width="48" height="48" rx="12" fill="#1B4332" />
      {/* Three Mount Lawu Peaks */}
      <path
        d="M7 31L16.5 16L22 24.5L24 21.5L26 24.5L31.5 14L41 31"
        stroke="#F7F5F0"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Central Peak Contour Highlight */}
      <path
        d="M19.5 23L24 13.5L28.5 23"
        stroke="#E9A825"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Continuous Woven Knot (Simpul) */}
      <path
        d="M9 34.5C13.5 34.5 16.5 38.5 24 38.5C31.5 38.5 34.5 34.5 39 34.5"
        stroke="#D95D39"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M14 38.5C18.5 35.5 29.5 35.5 34 38.5"
        stroke="#F7F5F0"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
      {/* Assembly Point Node */}
      <circle cx="24" cy="35.5" r="3.4" fill="#D95D39" stroke="#F7F5F0" strokeWidth="1.6" />
    </svg>
  );
}
