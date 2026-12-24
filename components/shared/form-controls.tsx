"use client";

import {
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  useId,
} from "react";

interface BaseFieldMeta {
  readonly label: string;
  readonly hint?: string;
  readonly error?: string;
}

interface FormFieldShellProps extends BaseFieldMeta {
  readonly htmlFor: string;
  readonly hintId?: string;
  readonly errorId?: string;
  readonly required?: boolean;
  readonly children: ReactNode;
}

function FormFieldShell({
  label,
  hint,
  error,
  htmlFor,
  hintId,
  errorId,
  required,
  children,
}: FormFieldShellProps) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={htmlFor}
        className="block text-sm font-medium text-slate-800"
      >
        <span>{label}</span>
        {required ? (
          <span aria-hidden="true" className="ml-1 text-rose-700">
            *
          </span>
        ) : null}
      </label>
      {children}
      {hint ? (
        <p id={hintId} className="text-xs leading-5 text-slate-600">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="text-xs font-medium leading-5 text-rose-700"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

const INPUT_BASE_CLASSES =
  "block min-h-11 w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-slate-900 shadow-2xs transition-colors placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500";

function getBorderClass(hasError: boolean): string {
  return hasError
    ? "border-rose-600 focus-visible:outline-rose-700"
    : "border-slate-300 hover:border-slate-400";
}

export interface TextInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "id">,
    BaseFieldMeta {
  readonly id?: string;
}

export function TextInput({
  id,
  label,
  hint,
  error,
  required,
  className = "",
  ...rest
}: TextInputProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <FormFieldShell
      label={label}
      {...(hint !== undefined ? { hint } : {})}
      {...(error !== undefined ? { error } : {})}
      htmlFor={controlId}
      {...(hintId !== undefined ? { hintId } : {})}
      {...(errorId !== undefined ? { errorId } : {})}
      {...(required !== undefined ? { required } : {})}
    >
      <input
        id={controlId}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
        className={`${INPUT_BASE_CLASSES} ${getBorderClass(Boolean(error))} ${className}`.trim()}
        {...rest}
      />
    </FormFieldShell>
  );
}

export interface SelectOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

export interface SelectFieldProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "id" | "children">,
    BaseFieldMeta {
  readonly id?: string;
  readonly options: readonly SelectOption[];
}

export function SelectField({
  id,
  label,
  hint,
  error,
  required,
  options,
  className = "",
  ...rest
}: SelectFieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <FormFieldShell
      label={label}
      {...(hint !== undefined ? { hint } : {})}
      {...(error !== undefined ? { error } : {})}
      htmlFor={controlId}
      {...(hintId !== undefined ? { hintId } : {})}
      {...(errorId !== undefined ? { errorId } : {})}
      {...(required !== undefined ? { required } : {})}
    >
      <select
        id={controlId}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
        className={`${INPUT_BASE_CLASSES} ${getBorderClass(Boolean(error))} ${className}`.trim()}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </option>
        ))}
      </select>
    </FormFieldShell>
  );
}

export interface TextareaFieldProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id">,
    BaseFieldMeta {
  readonly id?: string;
}

export function TextareaField({
  id,
  label,
  hint,
  error,
  required,
  rows = 3,
  className = "",
  ...rest
}: TextareaFieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <FormFieldShell
      label={label}
      {...(hint !== undefined ? { hint } : {})}
      {...(error !== undefined ? { error } : {})}
      htmlFor={controlId}
      {...(hintId !== undefined ? { hintId } : {})}
      {...(errorId !== undefined ? { errorId } : {})}
      {...(required !== undefined ? { required } : {})}
    >
      <textarea
        id={controlId}
        rows={rows}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
        className={`${INPUT_BASE_CLASSES} py-2.5 ${getBorderClass(Boolean(error))} ${className}`.trim()}
        {...rest}
      />
    </FormFieldShell>
  );
}
