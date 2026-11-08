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
              className="flex aspect-square items-center justify-center rounded-xl bg-coal-2 text-2xl ring-1 ring-cream/10 grayscale-[35%] transition
                hover:ring-cream/25 peer-checked:bg-amber/15 peer-checked:ring-2 peer-checked:ring-amber peer-checked:grayscale-0
                peer-checked:shadow-[0_0_18px_-4px_rgb(242_181_68/0.7)] peer-focus-visible:ring-2 peer-focus-visible:ring-cream"
            >
              {emoji}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
