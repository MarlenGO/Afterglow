"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { loginToEmail, normalizeLogin } from "@/lib/login";
import { useStore } from "@/lib/store";
import { hasSupabase, sb, useAuth } from "@/lib/supabase";
import { Icon } from "./Icon";

const input = "h-[52px] w-full rounded-[14px] border border-line2 bg-surface px-4 text-base text-ink placeholder:text-muted focus:border-accent";
const primary = "flex h-[52px] w-full items-center justify-center rounded-[14px] bg-accent text-base font-extrabold text-accent-ink hover:bg-accent-hover disabled:opacity-60";

/** Вход и регистрация по логину и паролю. Никаких писем. */
export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next") || "/";
  const { status } = useAuth();
  const { entries } = useStore();
  const localCount = Object.keys(entries).length;
  const [mode, setMode] = useState<"login" | "register">("login");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "in") router.replace(next);
  }, [status, next, router]);

  if (!hasSupabase) return <p className="text-muted">Вход пока не настроен: нет ключей Supabase в .env.local.</p>;

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "register") {
        const r = await fetch("/api/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ login, password, name }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || "Не получилось зарегистрироваться");
      }
      const { error } = await sb().auth.signInWithPassword({ email: loginToEmail(login), password });
      if (error) throw new Error(/invalid/i.test(error.message) ? "Неверный логин или пароль" : error.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  };

  const reg = mode === "register";

  return (
    <div className="w-full max-w-[420px] rounded-[28px] border border-line bg-raised p-7 md:p-9">
      <div className="text-3xl font-extrabold tracking-tight">
        Afterglow<span className="text-accent">.</span>
      </div>
      <div className="mt-6 flex gap-1 rounded-xl bg-surface p-1 text-sm font-bold">
        {(["login", "register"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m);
              setError("");
            }}
            className={`h-10 flex-1 rounded-[9px] ${mode === m ? "bg-line2 text-ink" : "text-muted hover:text-ink"}`}
          >
            {m === "login" ? "Вход" : "Регистрация"}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="mt-5 flex flex-col gap-3.5">
        <input
          required
          autoComplete="username"
          autoCapitalize="none"
          autoFocus
          value={login}
          onChange={(e) => setLogin(normalizeLogin(e.target.value).replace(/[^a-z0-9_]/g, "").slice(0, 24))}
          placeholder="Логин"
          aria-label="Логин"
          className={input}
        />
        <input
          required
          type="password"
          autoComplete={reg ? "new-password" : "current-password"}
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={reg ? "Пароль (от 6 символов)" : "Пароль"}
          aria-label="Пароль"
          className={input}
        />
        {reg && <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Имя для друзей (необязательно)" aria-label="Имя" className={input} />}
        <button type="submit" disabled={busy || login.length < 3 || password.length < 6} className={`${primary} mt-1`}>
          {busy ? "Секунду…" : reg ? "Зарегистрироваться" : "Войти"}
        </button>
        {reg && <p className="text-sm leading-relaxed text-muted">Логин — латиница, цифры или _. После регистрации владелец сайта должен одобрить аккаунт.</p>}
      </form>
      {error && <p className="mt-4 rounded-xl bg-[#3a1d1d] px-4 py-3 text-sm text-[#ffb4b4]">{error}</p>}
      {localCount > 0 && (
        <p className="mt-6 flex gap-2 text-sm leading-relaxed text-muted">
          <Icon name="check" className="mt-0.5 size-4 shrink-0 text-good" />
          {localCount} отметок из этого браузера перенесутся в аккаунт.
        </p>
      )}
    </div>
  );
}
