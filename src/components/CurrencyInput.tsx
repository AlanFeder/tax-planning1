import { useEffect, useState } from 'react';
import { formatCurrency, parseCurrencyInput } from '../utils/format';

interface CurrencyInputProps {
  id: string;
  label?: string;
  hint?: string;
  value: number;
  onChange: (nextValue: number) => void;
  allowNegative?: boolean;
  nullable?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
}

export function CurrencyInput({
  id,
  label,
  hint,
  value,
  onChange,
  allowNegative = false,
  nullable = false,
  placeholder,
  ariaLabel,
  disabled = false,
}: CurrencyInputProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (!focused) {
      setDraft(nullable && value === 0 ? '' : formatCurrency(value));
    }
  }, [value, focused, nullable]);

  const handleFocus = () => {
    setFocused(true);
    setDraft(value === 0 ? '' : String(Math.round(value * 100) / 100));
  };

  const handleChange = (raw: string) => {
    setDraft(raw);
  };

  const commit = () => {
    setFocused(false);
    const trimmed = draft.trim();
    if (!trimmed) {
      onChange(0);
      return;
    }
    let parsed = parseCurrencyInput(trimmed);
    if (!allowNegative && parsed < 0) parsed = Math.abs(parsed);
    onChange(Math.round(parsed * 100) / 100);
  };

  const inputEl = (
    <input
      id={id}
      type="text"
      inputMode="decimal"
      className="input numeric"
      value={focused ? draft : nullable && value === 0 ? '' : formatCurrency(value)}
      placeholder={placeholder ?? (nullable ? 'Use plan' : '$0')}
      aria-label={label ? undefined : ariaLabel}
      aria-describedby={hint ? `${id}-hint` : undefined}
      aria-invalid="false"
      disabled={disabled}
      onFocus={handleFocus}
      onChange={(e) => handleChange(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
          commit();
          (e.currentTarget as HTMLInputElement).blur();
        }
      }}
    />
  );

  if (!label) {
    return inputEl;
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && (
        <span id={`${id}-hint`} className="field-hint">
          {hint}
        </span>
      )}
      {inputEl}
    </div>
  );
}
