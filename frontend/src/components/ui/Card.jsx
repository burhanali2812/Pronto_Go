export default function Card({ className = "", children }) {
  return <section className={`rounded-2xl border border-line/70 bg-surface p-5 shadow-card sm:p-6 ${className}`}>{children}</section>;
}
