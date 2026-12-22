import "server-only";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { LOGIN_RE, loginToEmail, normalizeLogin } from "@/lib/login";

/**
 * Регистрация по логину и паролю без писем на почту.
 * Аккаунт создаёт сервер секретным ключом Supabase, сразу подтверждённым.
 * Первый зарегистрированный становится админом; остальные ждут одобрения в админке.
 */
export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) return err(500, "Регистрация не настроена: нет SUPABASE_SECRET_KEY в .env.local");

  let b: { login?: string; password?: string; name?: string };
  try {
    b = await req.json();
  } catch {
    return err(400, "Неверный запрос");
  }
  const login = normalizeLogin(b.login ?? "");
  const password = b.password ?? "";
  const name = (b.name ?? "").trim().slice(0, 40) || null;
  if (!LOGIN_RE.test(login)) return err(400, "Логин: 3–24 символа — латиница, цифры или _");
  if (password.length < 6) return err(400, "Пароль — минимум 6 символов");

  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data, error } = await admin.auth.admin.createUser({ email: loginToEmail(login), password, email_confirm: true, user_metadata: { login } });
  if (error || !data.user) {
    if (/already|exists|registered/i.test(error?.message ?? "")) return err(409, "Такой логин уже занят");
    console.error("register", error);
    return err(500, "Не получилось создать аккаунт");
  }

  // Профиль создаёт триггер в базе; дописываем логин и имя, а первого — делаем админом.
  const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("is_admin", true);
  const first = (count ?? 0) === 0;
  const { error: pErr } = await admin
    .from("profiles")
    .upsert({ id: data.user.id, username: login, display_name: name, ...(first ? { approved: true, is_admin: true } : {}) });
  if (pErr) {
    console.error("register profile", pErr);
    await admin.auth.admin.deleteUser(data.user.id);
    return err(500, "Не получилось создать профиль");
  }
  return NextResponse.json({ ok: true, admin: first });
}

function err(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}
