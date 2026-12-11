import { Eye, EyeOff } from "lucide-react";

export default function PasswordToggle({ shown, onToggle }) {
  return (
    <button type="button" onClick={onToggle} aria-label={shown ? "Hide password" : "Show password"} className="grid h-11 w-11 place-items-center rounded-full text-ink-muted transition-colors hover:bg-page hover:text-ink">
      {shown ? <EyeOff aria-hidden="true" className="h-5 w-5" /> : <Eye aria-hidden="true" className="h-5 w-5" />}
    </button>
  );
}
