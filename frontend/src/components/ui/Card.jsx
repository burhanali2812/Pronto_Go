export default function Card({ className = "", children }) {
  return <section className={`rounded-xl border border-line bg-white p-4 shadow-sm sm:p-6 ${className}`}>{children}</section>;
}
