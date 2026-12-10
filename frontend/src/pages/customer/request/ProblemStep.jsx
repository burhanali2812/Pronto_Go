import CategoryIcon from "../../../components/CategoryIcon.jsx";
import ChoiceChips from "../../../components/ChoiceChips.jsx";
import TextField from "../../../components/ui/TextField.jsx";
import VoiceRecorder from "../../../components/VoiceRecorder.jsx";
import PhotoPicker from "../../../components/PhotoPicker.jsx";
import Alert from "../../../components/ui/Alert.jsx";

export default function ProblemStep({ draft, setDraft, categories, options, errors }) {
  const category = categories.find((c) => c.id === draft.categoryId);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));

  function addTranscript(text) {
    setDraft((d) => ({
      ...d,
      description: d.description.trim() ? `${d.description.trim()} ${text}` : text,
      usedVoice: true,
      voiceNotice: true,
    }));
  }

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">What do you need help with?</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {categories.map((c) => {
            const selected = c.id === draft.categoryId;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={selected}
                onClick={() => set({ categoryId: c.id, serviceId: undefined })}
                className={`flex min-h-12 items-center gap-2 rounded-xl border p-2.5 text-left text-sm font-medium ${selected ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-line bg-white hover:border-brand-200"}`}
              >
                <CategoryIcon name={c.icon} className="h-5 w-5 shrink-0 text-brand-600" />
                <span className="min-w-0 truncate">{c.name}</span>
              </button>
            );
          })}
        </div>
        {errors.categoryId && <p className="mt-1.5 text-sm text-red-600">{errors.categoryId}</p>}
      </fieldset>

      {category?.services.length > 0 && (
        <ChoiceChips
          label="What is the problem?"
          options={[...category.services.map((s) => ({ value: s.id, label: s.name })), { value: null, label: "Something else" }]}
          value={draft.serviceId}
          onChange={(serviceId) => set({ serviceId })}
          error={errors.serviceId}
        />
      )}

      <div className="space-y-3">
        <TextField
          as="textarea"
          rows={4}
          label="Describe the problem"
          dir="auto"
          placeholder="e.g. اے سی چل رہا ہے لیکن کولنگ نہیں کر رہا"
          hint="Write in Urdu, Roman Urdu or English, or use your voice."
          maxLength={options.descriptionMax}
          value={draft.description}
          onChange={(e) => set({ description: e.target.value, voiceNotice: false })}
          error={errors.description}
        />
        {draft.voiceNotice && (
          <Alert type="info">We wrote your voice in Urdu. Please read it and correct anything that is wrong.</Alert>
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
