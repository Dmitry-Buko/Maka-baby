import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdminClient, getSupabaseUserClient } from "@/lib/supabase/server";

const subscribeSchema = z.object({
  familyId: z.string().uuid(),
  subscription: z.object({
    endpoint: z.string().url(),
    keys: z.object({
      p256dh: z.string().min(1),
      auth: z.string().min(1),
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

    const authHeader = request.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

    const userClient = token ? getSupabaseUserClient(token) : null;
    const adminClient = getSupabaseAdminClient();
    const client = userClient ?? adminClient;

    if (!client) {
      return NextResponse.json({
        ok: true,
        persisted: false,
        endpoint: parsed.data.subscription.endpoint,
        message: "Подписка принята локально (облако Supabase не подключено).",
      });
    }

    let userId: string | null = null;
    if (userClient) {
      const { data } = await userClient.auth.getUser();
      userId = data.user?.id ?? null;
    }

    const { error } = await client.from("push_subscriptions").upsert(
      {
        family_id: parsed.data.familyId,
        user_id: userId,
        endpoint: parsed.data.subscription.endpoint,
        p256dh: parsed.data.subscription.keys.p256dh,
        auth: parsed.data.subscription.keys.auth,
      },
      { onConflict: "endpoint" }
    );

    if (error) {
      return NextResponse.json(
        { ok: false, error: `Не удалось сохранить подписку: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      persisted: true,
      endpoint: parsed.data.subscription.endpoint,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Ошибка обработки подписки" },
      { status: 500 }
    );
  }
}
