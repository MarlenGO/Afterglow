"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDate } from "@/lib/media";
import { emailToLogin } from "@/lib/login";
import { sb, useAuth } from "@/lib/supabase";

const login = (r: { username: string | null; email: string }) => r.username || emailToLogin(r.email);

type Row = {
  id: string;
  email: string;
  display_name: string | null;
  username: string | null;
  approved: boolean;
  is_admin: boolean;
  created_at: string;
  last_sign_in_at: string | null;
};

/** Кто зарегистрировался и у кого есть доступ. Проверку «ты админ» делает база. */
export function AdminView() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<Row[]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string>();

  const load = useCallback(async () => {
    const { data, error } = await sb().rpc("admin_users");
    if (error) setError(error.message);
    else setRows(data as Row[]);
  }, []);

  useEffect(() => {
    if (!profile?.is_admin) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- загрузка списка при открытии
    load();
  }, [profile?.is_admin, load]);

  if (!profile?.is_admin) return <p className="text-muted">Эта страница только для админа.</p>;

  const set = async (id: string, value: boolean) => {
    setBusy(id);
    setError("");
    const { error } = await sb().rpc("admin_set_approved", { target: id, value });
    if (error) setError(error.message);
    await load();
    setBusy(undefined);
  };

  const pending = rows?.filter((r) => !r.approved) ?? [];
  const approved = rows?.filter((r) => r.approved) ?? [];

  const person = (r: Row) => (
    <div className="min-w-0 flex-1">
      <div className="truncate font-bold">
        {r.display_name || `@${login(r)}`}
        {r.is_admin && <span className="ml-2 rounded-md bg-accent-dim px-1.5 py-0.5 text-[11px] font-extrabold uppercase text-accent">админ</span>}
      </div>
      <div className="truncate text-sm text-muted">
        {[r.display_name ? `@${login(r)}` : null, `с ${formatDate(r.created_at.slice(0, 10))}`, r.last_sign_in_at && `был ${formatDate(r.last_sign_in_at.slice(0, 10))}`].filter(Boolean).join(" · ")}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight md:text-[40px]">Админка</h1>
          <div className="mt-1 text-[15px] text-muted">Кто может пользоваться Afterglow</div>
        </div>
        <button type="button" onClick={load} className="h-10 rounded-xl border border-line2 px-4 text-sm font-bold hover:border-muted">
          Обновить
        </button>
      </div>
      {error && <p className="rounded-xl bg-[#3a1d1d] px-4 py-3 text-sm text-[#ffb4b4]">{error}</p>}
      {!rows ? (
        <div className="h-48 animate-pulse rounded-3xl bg-surface" />
      ) : (
        <>
          <section className="rounded-[22px] border border-line bg-surface p-5 md:p-6">
            <h2 className="mb-2 text-lg font-extrabold">Ждут доступа · {pending.length}</h2>
            {pending.length === 0 && <p className="py-2 text-sm text-muted">Новых заявок нет.</p>}
            {pending.map((r) => (
              <div key={r.id} className="flex items-center gap-3 border-t border-line py-3">
                {person(r)}
                <button
                  type="button"
                  disabled={busy === r.id}
                  onClick={() => set(r.id, true)}
                  className="h-10 rounded-xl bg-accent px-4 text-sm font-extrabold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
                >
                  Дать доступ
                </button>
              </div>
            ))}
          </section>
          <section className="rounded-[22px] border border-line bg-surface p-5 md:p-6">
            <h2 className="mb-2 text-lg font-extrabold">С доступом · {approved.length}</h2>
            {approved.map((r) => (
              <div key={r.id} className="flex items-center gap-3 border-t border-line py-3">
                {person(r)}
                {!r.is_admin && (
                  <button
                    type="button"
                    disabled={busy === r.id}
                    onClick={() => confirm(`Забрать доступ у ${r.display_name || `@${login(r)}`}? Его отметки сохранятся.`) && set(r.id, false)}
                    className="h-10 rounded-xl border border-line2 px-4 text-sm font-bold text-muted hover:text-ink disabled:opacity-60"
                  >
                    Забрать доступ
                  </button>
                )}
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
