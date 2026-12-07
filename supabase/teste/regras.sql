-- Testes das regras de acesso. Cada bloco "espera" um resultado; qualquer falha aborta.
\set ON_ERROR_STOP on
insert into auth.users values
 ('00000000-0000-0000-0000-00000000000d', 'pastor@ex.org'),
 ('00000000-0000-0000-0000-00000000000e', 'secretaria@ex.org'),
 ('00000000-0000-0000-0000-00000000000c', 'lider@ex.org'),
 ('00000000-0000-0000-0000-00000000000f', 'estranho@ex.org');
insert into public.convites values ('pastor@ex.org', 'dono');

create function pg_temp.como(uid text, email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'email', email)::text, false);
  set role authenticated;
end $$;
create function pg_temp.espera(ok boolean, msg text) returns void language plpgsql as $$
begin if not ok then raise exception 'FALHOU: %', msg; end if; raise notice 'ok  %', msg; end $$;

-- pastor entra e vira dono; convida secretaria e líder
select pg_temp.como('00000000-0000-0000-0000-00000000000d', 'pastor@ex.org');
select pg_temp.espera(public.entrar() = 'dono', 'pastor convidado vira dono ao entrar');
insert into public.convites values ('secretaria@ex.org', 'editor'), ('lider@ex.org', 'colaborador');
insert into public.docs values ('config', 'igreja', '{"nome":"Teste"}'), ('fin', '2026-12', '{"mes":"2026-12","it":{"a":{"valor":10}}}'),
  ('pessoas', 'p1', '{"nome":"Ana"}'), ('agenda', '2026-12', '{"it":{}}');
select pg_temp.espera(public.mesclar_doc('fin', '2026-12', '{"it":{"b":{"valor":20}}}')->'it' ? 'a', 'mescla mantém itens existentes');
select pg_temp.espera((select dados->'it'->'a'->>'valor' from public.docs where colecao='fin') = '10', 'item antigo intacto');
insert into public.privado (id, dados) values ('pp-p1', '{"texto":"sigilo do pastor"}');
reset role;

-- secretaria (editor)
select pg_temp.como('00000000-0000-0000-0000-00000000000e', 'secretaria@ex.org');
select pg_temp.espera(public.entrar() = 'editor', 'secretaria vira editor');
select pg_temp.espera((select count(*) from public.docs where colecao='fin') = 1, 'editor vê financeiro');
select pg_temp.espera((select count(*) from public.privado) = 0, 'editor NÃO lê anotação sigilosa do pastor');
update public.docs set dados = '{"nome":"Novo"}' where colecao='config';
select pg_temp.espera((select dados->>'nome' from public.docs where colecao='config') = 'Novo', 'editor altera ajustes');
select pg_temp.espera((select count(*) from public.equipe) = 1, 'editor só vê a si mesmo na equipe');
reset role;

-- líder (colaborador)
select pg_temp.como('00000000-0000-0000-0000-00000000000c', 'lider@ex.org');
select pg_temp.espera(public.entrar() = 'colaborador', 'líder vira colaborador');
select pg_temp.espera((select count(*) from public.docs where colecao in ('fin','agenda')) = 0, 'colaborador NÃO vê financeiro nem agenda');
select pg_temp.espera((select count(*) from public.docs where colecao='pessoas') = 1, 'colaborador vê pessoas');
insert into public.docs values ('pessoas', 'p2', '{"nome":"Bia"}');
select pg_temp.espera(true, 'colaborador cadastra pessoa');
update public.docs set dados = '{"nome":"Hack"}' where colecao='config';
select pg_temp.espera((select dados->>'nome' from public.docs where colecao='config') = 'Novo', 'colaborador NÃO altera ajustes');
do $$ begin
  insert into public.docs values ('fin', 'x', '{}');
  raise exception 'FALHOU: colaborador gravou no financeiro';
exception when insufficient_privilege then raise notice 'ok  colaborador NÃO grava no financeiro';
end $$;
do $$ begin
  insert into public.convites values ('amigo@ex.org', 'dono');
  raise exception 'FALHOU: colaborador criou convite';
exception when insufficient_privilege then raise notice 'ok  colaborador NÃO cria convites';
end $$;
do $$ begin
  perform public.mesclar_doc('pessoas', 'nao-existe', '{}');
  raise exception 'FALHOU';
exception when sqlstate 'P0002' then raise notice 'ok  mescla em documento inexistente dá P0002';
end $$;
reset role;

-- desconhecido, sem convite
select pg_temp.como('00000000-0000-0000-0000-00000000000f', 'estranho@ex.org');
select pg_temp.espera(public.entrar() is null, 'sem convite não ganha papel');
select pg_temp.espera((select count(*) from public.docs) = 0, 'sem papel não vê nada');
do $$ begin
  insert into public.docs values ('pessoas', 'z', '{}');
  raise exception 'FALHOU: estranho gravou';
exception when insufficient_privilege then raise notice 'ok  sem papel não grava';
end $$;
reset role;

-- anônimo (sem login)
set role anon;
do $$ begin
  perform count(*) from public.docs;
  raise exception 'FALHOU: anônimo leu';
exception when insufficient_privilege then raise notice 'ok  sem login não lê nada';
end $$;
reset role;

-- equipe: dono gerencia; último dono é protegido
select pg_temp.como('00000000-0000-0000-0000-00000000000d', 'pastor@ex.org');
select pg_temp.espera((select count(*) from public.equipe) = 3, 'dono vê a equipe inteira');
update public.equipe set papel = 'editor' where email = 'lider@ex.org';
select pg_temp.espera((select papel from public.equipe where email = 'lider@ex.org') = 'editor', 'dono muda o papel de alguém');
do $$ begin
  update public.equipe set papel = 'editor' where email = 'pastor@ex.org';
  raise exception 'FALHOU: último dono deixou de ser dono';
exception when raise_exception then raise notice 'ok  último dono não pode deixar de ser dono';
end $$;
do $$ begin
  delete from public.equipe where email = 'pastor@ex.org';
  raise exception 'FALHOU: último dono removido';
exception when raise_exception then raise notice 'ok  último dono não pode ser removido';
end $$;
delete from public.equipe where email = 'lider@ex.org';
select pg_temp.espera((select count(*) from public.equipe) = 2, 'dono remove alguém da equipe');
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000c', 'lider@ex.org');
select pg_temp.espera(public.entrar() is null, 'removido perde o acesso');
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000e', 'secretaria@ex.org');
update public.equipe set papel = 'dono' where email = 'secretaria@ex.org';
select pg_temp.espera((select papel from public.equipe where email = 'secretaria@ex.org') = 'editor', 'editor NÃO se promove a dono');
reset role;
