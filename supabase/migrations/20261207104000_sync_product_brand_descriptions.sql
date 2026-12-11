-- Update product descriptions that still reference a legacy brand name so they match each product's assigned brand.
update public.products p
set description = regexp_replace(
  p.description,
  '\mby (Deccan Tailors|Kastor Studio|Monarch Dry|Northline|Rove Footwear|Thread & Loom|Urban Loom)\.',
  'by ' || b.name || '.',
  'g'
)
from public.brands b
where p.brand_id = b.id
  and p.description ~ 'by (Deccan Tailors|Kastor Studio|Monarch Dry|Northline|Rove Footwear|Thread & Loom|Urban Loom)\.';
