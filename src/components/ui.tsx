"use client";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

export function Avatar({ name, color, size = 40, verified }: { name: string; color: string; size?: number; verified?: boolean }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white select-none"
      style={{ width: size, height: size, background: color, fontSize: Math.max(11, size * 0.38) }}
      aria-hidden="true"
    >
      {initials}
      {verified ? <span className="sr-only">(verified)</span> : null}
    </span>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md" | "lg" };
export function Button({ variant = "primary", size = "md", className = "", children, ...props }: BtnProps) {
  const base = "inline-flex items-center justify-center gap-2 rounded-full font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";
  const sizes = { sm: "px-4 py-1.5 text-sm", md: "px-5 py-2 text-[15px]", lg: "px-6 py-3 text-[17px] w-full" };
  const variants = {
    primary: "bg-accent text-white hover:bg-accent-hover",
    secondary: "bg-text-primary text-black hover:bg-white/90",
    ghost: "bg-transparent text-text-primary hover:bg-bg-hover border border-border-subtle",
    danger: "bg-danger text-white hover:bg-danger/90",
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function IconButton({ label, className = "", children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button aria-label={label} title={label} className={`inline-flex items-center justify-center rounded-full p-2 transition-colors hover:bg-bg-hover cursor-pointer ${className}`} {...props}>
      {children}
    </button>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string };
export function Input({ label, error, hint, id, className = "", ...props }: InputProps) {
  const inputId = id ?? label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-medium text-text-secondary">{label}</label>
      <input
        id={inputId}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        aria-invalid={error ? true : undefined}
        className={`rounded-lg border border-border-subtle bg-transparent px-3 py-2.5 text-[15px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none ${className}`}
        {...props}
      />
      {error ? <p id={`${inputId}-error`} role="alert" className="text-sm text-danger">{error}</p> : hint ? <p id={`${inputId}-hint`} className="text-sm text-text-secondary">{hint}</p> : null}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton-pulse rounded bg-bg-input ${className}`} aria-hidden="true" />;
}

export function PostSkeleton() {
  return (
    <div className="flex gap-3 border-b border-border-subtle px-4 py-3" aria-label="Loading posts">
      <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-3/5" />
      </div>
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-8 py-16 text-center">
      <p className="text-[31px] font-extrabold leading-tight text-text-primary">{title}</p>
      <p className="max-w-sm text-[15px] text-text-secondary">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Spinner({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className="animate-spin">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M22 12a10 10 0 0 0-10-10v3a7 7 0 0 1 7 7z" fill="currentColor" />
    </svg>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-white/10 p-4 pt-10" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="animate-fade-in w-full max-w-[600px] rounded-2xl bg-black shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-4 px-4 py-3">
          <button aria-label="Close" onClick={onClose} className="rounded-full p-2 hover:bg-bg-hover cursor-pointer text-text-primary">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
          <h2 className="text-xl font-bold text-text-primary">{title}</h2>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${checked ? "bg-accent" : "bg-bg-input border border-border-subtle"}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${checked ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}
