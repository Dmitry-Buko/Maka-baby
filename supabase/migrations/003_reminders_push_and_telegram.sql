-- Maka Baby — Block 1 Migration: Per-family Telegram Chat ID & Reminder Dispatch Tracking
-- Выполните в Supabase SQL Editor после 001 и 002 миграций.

-- 1. Персональный Telegram Chat ID для каждой семьи
alter table public.families
  add column if not exists telegram_chat_id text;

-- 2. Отметка времени последней отправки напоминания (защита от дублей в Cron)
alter table public.reminders
  add column if not exists last_sent_at timestamptz;

-- 3. Разрешаем участникам семьи обновлять настройки семьи (например, telegram_chat_id)
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'families'
      and policyname = 'Family members can update their family'
  ) then
    create policy "Family members can update their family"
      on public.families for update
      using (public.is_family_member(id))
      with check (public.is_family_member(id));
  end if;
end $$;
