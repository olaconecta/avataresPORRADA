// Lógica pura de combate — sem dependência de Phaser, testável no Node.
export const CONFIG = {
  maxHealth: 100,
  roundSeconds: 7 * 60, // lutas de 7 minutos do nosso tempo humano (nota 02-conceito)
  punchDamage: 6,
  kickDamage: 10,
  comboStep: 0.5,
  maxCombo: 5,
};

export function createFighter(id, name, color) {
  return { id, name, color, health: CONFIG.maxHealth, hits: 0, combo: 0 };
}

export function clampHealth(value) {
  return Math.max(0, Math.min(CONFIG.maxHealth, value));
}

// Quem ataca acumula combo; quem apanha perde vida. Multiplicador cresce a cada golpe seguido.
export function applyHit(attacker, defender, baseDamage) {
  const multiplier = 1 + Math.min(attacker.combo, CONFIG.maxCombo) * CONFIG.comboStep;
  const damage = Math.round(baseDamage * multiplier);
  const health = clampHealth(defender.health - damage);
  return {
    attacker: { ...attacker, hits: attacker.hits + 1, combo: attacker.combo + 1 },
    defender: { ...defender, health },
    damage,
    multiplier,
    knockout: health === 0,
  };
}

export function resetCombo(fighter) {
  return { ...fighter, combo: 0 };
}

// Resultado da luta: nocaute ou fim do tempo. Em empate de vida, quem acertou mais ganha.
export function resolveRound(fighterA, fighterB, elapsedSeconds) {
  if (fighterA.health <= 0 || fighterB.health <= 0) {
    if (fighterA.health <= 0 && fighterB.health <= 0) return { winner: null, reason: 'duplo-nocaute' };
    return { winner: fighterA.health > 0 ? fighterA.id : fighterB.id, reason: 'nocaute' };
  }
  if (elapsedSeconds < CONFIG.roundSeconds) return { winner: null, reason: 'em-andamento' };
  if (fighterA.health === fighterB.health) {
    if (fighterA.hits === fighterB.hits) return { winner: null, reason: 'empate' };
    return { winner: fighterA.hits > fighterB.hits ? fighterA.id : fighterB.id, reason: 'decisão-por-acertos' };
  }
  return { winner: fighterA.health > fighterB.health ? fighterA.id : fighterB.id, reason: 'decisão-por-vida' };
}

export function formatClock(elapsedSeconds) {
  const left = Math.max(0, Math.ceil(CONFIG.roundSeconds - elapsedSeconds));
  const m = String(Math.floor(left / 60)).padStart(2, '0');
  const s = String(left % 60).padStart(2, '0');
  return `${m}:${s}`;
}
