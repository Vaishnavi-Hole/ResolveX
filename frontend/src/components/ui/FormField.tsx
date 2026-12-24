import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

interface BaseFieldProps {
  label: string;
  error?: string;
  hint?: string;
  requiredMark?: boolean;
}

export interface InputProps extends BaseFieldProps, InputHTMLAttributes<HTMLInputElement> {
  leadingIcon?: ReactNode;
  trailingSlot?: ReactNode;
}

export function Input({
  label,
  error,
  hint,
  requiredMark,
  leadingIcon,
  trailingSlot,
  id,
  className = '',
  ...rest
}: InputProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="space-y-1.5">
      <label htmlFor={fieldId} className="block text-sm font-medium text-slate-200">
        {label}
        {requiredMark && (
          <span className="ml-1 text-rose-400" aria-hidden="true">
            *
          </span>
        )}
      </label>

      <div className="relative flex items-center">
        {leadingIcon && (
          <span className="pointer-events-none absolute left-3 text-slate-400" aria-hidden="true">
            {leadingIcon}
          </span>
        )}
        <input
          id={fieldId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`w-full rounded-lg border bg-slate-950/80 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 transition focus:outline-none focus:ring-2 ${
            leadingIcon ? 'pl-10' : 'pl-3.5'
          } ${trailingSlot ? 'pr-10' : 'pr-3.5'} ${
            error
              ? 'border-rose-500/70 focus:border-rose-400 focus:ring-rose-500/30'
              : 'border-slate-700/90 focus:border-violet-400 focus:ring-violet-500/25'
          } ${className}`}
          {...rest}
        />
        {trailingSlot && (
          <div className="absolute right-2.5 flex items-center">{trailingSlot}</div>
        )}
      </div>

      {hint && !error && (
        <p id={hintId} className="text-xs text-slate-400">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}

export interface TextareaProps extends BaseFieldProps, TextareaHTMLAttributes<HTMLTextAreaElement> {}

export function Textarea({
  label,
  error,
  hint,
  requiredMark,
  id,
  className = '',
  rows = 4,
  ...rest
}: TextareaProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="space-y-1.5">
      <label htmlFor={fieldId} className="block text-sm font-medium text-slate-200">
        {label}
        {requiredMark && (
          <span className="ml-1 text-rose-400" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <textarea
        id={fieldId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`w-full rounded-lg border bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 transition focus:outline-none focus:ring-2 ${
          error
            ? 'border-rose-500/70 focus:border-rose-400 focus:ring-rose-500/30'
            : 'border-slate-700/90 focus:border-violet-400 focus:ring-violet-500/25'
        } ${className}`}
        {...rest}
      />
      {hint && !error && (
        <p id={hintId} className="text-xs text-slate-400">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends BaseFieldProps, SelectHTMLAttributes<HTMLSelectElement> {
  options: SelectOption[];
  placeholderOption?: string;
}

export function Select({
  label,
  error,
  hint,
  requiredMark,
  options,
  placeholderOption,
  id,
  className = '',
  ...rest
}: SelectProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="space-y-1.5">
      <label htmlFor={fieldId} className="block text-sm font-medium text-slate-200">
        {label}
        {requiredMark && (
          <span className="ml-1 text-rose-400" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <select
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`w-full rounded-lg border bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 transition focus:outline-none focus:ring-2 ${
          error
            ? 'border-rose-500/70 focus:border-rose-400 focus:ring-rose-500/30'
            : 'border-slate-700/90 focus:border-violet-400 focus:ring-violet-500/25'
        } ${className}`}
        {...rest}
      >
        {placeholderOption && (
          <option value="" className="bg-slate-900 text-slate-400">
            {placeholderOption}
          </option>
        )}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-slate-900 text-slate-100">
            {opt.label}
          </option>
        ))}
      </select>
      {hint && !error && (
        <p id={hintId} className="text-xs text-slate-400">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}
