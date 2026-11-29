// Nomes e tags vêm de 03-personagens.md (vault — somente leitura).
// Especiais vêm da pesquisa em characters/*.md (cada golpe com base em fonte citada).
export const ROSTER = [
  {
    id: 'moises', name: 'MOISÉS', color: '#ffe08a',
    tag: '#Moisés', sourceNote: '03-personagens.md', dossier: 'characters/moises.md',
    special: {
      name: 'FENDA DO MAR',
      damage: 22,
      cooldown: 2600,
      basis: 'Êx 14:16 e Q 26:63 — o bastão abre o mar e as águas fecham sobre o perseguidor',
    },
  },
  {
    id: 'krishna', name: 'KRISHNA', color: '#53e0ff',
    tag: '#Krishna', sourceNote: '03-personagens.md', dossier: 'characters/krishna.md',
    special: {
      name: 'KALA-SUDARSHANA',
      damage: 20,
      cooldown: 2600,
      basis: 'Sudarshana Chakra + Bhagavad Gita 11.32 — Krishna como o Tempo devorador de mundos',
    },
  },
  {
    id: 'shiva', name: 'SHIVA', color: '#d8c6ff',
    tag: '#SHIVA', sourceNote: '03-personagens.md', dossier: 'characters/shiva.md',
    special: {
      name: 'KĀMADAHANA',
      damage: 26,
      cooldown: 3000,
      basis: 'Terceiro olho (tryambaka) que reduziu Kāma a cinzas — Śiva Purāṇa / Kumārasambhava',
    },
  },
];

export function pickOpponent(playerDef, stage) {
  const i = ROSTER.findIndex(d => d.id === playerDef.id);
  return ROSTER[(i + stage) % ROSTER.length];
}
