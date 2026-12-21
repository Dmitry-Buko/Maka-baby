import { NextResponse } from "next/server";
import webpush from "web-push";
import { z } from "zod";
import { isApiRequestAuthorized } from "@/lib/supabase/server";

const sendSchema = z.object({
  subscription: z.object({
    endpoint: z.string().url(),
    keys: z.object({
      p256dh: z.string(),
      auth: z.string(),
    }),
  }),
  title: z.string().min(1),
  body: z.string().min(1),
  url: z.string().optional(),
});

export async function POST(request: Request) {
  if (!(await isApiRequestAuthorized(request))) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:parents@example.com";

  if (!publicKey || !privateKey) {
    return NextResponse.json(
      { ok: false, error: "VAPID-ключи не настроены на сервере." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const parsed = sendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Некорректный запрос" }, { status: 400 });
    }

    webpush.setVapidDetails(subject, publicKey, privateKey);
    await webpush.sendNotification(
      parsed.data.subscription,
      JSON.stringify({
        title: parsed.data.title,
        body: parsed.data.body,
        url: parsed.data.url || "/",
      })
    );

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Не удалось отправить Push-уведомление" },
      { status: 500 }
    );
  }
}
