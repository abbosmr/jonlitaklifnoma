-- Supabase → SQL Editor → New query → shu kodni qo'yib "Run" bosing (bir marta).
-- Saytdagi buyurtmalar shu jadvalga yoziladi (netlify/functions/buyurtma.mjs).

create table if not exists public.buyurtmalar (
  id          bigint generated always as identity primary key,
  yaratilgan  timestamptz not null default now(),
  ism         text not null,                 -- kelin-kuyov, bolalar ismi yoki tadbir nomi
  oila        text not null,                 -- oila yoki tashkilotchi
  telefon     text not null,
  bolim       text not null,                 -- Nikoh to‘yi / Sunnat to‘yi / Tadbir
  taklifnoma  text not null,                 -- tanlangan dizayn
  tafsilot    jsonb not null default '{}',   -- sana, soat, manzil, xarita va h.k.
  rozilik     boolean not null check (rozilik)
);

-- Jadvalni faqat server (maxfiy kalit) o'qiy oladi va yoza oladi.
-- RLS yoqilgan va hech qanday ruxsat (policy) yo'q — ochiq kalit bilan hech kim ko'ra olmaydi.
alter table public.buyurtmalar enable row level security;

-- Supabase yangi jadvallarga server kaliti uchun ruxsatni o'zi bermaydi — beramiz.
-- (Bu qator bo'lmasa, Netlify logida «Supabase: 401 ... 42501» xatosi chiqadi.)
grant select, insert, update, delete on table public.buyurtmalar to service_role;
