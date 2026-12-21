import { NextResponse } from "next/server";
import { z } from "zod";
import { isApiRequestAuthorized } from "@/lib/supabase/server";

const telegramSchema = z.object({
  text: z.string().min(1).max(1000),
  chatId: z.string().trim().min(1).max(64).optional(),
});

export async function POST(request: Request) {
  if (!(await isApiRequestAuthorized(request))) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const fallbackChatId = process.env.TELEGRAM_CHAT_ID;

  try {
    const body = await request.json();
    const parsed = telegramSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Пустой текст уведомления" }, { status: 400 });
    }

    const targetChatId = parsed.data.chatId || fallbackChatId;

    if (!token || !targetChatId) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Telegram-бот пока не настроен. Укажите TELEGRAM_BOT_TOKEN в .env.local и Chat ID семьи.",
        },
        { status: 503 }
      );
    }

    const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: targetChatId,
        text: parsed.data.text,
      }),
    });

    if (!tgRes.ok) {
      return NextResponse.json(
        { ok: false, error: "Telegram API вернул ошибку при отправке. Проверьте Chat ID." },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Ошибка соединения с Telegram API" },
      { status: 500 }
    );
  }
}
