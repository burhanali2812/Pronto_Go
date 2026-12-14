import { useState } from "react";
import { Link } from "react-router";
import { BadgeCheck, Building2, KeyRound, Mail, Phone, UserRound } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import * as authApi from "../services/auth.service.js";
import { getErrorMessage, getFieldErrors } from "../services/api.js";
import Card from "../components/ui/Card.jsx";
import TextField from "../components/ui/TextField.jsx";
import Button from "../components/ui/Button.jsx";
import Alert from "../components/ui/Alert.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import { PHONE_ERROR, PHONE_HINT, formatPhone, isValidPhone, phoneFieldProps, phoneInput } from "../utils/phone.js";

const ROLE_LABEL = { CUSTOMER: "Customer", PROVIDER: "Service provider", WORKER: "Worker", ADMIN: "Administrator" };

function SectionTitle({ icon: Icon, title, text, children }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-tone-lavender text-brand-600">
          <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
        </span>
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="text-sm text-ink-muted">{text}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

const PHONE_FIELDS = ["phone", "businessPhone"];

// Small hook: form state + submit lifecycle with field errors and feedback.
function useForm(initial, submit) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [saving, setSaving] = useState(false);

  const bind = (field) => ({
    name: field,
    value: values[field] ?? "",
    onChange: (e) => setValues((v) => ({ ...v, [field]: PHONE_FIELDS.includes(field) ? phoneInput(e.target.value) : e.target.value })),
    error: errors[field],
  });

  async function onSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    setFeedback({ type: "", text: "" });
    try {
      const message = await submit(values, setValues);
      setFeedback({ type: "success", text: message });
    } catch (error) {
      if (error.local) setErrors(error.local);
      else {
        setErrors(getFieldErrors(error));
        setFeedback({ type: "error", text: getErrorMessage(error) });
      }
    } finally {
      setSaving(false);
    }
  }

  return { bind, onSubmit, feedback, saving };
}

function PersonalDetails() {
  const { user, setSession } = useAuth();
  const form = useForm({ fullName: user.fullName, email: user.email ?? "", phone: formatPhone(user.phone) }, async (values) => {
    if (values.phone && !isValidPhone(values.phone)) throw Object.assign(new Error(PHONE_ERROR), { local: { phone: PHONE_ERROR } });
    const updated = await authApi.updateMe(values);
    setSession((s) => ({ ...s, user: updated }));
    return "Your details were saved.";
  });

  return (
    <Card>
      <SectionTitle icon={UserRound} title="Personal details" text="Your name and how we reach you." />
      <form onSubmit={form.onSubmit} noValidate className="space-y-4">
        <Alert type={form.feedback.type || "info"}>{form.feedback.text}</Alert>
        <TextField label="Full name" required autoComplete="name" {...form.bind("fullName")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Email" type="email" autoComplete="email" {...form.bind("email")} />
          <TextField label="Phone number" {...phoneFieldProps} hint={PHONE_HINT} {...form.bind("phone")} />
        </div>
        <Button type="submit" loading={form.saving} className="w-full sm:w-auto">
          Save details
        </Button>
      </form>
    </Card>
  );
}

function BusinessDetails() {
  const { provider, setSession } = useAuth();
  const form = useForm(
    {
      businessName: provider.businessName ?? "",
      businessPhone: formatPhone(provider.businessPhone),
      description: provider.description ?? "",
    },
    async (values) => {
      if (values.businessPhone && !isValidPhone(values.businessPhone)) {
        throw Object.assign(new Error(PHONE_ERROR), { local: { businessPhone: PHONE_ERROR } });
      }
      const updated = await authApi.updateProviderProfile(values);
      setSession((s) => ({ ...s, provider: updated }));
      return "Business details saved.";
    },
  );

  return (
    <Card>
      <SectionTitle icon={Building2} title="Business details" text="Shown to customers on your offers and shop page.">
        <Link to="/provider/setup?step=business" className="inline-flex min-h-9 items-center text-sm font-semibold text-brand-600 hover:text-brand-700">
          Edit services and location
        </Link>
      </SectionTitle>
      <form onSubmit={form.onSubmit} noValidate className="space-y-4">
        <Alert type={form.feedback.type || "info"}>{form.feedback.text}</Alert>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Business name" required autoComplete="organization" {...form.bind("businessName")} />
          <TextField label="Business phone" {...phoneFieldProps} autoComplete="off" hint={PHONE_HINT} {...form.bind("businessPhone")} />
        </div>
        <TextField label="Description" as="textarea" rows={3} maxLength={1000} hint="Optional. Tell customers what you do best." {...form.bind("description")} />
        <Button type="submit" loading={form.saving} className="w-full sm:w-auto">
          Save business details
        </Button>
      </form>
    </Card>
  );
}

function ChangePassword() {
  const form = useForm({ currentPassword: "", newPassword: "", confirmPassword: "" }, async (values, setValues) => {
    if (values.newPassword !== values.confirmPassword) {
      throw Object.assign(new Error(), { local: { confirmPassword: "Passwords do not match" } });
    }
    await authApi.changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword });
    setValues({ currentPassword: "", newPassword: "", confirmPassword: "" });
    return "Password updated.";
  });

  return (
    <Card>
      <SectionTitle icon={KeyRound} title="Change password" text="Use at least 8 characters you don't use elsewhere." />
      <form onSubmit={form.onSubmit} noValidate className="space-y-4">
        <Alert type={form.feedback.type || "info"}>{form.feedback.text}</Alert>
        <TextField label="Current password" required type="password" autoComplete="current-password" {...form.bind("currentPassword")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="New password" required type="password" autoComplete="new-password" hint="At least 8 characters" {...form.bind("newPassword")} />
          <TextField label="Confirm new password" required type="password" autoComplete="new-password" {...form.bind("confirmPassword")} />
        </div>
        <Button type="submit" variant="secondary" loading={form.saving} className="w-full sm:w-auto">
          Update password
        </Button>
      </form>
    </Card>
  );
}

function IdentityCard({ user, provider }) {
  const initials = user.fullName
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <div className="overflow-hidden rounded-3xl border border-line/70 bg-surface shadow-card">
      <div className="h-16 bg-hero" />
      <div className="-mt-8 px-5 pb-5">
        <span aria-hidden="true" className="grid h-16 w-16 place-items-center rounded-full bg-surface text-xl font-bold text-brand-600 ring-4 ring-surface shadow-card">
          {initials}
        </span>
        <p className="mt-3 text-lg font-semibold break-words">{user.fullName}</p>
        <p className="text-sm text-ink-muted">{ROLE_LABEL[user.role] ?? user.role}</p>
        <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm text-ink-secondary">
          {user.email && (
            <div className="flex min-w-0 items-center gap-2">
              <dt className="sr-only">Email</dt>
              <Mail aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-muted" />
              <dd className="truncate">{user.email}</dd>
            </div>
          )}
          {user.phone && (
            <div className="flex items-center gap-2">
              <dt className="sr-only">Phone</dt>
              <Phone aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-muted" />
              <dd>{formatPhone(user.phone)}</dd>
            </div>
          )}
          {provider && (
            <div className="flex min-w-0 items-center gap-2">
              <dt className="sr-only">Business</dt>
              <Building2 aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-muted" />
              <dd className="truncate">{provider.businessName || "Business name not set"}</dd>
            </div>
          )}
          {provider?.verificationStatus === "APPROVED" && (
            <div className="flex items-center gap-2 text-teal">
              <dt className="sr-only">Verification</dt>
              <BadgeCheck aria-hidden="true" className="h-4 w-4 shrink-0" />
              <dd className="font-medium">Verified business</dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { user, provider } = useAuth();
  const isProvider = user.role === "PROVIDER" && provider;
  return (
    <div className="max-w-6xl">
      <PageHeader icon={UserRound}
        title="Profile" subtitle="Manage your account details and password." />
      <div className="grid items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-24">
          <IdentityCard user={user} provider={isProvider ? provider : null} />
        </aside>
        <div className="min-w-0 space-y-5">
          <PersonalDetails />
          {isProvider && <BusinessDetails />}
          <ChangePassword />
        </div>
      </div>
    </div>
  );
}
