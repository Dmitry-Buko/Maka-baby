import { NextResponse } from "next/server";
import webpush from "web-push";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { isReminderDue } from "@/lib/reminders/dueEvaluator";

interface DbReminder {
  id: string;
  family_id: string;
  baby_id: string;
  type: "feeding" | "vitamin" | "sleep" | "diaper" | "custom";
  title: string;
  interval_minutes: number | null;
  daily_time: string | null;
  enabled: boolean;
  notify_push: boolean;
  notify_telegram: boolean;
  last_sent_at: string | null;
}

interface DbPushSub {
  id: string;
  family_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = request.headers.get("authorization") || "";
  if (auth === `Bearer ${secret}`) return true;
  const url = new URL(request.url);
  return url.searchParams.get("secret") === secret;
}

async function handleDispatch(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY не настроен на сервере." },
      { status: 503 }
    );
  }

  const now = new Date();
  const timeZone = process.env.REMINDERS_TIMEZONE || "Europe/Moscow";

  const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY;
  const vapidSubject = process.env.VAPID_SUBJECT || "mailto:parents@example.com";
  const pushReady = Boolean(vapidPublic && vapidPrivate);
  if (pushReady && vapidPublic && vapidPrivate) {
    webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);
  }

  const tgToken = process.env.TELEGRAM_BOT_TOKEN;
  const fallbackTgChatId = process.env.TELEGRAM_CHAT_ID;

  const { data: reminders, error: remError } = await supabase
    .from("reminders")
    .select(
      "id, family_id, baby_id, type, title, interval_minutes, daily_time, enabled, notify_push, notify_telegram, last_sent_at"
    )
    .eq("enabled", true);

  if (remError) {
    return NextResponse.json({ ok: false, error: remError.message }, { status: 500 });
  }

  const activeReminders = (reminders ?? []) as DbReminder[];
  if (activeReminders.length === 0) {
    return NextResponse.json({ ok: true, checked: 0, sentPush: 0, sentTelegram: 0 });
  }

  const familyIds = [...new Set(activeReminders.map((r) => r.family_id))];
  const babyIds = [...new Set(activeReminders.map((r) => r.baby_id))];

  const [familiesRes, babiesRes, subsRes] = await Promise.all([
    supabase.from("families").select("id, name, telegram_chat_id").in("id", familyIds),
    supabase.from("babies").select("id, name").in("id", babyIds),
    supabase.from("push_subscriptions").select("id, family_id, endpoint, p256dh, auth").in("family_id", familyIds),
  ]);

  const familyMap = new Map(
    (familiesRes.data ?? []).map((f: { id: string; name: string; telegram_chat_id: string | null }) => [f.id, f])
  );
  const babyMap = new Map(
    (babiesRes.data ?? []).map((b: { id: string; name: string }) => [b.id, b.name])
  );
  const subsByFamily = new Map<string, DbPushSub[]>();
  for (const s of (subsRes.data ?? []) as DbPushSub[]) {
    const arr = subsByFamily.get(s.family_id) ?? [];
    arr.push(s);
    subsByFamily.set(s.family_id, arr);
  }

  let sentPush = 0;
  let sentTelegram = 0;

  for (const rem of activeReminders) {
    let lastEventAtIso: string | null = null;
    if (rem.interval_minutes && rem.type !== "custom") {
      const { data: lastEv } = await supabase
        .from("care_events")
        .select("started_at")
        .eq("baby_id", rem.baby_id)
        .eq("type", rem.type)
        .is("deleted_at", null)
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      lastEventAtIso = (lastEv as { started_at?: string } | null)?.started_at ?? null;
    }

    const due = isReminderDue({
      reminder: {
        type: rem.type,
        intervalMinutes: rem.interval_minutes,
        dailyTime: rem.daily_time,
        lastSentAt: rem.last_sent_at,
      },
      now,
      lastEventAtIso,
      timeZone,
    });

    if (!due) continue;

    const babyName = babyMap.get(rem.baby_id) ?? "Малыш";
    const bodyText = `${babyName}: ${rem.title}`;
    let deliveredAny = false;

    if (rem.notify_push && pushReady) {
      const subs = subsByFamily.get(rem.family_id) ?? [];
      for (const sub of subs) {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            JSON.stringify({
              title: "Maka Baby",
              body: bodyText,
              url: "/",
              tag: `reminder-${rem.id}`,
            })
          );
          sentPush += 1;
          deliveredAny = true;
        } catch (err: unknown) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            await supabase.from("push_subscriptions").delete().eq("id", sub.id);
          }
        }
      }
    }

    if (rem.notify_telegram && tgToken) {
      const chatId = familyMap.get(rem.family_id)?.telegram_chat_id || fallbackTgChatId;
      if (chatId) {
        try {
          const res = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: chatId,
              text: `🔔 Maka Baby — ${bodyText}`,
            }),
          });
          if (res.ok) {
            sentTelegram += 1;
            deliveredAny = true;
          }
        } catch {
          // ignore network error for single reminder
        }
      }
    }

    if (deliveredAny) {
      await supabase
        .from("reminders")
        .update({ last_sent_at: now.toISOString() })
        .eq("id", rem.id);
    }
  }

  return NextResponse.json({
    ok: true,
    checked: activeReminders.length,
    sentPush,
    sentTelegram,
  });
}

export async function GET(request: Request) {
  return handleDispatch(request);
}

export async function POST(request: Request) {
  return handleDispatch(request);
}
