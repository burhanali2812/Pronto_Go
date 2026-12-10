import { useState } from "react";
import CategoryIcon from "../../../components/CategoryIcon.jsx";
import TextField from "../../../components/ui/TextField.jsx";
import Button from "../../../components/ui/Button.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import { getErrorMessage, getFieldErrors } from "../../../services/api.js";

function toLocalPhone(p) {
  return p?.startsWith("+92") ? `0${p.slice(3)}` : (p ?? "");
}

// Shared by "add worker" and "edit worker". Skills are limited to the business's own services.
export default function WorkerForm({ categories, initial, submitLabel, onSubmit }) {
  const [form, setForm] = useState({
    fullName: initial?.fullName ?? "",
    phone: toLocalPhone(initial?.phone),
    categoryIds: initial?.skills?.map((s) => s.id) ?? (categories.length === 1 ? [categories[0].id] : []),
    experienceYears: initial?.experienceYears ?? "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));
  const toggle = (id) => set("categoryIds", form.categoryIds.includes(id) ? form.categoryIds.filter((c) => c !== id) : [...form.categoryIds, id]);

  async function handleSubmit(e) {
    e.preventDefault();
    const next = {};
    if (form.fullName.trim().length < 2) next.fullName = "Enter the worker's full name";
    if (form.phone.replace(/\D/g, "").length < 10) next.phone = "Enter the worker's mobile number";
    if (form.categoryIds.length === 0) next.categoryIds = "Choose at least one skill";
    setErrors(next);
    setFormError("");
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      await onSubmit({
        fullName: form.fullName,
        phone: form.phone,
        categoryIds: form.categoryIds,
        experienceYears: form.experienceYears === "" ? null : Number(form.experienceYears),
      });
    } catch (error) {
      setErrors(getFieldErrors(error));
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <Alert type="error">{formError}</Alert>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Full name" autoComplete="off" value={form.fullName} onChange={(e) => set("fullName", e.target.value)} error={errors.fullName} />
        <TextField
          label="Mobile number"
          type="tel"
          inputMode="tel"
          placeholder="03001234567"
          hint="The worker logs in with this number"
          value={form.phone}
          onChange={(e) => set("phone", e.target.value)}
          error={errors.phone}
        />
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Skills</legend>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => {
            const selected = form.categoryIds.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={selected}
                onClick={() => toggle(c.id)}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 text-sm font-medium ${selected ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white hover:border-slate-300"}`}
              >
                <CategoryIcon name={c.icon} className="h-4 w-4" /> {c.name}
              </button>
            );
          })}
        </div>
        {errors.categoryIds && <p className="mt-1.5 text-sm text-red-600">{errors.categoryIds}</p>}
      </fieldset>

      <TextField
        className="sm:w-48"
        label="Years of experience (optional)"
        type="number"
        inputMode="numeric"
        min={0}
        max={60}
        value={form.experienceYears}
        onChange={(e) => set("experienceYears", e.target.value)}
        error={errors.experienceYears}
      />

      <Button type="submit" loading={saving} className="w-full sm:w-auto">
        {submitLabel}
      </Button>
    </form>
  );
}
