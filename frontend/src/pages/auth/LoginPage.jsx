import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ArrowRight, HardHat, LockKeyhole, UserRound } from "lucide-react";
import Button from "../../components/ui/Button.jsx";
import PasswordToggle from "../../components/PasswordToggle.jsx";
import TextField from "../../components/ui/TextField.jsx";
import Alert from "../../components/ui/Alert.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getErrorMessage, getFieldErrors } from "../../services/api.js";
import { homeForRole } from "../../utils/roles.js";
import { contactError } from "../../utils/phone.js";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ identifier: "", password: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    const next = {};
    const identifier = contactError(form.identifier);
    if (identifier) next.identifier = identifier;
    if (!form.password) next.password = "Enter your password";
    setErrors(next);
    setFormError("");
    if (Object.keys(next).length) return;

    setSubmitting(true);
    try {
      const session = await login({ identifier: form.identifier.trim(), password: form.password });
      const from = location.state?.from;
      navigate(from && from !== "/login" ? from : homeForRole(session.user.role), { replace: true });
    } catch (error) {
      setErrors(getFieldErrors(error));
      setFormError(getErrorMessage(error));
      setSubmitting(false);
    }
  }

  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight lg:text-[30px]">Welcome back 👋</h1>
      <p className="mt-2 text-ink-secondary">Log in to request services, send offers or see your jobs.</p>

      <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5 lg:mt-6 lg:space-y-4">
        <Alert type="error">{formError}</Alert>
        <TextField
          label="Email or phone number" required
          name="identifier"
          icon={UserRound}
          autoComplete="username"
          inputMode="email"
          placeholder="you@example.com or 03001234567"
          value={form.identifier}
          onChange={update("identifier")}
          error={errors.identifier}
        />
        <TextField
          label="Password" required
          name="password"
          icon={LockKeyhole}
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          placeholder="Your password"
          value={form.password}
          onChange={update("password")}
          error={errors.password}
          trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
        />
        <Button type="submit" fullWidth loading={submitting} className="min-h-12 text-base">
          {submitting ? "Logging in…" : "Log in"}
          {!submitting && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
        </Button>
      </form>

      <div className="my-7 flex items-center lg:my-5 gap-3 text-xs font-medium tracking-wide text-ink-muted uppercase">
        <span className="h-px flex-1 bg-line" /> New to ProntoGo? <span className="h-px flex-1 bg-line" />
      </div>
      <Link to="/register" className="flex min-h-12 items-center justify-center rounded-full border border-line/80 bg-surface font-semibold text-ink shadow-card transition-all hover:-translate-y-px hover:border-brand-200 hover:bg-brand-50">
        Create a free account
      </Link>

      <p className="mt-6 flex items-start gap-3 rounded-2xl bg-peach/60 p-3.5 text-sm text-peach-ink lg:mt-5">
        <HardHat aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
        <span>
          <span className="font-semibold">Workers:</span> log in with the phone number and password your provider gave you.
        </span>
      </p>
    </>
  );
}
