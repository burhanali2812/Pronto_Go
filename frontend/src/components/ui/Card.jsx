export default function Card({ className = "", children }) {
  return <section className={`rounded-[10px] border border-line bg-white p-5 shadow-card sm:p-6 ${className}`}>{children}</section>;
}
