ALTER TABLE public.houses
  ADD COLUMN bathroom_count integer CHECK (bathroom_count BETWEEN 0 AND 100);

ALTER TABLE public.bedrooms
  ADD COLUMN bathroom_details text CHECK (char_length(bathroom_details) <= 500);
