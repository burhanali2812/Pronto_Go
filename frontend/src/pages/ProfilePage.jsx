import { useState } from "react";
import { Link } from "react-router";
import { useAuth } from "../context/AuthContext.jsx";
import * as authApi from "../services/auth.service.js";
import { getErrorMessage, getFieldErrors } from "../services/api.js";
import Card from "../components/ui/Card.jsx";
import TextField from "../components/ui/TextField.jsx";
import Button from "../components/ui/Button.jsx";
import Alert from "../components/ui/Alert.jsx";

// Small hook: form state + submit lifecycle with field errors and feedback.
function useForm(initial, submit) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [saving, setSaving] = useState(false);

  const bind = (field) => ({
    name: field,
    value: values[field] ?? "",
    onChange: (e) => setValues((v) => ({ ...v, [field]: e.target.value })),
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
  const form = useForm({ fullName: user.fullName, email: user.email ?? "", phone: user.phone ?? "" }, async (values) => {
    const updated = await authApi.updateMe(values);
    setSession((s) => ({ ...s, user: updated }));
    return "Your details were saved.";
  });

  return (
    <Card>
      <h2 className="text-lg font-semibold">Personal details</h2>
      <form onSubmit={form.onSubmit} noValidate className="mt-4 space-y-4">
        <Alert type={form.feedback.type || "info"}>{form.feedback.text}</Alert>
        <TextField label="Full name" autoComplete="name" {...form.bind("fullName")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Email" type="email" autoComplete="email" {...form.bind("email")} />
          <TextField label="Phone number" type="tel" inputMode="tel" autoComplete="tel" placeholder="03001234567" {...form.bind("phone")} />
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
      businessPhone: provider.businessPhone ?? "",
      description: provider.description ?? "",
    },
    async (values) => {
      const updated = await authApi.updateProviderProfile(values);
      setSession((s) => ({ ...s, provider: updated }));
      return "Business details saved.";
    },
  );

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Business details</h2>
        <Link to="/provider/setup?step=business" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
          Edit services and location
        </Link>
      </div>
      <form onSubmit={form.onSubmit} noValidate className="mt-4 space-y-4">
        <Alert type={form.feedback.type || "info"}>{form.feedback.text}</Alert>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Business name" autoComplete="organization" {...form.bind("businessName")} />
          <TextField label="Business phone" type="tel" inputMode="tel" placeholder="03001234567" {...form.bind("businessPhone")} />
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
      <h2 className="text-lg font-semibold">Change password</h2>
      <form onSubmit={form.onSubmit} noValidate className="mt-4 space-y-4">
        <Alert type={form.feedback.type || "info"}>{form.feedback.text}</Alert>
        <TextField label="Current password" type="password" autoComplete="current-password" {...form.bind("currentPassword")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="New password" type="password" autoComplete="new-password" hint="At least 8 characters" {...form.bind("newPassword")} />
          <TextField label="Confirm new password" type="password" autoComplete="new-password" {...form.bind("confirmPassword")} />
        </div>
        <Button type="submit" variant="secondary" loading={form.saving} className="w-full sm:w-auto">
          Update password
        </Button>
      </form>
    </Card>
  );
}

export default function ProfilePage() {
  const { user, provider } = useAuth();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Profile</h1>
      <PersonalDetails />
      {user.role === "PROVIDER" && provider && <BusinessDetails />}
      <ChangePassword />
    </div>
  );
}
