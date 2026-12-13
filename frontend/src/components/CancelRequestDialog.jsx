import { useState } from "react";
import Dialog from "./ui/Dialog.jsx";
import Button from "./ui/Button.jsx";
import TextField from "./ui/TextField.jsx";
import Alert from "./ui/Alert.jsx";

// Customer cancels a request: while searching / expired, or an assigned job until the worker sets off.
export default function CancelRequestDialog({ open, onClose, onConfirm, busy, error, jobAssigned }) {
  const [note, setNote] = useState("");
  return (
    <Dialog
      open={open}
      onClose={onClose}
      busy={busy}
      title={jobAssigned ? "Cancel this job?" : "Cancel this request?"}
      description={
        jobAssigned
          ? "The worker has not set off yet. The business and the worker will be told."
          : "Providers will stop seeing it. You can send a new request any time."
      }
    >
      <div className="space-y-4">
        <Alert type="error">{error}</Alert>
        {jobAssigned && (
          <TextField
            as="textarea"
            rows={3}
            maxLength={300}
            label="Tell the business why (optional)"
            placeholder="e.g. The problem is fixed now"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {jobAssigned ? "Keep the job" : "Keep the request"}
          </Button>
          <Button variant="danger" onClick={() => onConfirm(note.trim())} loading={busy}>
            {jobAssigned ? "Cancel job" : "Cancel request"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
