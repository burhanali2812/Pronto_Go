import { useEffect, useRef, useState } from "react";
import { Check, Info } from "lucide-react";
import CategoryIcon from "../../../components/CategoryIcon.jsx";
import CategorySearch, { NoCategoryMatch, filterCategories } from "../../../components/CategorySearch.jsx";
import ChoiceChips from "../../../components/ChoiceChips.jsx";
import TextField from "../../../components/ui/TextField.jsx";
import RequiredMark from "../../../components/ui/RequiredMark.jsx";
import VoiceRecorder from "../../../components/VoiceRecorder.jsx";
import PhotoPicker from "../../../components/PhotoPicker.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import { fetchCombinable } from "../../../services/request.service.js";

// Which services can still be added to the current choice: one business must offer all of them,
// with one worker skilled in all of them (decision 2026-12-12). Answers are cached per choice.
function useCombinable(selectedIds, max) {
  const key = selectedIds.join(",");
  const cache = useRef(new Map());
  const [state, setState] = useState({ key: "", ids: null, failed: false });
  useEffect(() => {
    if (!key || selectedIds.length >= max) return;
    if (cache.current.has(key)) return setState({ key, ids: cache.current.get(key), failed: false });
    let on = true;
    fetchCombinable(selectedIds)
      .then((ids) => {
        cache.current.set(key, new Set(ids));
        if (on) setState({ key, ids: new Set(ids), failed: false });
      })
      .catch(() => on && setState({ key, ids: new Set(), failed: true }));
    return () => {
      on = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, max]);
  if (!key) return { ready: true, allowed: null, failed: false };
  if (selectedIds.length >= max) return { ready: true, allowed: new Set(), failed: false };
  return state.key === key ? { ready: true, allowed: state.ids, failed: state.failed } : { ready: false, allowed: null, failed: false };
}

export default function ProblemStep({ draft, setDraft, categories, options, errors }) {
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const max = options.maxServices ?? 1;
  const selectedIds = draft.services.map((s) => s.categoryId);
  const [categoryQuery, setCategoryQuery] = useState("");
  const combinable = useCombinable(selectedIds, max);
  const [notice, setNotice] = useState("");
  const nameOf = (id) => categories.find((c) => c.id === id)?.name ?? "this service";

  function toggle(c, canAdd) {
    setNotice("");
    if (selectedIds.includes(c.id)) return set({ services: draft.services.filter((s) => s.categoryId !== c.id) });
    if (selectedIds.length === 0) return set({ services: [{ categoryId: c.id, serviceId: undefined }] });
    if (selectedIds.length >= max) return setNotice(`You can choose up to ${max} services in one request. Remove one first, or send another request.`);
    if (!canAdd) {
      const chosen = selectedIds.map(nameOf).join(" + ");
      return setNotice(
        combinable.failed
          ? "We could not check which services go together. Try again, or send separate requests."
          : `No business offers ${c.name} together with ${chosen} yet. Remove ${selectedIds.length > 1 ? "a service" : chosen} first, or send ${c.name} as a separate request.`,
      );
    }
    set({ services: [...draft.services, { categoryId: c.id, serviceId: undefined }] });
  }
  const setProblemType = (categoryId, serviceId) =>
    set({ services: draft.services.map((s) => (s.categoryId === categoryId ? { ...s, serviceId } : s)) });

  // Voice text goes into the description (Urdu script); its Roman Urdu copy is kept beside it to read.
  // The copy is only shown while the description is unchanged; the saved versions are made again on submit.
  function addTranscript(text, roman) {
    setDraft((d) => {
      const description = d.description.trim() ? `${d.description.trim()} ${text}` : text;
      const keepRoman = d.voiceText && d.voiceText === d.description;
      const voiceRoman = roman ? [keepRoman ? d.voiceRoman : "", roman].filter(Boolean).join(" ") : "";
      return { ...d, description, voiceText: description, voiceRoman, usedVoice: true, voiceNotice: true };
    });
  }
  const showRoman = Boolean(draft.voiceRoman) && draft.voiceText === draft.description;

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">What do you need help with?<RequiredMark /></legend>
        <p className="mb-2.5 text-xs text-ink-muted">
          {max > 1
            ? `Choose a service. You can add up to ${max - 1} more if one business does them together.`
            : "Choose a service."}
        </p>
        <CategorySearch value={categoryQuery} onChange={setCategoryQuery} />
        {categoryQuery.trim() && filterCategories(categories, categoryQuery).length === 0 && (
          <div className="mb-2.5">
            <NoCategoryMatch query={categoryQuery} onClear={() => setCategoryQuery("")} />
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {filterCategories(categories, categoryQuery, selectedIds).map((c) => {
            const position = selectedIds.indexOf(c.id);
            const selected = position !== -1;
            const canAdd = selected || selectedIds.length === 0 || (combinable.allowed?.has(c.id) ?? false);
            const muted = !selected && selectedIds.length > 0 && combinable.ready && !canAdd;
            const checking = !selected && selectedIds.length > 0 && !combinable.ready;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={selected}
                aria-disabled={muted || checking || undefined}
                disabled={checking}
                onClick={() => toggle(c, canAdd)}
                className={`relative flex min-h-12 items-center gap-2 rounded-2xl border p-2.5 text-left text-sm font-medium transition-all ${
                  selected
                    ? "border-brand-500 bg-brand-50 ring-2 ring-brand-200"
                    : muted
                      ? "border-dashed border-line bg-page/60 text-ink-muted"
                      : "border-line bg-surface hover:border-brand-200"
                } ${checking ? "opacity-60" : ""}`}
              >
                <CategoryIcon name={c.icon} className={`h-5 w-5 shrink-0 ${muted ? "text-ink-muted/60" : "text-brand-600"}`} />
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
                {selected && (
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-600 text-[11px] font-bold text-white">
                    {draft.services.length > 1 ? position + 1 : <Check aria-hidden="true" className="h-3.5 w-3.5" />}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {notice && (
          <p role="status" className="mt-2.5 flex items-start gap-2 rounded-2xl bg-peach/60 p-3 text-sm text-peach-ink">
            <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" /> {notice}
          </p>
        )}
        {draft.services.length > 1 && !notice && (
          <p className="mt-2.5 text-xs text-ink-secondary">
            Only businesses that do all {draft.services.length} services, with one worker who can do them all, will get this request.
          </p>
        )}
        {(errors.services || errors.categoryId) && <p className="mt-1.5 text-sm text-red-600">{errors.services || errors.categoryId}</p>}
      </fieldset>

      {draft.services.map((s) => {
        const category = categories.find((c) => c.id === s.categoryId);
        if (!category?.services.length) return null;
        return (
          <ChoiceChips
            key={s.categoryId}
            label={draft.services.length > 1 ? `What is the problem? · ${category.name}` : "What is the problem?"}
            options={[...category.services.map((p) => ({ value: p.id, label: p.name })), { value: null, label: "Something else" }]}
            value={s.serviceId}
            onChange={(serviceId) => setProblemType(s.categoryId, serviceId)}
            error={errors.serviceId}
          />
        );
      })}

      <div className="space-y-3">
        <TextField
          as="textarea"
          rows={4}
          label="Describe the problem" required
          dir="auto"
          placeholder="e.g. اے سی چل رہا ہے لیکن کولنگ نہیں کر رہا"
          hint={draft.services.length > 1 ? "Describe every problem here. Write in Urdu, Roman Urdu or English, or use your voice." : "Write in Urdu, Roman Urdu or English, or use your voice."}
          maxLength={options.descriptionMax}
          value={draft.description}
          onChange={(e) => set({ description: e.target.value, voiceNotice: false })}
          error={errors.description}
        />
        {showRoman && (
          <div className="rounded-2xl border border-line/70 bg-tone-blue/60 p-3.5">
            <p className="text-xs font-bold tracking-wide text-mint-700 uppercase">Roman Urdu</p>
            <p lang="ur-Latn" dir="ltr" className="mt-1 text-sm whitespace-pre-line text-ink">
              {draft.voiceRoman}
            </p>
          </div>
        )}
        {draft.voiceText && !showRoman && draft.voiceRoman && (
          <p className="text-xs text-ink-muted">You changed the text, so the Roman Urdu copy is hidden. Both versions are made again from your final text when you send.</p>
        )}
        {draft.voiceNotice && (
          <Alert type="info">
            We wrote your voice in Urdu{showRoman ? " and Roman Urdu" : ""}. Please read it and correct anything that is wrong.
          </Alert>
        )}
        {options.voiceEnabled ? (
          <VoiceRecorder onTranscript={addTranscript} />
        ) : (
          <p className="text-xs text-ink-muted">Voice input is not available right now. Please type your problem.</p>
        )}
      </div>

      <div>
        <p className="mb-1.5 text-sm font-medium">Photos</p>
        <PhotoPicker value={draft.photos} onChange={(fn) => setDraft((d) => ({ ...d, photos: fn(d.photos) }))} max={options.maxImages} />
      </div>
    </div>
  );
}
