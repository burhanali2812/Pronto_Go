import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ArrowLeft, ArrowRight, AtSign, Check, KeyRound, LockKeyhole, Phone, Store, UserRound, Wrench } from "lucide-react";
import PasswordToggle from "../../components/PasswordToggle.jsx";
import Button from "../../components/ui/Button.jsx";
import TextField from "../../components/ui/TextField.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getErrorMessage, getFieldErrors } from "../../services/api.js";
import { homeForRole } from "../../utils/roles.js";
import { phoneFieldProps, phoneInput } from "../../utils/phone.js";
import { emailError, nameError, newPasswordError, phoneError } from "../../utils/validation.js";
import { sendSignupCode } from "../../services/auth.service.js";

const ROLES = [
  { value: "CUSTOMER", title: "I need a service", text: "Get offers from verified pros near you", icon: Wrench },
  { value: "PROVIDER", title: "I offer services", text: "Run your business and get new customers", icon: Store },
];

// Simple guidance only; the server enforces the real rule (8+ characters with a letter and a number).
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

const RESEND_SECONDS = 60;
const FORM_FIELDS = ["fullName", "email", "phone", "password"];

function validateLocally(form) {
  const checks = { fullName: nameError(form.fullName), email: emailError(form.email), phone: phoneError(form.phone), password: newPasswordError(form.password) };
  return Object.fromEntries(Object.entries(checks).filter(([, message]) => message));
}

// Sign-up: name, email, mobile number and password, then the code emailed by Supabase.
// Everything else is collected after login.
export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [role, setRole] = useState(params.get("as") === "provider" ? "PROVIDER" : "CUSTOMER");
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", password: "" });
  const [step, setStep] = useState("details"); // details → code
  const [code, setCode] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  // Blocks repeated taps at once: state updates are not instant, a ref is.
  const resendLock = useRef(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  async function createAccount(withCode) {
    const session = await register(role, { ...form, ...(withCode && { code: code.trim() }) });
    navigate(session.user.role === "PROVIDER" ? "/provider/setup" : homeForRole(session.user.role), { replace: true });
  }

  // Server errors on the details (e.g. email already used) send the user back to the form.
  function showError(error) {
    const fields = getFieldErrors(error);
    setErrors(fields);
    setFormError(getErrorMessage(error));
    if (FORM_FIELDS.some((f) => fields[f])) setStep("details");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const local = validateLocally(form);
    setErrors(local);
    setFormError("");
    if (Object.keys(local).length || resendLock.current) return;

    resendLock.current = true;
    setSubmitting(true);
    try {
      const { codeRequired } = await sendSignupCode(form);
      if (!codeRequired) return await createAccount(false); // codes switched off (development)
      setStep("code");
      setCode("");
      setResent(false);
      setResendIn(RESEND_SECONDS);
      setSubmitting(false);
    } catch (error) {
      showError(error);
      setSubmitting(false);
    } finally {
      resendLock.current = false;
    }
  }

  async function handleVerify(e) {
    e.preventDefault();
    setFormError("");
    if (!/^\d{6,10}$/.test(code.trim())) return setErrors({ code: "Enter the code from the email" });
    setErrors({});
    setSubmitting(true);
    try {
      await createAccount(true);
    } catch (error) {
      showError(error);
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (resendLock.current || resendIn > 0) return;
    resendLock.current = true;
    setResending(true);
    setResent(false);
    setFormError("");
    setErrors({});
    try {
      await sendSignupCode(form);
      setResendIn(RESEND_SECONDS);
      setResent(true);
    } catch (error) {
      showError(error);
    } finally {
      resendLock.current = false;
      setResending(false);
    }
  }

  if (step === "code") {
    return (
      <>
        <h1 className="text-3xl font-extrabold tracking-tight lg:text-[30px]">Check your email</h1>
        <p className="mt-1.5 text-ink-secondary">
          We sent a code to <span className="font-semibold text-ink">{form.email.trim().toLowerCase()}</span>. Enter it to finish creating your account.
        </p>
        <form onSubmit={handleVerify} noValidate className="mt-6 space-y-5">
          <Alert type="error">{formError}</Alert>
          {resent && !formError && <Alert type="success">A new code was sent. Use the newest code from your email.</Alert>}
          <TextField
            label="Code from the email" required
            name="code"
            icon={KeyRound}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            placeholder="Type the code from the email"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            error={errors.code}
            hint="Not there? Check your spam folder."
          />
          <Button type="submit" fullWidth loading={submitting} disabled={resending} className="min-h-12 text-base">
            {submitting ? "Creating account…" : "Verify and create account"}
          </Button>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <button type="button" onClick={() => setStep("details")} disabled={submitting || resending} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-ink-secondary hover:text-ink disabled:opacity-50">
              <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Change details
            </button>
            <button
              type="button"
              onClick={handleResend}
              disabled={submitting || resending || resendIn > 0}
              aria-busy={resending || undefined}
              className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand-600 hover:text-brand-700 disabled:cursor-not-allowed disabled:text-ink-muted"
            >
              {resending && <Spinner className="h-4 w-4" />}
              {resending ? "Sending a new code…" : resendIn > 0 ? `Send a new code in ${resendIn}s` : "Send a new code"}
            </button>
          </div>
        </form>
      </>
    );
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
              className={`relative flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition-all sm:flex-col lg:gap-2 lg:p-3.5 ${selected ? "border-brand-500 bg-brand-50 shadow-brand" : "border-line/80 bg-surface hover:-translate-y-px hover:border-brand-200"}`}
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
        <TextField label="Full name" required name="fullName" icon={UserRound} autoComplete="name" placeholder="e.g. Ali Khan" value={form.fullName} onChange={update("fullName")} error={errors.fullName} />
        <div className="grid gap-5 sm:grid-cols-2 lg:gap-4">
          <TextField label="Email" required name="email" type="email" icon={AtSign} autoComplete="email" inputMode="email" placeholder="you@example.com" value={form.email} onChange={update("email")} error={errors.email} />
          <TextField label="Mobile number" required name="phone" icon={Phone} {...phoneFieldProps} value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: phoneInput(e.target.value) }))} error={errors.phone} />
        </div>
        <div>
          <TextField
            label="Password" required
            name="password"
            icon={LockKeyhole}
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="8+ characters, letters and numbers"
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
          {submitting ? "Please wait…" : role === "PROVIDER" ? "Create business account" : "Create account"}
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
