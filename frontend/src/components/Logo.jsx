import LogoMark from "./LogoMark.jsx";
import { useTheme } from "../utils/theme.js";

// Official ProntoGo logo (files in public/brand). `light` for dark backgrounds, `compact` for top bars,
// Dark mode always uses the light artwork. `tagline` shows the full logo (height via `fullClass`) with "Find • Request • Get It Done" (phones get the short version).
export default function Logo({ className = "", light: onDark = false, compact = false, tagline = false, fullClass = "h-11" }) {
  const light = onDark || useTheme().theme === "dark";
  const sfx = light ? "-white" : "";
  const short = (
    <span className={`inline-flex items-center ${compact ? "gap-2" : "gap-2.5"}`}>
      <LogoMark light={light} className={`${compact ? "h-9" : "h-10"} w-auto shrink-0`} />
      <img src={`/brand/wordmark${sfx}.svg`} alt="" width="477" height="76" className={`${compact ? "h-[21px]" : "h-6"} w-auto`} />
    </span>
  );
  return (
    <span role="img" aria-label="ProntoGo" className={`inline-flex items-center ${className}`}>
      {tagline ? (
        <>
          <img src={`/brand/logo-full${sfx}.svg`} alt="" width="632" height="144" className={`${fullClass} w-auto max-sm:hidden`} />
          <span className="sm:hidden">{short}</span>
        </>
      ) : (
        short
      )}
    </span>
  );
}
