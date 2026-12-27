// "Who can see this?" choice used by every form with a visibility.
//
// defaultValue: preselect an option, or leave undefined to make the person
// choose (gift ideas). locked: show a fixed "Private" with the reason, and
// submit "private" (gift ideas for your partner).
// privateContact: the item belongs to a private contact, so only its owner
// can see it whatever it says. No choice is shown; `keep` submits the item's
// existing value unchanged (editing), otherwise "private" (adding).
// itemLabel names the item in the message ("note", "gift idea").
export function VisibilityField({
  partnerName,
  defaultValue,
  locked,
  privateContact,
  itemLabel = "item",
  keep,
  onChange,
}: {
  partnerName: string | null;
  defaultValue?: "private" | "shared";
  locked?: string;
  privateContact?: boolean;
  itemLabel?: string;
  keep?: "private" | "shared";
  // Called when the choice changes (forms that react to it, like "Assigned to").
  onChange?: (value: "private" | "shared") => void;
}) {
  if (privateContact) {
    return (
      <div>
        <input type="hidden" name="visibility" value={keep ?? "private"} />
        <p className="text-sm text-zinc-500">
          This {itemLabel} {keep ? "is" : "will be"} private because the contact is private.
        </p>
      </div>
    );
  }

  if (locked) {
    return (
      <div className="flex flex-col gap-1">
        <input type="hidden" name="visibility" value="private" />
        <p className="text-sm">
          <span className="font-medium">Who can see this:</span> Only me
        </p>
        <p className="text-xs text-zinc-500">{locked}</p>
      </div>
    );
  }

  const option = (value: "private" | "shared", label: string) => (
    <label className="flex items-center gap-2">
      <input
        type="radio"
        name="visibility"
        value={value}
        defaultChecked={defaultValue === value}
        onChange={() => onChange?.(value)}
        required
        className="h-4 w-4"
      />
      <span>{label}</span>
    </label>
  );

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">Who can see this?</legend>
      {option("private", "Only me")}
      {option("shared", partnerName ? `Me and ${partnerName}` : "Shared with my partner")}
    </fieldset>
  );
}
