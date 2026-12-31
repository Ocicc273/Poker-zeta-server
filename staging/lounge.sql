-- Solo sandbox dedicata con schema wallet PZ. Script additivo, fuori dalle migrazioni automatiche.
-- Un processo Match Server attivo per sala. L'avvio successivo invalida il proprietario precedente.
begin;
create schema if not exists pz_lounge;
revoke all on schema pz_lounge from public, anon, authenticated;
create table if not exists pz_lounge.banchi (
  numero smallint primary key check (numero between 1 and 4),
  processo uuid, stato jsonb, aggiornato timestamptz not null default now()
);
insert into pz_lounge.banchi(numero) values (1),(2),(3),(4) on conflict do nothing;
create unique index if not exists pz_lounge_codici on pz_lounge.banchi((stato->>'codice'));
create table if not exists pz_lounge.posti (
  utente uuid primary key, numero smallint not null references pz_lounge.banchi(numero)
);
create table if not exists pz_lounge.ricevute (
  operazione uuid primary key, autore uuid, impronta text not null, partita uuid not null,
  revisione bigint not null, creata timestamptz not null default now(), unique(partita,revisione)
);
create table if not exists pz_lounge.movimenti (
  operazione uuid not null references pz_lounge.ricevute(operazione),
  utente uuid not null, delta bigint not null, motivo text not null, transazione bigint,
  primary key (operazione,utente)
);
alter table pz_lounge.banchi enable row level security;
alter table pz_lounge.posti enable row level security;
alter table pz_lounge.ricevute enable row level security;
alter table pz_lounge.movimenti enable row level security;
revoke all on all tables in schema pz_lounge from public, anon, authenticated;

create or replace function public.pz_lounge_7(azione text, nodo uuid, dati jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pz_lounge as $$
declare
  s jsonb := dati->'stato'; r jsonb := s->'regole';
  n int := (r->>'numero')::int; rev bigint := (s->>'revisione')::bigint;
  op uuid := (dati->>'operazione')::uuid; firma text := dati->>'impronta';
  attore uuid := (dati->>'autore')::uuid; partita_id uuid := (s->>'id')::uuid;
  prima jsonb; vecchi jsonb; nuovi jsonb := s->'posti'; mov jsonb := dati->'movimenti';
  precedente pz_lounge.ricevute%rowtype;
  iniziale bigint; finale bigint; entrate bigint := 0;
  m record; tx bigint; pilota uuid; pagante boolean := (r->>'valuta'='z_coins');
begin
  if nodo is null then raise exception 'nodo'; end if;
  if azione='apri' then
    update pz_lounge.banchi set processo=nodo;
    return coalesce((select jsonb_agg(stato order by numero) from pz_lounge.banchi where stato is not null),'[]'::jsonb);
  end if;
  if azione is distinct from 'salva' or n is null or partita_id is null or op is null or firma is null or
     rev is null or pagante is null or (r->>'valuta') not in ('fiches','z_coins') or
     jsonb_typeof(mov) is distinct from 'array' or jsonb_typeof(nuovi) is distinct from 'array'
     or jsonb_array_length(nuovi)>6 or jsonb_array_length(mov)>7 then raise exception 'formato'; end if;
  select stato,processo into prima,pilota from pz_lounge.banchi where numero=n for update;
  if pilota is distinct from nodo then raise exception 'processo scaduto'; end if;
  select * into precedente from pz_lounge.ricevute where operazione=op;
  if found then
    if precedente.autore is not distinct from attore and precedente.impronta=firma
       and precedente.partita=partita_id and precedente.revisione=rev
       and (prima=s or (prima is null and nuovi='[]'::jsonb)) then return 'true'::jsonb; end if;
    raise exception 'ripetizione';
  end if;
  if (prima is null and (rev<>1 or jsonb_array_length(nuovi)<>1 or attore is null)) or
    (prima is not null and (rev<>(prima->>'revisione')::bigint+1 or prima->>'id'<>s->>'id'
      or prima->'regole' is distinct from r or prima->>'codice' is distinct from s->>'codice'))
    then raise exception 'revisione'; end if;
  vecchi:=coalesce(prima->'posti','[]'::jsonb);
  select coalesce(sum(stack),0) into iniziale from jsonb_to_recordset(vecchi) as a(stack bigint);
  select coalesce(sum(stack),0) into finale from jsonb_to_recordset(nuovi) as a(stack bigint);
  if exists(select from jsonb_to_recordset(nuovi) as a(id uuid,stack bigint)
    where id is null or stack is null or stack<0) then raise exception 'stack'; end if;
  if pagante and (r->>'modo' is distinct from 'ring' or (r->>'minimo')::bigint<=0 or
      (r->>'massimo')::bigint>100000000) then raise exception 'regole'; end if;
  insert into pz_lounge.ricevute(operazione,autore,impronta,partita,revisione)
    values(op,attore,firma,partita_id,rev);
  for m in select * from jsonb_to_recordset(mov) as a(id uuid, delta bigint,motivo text) order by id loop
    if m.delta<0 then
      if attore is distinct from m.id or m.motivo not in ('ingresso','rientro')
        or -m.delta not between (r->>'minimo')::bigint and (r->>'massimo')::bigint
        or not exists(select from jsonb_to_recordset(nuovi) as a(id uuid,stack bigint) where a.id=m.id and a.stack=-m.delta)
        or (m.motivo='ingresso' and exists(select from jsonb_to_recordset(vecchi) as a(id uuid) where a.id=m.id))
        or (m.motivo='rientro' and (r->>'rientro' is distinct from 'true'
            or not exists(select from jsonb_to_recordset(vecchi) as a(id uuid,stack bigint) where a.id=m.id and a.stack=0)))
        then raise exception 'ingresso'; end if;
    elsif m.motivo is distinct from 'uscita' or
        not exists(select from jsonb_to_recordset(vecchi) as a(id uuid) where a.id=m.id)
        or exists(select from jsonb_to_recordset(nuovi) as a(id uuid) where a.id=m.id)
        then raise exception 'uscita'; end if;
    entrate:=entrate-m.delta;
    tx:=null;
    if pagante and m.delta<>0 then
      update public.wallets set z_coins=z_coins+m.delta where user_id=m.id and z_coins+m.delta>=0;
      if not found then raise exception 'saldo'; end if;
      insert into public.wallet_transactions(user_id,currency,amount,reason)
        values(m.id,'z_coins',m.delta,'lounge_'||m.motivo) returning id into tx;
    end if;
    insert into pz_lounge.movimenti values(op,m.id,m.delta,m.motivo,tx);
  end loop;
  if iniziale+entrate<>finale then raise exception 'quadratura'; end if;
  if exists(select from jsonb_to_recordset(nuovi) a(id uuid) where
        not exists(select from jsonb_to_recordset(vecchi) b(id uuid) where b.id=a.id) and
        not exists(select from pz_lounge.movimenti where operazione=op and utente=a.id and motivo='ingresso'))
    or exists(select from jsonb_to_recordset(vecchi) a(id uuid) where
        not exists(select from jsonb_to_recordset(nuovi) b(id uuid) where b.id=a.id) and
        not exists(select from pz_lounge.movimenti where operazione=op and utente=a.id and motivo='uscita'))
    then raise exception 'posti'; end if;
  delete from pz_lounge.posti where numero=n;
  insert into pz_lounge.posti select id,n from jsonb_to_recordset(nuovi) a(id uuid);
  update pz_lounge.banchi set stato=case when jsonb_array_length(nuovi)=0 then null else s end,
    aggiornato=clock_timestamp() where numero=n;
  return 'true'::jsonb;
end;
$$;
revoke all on function public.pz_lounge_7(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.pz_lounge_7(text,uuid,jsonb) to service_role;
commit;
