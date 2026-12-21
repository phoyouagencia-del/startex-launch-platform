alter table public.payment_settings
  alter column subscription_price_cents set default 16700;

update public.payment_settings
set
  subscription_price_cents = 16700,
  statement_descriptor = '4MEI'
where provider = 'mercadopago';