-- ============================================================================
-- Word Box: слова додає лише викладач.
-- Безпечна: нічого не видаляє, можна запускати повторно.
-- Де запускати: Supabase → SQL Editor → New query → вставити → Run.
--
-- Прибирає політику, яка дозволяла учню додавати картки собі. Після цього
-- вставка в cards можлива лише через політику "Teacher inserts all cards"
-- (003, is_teacher()). Ховати кнопки в інтерфейсі мало: учень може відкрити
-- консоль браузера й звернутися до бази напряму.
-- ============================================================================

drop policy if exists "Users can insert own cards" on public.cards;

-- Перевірка: серед insert має лишитись лише "Teacher inserts all cards"
select policyname, cmd from pg_policies
 where schemaname = 'public' and tablename = 'cards' order by cmd, policyname;
