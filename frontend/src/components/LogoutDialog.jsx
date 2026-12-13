import Dialog from "./ui/Dialog.jsx";
import Button from "./ui/Button.jsx";

// Asks before signing out; shows a spinner while the sign-out runs. `large` gives workers bigger buttons.
export default function LogoutDialog({ open, onClose, onConfirm, busy, large = false }) {
  const size = large ? "min-h-14 text-base" : "";
  return (
    <Dialog
      open={open}
      onClose={onClose}
      busy={busy}
      title={busy ? "Logging out…" : "Log out?"}
      description={busy ? "Please wait a moment." : "You will need to sign in again to use ProntoGo on this device."}
    >
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose} disabled={busy} className={size}>
          Stay signed in
        </Button>
        <Button variant="danger" onClick={onConfirm} loading={busy} className={size}>
          {busy ? "Logging out…" : "Log out"}
        </Button>
      </div>
    </Dialog>
  );
}
