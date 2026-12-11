import { useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";

function formatPhone(p) {
  return p?.startsWith("+92") ? `0${p.slice(3)}` : p;
}

// Shown once after creating a worker or resetting their password.
export default function CredentialsCard({ name, phone, password }) {
  const [copied, setCopied] = useState(false);
  const text = `ProntoGo login for ${name}\nPhone: ${formatPhone(phone)}\nPassword: ${password}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="rounded-3xl bg-tone-lavender p-4 sm:p-5">
      <div className="flex items-center gap-2 text-brand-700">
        <KeyRound aria-hidden="true" className="h-5 w-5" />
        <h2 className="font-semibold">Login details for {name}</h2>
      </div>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-base">
        <dt className="text-ink-secondary">Phone</dt>
        <dd className="font-semibold">{formatPhone(phone)}</dd>
        <dt className="text-ink-secondary">Password</dt>
        <dd className="font-mono text-lg font-bold tracking-wider">{password}</dd>
      </dl>
      <p className="mt-3 text-sm text-ink-secondary">
        Give these details to {name.split(" ")[0]}. This password is shown only once. They can change it after logging in.
      </p>
      <button type="button" onClick={copy} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-line/80 bg-white px-5 text-sm font-semibold transition-colors hover:bg-brand-50 hover:text-brand-700">
        {copied ? <Check aria-hidden="true" className="h-4 w-4 text-teal" /> : <Copy aria-hidden="true" className="h-4 w-4" />}
        {copied ? "Copied" : "Copy details"}
      </button>
    </div>
  );
}
