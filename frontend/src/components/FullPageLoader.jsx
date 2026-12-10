import Spinner from "./ui/Spinner.jsx";

export default function FullPageLoader() {
  return (
    <div className="grid min-h-dvh place-items-center text-brand-600">
      <Spinner className="h-8 w-8" label="Loading…" />
    </div>
  );
}
