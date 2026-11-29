// Camada de persistência. Hoje: localStorage (zero backend, funciona offline).
// Trocar por Supabase depois = substituir estas 4 funções; o resto do jogo não muda.
const KEY = 'avatares-porrada:profile:v1';

const DEFAULT = { wins: 0, losses: 0, bestStage: 0, matches: 0, characters: [] };

export function loadProfile() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULT, ...JSON.parse(raw) } : { ...DEFAULT };
  } catch {
    return { ...DEFAULT };
  }
}

export function saveProfile(profile) {
  try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch { /* privado/sem storage: segue sem salvar */ }
  return profile;
}

export function recordMatch({ won, stage, character }) {
  const p = loadProfile();
  p.matches += 1;
  if (won) {
    p.wins += 1;
    p.bestStage = Math.max(p.bestStage, stage);
  } else {
    p.losses += 1;
  }
  if (character && !p.characters.includes(character)) p.characters.push(character);
  return saveProfile(p);
}
