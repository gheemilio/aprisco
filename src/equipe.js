/* Equipe do Aprisco no Supabase: quem já entra (tabela equipe) e quem foi convidado (tabela convites).
   Só o dono enxerga e altera; as regras do banco garantem isso e impedem ficar sem dono. */

const erro = (e, padrao) => {
  const m = String(e?.message || '');
  if (/pelo menos um dono/i.test(m) || e?.hint === 'ultimo_dono') return 'O Aprisco precisa ter pelo menos um dono. Promova outra pessoa a dono antes.';
  if (e?.code === '42501') return 'Só o dono pode alterar a equipe.';
  return padrao;
};
async function ok(p, padrao) { const r = await p; if (r.error) { console.warn(r.error); throw new Error(erro(r.error, padrao)); } return r.data; }

export async function carregarEquipe(sb) {
  const [membros, convites] = await Promise.all([
    ok(sb.from('equipe').select('user_id,email,papel,criado').order('criado'), 'Não foi possível carregar a equipe.'),
    ok(sb.from('convites').select('email,papel,criado').order('criado'), 'Não foi possível carregar os convites.')
  ]);
  return { membros, convites };
}
export const convidar = (sb, email, papel) => ok(sb.from('convites').upsert({ email: email.trim().toLowerCase(), papel }), 'Não foi possível criar o convite.');
export const cancelarConvite = (sb, email) => ok(sb.from('convites').delete().eq('email', email), 'Não foi possível cancelar o convite.');
export const mudarPapel = (sb, uid, papel) => ok(sb.from('equipe').update({ papel }).eq('user_id', uid), 'Não foi possível mudar o papel.');
export const removerDaEquipe = (sb, uid) => ok(sb.from('equipe').delete().eq('user_id', uid), 'Não foi possível remover.');
