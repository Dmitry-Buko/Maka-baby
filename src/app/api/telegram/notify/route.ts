import { NextResponse } from "next/server";
import { z } from "zod";

const telegramSchema = z.object({
  text: z.string().min(1).max(1000),
});

export async function POST(request: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    return NextResponse.json(
      {
        ok: false,
        error: "Telegram-бот пока не настроен. Укажите TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID в .env.local.",
      },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const parsed = telegramSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Пустой текст уведомления" }, { status: 400 });
    }

    const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: parsed.data.text,
      }),
    });

    if (!tgRes.ok) {
      return NextResponse.json(
        { ok: false, error: "Telegram API вернул ошибку при отправке." },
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
