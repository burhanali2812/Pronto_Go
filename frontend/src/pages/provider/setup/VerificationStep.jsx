import { useState } from "react";
import ImageUpload from "../../../components/ui/ImageUpload.jsx";
import TextField from "../../../components/ui/TextField.jsx";
import Button from "../../../components/ui/Button.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import { submitVerification, uploadDocument } from "../../../services/provider.service.js";
import { getErrorMessage, getFieldErrors } from "../../../services/api.js";

// 3520212345671 → 35202-1234567-1 while typing
function formatCnic(value) {
  const d = value.replace(/\D/g, "").slice(0, 13);
  if (d.length <= 5) return d;
  if (d.length <= 12) return `${d.slice(0, 5)}-${d.slice(5)}`;
  return `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`;
}

const DOCS = [
  {
    key: "CNIC_FRONT", type: "cnic-front", label: "CNIC — front side", hint: "Whole card visible, no glare",
    steps: ["Checking the photo is clear…", "Saving it securely…", "Almost done…"],
  },
  {
    key: "UTILITY_BILL", type: "utility-bill", label: "Shop utility bill", hint: "Electricity, gas or water bill showing the shop address",
    steps: ["Checking the photo is clear…", "Saving it securely…", "Almost done…"],
  },
];

export default function VerificationStep({ provider, userName, onSaved }) {
  const [upload, setUpload] = useState({}); // { [key]: { uploading, progress, error } }
  const [form, setForm] = useState({ cnicName: provider.cnicName ?? userName ?? "", cnicNumber: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleFile(doc, file) {
    setUpload((u) => ({ ...u, [doc.key]: { uploading: true, progress: 0, error: "" } }));
    try {
      const updated = await uploadDocument(doc.type, file, (progress) =>
        setUpload((u) => ({ ...u, [doc.key]: { ...u[doc.key], progress } })),
      );
      setUpload((u) => ({ ...u, [doc.key]: { uploading: false, progress: 100, error: "" } }));
      onSaved(updated, { stay: true });
    } catch (error) {
      setUpload((u) => ({ ...u, [doc.key]: { uploading: false, progress: 0, error: getErrorMessage(error) } }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const next = {};
    if (!provider.setup.documents.CNIC_FRONT) next.CNIC_FRONT = "Upload the front of your CNIC";
    if (!provider.setup.documents.UTILITY_BILL) next.UTILITY_BILL = "Upload a utility bill for your shop";
    if (form.cnicName.trim().length < 3) next.cnicName = "Enter your name exactly as on your CNIC";
    if (form.cnicNumber.replace(/\D/g, "").length !== 13) next.cnicNumber = "Enter all 13 digits of your CNIC number";
    setErrors(next);
    setFormError("");
    if (Object.keys(next).length) return;

    setSubmitting(true);
    try {
      onSaved(await submitVerification(form));
    } catch (error) {
      setErrors(getFieldErrors(error));
      setFormError(getErrorMessage(error));
      setSubmitting(false);
    }
  }

  const anyUploading = Object.values(upload).some((u) => u?.uploading);
  const isReading = (key) => Boolean(provider.documents?.find((d) => d.type === key)?.reading);
  const anyReading = DOCS.some((doc) => isReading(doc.key));

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <Alert type="error">{formError}</Alert>

      <div className="grid gap-4 sm:grid-cols-2">
        {DOCS.map((doc) => (
          <ImageUpload
            key={doc.key}
            label={doc.label}
            required
            hint={doc.hint}
            uploaded={provider.setup.documents[doc.key]}
            reading={isReading(doc.key)}
            uploading={upload[doc.key]?.uploading}
            progress={upload[doc.key]?.progress ?? 0}
            error={upload[doc.key]?.error || errors[doc.key]}
            onSelect={(file) => handleFile(doc, file)}
            processingSteps={doc.steps}
          />
        ))}
      </div>
      {(anyUploading || anyReading) && (
        <Alert type="info">
          We read your documents in the background, which can take 1–2 minutes. No need to wait: upload the other document,
          fill in your name and CNIC number, and submit. We will finish the check automatically and let you know.
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Name as on CNIC" required
          autoComplete="name"
          value={form.cnicName}
          onChange={(e) => setForm((f) => ({ ...f, cnicName: e.target.value }))}
          error={errors.cnicName}
        />
        <TextField
          label="CNIC number" required
          inputMode="numeric"
          placeholder="35202-1234567-1"
          value={form.cnicNumber}
          onChange={(e) => setForm((f) => ({ ...f, cnicNumber: formatCnic(e.target.value) }))}
          error={errors.cnicNumber}
          hint={provider.cnicNumberLast4 ? `Previously entered: ending ${provider.cnicNumberLast4}` : undefined}
        />
      </div>

      <p className="text-xs text-ink-muted">
        Your documents are stored privately and are only used to verify your business.
      </p>

      <Button type="submit" fullWidth loading={submitting} disabled={anyUploading} className="sm:w-auto">
        {submitting ? "Submitting…" : "Submit for verification"}
      </Button>
    </form>
  );
}
