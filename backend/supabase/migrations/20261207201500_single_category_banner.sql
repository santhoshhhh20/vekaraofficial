-- Standardize category pages on a single clean hero banner slide (position = 0) across all categories.
-- Homepage banners (category_slug is null) remain unchanged.
delete from public.banners
where category_slug is not null
  and position > 0;
