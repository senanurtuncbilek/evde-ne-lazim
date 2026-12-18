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
-- ponytail: "Alındı" ürünler silinmez, sadece telefonda gizlenir; tablo büyürse eski kayıtları silen bir iş eklenir.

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
