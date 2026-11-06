type Props = {
  name: string;
  options: readonly string[];
  defaultValue?: string;
  label: string;
};

/** Accessible radio-group emoji picker. Works without JS (plain form field). */
export function EmojiPicker({ name, options, defaultValue, label }: Props) {
  const initial = defaultValue && options.includes(defaultValue) ? defaultValue : options[0];
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
        {options.map((emoji) => (
          <label key={emoji} className="cursor-pointer">
            <input type="radio" name={name} value={emoji} defaultChecked={emoji === initial} className="peer sr-only" />
            <span
              className="flex aspect-square items-center justify-center rounded-2xl bg-white text-2xl ring-1 ring-cocoa/10 transition
                peer-checked:scale-110 peer-checked:bg-butter peer-checked:ring-4 peer-checked:ring-peach-deep
                peer-focus-visible:ring-4 peer-focus-visible:ring-lavender"
            >
              {emoji}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
