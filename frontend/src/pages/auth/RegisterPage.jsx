import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Briefcase, Eye, EyeOff, UserRound } from "lucide-react";
import Button from "../../components/ui/Button.jsx";
import TextField from "../../components/ui/TextField.jsx";
import Alert from "../../components/ui/Alert.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getErrorMessage, getFieldErrors } from "../../services/api.js";
import { homeForRole } from "../../utils/roles.js";

const ROLES = [
  { value: "CUSTOMER", title: "I need a service", icon: UserRound },
  { value: "PROVIDER", title: "I offer services", icon: Briefcase },
];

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

  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Create your account</h1>

      <div role="radiogroup" aria-label="Account type" className="mt-6 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
        {ROLES.map(({ value, title, icon: Icon }) => {
          const selected = role === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setRole(value)}
              className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold transition-colors ${selected ? "bg-white text-brand-700 shadow-sm" : "text-ink-secondary hover:text-ink"}`}
            >
              <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span className="truncate">{title}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <Alert type="error">{formError}</Alert>
        <TextField label="Full name" name="fullName" autoComplete="name" value={form.fullName} onChange={update("fullName")} error={errors.fullName} />
        <TextField
          label="Email or phone number"
          name="contact"
          autoComplete="username"
          inputMode="email"
          placeholder="you@example.com or 03001234567"
          value={form.contact}
          onChange={update("contact")}
          error={errors.contact}
        />
        <div className="relative">
          <TextField
            label="Password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            hint="At least 8 characters"
            value={form.password}
            onChange={update("password")}
            error={errors.password}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute top-7 right-1 grid h-11 w-11 place-items-center text-ink-muted hover:text-ink"
          >
            {showPassword ? <EyeOff aria-hidden="true" className="h-5 w-5" /> : <Eye aria-hidden="true" className="h-5 w-5" />}
          </button>
        </div>
        <Button type="submit" fullWidth loading={submitting}>
          {submitting ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-secondary">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
          Log in
        </Link>
      </p>
    </>
  );
}
