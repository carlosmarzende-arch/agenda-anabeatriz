-- Define a categoria dos serviços já cadastrados (pode rodar mais de uma vez).
-- Rode DEPOIS do schema.sql (ou sozinho: ele mesmo cria o campo se faltar).
alter table public.servicos add column if not exists categoria text not null default '';

update public.servicos set categoria = 'Cílios' where nome in (
  'Efeito Sirena','Efeito Wispy','Efeito Rímel','Efeito slim','Efeito Fox','Efeito Delineado',
  'Brasileiro Marrom','Efeito molhado','Brasileiro','Volume boneca','Mega volume','Poderosa',
  'Volume rainha','Chocolate','Lash lifting');

update public.servicos set categoria = 'Sobrancelhas' where nome in (
  'Design de sobrancelhas','Design com Henna','Brow lamination','Design masculino');

update public.servicos set categoria = 'Lábios' where nome in (
  'Hydra gloss labial','Depilação de buço');

select categoria, count(*) as servicos from public.servicos group by categoria order by categoria;
