import { forwardRef, useId, type TextareaHTMLAttributes } from "react";

interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  hideLabel?: boolean;
}

export const TextAreaField = forwardRef<HTMLTextAreaElement, TextAreaFieldProps>(
  function TextAreaField({ label, error, hideLabel, id, name, className = "", ...rest }, ref) {
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    return (
      <div className="mb-3">
        <label
          className={hideLabel ? "sr-only" : "mb-1.5 block text-sm font-medium text-ink"}
          htmlFor={fieldId}
        >
          {label}
        </label>
        <textarea
          ref={ref}
          id={fieldId}
          name={name}
          aria-invalid={!!error}
          aria-describedby={error ? `${fieldId}-error` : undefined}
          className={`field ${className}`}
          {...rest}
        />
        {error && (
          <p id={`${fieldId}-error`} className="mt-1 text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    );
  },
);
