import { useEffect, useRef, useState } from "react";
import { Camera, Eye, EyeOff, ImageOff, Pencil, Plus, Trash2 } from "lucide-react";
import { addItem, deleteItem, getMyShop, removeItemImage, saveAbout, updateItem, uploadItemImage } from "../../../services/shop.service.js";
import { getErrorMessage, getFieldErrors } from "../../../services/api.js";
import { formatPrice } from "../../../components/OfferCards.jsx";
import ChoiceChips from "../../../components/ChoiceChips.jsx";
import Card from "../../../components/ui/Card.jsx";
import Button from "../../../components/ui/Button.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import Spinner from "../../../components/ui/Spinner.jsx";
import TextField from "../../../components/ui/TextField.jsx";

const EMPTY = { type: "SERVICE", name: "", description: "", price: "" };

function ItemForm({ initial = EMPTY, onSave, onCancel, saveLabel }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  async function submit(e) {
    e.preventDefault();
    if (form.name.trim().length < 2) return setErrors({ name: "Enter a name" });
    setBusy(true);
    setError("");
    setErrors({});
    try {
      await onSave({ type: form.type, name: form.name.trim(), description: form.description.trim() || null, priceAmount: form.price ? Number(form.price) : null });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <ChoiceChips
        label="Type"
        options={[
          { value: "SERVICE", label: "Service" },
          { value: "PRODUCT", label: "Product" },
        ]}
        value={form.type}
        onChange={(type) => set({ type })}
      />
      <TextField label="Name" maxLength={120} placeholder="e.g. AC gas refill" value={form.name} onChange={(e) => set({ name: e.target.value })} error={errors.name} />
      <TextField as="textarea" rows={2} dir="auto" label="Description (optional)" maxLength={500} value={form.description} onChange={(e) => set({ description: e.target.value })} error={errors.description} />
      <TextField
        label="Price (Rs, optional)"
        inputMode="numeric"
        placeholder="Leave empty for “price on request”"
        value={form.price}
        onChange={(e) => set({ price: e.target.value.replace(/\D/g, "").slice(0, 7) })}
        error={errors.priceAmount}
      />
      <Alert type="error">{error}</Alert>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy}>
          {saveLabel}
        </Button>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

function ItemRow({ item, onChange, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef(null);

  async function act(fn) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (editing) {
    return (
      <li className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
        <ItemForm
          initial={{ type: item.type, name: item.name, description: item.description ?? "", price: item.priceAmount != null ? String(item.priceAmount) : "" }}
          saveLabel="Save changes"
          onCancel={() => setEditing(false)}
          onSave={async (body) => {
            onChange(await updateItem(item.id, body));
            setEditing(false);
          }}
        />
      </li>
    );
  }

  return (
    <li className={`rounded-xl border border-line bg-white p-4 ${item.isActive ? "" : "opacity-70"}`}>
      <div className="flex gap-3">
        <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100">
          {item.imageUrl ? <img src={item.imageUrl} alt="" className="h-full w-full object-cover" /> : <ImageOff aria-hidden="true" className="m-7 h-6 w-6 text-slate-300" />}
          {busy && (
            <span className="absolute inset-0 grid place-items-center bg-white/70 text-brand-600">
              <Spinner />
            </span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-medium break-words">{item.name}</span>
            <span className="text-sm font-semibold">{item.priceAmount != null ? formatPrice(item.priceAmount) : <span className="font-normal text-ink-muted">Price on request</span>}</span>
          </p>
          <p className="text-xs text-ink-muted">
            {item.type === "SERVICE" ? "Service" : "Product"}
            {!item.isActive && " · Hidden from customers"}
          </p>
          {item.description && <p dir="auto" className="mt-1 text-sm break-words text-ink-secondary">{item.description}</p>}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) act(async () => onChange(await uploadItemImage(item.id, file)));
        }}
      />
      <div className="mt-3 flex flex-wrap gap-1">
        <Button variant="ghost" onClick={() => setEditing(true)} disabled={busy}>
          <Pencil aria-hidden="true" className="h-4 w-4" /> Edit
        </Button>
        <Button variant="ghost" onClick={() => input.current?.click()} disabled={busy}>
          <Camera aria-hidden="true" className="h-4 w-4" /> {item.imageUrl ? "Change photo" : "Add photo"}
        </Button>
        {item.imageUrl && (
          <Button variant="ghost" onClick={() => act(async () => onChange(await removeItemImage(item.id)))} disabled={busy}>
            Remove photo
          </Button>
        )}
        <Button variant="ghost" onClick={() => act(async () => onChange(await updateItem(item.id, { isActive: !item.isActive })))} disabled={busy}>
          {item.isActive ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />} {item.isActive ? "Hide" : "Show"}
        </Button>
        <Button
          variant="ghost"
          className="text-red-600"
          disabled={busy}
          onClick={() => window.confirm(`Delete “${item.name}”?`) && act(async () => (await deleteItem(item.id), onDelete(item.id)))}
        >
          <Trash2 aria-hidden="true" className="h-4 w-4" /> Delete
        </Button>
      </div>
      <Alert type="error" className="mt-2">{error}</Alert>
    </li>
  );
}

export default function MyShopPage() {
  const [shop, setShop] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [about, setAbout] = useState("");
  const [aboutState, setAboutState] = useState({ busy: false, saved: false, error: "" });
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    getMyShop()
      .then((s) => {
        setShop(s);
        setAbout(s.about ?? "");
      })
      .catch((e) => setLoadError(getErrorMessage(e)));
  }, []);

  async function submitAbout(e) {
    e.preventDefault();
    setAboutState({ busy: true, saved: false, error: "" });
    try {
      await saveAbout(about.trim());
      setAboutState({ busy: false, saved: true, error: "" });
    } catch (err) {
      setAboutState({ busy: false, saved: false, error: getErrorMessage(err) });
    }
  }

  if (loadError) return <Alert type="error">{loadError}</Alert>;
  if (!shop) {
    return (
      <div className="py-12 text-center text-brand-600">
        <Spinner label="Loading your shop…" />
      </div>
    );
  }

  const setItem = (item) => setShop((s) => ({ ...s, items: s.items.map((i) => (i.id === item.id ? item : i)) }));
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">My shop</h1>
        <p className="text-sm text-ink-secondary">Customers can find your business, see what you offer and call you.</p>
      </div>
      {!shop.visible && (
        <Alert type="info" title="Not visible yet">
          Your shop appears to customers after your business is verified.
        </Alert>
      )}

      <Card>
        <form onSubmit={submitAbout} className="space-y-3">
          <TextField
            as="textarea"
            rows={4}
            dir="auto"
            label="About your business"
            maxLength={1000}
            placeholder="What you do, your experience, working hours…"
            value={about}
            onChange={(e) => {
              setAbout(e.target.value);
              setAboutState((s) => ({ ...s, saved: false }));
            }}
          />
          <Alert type="error">{aboutState.error}</Alert>
          <div className="flex items-center gap-3">
            <Button type="submit" loading={aboutState.busy}>
              Save
            </Button>
            {aboutState.saved && <span className="text-sm text-teal">Saved</span>}
          </div>
        </form>
      </Card>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Services and products</h2>
          {!adding && shop.items.length < shop.maxItems && (
            <Button onClick={() => setAdding(true)}>
              <Plus aria-hidden="true" className="h-4 w-4" /> Add item
            </Button>
          )}
        </div>
        {adding && (
          <Card>
            <ItemForm
              saveLabel="Add item"
              onCancel={() => setAdding(false)}
              onSave={async (body) => {
                const item = await addItem(body);
                setShop((s) => ({ ...s, items: [item, ...s.items] }));
                setAdding(false);
              }}
            />
          </Card>
        )}
        {shop.items.length === 0 && !adding && <p className="rounded-xl border border-line bg-white p-6 text-center text-sm text-ink-secondary">No items yet. Add the services and products customers can get from you.</p>}
        <ul className="space-y-3">
          {shop.items.map((item) => (
            <ItemRow key={item.id} item={item} onChange={setItem} onDelete={(id) => setShop((s) => ({ ...s, items: s.items.filter((i) => i.id !== id) }))} />
          ))}
        </ul>
      </section>
    </div>
  );
}
