import { Field, inputClass } from "../ui";

export type PickablePerson = { id: string; name: string; visibility: "private" | "shared" };

// Choose which person a note or gift idea is about. If one is already
// chosen (from their page), it's fixed and shown as text.
export function PersonPicker({
  people,
  selectedId,
  fixed,
  onChange,
}: {
  people: PickablePerson[];
  selectedId?: string;
  fixed?: boolean;
  onChange?: (id: string) => void;
}) {
  const selected = people.find((p) => p.id === selectedId);
  if (fixed && selected) {
    return (
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">Person</span>
        <input type="hidden" name="contact_id" value={selected.id} />
        <p>{selected.name}</p>
      </div>
    );
  }
  return (
    <Field label="Person">
      <select
        name="contact_id"
        required
        defaultValue={selected?.id ?? ""}
        onChange={(e) => onChange?.(e.target.value)}
        className={inputClass}
      >
        <option value="" disabled>
          Choose…
        </option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </Field>
  );
}
