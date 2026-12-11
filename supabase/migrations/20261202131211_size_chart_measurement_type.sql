alter table public.size_charts
  add column measurement_type text not null default 'garment'
  check (measurement_type in ('body','garment'));

comment on column public.size_charts.measurement_type is
  'Whether chart row measurements describe the wearer body or finished garments.';
