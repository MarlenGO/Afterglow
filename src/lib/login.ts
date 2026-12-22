/**
 * Вход по логину: Supabase хранит аккаунты по почте, поэтому логин превращается
 * в служебный адрес. Писем на него никогда не отправляется.
 */
export const LOGIN_RE = /^[a-z0-9_]{3,24}$/;
export const LOGIN_DOMAIN = "users.afterglow.app";

export const normalizeLogin = (s: string) => s.trim().replace(/^@/, "").toLowerCase();
export const loginToEmail = (login: string) => `${normalizeLogin(login)}@${LOGIN_DOMAIN}`;
export const emailToLogin = (email?: string | null) => (email ?? "").replace(`@${LOGIN_DOMAIN}`, "");
