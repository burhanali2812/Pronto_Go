import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import Button from "../../components/ui/Button.jsx";
import TextField from "../../components/ui/TextField.jsx";
import Alert from "../../components/ui/Alert.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getErrorMessage, getFieldErrors } from "../../services/api.js";
import { homeForRole } from "../../utils/roles.js";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ identifier: "", password: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    const next = {};
    if (!form.identifier.trim()) next.identifier = "Enter your email or phone number";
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
      <h1 className="text-2xl font-bold tracking-tight">Log in</h1>
      <p className="mt-1 text-ink-secondary">Welcome back to ProntoGo.</p>

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <Alert type="error">{formError}</Alert>
        <TextField
          label="Email or phone number"
          name="identifier"
          autoComplete="username"
          inputMode="email"
          placeholder="you@example.com or 03001234567"
          value={form.identifier}
          onChange={update("identifier")}
          error={errors.identifier}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={update("password")}
          error={errors.password}
        />
        <Button type="submit" fullWidth loading={submitting}>
          {submitting ? "Logging in…" : "Log in"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-secondary">
        New to ProntoGo?{" "}
        <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-700">
          Create an account
        </Link>
      </p>
      <p className="mt-2 text-center text-sm text-ink-muted">Workers: use the login details your provider gave you.</p>
    </>
  );
}
