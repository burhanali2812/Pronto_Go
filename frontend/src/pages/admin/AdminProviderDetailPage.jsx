import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router";
import { Building2 } from "lucide-react";
import { approveProvider, getProvider, rejectProvider } from "../../services/admin.service.js";
import { apiFileUrl, getErrorMessage, getFieldErrors } from "../../services/api.js";
import Card from "../../components/ui/Card.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import TextField from "../../components/ui/TextField.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import VerificationChecks from "../../components/VerificationChecks.jsx";
import PageHeader from "../../components/ui/PageHeader.jsx";
import { formatPhone } from "../../utils/phone.js";
import ProviderPenaltiesCard from "./ProviderPenaltiesCard.jsx";

const DOC_LABEL = { CNIC_FRONT: "CNIC front", UTILITY_BILL: "Utility bill" };

function formatCnic(c) {
  return c ? `${c.slice(0, 5)}-${c.slice(5, 12)}-${c.slice(12)}` : "—";
}

function Detail({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-medium">{children || "—"}</dd>
    </div>
  );
}

export default function AdminProviderDetailPage() {
  const { id } = useParams();
  const [state, setState] = useState({ status: "loading", provider: null, error: "" });
  const [action, setAction] = useState({ busy: "", error: "", success: "" });
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");

  const load = useCallback(async () => {
    try {
      setState({ status: "ready", provider: await getProvider(id), error: "" });
    } catch (error) {
      setState({ status: "error", provider: null, error: getErrorMessage(error) });
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleApprove() {
    if (!window.confirm("Approve this provider? They will start receiving customer requests.")) return;
    setAction({ busy: "approve", error: "", success: "" });
    try {
      const provider = await approveProvider(id);
      setState({ status: "ready", provider, error: "" });
      setAction({ busy: "", error: "", success: "Provider approved." });
    } catch (error) {
      setAction({ busy: "", error: getErrorMessage(error), success: "" });
    }
  }

  async function handleReject(e) {
    e.preventDefault();
    if (reason.trim().length < 5) return setReasonError("Give a short reason the provider can act on");
    setReasonError("");
    setAction({ busy: "reject", error: "", success: "" });
    try {
      const provider = await rejectProvider(id, reason.trim());
      setState({ status: "ready", provider, error: "" });
      setRejecting(false);
      setReason("");
      setAction({ busy: "", error: "", success: "Provider rejected. They can see your reason and resubmit." });
    } catch (error) {
      setReasonError(getFieldErrors(error).reason || "");
      setAction({ busy: "", error: getErrorMessage(error), success: "" });
    }
  }

  if (state.status === "loading") {
    return (
      <div className="py-12 text-center text-brand-600">
        <Spinner label="Loading provider…" />
      </div>
    );
  }
  if (state.status === "error") return <Alert type="error">{state.error}</Alert>;

  const p = state.provider;
  const canApprove = p.submittedAt && (p.verificationStatus === "PENDING" || p.verificationStatus === "REJECTED");
  const canReject = p.verificationStatus === "PENDING" || p.verificationStatus === "APPROVED";

  return (
    <div className="max-w-6xl">
      <PageHeader
        back={{ to: "/admin/providers", label: "All providers" }}
        icon={Building2}
        title={p.businessName || "(No business name yet)"}
        badge={<StatusBadge status={p.verificationStatus} auto={p.autoApproved} />}
        subtitle={`${p.user.fullName}${p.city ? ` · ${p.city}` : ""}`}
      />

      <div className="space-y-3">
        <Alert type="success">{action.success}</Alert>
        <Alert type="error">{action.error}</Alert>
      </div>

      <div className="mt-1 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <aside className="space-y-5 xl:sticky xl:top-24 xl:order-2">
        {(canApprove || canReject) && (
          <Card>
            <h2 className="font-semibold">Decision</h2>
            {!rejecting ? (
              <>
              <p className="mt-1 text-sm text-ink-muted">Compare the documents with the details before deciding.</p>
              <div className="mt-4 flex flex-col gap-2">
                {canApprove && (
                  <Button onClick={handleApprove} loading={action.busy === "approve"}>
                    Approve provider
                  </Button>
                )}
                {canReject && (
                  <Button variant="danger" onClick={() => setRejecting(true)}>
                    {p.verificationStatus === "APPROVED" ? "Revoke approval" : "Reject"}
                  </Button>
                )}
              </div>
              </>
            ) : (
              <form onSubmit={handleReject} noValidate className="mt-3 space-y-3">
                <TextField
                  as="textarea"
                  rows={3}
                  label="Reason (shown to the provider)" required
                  placeholder="e.g. The name on the CNIC does not match the account holder."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  error={reasonError}
                  maxLength={500}
                />
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button type="submit" variant="danger" loading={action.busy === "reject"}>
                    Confirm rejection
                  </Button>
                  <Button variant="secondary" onClick={() => setRejecting(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </Card>
        )}
        <Card>
          <h2 className="font-semibold">Automatic checks</h2>
          <div className="mt-3">
            {p.verificationChecks?.checks ? (
              <VerificationChecks checks={p.verificationChecks.checks} />
            ) : (
              <p className="text-sm text-ink-muted">No checks yet. The provider has not submitted.</p>
            )}
          </div>
        </Card>
        </aside>

        <div className="min-w-0 space-y-5 xl:order-1">
          <Card>
            <h2 className="font-semibold">Documents</h2>
            {p.documents.length === 0 ? (
              <p className="mt-2 text-sm text-ink-muted">No documents uploaded.</p>
            ) : (
              <div className="mt-3 grid gap-5 md:grid-cols-2">
                {p.documents.map((d) => (
                  <figure key={d.id} className="min-w-0">
                    <a href={apiFileUrl(d.fileUrl)} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl border border-line/70 bg-page">
                      <img src={apiFileUrl(d.fileUrl)} alt={DOC_LABEL[d.type]} loading="lazy" className="max-h-80 w-full object-contain" />
                    </a>
                    <figcaption className="mt-2 text-sm font-medium">
                      {DOC_LABEL[d.type]}
                      {typeof d.ocrConfidence === "number" && (
                        <span className="ml-2 text-xs font-normal text-ink-muted">OCR confidence {Math.round(d.ocrConfidence)}%</span>
                      )}
                    </figcaption>
                    {d.ocrText && (
                      <details className="mt-1">
                        <summary className="min-h-11 cursor-pointer py-2 text-sm text-brand-600">Show text read from photo</summary>
                        <pre className="max-h-48 overflow-auto rounded-2xl bg-page p-3 text-xs whitespace-pre-wrap">{d.ocrText}</pre>
                      </details>
                    )}
                  </figure>
                ))}
              </div>
            )}
          </Card>

        <Card>
          <h2 className="font-semibold">Details</h2>
          <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Detail label="Account holder">{p.user.fullName}</Detail>
            <Detail label="Contact">{p.user.email || formatPhone(p.user.phone)}</Detail>
            <Detail label="Name entered as on CNIC">{p.cnicName}</Detail>
            <Detail label="CNIC number entered">{formatCnic(p.cnicNumber)}</Detail>
            <Detail label="Shop address">{[p.addressLine, p.city].filter(Boolean).join(", ")}</Detail>
            <Detail label="Services">{p.categories.map((c) => c.name).join(", ")}</Detail>
            <Detail label="Submitted">{p.submittedAt ? new Date(p.submittedAt).toLocaleString() : null}</Detail>
            <Detail label="Verified">{p.verifiedAt ? new Date(p.verifiedAt).toLocaleString() : null}</Detail>
          </dl>
          {p.verificationNote && <p className="mt-3 rounded-2xl bg-page p-3 text-sm">Note to provider: {p.verificationNote}</p>}
        </Card>

        {p.standing && <ProviderPenaltiesCard providerId={p.id} standing={p.standing} onChanged={load} />}

        </div>
      </div>
    </div>
  );
}
