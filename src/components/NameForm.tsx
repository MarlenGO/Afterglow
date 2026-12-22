"use client";

import { useState } from "react";
import { updateProfile } from "@/lib/social";
import { refreshProfile, type Profile } from "@/lib/supabase";

const input = "h-11 w-full rounded-xl border border-line2 bg-bg px-3.5 text-[15px] text-ink placeholder:text-muted focus:border-accent";

/** Имя, которое видят друзья. Логин (@login) не меняется — по нему входят и ищут друзей. */
export function NameForm({ profile, onSaved }: { profile: Profile | null; onSaved?: () => void }) {
  const [name, setName] = useState(profile?.display_name ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setMsg(undefined);
        try {
          await updateProfile({ display_name: name.trim() || null });
          await refreshProfile();
          setMsg({ ok: true, text: "Сохранено" });
          onSaved?.();
        } catch (err) {
          setMsg({ ok: false, text: err instanceof Error ? err.message : "Не получилось сохранить" });
        }
        setBusy(false);
      }}
      className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"
    >
      <label className="block text-sm text-muted">
        Имя для друзей
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Как тебя зовут" className={`${input} mt-1.5`} />
      </label>
      <button type="submit" disabled={busy} className="h-11 rounded-xl bg-accent px-5 text-[15px] font-extrabold text-accent-ink hover:bg-accent-hover disabled:opacity-60">
        {busy ? "…" : "Сохранить"}
      </button>
      {msg && <p className={`text-sm sm:col-span-2 ${msg.ok ? "text-good" : "text-[#ffb4b4]"}`}>{msg.text}</p>}
    </form>
  );
}
