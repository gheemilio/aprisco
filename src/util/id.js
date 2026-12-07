/* Identificadores curtos e legíveis (sem 0/o, 1/l). */
export const ALF = 'abcdefghijkmnpqrstuvwxyz23456789';
export const nid = () => { let s = ''; try { for (const b of crypto.getRandomValues(new Uint8Array(9))) s += ALF[b % 32]; } catch (e) { for (let i = 0; i < 9; i++) s += ALF[Math.floor(Math.random() * 32)]; } return s; };
