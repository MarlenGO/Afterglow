"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { disablePush, enablePush, getPushState, sendTestPush, type PushState } from "@/lib/push";

/** Включение push-уведомлений на этом устройстве. compact — короткий вариант для страницы сериала. */
export function PushCard({ follows, compact = false }: { follows?: number; compact?: boolean }) {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    getPushState().then(setState, () => setState("unsupported"));
  }, []);

  const run = async (fn: () => Promise<PushState | void>, ok?: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const next = await fn();
      if (next) setState(next);
      if (ok) setMsg(ok);
    } catch (e) {
      setMsg((e as Error).message || "Не получилось");
    } finally {
      setBusy(false);
    }
  };

  if (state === null) return null;
  if (compact && state === "on") return null;

  const btn = "rounded-full px-4 py-2 text-sm font-extrabold transition disabled:opacity-50";

  return (
    <div className={compact ? "" : "text-sm leading-relaxed text-muted"}>
      {!compact && follows !== undefined && (
        <p className="mb-3">
          Слежу за сериалами: <b className="text-ink">{follows}</b>. Раз в день проверяю новые сезоны.
        </p>
      )}
      {state === "on" && (
        <>
          <p className="mb-3 text-ink">✓ Уведомления на этом устройстве включены.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => run(sendTestPush, "Отправил — проверь уведомления")} className={`${btn} bg-accent text-accent-ink hover:bg-accent-hover`}>
              Проверить
            </button>
            <button type="button" disabled={busy} onClick={() => run(disablePush)} className={`${btn} border border-line hover:border-muted`}>
              Выключить
            </button>
          </div>
        </>
      )}
      {state === "off" && (
        <button type="button" disabled={busy} onClick={() => run(enablePush, "Готово")} className={`${btn} bg-accent text-accent-ink hover:bg-accent-hover`}>
          Включить уведомления на этом устройстве
        </button>
      )}
      {state === "ios-install" && (
        <p className="text-xs text-muted">
          На iPhone уведомления работают только в установленном приложении: Safari → «Поделиться» → «На экран „Домой“», затем открой Afterglow с иконки.
        </p>
      )}
      {state === "denied" && <p className="text-xs text-muted">Уведомления запрещены в настройках браузера или телефона для этого сайта. Разреши их там и обнови страницу.</p>}
      {state === "unsupported" && <p className="text-xs text-muted">Этот браузер не умеет push-уведомления.</p>}
      {compact && state === "off" && (
        <p className="mt-2 text-xs text-muted">
          Управлять — в <Link href="/profile" className="underline">профиле</Link>.
        </p>
      )}
      {msg && <p className="mt-2 text-xs text-muted">{msg}</p>}
    </div>
  );
}
