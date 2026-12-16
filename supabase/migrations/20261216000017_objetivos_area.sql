-- Objetivos: área o categoría con color (por ejemplo Mentoring, Pulleys System, Personal).
-- La descripción corta usa la columna notes que ya existía.
alter table public.goals
  add column area text check (area is null or char_length(area) between 1 and 40),
  add column area_color text check (area_color is null or area_color ~ '^#[0-9a-fA-F]{6}$');
