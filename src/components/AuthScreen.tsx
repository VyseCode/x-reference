"use client";
import { useState } from "react";
import { api } from "./api";
import type { ChirpUser } from "./types";
import { Button, Input, Spinner } from "./ui";
import { LogoMark } from "./icons";

const DEMOS = [
  { label: "Demo: Maya Chen", email: "maya@chirp.example.test" },
  { label: "Demo: Dev Patel", email: "dev@chirp.example.test" },
  { label: "Demo: Sofia Reyes", email: "sofia@chirp.example.test" },
];

export function AuthScreen({ onAuthed }: { onAuthed: (u: ChirpUser) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "register") {
        const { data } = await api.post<{ user: ChirpUser }>("/api/auth/register", { email, password, username, displayName });
        onAuthed(data.user);
      } else {
        const { data } = await api.post<{ user: ChirpUser }>("/api/auth/login", { email, password });
        onAuthed(data.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function quickLogin(demoEmail: string) {
    setError("");
    setBusy(true);
    try {
      const { data } = await api.post<{ user: ChirpUser }>("/api/auth/login", { email: demoEmail, password: "Demo1234!" });
      onAuthed(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo login failed — run npm run seed first");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-black px-4 py-10">
      <div className="grid w-full max-w-5xl items-center gap-10 md:grid-cols-2">
        <div className="hidden flex-col items-center gap-6 md:flex">
          <LogoMark size={320} />
          <p className="max-w-md text-center text-lg text-text-secondary">
            Chirp is a fictional microblogging reference clone inspired by X. All people, posts, and trends are invented.
          </p>
        </div>
        <div className="w-full max-w-md justify-self-center">
          <div className="mb-6 flex items-center gap-3 md:hidden">
            <LogoMark size={40} />
            <span className="text-2xl font-extrabold">Chirp</span>
          </div>
          <h1 className="mb-2 text-4xl font-extrabold leading-tight">Happening now</h1>
          <p className="mb-6 text-text-secondary">Join Chirp today. Demo password for seeded accounts: <span className="font-mono text-text-primary">Demo1234!</span></p>

          <div className="mb-6 flex flex-col gap-2">
            {DEMOS.map((d) => (
              <Button key={d.email} variant="secondary" onClick={() => quickLogin(d.email)} disabled={busy}>
                {d.label}
              </Button>
            ))}
          </div>

          <div className="mb-4 flex items-center gap-3 text-text-secondary" aria-hidden="true">
            <span className="h-px flex-1 bg-border-subtle" /> or <span className="h-px flex-1 bg-border-subtle" />
          </div>

          <div className="mb-4 flex rounded-full border border-border-subtle p-1" role="tablist" aria-label="Sign in or create account">
            {(["login", "register"] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                onClick={() => { setMode(m); setError(""); }}
                className={`flex-1 rounded-full py-2 text-[15px] font-bold capitalize cursor-pointer transition-colors ${mode === m ? "bg-text-primary text-black" : "text-text-primary hover:bg-bg-hover"}`}
              >
                {m === "login" ? "Log in" : "Create account"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            {mode === "register" ? (
              <>
                <Input label="Display name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required maxLength={50} autoComplete="name" />
                <Input label="Username" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} required maxLength={20} autoComplete="username" hint="3–20 chars: letters, numbers, underscore. Shown as @username." />
              </>
            ) : null}
            <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete={mode === "register" ? "new-password" : "current-password"} hint={mode === "register" ? "At least 8 characters." : undefined} />
            {error ? <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p> : null}
            <Button type="submit" size="lg" disabled={busy}>
              {busy ? <Spinner size={18} /> : mode === "register" ? "Create account" : "Log in"}
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-text-secondary">
            Independent reference implementation for learning. Not affiliated with or endorsed by X Corp.
          </p>
        </div>
      </div>
    </div>
  );
}
