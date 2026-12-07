-- Aprisco · esquema do banco no Supabase
-- Cole este arquivo inteiro no SQL Editor do projeto e clique em Run.
-- Pode ser executado de novo sem perder dados (é idempotente).
--
-- Modelo: os dados da igreja ficam em "documentos" (coleção + id + JSON),
-- no mesmo formato que o app já usava dentro do Claude. As regras de acesso
-- (RLS) decidem quem lê e quem grava cada coleção.
--
--   dono        vê e altera tudo; gerencia a equipe
--   editor      secretaria e tesouraria: vê e altera tudo
--   colaborador líderes: tudo, menos financeiro (fin) e agenda pastoral (agenda);
--               lê os ajustes (config), mas não os altera
--   sem papel   não vê nada
--
-- Anotações sigilosas ficam na tabela "privado": só quem escreveu lê.

-- ============ equipe e convites ============
create table if not exists public.equipe (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  email    text not null,
  papel    text not null check (papel in ('dono', 'editor', 'colaborador')),
  criado   timestamptz not null default now()
);

create table if not exists public.convites (
  email    text primary key check (email = lower(email)),
  papel    text not null check (papel in ('dono', 'editor', 'colaborador')),
  criado   timestamptz not null default now()
);

-- papel de quem está chamando (null se não for da equipe)
create or replace function public.meu_papel() returns text
  language sql stable security definer set search_path = public
as $$ select papel from public.equipe where user_id = auth.uid() $$;

-- chamado pelo app logo após o login: aceita um convite pendente, se houver,
-- e devolve o papel da pessoa
create or replace function public.entrar() returns text
  language plpgsql security definer set search_path = public
as $$
declare
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_papel text;
begin
  if auth.uid() is null then return null; end if;
  select papel into v_papel from equipe where user_id = auth.uid();
  if v_papel is not null then return v_papel; end if;
  delete from convites where email = v_email returning papel into v_papel;
  if v_papel is null then return null; end if;
  insert into equipe (user_id, email, papel) values (auth.uid(), v_email, v_papel);
  return v_papel;
end $$;

alter table public.equipe   enable row level security;
alter table public.convites enable row level security;

drop policy if exists equipe_ler on public.equipe;
create policy equipe_ler on public.equipe for select to authenticated
  using (user_id = auth.uid() or public.meu_papel() = 'dono');
drop policy if exists equipe_dono on public.equipe;
create policy equipe_dono on public.equipe for all to authenticated
  using (public.meu_papel() = 'dono') with check (public.meu_papel() = 'dono');

drop policy if exists convites_dono on public.convites;
create policy convites_dono on public.convites for all to authenticated
  using (public.meu_papel() = 'dono') with check (public.meu_papel() = 'dono');

-- ============ documentos da igreja ============
create table if not exists public.docs (
  colecao     text not null,
  id          text not null,
  dados       jsonb not null default '{}'::jsonb,
  atualizado  timestamptz not null default now(),
  primary key (colecao, id)
);

create or replace function public.pode_ler(p_colecao text) returns boolean
  language sql stable as $$
  select case public.meu_papel()
    when 'dono' then true
    when 'editor' then true
    when 'colaborador' then p_colecao not in ('fin', 'agenda')
    else false end $$;

create or replace function public.pode_gravar(p_colecao text) returns boolean
  language sql stable as $$
  select case public.meu_papel()
    when 'dono' then true
    when 'editor' then true
    when 'colaborador' then p_colecao not in ('fin', 'agenda', 'config')
    else false end $$;

alter table public.docs enable row level security;
drop policy if exists docs_ler on public.docs;
create policy docs_ler on public.docs for select to authenticated using (public.pode_ler(colecao));
drop policy if exists docs_incluir on public.docs;
create policy docs_incluir on public.docs for insert to authenticated with check (public.pode_gravar(colecao));
drop policy if exists docs_alterar on public.docs;
create policy docs_alterar on public.docs for update to authenticated
  using (public.pode_gravar(colecao)) with check (public.pode_gravar(colecao));
drop policy if exists docs_apagar on public.docs;
create policy docs_apagar on public.docs for delete to authenticated using (public.pode_gravar(colecao));

-- ============ anotações sigilosas ============
create table if not exists public.privado (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null,
  dados       jsonb not null default '{}'::jsonb,
  atualizado  timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.privado enable row level security;
drop policy if exists privado_so_eu on public.privado;
create policy privado_so_eu on public.privado for all to authenticated
  using (user_id = auth.uid() and public.meu_papel() is not null)
  with check (user_id = auth.uid() and public.meu_papel() is not null);

-- ============ mescla atômica (usada pelo app para gravar itens dentro de um mês) ============
create or replace function public.jsonb_mesclar(a jsonb, b jsonb) returns jsonb
  language plpgsql immutable as $$
declare k text; v jsonb; r jsonb;
begin
  if jsonb_typeof(a) <> 'object' or jsonb_typeof(b) <> 'object' then return b; end if;
  r := a;
  for k, v in select * from jsonb_each(b) loop
    if jsonb_typeof(v) = 'object' and jsonb_typeof(r -> k) = 'object'
      then r := jsonb_set(r, array[k], public.jsonb_mesclar(r -> k, v));
      else r := jsonb_set(r, array[k], v, true);
    end if;
  end loop;
  return r;
end $$;

-- erro P0002 = documento inexistente (o app então cria o documento)
create or replace function public.mesclar_doc(p_colecao text, p_id text, p_patch jsonb) returns jsonb
  language plpgsql security invoker as $$
declare r jsonb;
begin
  update public.docs set dados = public.jsonb_mesclar(dados, p_patch), atualizado = now()
    where colecao = p_colecao and id = p_id returning dados into r;
  if not found then raise exception 'documento inexistente' using errcode = 'P0002'; end if;
  return r;
end $$;

create or replace function public.mesclar_privado(p_id text, p_patch jsonb) returns jsonb
  language plpgsql security invoker as $$
declare r jsonb;
begin
  update public.privado set dados = public.jsonb_mesclar(dados, p_patch), atualizado = now()
    where user_id = auth.uid() and id = p_id returning dados into r;
  if not found then raise exception 'documento inexistente' using errcode = 'P0002'; end if;
  return r;
end $$;

-- ============ permissões básicas e tempo real ============
revoke all on public.docs, public.privado, public.equipe, public.convites from anon;
grant select, insert, update, delete on public.docs, public.privado, public.equipe, public.convites to authenticated;
revoke execute on function public.entrar(), public.mesclar_doc(text, text, jsonb), public.mesclar_privado(text, jsonb) from public, anon;
grant execute on function public.entrar(), public.mesclar_doc(text, text, jsonb), public.mesclar_privado(text, jsonb), public.meu_papel() to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'docs') then
      alter publication supabase_realtime add table public.docs;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'privado') then
      alter publication supabase_realtime add table public.privado;
    end if;
  end if;
end $$;

-- ============ proteção: a igreja nunca fica sem dono ============
create or replace function public.garante_um_dono() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  if old.papel = 'dono' and (tg_op = 'DELETE' or new.papel <> 'dono')
     and not exists (select 1 from equipe where papel = 'dono' and user_id <> old.user_id) then
    raise exception 'O Aprisco precisa ter pelo menos um dono.' using errcode = 'P0001', hint = 'ultimo_dono';
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists equipe_garante_dono on public.equipe;
create trigger equipe_garante_dono before update or delete on public.equipe
  for each row execute function public.garante_um_dono();
