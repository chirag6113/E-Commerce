"use client";

import { startTransition, useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";

export const inputCls =
  "h-11 w-full rounded-lg border border-line bg-white px-3 text-base outline-none transition focus:border-leaf focus:ring-4 focus:ring-leaf/15 aria-[invalid=true]:border-alert";

export function Label({ htmlFor, children, hint }: { htmlFor: string; children: ReactNode; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-sm font-semibold">
      {children}
      {hint && <span className="ml-1 font-normal text-ink-soft">{hint}</span>}
    </label>
  );
}

export function TextInput({ label, hint, error, id, ...rest }: InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; hint?: string; error?: string }) {
  return (
    <div>
      <Label htmlFor={id} hint={hint}>
        {label}
      </Label>
      <input id={id} name={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-err` : undefined} className={inputCls} {...rest} />
      {error && (
        <p id={`${id}-err`} className="mt-1 text-sm text-alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextArea({ label, id, error, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { id: string; label: string; error?: string }) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <textarea id={id} name={id} aria-invalid={Boolean(error)} className={`${inputCls} h-auto min-h-24 py-2`} {...rest} />
      {error && <p className="mt-1 text-sm text-alert">{error}</p>}
    </div>
  );
}

export function SubmitButton({ children, pending, busy, variant = "primary", className = "" }: { children: ReactNode; pending?: ReactNode; busy?: boolean; variant?: "primary" | "secondary" | "danger"; className?: string }) {
  const status = useFormStatus();
  const isPending = busy ?? status.pending;
  const styles = {
    primary: "bg-leaf text-white hover:bg-leaf-deep",
    secondary: "bg-white text-ink ring-1 ring-line hover:bg-ice",
    danger: "bg-white text-alert ring-1 ring-alert/40 hover:bg-alert/5",
  }[variant];
  return (
    <button type="submit" disabled={isPending} className={`inline-flex h-11 items-center justify-center gap-2 rounded-lg px-4 font-semibold transition active:scale-[0.98] disabled:opacity-60 ${styles} ${className}`}>
      {isPending && <span className="h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current" aria-hidden />}
      {isPending ? (pending ?? children) : children}
    </button>
  );
}

export function FormMessage({ state }: { state: { ok?: boolean; message?: string } }) {
  if (!state.message) return null;
  return (
    <p role={state.ok ? "status" : "alert"} className={`rounded-lg px-3 py-2 text-sm ${state.ok ? "bg-leaf/10 text-leaf-deep" : "bg-alert/10 text-alert"}`}>
      {state.message}
    </p>
  );
}

/**
 * Like useActionState, but submits via onSubmit so React does not reset the form
 * afterwards — a validation error keeps everything the admin typed.
 */
export function useKeepValuesAction<S>(action: (prev: Awaited<S>, fd: FormData) => Promise<S>, initial: Awaited<S>) {
  const [state, run, isPending] = useActionState<S, FormData>(action, initial);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => run(fd));
  };
  return [state, onSubmit, isPending] as const;
}
