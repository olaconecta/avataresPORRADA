// Decisão da IA sem Phaser: fácil de testar e de trocar por netcode depois.
const ATTACK_RANGE = 125;
const VERTICAL_RANGE = 110;

export function chooseAIAction({ self, target, now, random = Math.random }) {
  const dx = target.x - self.x;
  const dy = Math.abs(target.y - self.y);
  const distance = Math.abs(dx);

  if (distance > ATTACK_RANGE || dy > VERTICAL_RANGE) {
    return { move: Math.sign(dx), attack: null };
  }

  if (now < self.nextAttack) return { move: 0, attack: null };

  // O especial é raro e ameaçador; o chute é a escolha intermediária.
  if (now >= self.nextSpecial && random() < 0.12) return { move: 0, attack: 'special' };
  if (random() < 0.42) return { move: 0, attack: 'kick' };
  return { move: 0, attack: 'punch' };
}

export const AI_CONSTANTS = { attackRange: ATTACK_RANGE, verticalRange: VERTICAL_RANGE };
