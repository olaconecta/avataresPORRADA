// Nomes e tags vêm de 03-personagens.md (vault — somente leitura).
// Poderes/golpes serão preenchidos pela pesquisa (06-storytelling.md) em cada arquivo de personagem.
export const ROSTER = [
  {
    id: 'moises', name: 'MOISÉS', color: '#ffe08a',
    tag: '#Moisés', sourceNote: '03-personagens.md',
    special: null, // preencher com { name, damage, cooldown, basis } após a pesquisa
  },
  {
    id: 'krishna', name: 'KRISHNA', color: '#53e0ff',
    tag: '#Krishna', sourceNote: '03-personagens.md',
    special: null,
  },
  {
    id: 'shiva', name: 'SHIVA', color: '#d8c6ff',
    tag: '#SHIVA', sourceNote: '03-personagens.md',
    special: null,
  },
];

export function pickOpponent(playerDef, stage) {
  const i = ROSTER.findIndex(d => d.id === playerDef.id);
  return ROSTER[(i + stage) % ROSTER.length];
}
