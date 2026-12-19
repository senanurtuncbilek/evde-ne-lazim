-- Evde Ne Lazım? veritabanı.
-- Supabase panelinde SQL Editor'e yapıştırılıp bir kez çalıştırılır.
-- Kural: bir kişi sadece kendi ailesinin kaydını, üyelerini ve ürünlerini görür (Row Level Security).

-- Tablolar ---------------------------------------------------------------

create table public.families (
  id uuid primary key default gen_random_uuid(),
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

-- Bir kişi tek bir aileye üyedir; anonim girişle gelen kullanıcıya bağlıdır.
create table public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  family_id uuid not null references public.families (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now()
);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  by_user uuid references public.members (user_id) on delete set null, -- alan ya da almakta olan kişi
  done_at timestamptz, -- "Aldım" anı; telefon 24 saat sonra gizler
  created_at timestamptz not null default now(),
  -- "Alındı" ⇔ "Aldım" anı dolu. Aksi halde ürün listede hiç görünmez hale gelirdi.
  check ((status = 'done') = (done_at is not null))
);

-- Yanlış davet kodu denemeleri (kişi başına, 1 saatlik pencere). Kilidi var ama kuralı yok:
-- uygulama bu tabloyu hiç göremez, sadece join_family fonksiyonu kullanır.
create table public.join_attempts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  failures int not null,
  window_start timestamptz not null default now()
);
-- "Alındı" ürünler telefonda 24 saat sonra gizlenir, sunucuda 2 gün sonra silinir (dosyanın sonundaki gece işi).

create index members_family_id_idx on public.members (family_id);
create index items_family_id_idx on public.items (family_id);

-- Kilitler (Row Level Security) -------------------------------------------

alter table public.families enable row level security;
alter table public.members enable row level security;
alter table public.items enable row level security;
alter table public.join_attempts enable row level security;

-- Erişim izinleri açıkça yazılır (proje ayarına bağlı kalmasın); hangi satırın görüneceğine kilitler karar verir.
grant select on public.families, public.members to authenticated;
grant select, insert, update on public.items to authenticated;
revoke all on public.join_attempts from anon, authenticated;

-- Giriş yapan kişinin ailesi. "security definer" çünkü members tablosunun kendi kilidi
-- bu fonksiyonu kullanıyor; aksi halde kilit kendini sonsuza kadar sorgulardı.
create function public.my_family_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select family_id from public.members where user_id = auth.uid()
$$;

-- (select …): fonksiyon her satır için değil, sorgu başına bir kez çalışır (Supabase RLS performans önerisi).
create policy "Kendi aileni görürsün" on public.families
  for select to authenticated
  using (id = (select public.my_family_id()));

create policy "Kendi ailenin üyelerini görürsün" on public.members
  for select to authenticated
  using (family_id = (select public.my_family_id()));

create policy "Kendi ailenin ürünlerini görürsün" on public.items
  for select to authenticated
  using (family_id = (select public.my_family_id()));

-- Yeni ürün her zaman "Alınacak" başlar, kimseye ait değildir.
create policy "Kendi ailene ürün eklersin" on public.items
  for insert to authenticated
  with check (family_id = (select public.my_family_id()) and status = 'todo' and by_user is null);

-- Ürün başka aileye taşınamaz; "alan kişi" sadece bu ailenin bir üyesi olabilir.
create policy "Kendi ailenin ürünlerini güncellersin" on public.items
  for update to authenticated
  using (family_id = (select public.my_family_id()))
  with check (
    family_id = (select public.my_family_id())
    and (
      items.by_user is null
      or exists (
        select 1 from public.members m
        where m.user_id = items.by_user and m.family_id = (select public.my_family_id())
      )
    )
  );

-- Aile kurma ve katılma ---------------------------------------------------
-- Tablolara doğrudan aile/üye eklenemez (kilitte izin yok); sadece bu iki fonksiyonla eklenir.

create function public.create_family(member_name text)
returns public.families
language plpgsql
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 0/O ve 1/I gibi karışanlar yok
  random_bytes bytea;
  code text;
  family public.families;
begin
  if auth.uid() is null then
    raise exception 'not_signed_in';
  end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then
    raise exception 'already_member';
  end if;

  loop
    -- gen_random_uuid'in ilk 6 baytı tamamen rastgele; 256 % 32 = 0 olduğu için her harf eşit olasılıkla gelir.
    random_bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    code := '';
    for i in 0..5 loop
      code := code || substr(alphabet, get_byte(random_bytes, i) % 32 + 1, 1);
    end loop;
    exit when not exists (select 1 from public.families where invite_code = code);
  end loop;

  insert into public.families (invite_code) values (code) returning * into family;
  insert into public.members (user_id, family_id, name) values (auth.uid(), family.id, trim(member_name));
  return family;
end;
$$;

-- Yanlış kod: hata yerine null döner, çünkü hata fırlatmak yanlış deneme kaydını da geri alırdı.
-- Kişi başına saatte 10 yanlış deneme; sonrası 'too_many_attempts'. Başka ailenin listesine giden tek engel bu kod.
create or replace function public.join_family(code text, member_name text)
returns public.families
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  family public.families;
  attempts public.join_attempts;
  attempt_time timestamptz;
begin
  if caller_id is null then
    raise exception 'not_signed_in';
  end if;

  -- Aynı hesaptan gelen denemeler, önceki işlem sayacı kaydedene kadar bekler.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('evde-ne-lazim.join_family:' || caller_id::text, 0)
  );

  if exists (select 1 from public.members where user_id = caller_id) then
    raise exception 'already_member';
  end if;

  attempt_time := clock_timestamp();
  select * into attempts from public.join_attempts where user_id = caller_id;
  if found and attempts.window_start > attempt_time - interval '1 hour' and attempts.failures >= 10 then
    raise exception 'too_many_attempts';
  end if;

  select * into family from public.families where invite_code = upper(trim(code));
  if not found then
    insert into public.join_attempts as a (user_id, failures, window_start)
    values (caller_id, 1, attempt_time)
    on conflict (user_id) do update set
      failures = case when a.window_start > attempt_time - interval '1 hour' then a.failures + 1 else 1 end,
      window_start = case when a.window_start > attempt_time - interval '1 hour' then a.window_start else attempt_time end;
    return null;
  end if;

  insert into public.members (user_id, family_id, name) values (caller_id, family.id, trim(member_name));
  return family;
end;
$$;

-- Fonksiyonları sadece giriş yapmış kişiler çalıştırabilir.
revoke execute on function public.my_family_id() from public, anon;
revoke execute on function public.create_family(text) from public, anon;
revoke execute on function public.join_family(text, text) from public, anon;
grant execute on function public.my_family_id() to authenticated;
grant execute on function public.create_family(text) to authenticated;
grant execute on function public.join_family(text, text) to authenticated;

-- Canlı güncelleme (Aşama 3): ürün ve üye değişiklikleri Supabase Realtime ile uygulamaya gider.
-- Haberler RLS'ye göre süzülür; silme olayı süzülmez ama bu tablolarda silme izni yok.
alter publication supabase_realtime add table public.items, public.members;

-- Sertleştirme (2026-12-18) -----------------------------------------------
-- Ad kuralları sunucuda da: boşlukla başlayıp bitmez, 1–40 karakter (tasarım §7.4).
-- "not valid": eski kayıtlar denetlenmez, yeni ve değişen kayıtlar denetlenir.
alter table public.items drop constraint if exists items_name_check;
alter table public.items add constraint items_name_check
  check (name = btrim(name) and char_length(name) between 1 and 40) not valid;
alter table public.members drop constraint if exists members_name_check;
alter table public.members add constraint members_name_check
  check (name = btrim(name) and char_length(name) between 1 and 40) not valid;

-- Uygulama sadece gereken sütunlara yazabilir: ad, aile, kimlik ve tarih sonradan değiştirilemez.
revoke insert, update on public.items from authenticated;
grant insert (family_id, name) on public.items to authenticated;
grant update (status, by_user, done_at) on public.items to authenticated;

-- Durum geçişleri sunucuda da denetlenir (tasarım §7.1). "Aldım" anını sunucunun saati yazar,
-- böylece saati yanlış bir telefon ürünü erken ya da geç gizlemez. Panelden (auth.uid() boş) düzenlemeye dokunmaz.
create or replace function public.items_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Panelden (auth.uid() boş) ya da remove_member'ın içinden gelen değişikliklere karışmaz.
  if auth.uid() is null or current_setting('app.removing_member', true) = 'on' then
    return new;
  end if;
  -- Ad düzeltme: sadece "Alınacak" üründe ve durum değişmeden.
  if new.name is distinct from old.name then
    if old.status <> 'todo' or new.status <> 'todo' then
      raise exception 'invalid_transition';
    end if;
    new.by_user := old.by_user;
    new.done_at := old.done_at;
    return new;
  end if;
  if old.status = 'todo' and new.status = 'doing' then
    if new.by_user is distinct from auth.uid() then
      raise exception 'invalid_transition';
    end if;
    new.done_at := null;
  elsif old.status = 'doing' and new.status = 'todo' then
    new.by_user := null;
    new.done_at := null;
  elsif old.status = 'doing' and new.status = 'done' then
    new.by_user := old.by_user;
    new.done_at := now();
  elsif old.status = 'done' and new.status = 'doing' then
    new.by_user := old.by_user;
    new.done_at := null;
  else
    raise exception 'invalid_transition';
  end if;
  return new;
end;
$$;

drop trigger if exists items_guard on public.items;
create trigger items_guard before update on public.items
  for each row execute function public.items_guard();

-- Bildirimler (Aşama 4) ----------------------------------------------------
-- Telefonların bildirim adresleri (Expo push token). Uygulama bu tabloyu göremez; sadece save_push_token yazar.
create table if not exists public.push_tokens (
  token text primary key,
  user_id uuid not null references public.members (user_id) on delete cascade,
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user_id_idx on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;

-- Aynı telefon başka bir kullanıcıya geçerse (yeniden kurulum) adres yeni kullanıcıya taşınır.
create or replace function public.save_push_token(push_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.members where user_id = auth.uid()) then
    raise exception 'not_member';
  end if;
  if push_token !~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$' then
    raise exception 'invalid_token';
  end if;
  insert into public.push_tokens (token, user_id) values (push_token, auth.uid())
  on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
end;
$$;
revoke execute on function public.save_push_token(text) from public, anon;
grant execute on function public.save_push_token(text) to authenticated;

-- Ürün eklenince, "Ben alırım" ve "Aldım" denince ailenin diğer telefonlarına Expo üzerinden bildirim gider.
-- Ekleme bildirimi ürün adını söylemez (v1 kararı). İşlemi yapan kişiye bildirim gitmez.
-- İstek, işlem kaydedildikten sonra arka planda gider (pg_net); kaydı yavaşlatmaz.
-- ponytail: Expo'nun "bu adres artık geçersiz" cevapları okunmuyor; ölü adresler tabloda kalır, ileride temizlenebilir.
create extension if not exists pg_net with schema extensions;

create or replace function public.notify_family()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  actor_name text;
  message text;
  messages jsonb;
begin
  if tg_op = 'INSERT' then
    message := 'Alışveriş listesine yeni ürün eklendi';
  elsif old.status = 'todo' and new.status = 'doing' then
    message := ' alıyor: ' || new.name;
  elsif old.status = 'doing' and new.status = 'done' then
    message := ' aldı: ' || new.name;
  else
    return null;
  end if;
  if tg_op = 'UPDATE' then
    select name into actor_name from public.members where user_id = coalesce(actor, new.by_user);
    message := coalesce(actor_name, 'Biri') || message;
  end if;

  select jsonb_agg(jsonb_build_object('to', t.token, 'title', 'Eve Ne Lazım?', 'body', message, 'sound', 'default'))
  into messages
  from public.push_tokens t
  join public.members m on m.user_id = t.user_id
  where m.family_id = new.family_id and t.user_id is distinct from actor;

  if messages is not null then
    perform net.http_post(url := 'https://exp.host/--/api/v2/push/send', body := messages);
  end if;
  return null;
end;
$$;
revoke execute on function public.notify_family() from public, anon, authenticated;

drop trigger if exists items_notify on public.items;
create trigger items_notify after insert or update of status on public.items
  for each row execute function public.notify_family();

-- Temizlik: "Alındı" ürünler 24 saat sonra görünmez; 2 gün sonra her gece silinir (saat UTC).
create extension if not exists pg_cron;
select cron.schedule(
  'eski-alinanlari-sil',
  '0 3 * * *',
  $$delete from public.items where status = 'done' and done_at < now() - interval '2 days';
    delete from public.join_attempts where window_start < now() - interval '1 day'$$
);

-- Düzeltme ve silme (2026-12-18) ------------------------------------------
-- Sadece "Alınacak" ürünlerin adı düzeltilir ve silinir: biri "Ben alırım" dediyse ürün onun elinde.
-- Ad kuralı items_guard'da (yukarıda), 1–40 karakter kuralı items_name_check'te.
grant update (name) on public.items to authenticated;
grant delete on public.items to authenticated;
drop policy if exists "Kendi ailenin alınacaklarını silersin" on public.items;
create policy "Kendi ailenin alınacaklarını silersin" on public.items
  for delete to authenticated
  using (family_id = (select public.my_family_id()) and status = 'todo');

-- Üye çıkarma (2026-12-18) ------------------------------------------------
-- Kod üretimi tek yerde: aile kurulurken ve üye çıkarılınca (eski kodla geri girilemesin).
create or replace function public.new_invite_code()
returns text
language plpgsql
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 0/O ve 1/I gibi karışanlar yok
  random_bytes bytea;
  code text;
begin
  loop
    -- gen_random_uuid'in ilk 6 baytı tamamen rastgele; 256 % 32 = 0 olduğu için her harf eşit olasılıkla gelir.
    random_bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    code := '';
    for i in 0..5 loop
      code := code || substr(alphabet, get_byte(random_bytes, i) % 32 + 1, 1);
    end loop;
    exit when not exists (select 1 from public.families where invite_code = code);
  end loop;
  return code;
end;
$$;
revoke execute on function public.new_invite_code() from public, anon, authenticated;

create or replace function public.create_family(member_name text)
returns public.families
language plpgsql
security definer
set search_path = ''
as $$
declare
  family public.families;
begin
  if auth.uid() is null then
    raise exception 'not_signed_in';
  end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then
    raise exception 'already_member';
  end if;
  insert into public.families (invite_code) values (public.new_invite_code()) returning * into family;
  insert into public.members (user_id, family_id, name) values (auth.uid(), family.id, trim(member_name));
  return family;
end;
$$;

-- Ailedeki herkes bir üyeyi çıkarabilir; kendi kimliğini verirse aileden ayrılır. Çıkanın "Alıyorum"daki ürünleri
-- Alınacak'a döner, "Alındı"daki ürünlerinde alan kişi boşalır ("Biri aldı"), bildirim adresleri silinir ve davet kodu
-- yenilenir. Ailede kimse kalmazsa aile ve listesi silinir.
create or replace function public.remove_member(member_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  family uuid := public.my_family_id();
begin
  if family is null then
    raise exception 'not_member';
  end if;
  if not exists (select 1 from public.members where user_id = member_id and family_id = family) then
    return; -- başka biri az önce çıkardı ya da bu aileden değil
  end if;
  perform set_config('app.removing_member', 'on', true); -- sadece bu işlem için; items_guard'ı atlar
  update public.items set status = 'todo', by_user = null where by_user = member_id and status = 'doing';
  delete from public.members where user_id = member_id; -- items.by_user "on delete set null"
  delete from public.push_tokens where user_id = member_id;
  if exists (select 1 from public.members where family_id = family) then
    update public.families set invite_code = public.new_invite_code() where id = family;
  else
    delete from public.families where id = family; -- ürünler "on delete cascade" ile gider
  end if;
end;
$$;
revoke execute on function public.remove_member(uuid) from public, anon;
grant execute on function public.remove_member(uuid) to authenticated;

-- Mıknatıs rengi (2026-12-18) ---------------------------------------------
-- Renk katılırken sunucuda verilir ve saklanır (tasarım §7.3); biri ayrılınca diğerlerinin rengi kaymaz.
-- Mevcut üyeler bugünkü renklerini korur: katılma sırası (uygulama şimdiye kadar böyle hesaplıyordu).
alter table public.members add column if not exists color_index smallint;
update public.members m set color_index = s.i
from (select user_id, (row_number() over (partition by family_id order by created_at) - 1) % 6 as i from public.members) s
where m.user_id = s.user_id and m.color_index is null;
alter table public.members alter column color_index set not null;
alter table public.members drop constraint if exists members_color_index_check;
alter table public.members add constraint members_color_index_check check (color_index between 0 and 5);

-- Yeni üye ailede kullanılmayan ilk rengi alır; altı renk de doluysa sırayla tekrar eder.
-- ponytail: aynı anda iki kişi katılırsa aynı rengi alabilir; aile başına kilit gerekirse join_family'ye eklenir.
create or replace function public.members_color()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.color_index := coalesce(
    (select min(i) from generate_series(0, 5) i
     where not exists (select 1 from public.members m where m.family_id = new.family_id and m.color_index = i)),
    (select count(*) % 6 from public.members m where m.family_id = new.family_id)
  );
  return new;
end;
$$;
revoke execute on function public.members_color() from public, anon, authenticated;
drop trigger if exists members_color on public.members;
create trigger members_color before insert on public.members
  for each row execute function public.members_color();

-- Bildirim dili (2026-12-19): her telefon bildirimi kendi seçtiği dilde alır (tr / en).
-- Eski sürümler dil göndermez; push_lang varsayılanı 'tr' olduğu için onlar çalışmaya devam eder.
alter table public.push_tokens add column if not exists lang text not null default 'tr' check (lang in ('tr', 'en'));

drop function if exists public.save_push_token(text);
create or replace function public.save_push_token(push_token text, push_lang text default 'tr')
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.members where user_id = auth.uid()) then
    raise exception 'not_member';
  end if;
  if push_token !~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$' then
    raise exception 'invalid_token';
  end if;
  if push_lang not in ('tr', 'en') then
    raise exception 'invalid_lang';
  end if;
  insert into public.push_tokens (token, user_id, lang) values (push_token, auth.uid(), push_lang)
  on conflict (token) do update set user_id = excluded.user_id, lang = excluded.lang, updated_at = now();
end;
$$;
revoke execute on function public.save_push_token(text, text) from public, anon;
grant execute on function public.save_push_token(text, text) to authenticated;

create or replace function public.notify_family()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  actor_name text;
  kind text;
  messages jsonb;
begin
  if tg_op = 'INSERT' then
    kind := 'added';
  elsif old.status = 'todo' and new.status = 'doing' then
    kind := 'buying';
  elsif old.status = 'doing' and new.status = 'done' then
    kind := 'bought';
  else
    return null;
  end if;
  if tg_op = 'UPDATE' then
    select name into actor_name from public.members where user_id = coalesce(actor, new.by_user);
  end if;

  select jsonb_agg(jsonb_build_object('to', t.token, 'title', 'Eve Ne Lazım?', 'sound', 'default', 'body',
    case
      when kind = 'added' and t.lang = 'en' then 'A new item was added to the shopping list'
      when kind = 'added' then 'Alışveriş listesine yeni ürün eklendi'
      when kind = 'buying' and t.lang = 'en' then coalesce(actor_name, 'Someone') || ' is buying: ' || new.name
      when kind = 'buying' then coalesce(actor_name, 'Biri') || ' alıyor: ' || new.name
      when t.lang = 'en' then coalesce(actor_name, 'Someone') || ' bought: ' || new.name
      else coalesce(actor_name, 'Biri') || ' aldı: ' || new.name
    end))
  into messages
  from public.push_tokens t
  join public.members m on m.user_id = t.user_id
  where m.family_id = new.family_id and t.user_id is distinct from actor;

  if messages is not null then
    perform net.http_post(url := 'https://exp.host/--/api/v2/push/send', body := messages);
  end if;
  return null;
end;
$$;
