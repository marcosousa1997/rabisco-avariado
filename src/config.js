// Ligação ao Supabase. A chave "publishable" é pública por desenho (a segurança está nas regras da base de dados).
// As variáveis VITE_* servem só para testes locais.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://vafkqanziaqbytapmzni.supabase.co';
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_VMVdWNbA3A7_9QAr91B-gA_KS9cRsbk';
