import { NextResponse } from "next/server";
import { z } from "zod";

const subscribeSchema = z.object({
  familyId: z.string().min(1),
  subscription: z.object({
    endpoint: z.string().url(),
    keys: z.object({
      p256dh: z.string(),
      auth: z.string(),
    }),
  }),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = subscribeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Некорректные данные подписки" },
        { status: 400 }
      );
    }

    // При настроенном Supabase здесь сохраняется запись в public.push_subscriptions
    return NextResponse.json({
      ok: true,
      endpoint: parsed.data.subscription.endpoint,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Ошибка обработки подписки" },
      { status: 500 }
    );
  }
}
