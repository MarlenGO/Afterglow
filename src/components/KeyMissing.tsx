/** Показывается, пока в .env.local нет ключа TMDB. */
export function KeyMissing() {
  return (
    <div className="mx-auto my-10 max-w-2xl rounded-3xl border border-accent/40 bg-accent-dim/40 p-8">
      <h2 className="text-2xl font-extrabold">Нужен ключ TMDB</h2>
      <p className="mt-3 leading-relaxed text-soft">
        Фильмы, постеры и актёры берутся из базы TMDB. Чтобы они появились, зарегистрируйся на themoviedb.org, открой
        «Настройки → API», получи «Ключ доступа к API (v4)» и вставь его в файл <code className="rounded bg-surface px-1.5">.env.local</code>:
      </p>
      <pre className="mt-4 overflow-x-auto rounded-xl bg-bg p-4 text-sm">TMDB_TOKEN=сюда_длинный_токен</pre>
      <p className="mt-3 text-sm text-muted">После этого перезапусти сайт.</p>
    </div>
  );
}
