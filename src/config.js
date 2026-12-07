/* Endereço do projeto no Supabase e chave PÚBLICA (publishable).
   Essa chave foi feita para ficar no app: quem protege os dados são as regras
   de acesso do banco (supabase/esquema.sql). NUNCA coloque aqui a chave secret/service_role.
   Para apontar para outro projeto, defina VITE_SUPABASE_URL e VITE_SUPABASE_KEY. */
export const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || 'https://ryzdfkqvxrgcsitrwtef.supabase.co';
export const SUPABASE_KEY = import.meta.env?.VITE_SUPABASE_KEY || 'sb_publishable_YWzCwjHGN62gKfmxqHOaCg_Nh2x-uo_';
