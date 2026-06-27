// ============================================
// 幻境征途 · 战斗计算
// ============================================
import type { DerivedStats, Element, Monster, Player, Status, StatusType } from "./types";

export interface DamageResult {
  amount: number;
  crit: boolean;
  element: Element;
  killed: boolean;
}

export function computeDamage(
  attackerAtk: number,
  defenderDef: number,
  multiplier: number,
  critRate: number,
  critDmg: number,
  element: Element,
  elementMastery = 0,
  isForceCrit = false,
): { amount: number; crit: boolean } {
  const base = Math.max(1, attackerAtk * multiplier - defenderDef * 0.6);
  let elemental = 1;
  if (element !== "physical") elemental = 1 + elementMastery;
  const variation = 0.9 + Math.random() * 0.2;
  const crit = isForceCrit || Math.random() < critRate;
  const critMult = crit ? critDmg : 1;
  const amount = Math.max(1, Math.round(base * elemental * critMult * variation));
  return { amount, crit };
}

export function tryDodge(dodge: number): boolean {
  return Math.random() < dodge;
}

export function addStatus(
  list: Status[],
  type: StatusType,
  duration: number,
  power: number,
  maxStacks = 5,
) {
  const existing = list.find((s) => s.type === type);
  if (existing) {
    existing.stacks = Math.min(maxStacks, existing.stacks + 1);
    existing.duration = Math.max(existing.duration, duration);
    existing.power = Math.max(existing.power, power);
  } else {
    list.push({ type, duration, stacks: 1, power });
  }
}

export function applyStatusDamage(target: { statuses: Status[]; hp: number }): number {
  let total = 0;
  for (const s of target.statuses) {
    if (s.type === "burn") {
      const dmg = Math.round(s.power * s.stacks);
      target.hp -= dmg;
      total += dmg;
    } else if (s.type === "bleed") {
      const dmg = Math.round(s.power * s.stacks);
      target.hp -= dmg;
      total += dmg;
    }
  }
  return total;
}

// 元素效果触发
export function triggerElementEffect(
  element: Element,
  target: Monster | Player,
  damage: number,
  mastery = 0,
) {
  switch (element) {
    case "fire":
      if (Math.random() < 0.4) {
        addStatus(target.statuses, "burn", 3, Math.round(damage * 0.15 * (1 + mastery)));
      }
      break;
    case "ice":
      addStatus(target.statuses, "chill", 2, 1);
      break;
    case "lightning":
      if (Math.random() < 0.3) {
        addStatus(target.statuses, "shock", 1.5, 1);
      }
      break;
  }
}

export function isStunned(target: { statuses: Status[] }): boolean {
  return target.statuses.some((s) => s.type === "stun" || s.type === "shock");
}

export function isChilled(target: { statuses: Status[] }): boolean {
  return target.statuses.some((s) => s.type === "chill");
}

export function getStatusSlowFactor(target: { statuses: Status[] }): number {
  if (isChilled(target)) return 0.55;
  if (isStunned(target)) return 0;
  return 1;
}

export function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function normalize(x: number, y: number): { x: number; y: number; len: number } {
  const len = Math.sqrt(x * x + y * y);
  if (len < 1e-6) return { x: 0, y: 0, len: 0 };
  return { x: x / len, y: y / len, len };
}

// 玩家攻击力（含元素专精）
export function getElementMastery(stats: DerivedStats, element: Element): number {
  switch (element) {
    case "fire": return stats.fireMastery;
    case "ice": return stats.iceMastery;
    case "lightning": return stats.lightningMastery;
    default: return 0;
  }
}
