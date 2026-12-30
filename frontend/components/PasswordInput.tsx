"use client";

import { Eye, EyeOff } from "lucide-react";
import { useRef, useState, type InputHTMLAttributes } from "react";

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  id: string;
  visibilityLabel?: string;
};

/** One real input, so toggling never replaces its value or password-manager identity. */
export default function PasswordInput({
  id,
  name = id,
  className = "",
  disabled,
  visibilityLabel = "password",
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function toggleVisibility() {
    const input = inputRef.current;
    const restoreInputFocus = document.activeElement === input;
    const start = input?.selectionStart;
    const end = input?.selectionEnd;
    setVisible((current) => !current);
    if (restoreInputFocus) {
      requestAnimationFrame(() => {
        input?.focus({ preventScroll: true });
        if (start != null && end != null) input?.setSelectionRange(start, end);
      });
    }
  }

  return (
    <div className="relative">
      <input
        {...props}
        id={id}
        name={name}
        ref={inputRef}
        type={visible ? "text" : "password"}
        disabled={disabled}
        className={`field !pr-20 ${className}`}
      />
      <button
        type="button"
        disabled={disabled}
        aria-label={`${visible ? "Hide" : "Show"} ${visibilityLabel}`}
        aria-pressed={visible}
        aria-controls={id}
        onPointerDown={(event) => {
          if (document.activeElement === inputRef.current) event.preventDefault();
        }}
        onClick={toggleVisibility}
        className="absolute inset-y-0 right-1 inline-flex min-h-11 min-w-16 items-center justify-center gap-1 rounded-lg px-2 text-[13px] font-semibold text-[var(--ink-soft)] hover:text-[var(--cobalt)] disabled:opacity-50"
      >
        {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  );
}
