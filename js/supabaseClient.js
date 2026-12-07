// ============================================
// Connexion à la base de données Supabase
// Paulhan Darts Club (PDC)
// ============================================

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://wfmtwtoctzaqkmhnmyyh.supabase.co';
const SUPABASE_CLE_PUBLIQUE = 'sb_publishable_YHciC7Trk63kxmwG0P3q9g_q8IoGE89';

export const supabase = createClient(SUPABASE_URL, SUPABASE_CLE_PUBLIQUE);

// Test simple : lit la table "saisons" et renvoie le résultat
export async function testerConnexion() {
  const { data, error } = await supabase.from('saisons').select('*');
  if (error) {
    return { ok: false, message: error.message };
  }
  return { ok: true, nombre: data.length };
}