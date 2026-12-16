-- Etapas que pidió Ro: Contactado → Primera reunión → Demo → Propuesta enviada → Período de prueba → Cliente / Perdido.
-- Solo se agregan valores al enum; las etapas viejas siguen existiendo y la app las agrupa.
alter type public.crm_stage add value if not exists 'primera_reunion' after 'calificado';
alter type public.crm_stage add value if not exists 'periodo_prueba' after 'negociacion';
