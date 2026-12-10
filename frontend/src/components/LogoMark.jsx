import { useId } from "react";

// ProntoGo mark (official artwork): gradient location pin with a white "P" and arrow.
// `light` uses the brighter gradient made for dark backgrounds.
const P_PATH =
  "M35 26H52A20 20 0 0 1 52 66H42V69A7 7 0 0 1 28 69V33A7 7 0 0 1 35 26Z M52.40 46.00L45.20 53.20L44.99 53.44L44.80 53.69L44.63 53.97L44.50 54.26L44.39 54.56L44.31 54.87L44.27 55.18L44.25 55.50L44.27 55.82L44.31 56.13L44.39 56.44L44.50 56.74L44.63 57.03L44.80 57.31L44.99 57.56L45.20 57.80L45.44 58.01L45.69 58.20L45.97 58.37L46.26 58.50L46.56 58.61L46.87 58.69L47.18 58.73L47.50 58.75L47.82 58.73L48.13 58.69L48.44 58.61L48.74 58.50L49.03 58.37L49.31 58.20L49.56 58.01L49.80 57.80L59.30 48.30L59.51 48.06L59.70 47.81L59.87 47.53L60.00 47.24L60.11 46.94L60.19 46.63L60.23 46.32L60.25 46.00L60.23 45.68L60.19 45.37L60.11 45.06L60.00 44.76L59.87 44.47L59.70 44.19L59.51 43.94L59.30 43.70L49.80 34.20L49.56 33.99L49.31 33.80L49.03 33.63L48.74 33.50L48.44 33.39L48.13 33.31L47.82 33.27L47.50 33.25L47.18 33.27L46.87 33.31L46.56 33.39L46.26 33.50L45.97 33.63L45.69 33.80L45.44 33.99L45.20 34.20L44.99 34.44L44.80 34.69L44.63 34.97L44.50 35.26L44.39 35.56L44.31 35.87L44.27 36.18L44.25 36.50L44.27 36.82L44.31 37.13L44.39 37.44L44.50 37.74L44.63 38.03L44.80 38.31L44.99 38.56L45.20 38.80Z";

export default function LogoMark({ className = "h-10 w-auto", light = false }) {
  const id = useId().replace(/:/g, "");
  const stops = light ? ["#60A5FA", "#3B82F6", "#1D4ED8"] : ["#3B8BFF", "#2563EB", "#1E3A8A"];
  return (
    <svg viewBox="6 2 88 108" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`pg-${id}`} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor={stops[0]} />
          <stop offset="0.5" stopColor={stops[1]} />
          <stop offset="1" stopColor={stops[2]} />
        </linearGradient>
      </defs>
      <path fill={`url(#pg-${id})`} d="M46.6 104.3L19.1 74.4A42 42 0 1 1 80.9 74.4L53.4 104.3Q50 108 46.6 104.3Z" />
      <path transform="matrix(1.1 0 0 1.1 -4 -5)" fill="#fff" fillRule="evenodd" d={P_PATH} />
    </svg>
  );
}
