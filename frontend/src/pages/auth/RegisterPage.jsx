import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ArrowRight, Check, LockKeyhole, Store, UserRound, Wrench, AtSign } from "lucide-react";
import PasswordToggle from "../../components/PasswordToggle.jsx";
import Button from "../../components/ui/Button.jsx";
import TextField from "../../components/ui/TextField.jsx";
import Alert from "../../components/ui/Alert.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getErrorMessage, getFieldErrors } from "../../services/api.js";
import { homeForRole } from "../../utils/roles.js";

const ROLES = [
  { value: "CUSTOMER", title: "I need a service", text: "Get offers from verified pros near you", icon: Wrench },
  { value: "PROVIDER", title: "I offer services", text: "Run your business and get new customers", icon: Store },
];

// Simple guidance only; the server enforces the real rule (8+ characters).
function strength(pw) {
  if (!pw) return null;
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;
  if (pw.length < 8) return { label: "Too short", bars: 1, cls: "bg-red-500" };
  return score >= 4 ? { label: "Strong", bars: 4, cls: "bg-teal" } : score >= 3 ? { label: "Good", bars: 3, cls: "bg-brand-600" } : { label: "Fair", bars: 2, cls: "bg-accent" };
}

function validateLocally(form) {
  const e = {};
  if (form.fullName.trim().length < 2) e.fullName = "Enter your full name";
  const contact = form.contact.trim();
  if (!contact) e.contact = "Enter your email or phone number";
  else if (contact.includes("@") ? !/^\S+@\S+\.\S+$/.test(contact) : contact.replace(/\D/g, "").length < 10) {
    e.contact = "Enter a valid email or mobile number, e.g. 03001234567";
  }
  if (form.password.length < 8) e.password = "Use at least 8 characters";
  return e;
}

// Sign-up is three fields. Everything else is collected after login.
export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [role, setRole] = useState(params.get("as") === "provider" ? "PROVIDER" : "CUSTOMER");
  const [form, setForm] = useState({ fullName: "", contact: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    const local = validateLocally(form);
    setErrors(local);
    setFormError("");
    if (Object.keys(local).length) return;

    setSubmitting(true);
    try {
      const session = await register(role, form);
      navigate(session.user.role === "PROVIDER" ? "/provider/setup" : homeForRole(session.user.role), { replace: true });
    } catch (error) {
      setErrors(getFieldErrors(error));
      setFormError(getErrorMessage(error));
      setSubmitting(false);
    }
  }

  const pw = strength(form.password);
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight lg:text-[30px]">Create your account</h1>
      <p className="mt-1.5 text-ink-secondary">It takes less than a minute. Free for customers.</p>

      <div role="radiogroup" aria-label="Account type" className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:mt-5">
        {ROLES.map(({ value, title, text, icon: Icon }) => {
          const selected = role === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setRole(value)}
              className={`relative flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition-all sm:flex-col lg:gap-2 lg:p-3.5 ${selected ? "border-brand-500 bg-brand-50 shadow-brand" : "border-line/80 bg-white hover:-translate-y-px hover:border-brand-200"}`}
            >
              <span className={`grid h-11 w-11 shrink-0 lg:h-10 lg:w-10 place-items-center rounded-2xl ${selected ? "bg-brand-gradient text-white" : "bg-tone-lavender text-brand-600"}`}>
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-ink">{title}</span>
                <span className="mt-0.5 block text-xs leading-snug text-ink-secondary">{text}</span>
              </span>
              {selected && (
                <span className="absolute top-3 right-3 grid h-5 w-5 place-items-center rounded-full bg-brand-600 text-white">
                  <Check aria-hidden="true" className="h-3.5 w-3.5" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5 lg:mt-5 lg:space-y-4">
        <Alert type="error">{formError}</Alert>
        <TextField label="Full name" name="fullName" icon={UserRound} autoComplete="name" placeholder="e.g. Ali Khan" value={form.fullName} onChange={update("fullName")} error={errors.fullName} />
        <TextField
          label="Email or phone number"
          name="contact"
          icon={AtSign}
          autoComplete="username"
          inputMode="email"
          placeholder="you@example.com or 03001234567"
          value={form.contact}
          onChange={update("contact")}
          error={errors.contact}
        />
        <div>
          <TextField
            label="Password"
            name="password"
            icon={LockKeyhole}
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={form.password}
            onChange={update("password")}
            error={errors.password}
            trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
          />
          {pw && !errors.password && (
            <div className="mt-2 flex items-center gap-3" aria-live="polite">
              <div className="flex flex-1 gap-1">
                {[1, 2, 3, 4].map((i) => (
                  <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= pw.bars ? pw.cls : "bg-line"}`} />
                ))}
              </div>
              <span className="text-xs font-medium text-ink-secondary">{pw.label}</span>
            </div>
          )}
        </div>
        <Button type="submit" fullWidth loading={submitting} className="min-h-12 text-base">
          {submitting ? "Creating account…" : role === "PROVIDER" ? "Create business account" : "Create account"}
          {!submitting && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
        </Button>
        {role === "PROVIDER" && <p className="text-center text-xs text-ink-muted">Next you will add your business details and verification documents.</p>}
      </form>

      <p className="mt-7 text-center text-sm text-ink-secondary lg:mt-5">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
          Log in
        </Link>
      </p>
    </>
  );
}
