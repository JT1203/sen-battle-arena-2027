"use client";

import React, { useEffect, useState } from "react";

interface NumericInputProps {
  value: number;
  onValueChange: (val: number) => void;
  min?: number;
  max?: number;
  step?: number;
  integer?: boolean;
  id?: string;
  title?: string;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Controlled numeric input that lets users freely clear/backspace while typing
 * and commits/clamps cleanly on blur (or valid input).
 */
export function NumericInput({
  value,
  onValueChange,
  min = 0,
  max,
  step = 1,
  integer = true,
  id,
  title,
  placeholder,
  ariaLabel,
  className,
}: NumericInputProps) {
  const [draft, setDraft] = useState<string>(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(String(value));
    }
  }, [value, focused]);

  const clamp = (raw: number) => {
    let n = integer ? Math.floor(raw) : raw;
    if (typeof min === "number") n = Math.max(min, n);
    if (typeof max === "number") n = Math.min(max, n);
    return n;
  };

  return (
    <input
      id={id}
      type="text"
      inputMode={integer ? "numeric" : "decimal"}
      title={title}
      placeholder={placeholder}
      aria-label={ariaLabel}
      value={draft}
      onFocus={(e) => {
        setFocused(true);
        e.currentTarget.select();
      }}
      onChange={(e) => {
        const raw = e.target.value;
        const allowed = integer ? /^\d*$/ : /^\d*\.?\d*$/;
        if (!allowed.test(raw)) return;
        setDraft(raw);
        if (raw === "" || raw === ".") return;
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) {
          onValueChange(clamp(parsed));
        }
      }}
      onBlur={() => {
        setFocused(false);
        if (draft === "" || draft === ".") {
          const fallback = clamp(0);
          setDraft(String(fallback));
          onValueChange(fallback);
          return;
        }
        const parsed = Number(draft);
        const finalVal = Number.isFinite(parsed) ? clamp(parsed) : clamp(value);
        setDraft(String(finalVal));
        onValueChange(finalVal);
      }}
      data-step={step}
      className={className}
    />
  );
}
