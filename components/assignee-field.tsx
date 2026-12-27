// "Assigned to": me, my partner, or both of us. Private items are only ever
// for their owner, so then there's no choice.
export function AssigneeField({
  meId,
  partner,
  isPrivate,
  defaultValue,
  label = "Assigned to",
}: {
  meId: string;
  partner: { id: string; name: string } | null;
  isPrivate: boolean;
  // A member's id, or null for both.
  defaultValue: string | null;
  label?: string;
}) {
  if (isPrivate || !partner) {
    return (
      <div className="flex flex-col gap-1">
        <input type="hidden" name="assignee" value={meId} />
        <p className="text-sm">
          <span className="font-medium">{label}:</span> Me
        </p>
        {partner && <p className="text-xs text-zinc-500">Private tasks are only for you.</p>}
      </div>
    );
  }

  const option = (value: string, text: string) => (
    <label className="flex items-center gap-2">
      <input
        type="radio"
        name="assignee"
        value={value}
        defaultChecked={(defaultValue ?? "both") === value}
        className="h-4 w-4"
      />
      <span>{text}</span>
    </label>
  );

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      {option(meId, "Me")}
      {option(partner.id, partner.name)}
      {option("both", "Both of us")}
    </fieldset>
  );
}
