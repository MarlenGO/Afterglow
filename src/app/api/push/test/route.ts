import { NextResponse } from "next/server";
import { adminClient, pushReady, sendToUser } from "@/lib/pushServer";

/** Тестовое уведомление на все устройства вошедшего пользователя. */
export async function POST(req: Request) {
  const admin = adminClient();
  if (!admin || !pushReady()) return NextResponse.json({ error: "На сервере нет VAPID_PRIVATE_KEY" }, { status: 500 });
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return NextResponse.json({ error: "Нужно войти" }, { status: 401 });
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return NextResponse.json({ error: "Нужно войти" }, { status: 401 });

  const sent = await sendToUser(admin, data.user.id, {
    title: "Afterglow",
    body: "Уведомления работают. Напишем, когда выйдет новый сезон.",
    url: "/profile",
    tag: "test",
  });
  if (!sent) return NextResponse.json({ error: "На этом аккаунте нет устройств с уведомлениями" }, { status: 404 });
  return NextResponse.json({ sent });
}
