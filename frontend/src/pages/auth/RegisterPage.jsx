import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Briefcase, UserRound } from "lucide-react";
import Button from "../../components/ui/Button.jsx";
import TextField from "../../components/ui/TextField.jsx";
import Alert from "../../components/ui/Alert.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getErrorMessage, getFieldErrors } from "../../services/api.js";
import { homeForRole } from "../../utils/roles.js";

const ROLES = [
  { value: "CUSTOMER", title: "I need a service", detail: "Post a problem and get offers", icon: UserRound },
  { value: "PROVIDER", title: "I offer services", detail: "Register your business", icon: Briefcase },
];

const EMPTY = { fullName: "", businessName: "", email: "", phone: "", password: "", confirmPassword: "" };

function validateLocally(form, role) {
  const e = {};
  if (form.fullName.trim().length < 2) e.fullName = "Enter your full name";
  if (role === "PROVIDER" && form.businessName.trim().length < 2) e.businessName = "Enter your business name";
  if (!form.email.trim() && !form.phone.trim()) e.email = "Enter an email address or phone number";
  if (form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = "Enter a valid email address";
  if (form.password.length < 8) e.password = "Use at least 8 characters";
  if (form.confirmPassword !== form.password) e.confirmPassword = "Passwords do not match";
  return e;
}

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [role, setRole] = useState(params.get("as") === "provider" ? "PROVIDER" : "CUSTOMER");
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    const local = validateLocally(form, role);
    setErrors(local);
    setFormError("");
    if (Object.keys(local).length) return;

    const body = { fullName: form.fullName, email: form.email, phone: form.phone, password: form.password };
    if (role === "PROVIDER") body.businessName = form.businessName;

    setSubmitting(true);
    try {
      const session = await register(role, body);
      navigate(homeForRole(session.user.role), { replace: true });
    } catch (error) {
      setErrors(getFieldErrors(error));
      setFormError(getErrorMessage(error));
      setSubmitting(false);
    }
  }

  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Create your account</h1>

      <fieldset className="mt-6">
        <legend className="mb-2 text-sm font-medium">How will you use ProntoGo?</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ROLES.map(({ value, title, detail, icon: Icon }) => {
            const selected = role === value;
            return (
              <label
                key={value}
                className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors ${selected ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-line bg-white hover:border-slate-300"}`}
              >
                <input
                  type="radio"
                  name="role"
                  value={value}
                  checked={selected}
                  onChange={() => setRole(value)}
                  className="sr-only"
                />
                <Icon aria-hidden="true" className={`h-5 w-5 shrink-0 ${selected ? "text-brand-600" : "text-ink-muted"}`} />
                <span>
                  <span className="block text-sm font-semibold">{title}</span>
                  <span className="block text-xs text-ink-secondary">{detail}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <Alert type="error">{formError}</Alert>
        <TextField label="Full name" name="fullName" autoComplete="name" value={form.fullName} onChange={update("fullName")} error={errors.fullName} />
        {role === "PROVIDER" && (
          <TextField label="Business name" name="businessName" autoComplete="organization" value={form.businessName} onChange={update("businessName")} error={errors.businessName} />
        )}
        <TextField label="Email" name="email" type="email" autoComplete="email" value={form.email} onChange={update("email")} error={errors.email} />
        <TextField
          label="Phone number"
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          placeholder="03001234567"
          hint="Email or phone is required. You can log in with either."
          value={form.phone}
          onChange={update("phone")}
          error={errors.phone}
        />
        <TextField label="Password" name="password" type="password" autoComplete="new-password" hint="At least 8 characters" value={form.password} onChange={update("password")} error={errors.password} />
        <TextField label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={update("confirmPassword")} error={errors.confirmPassword} />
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
