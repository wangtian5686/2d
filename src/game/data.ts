// ============================================
// 幻境征途 · 游戏数据配置表
// ============================================
import type {
  BossDefinition,
  ClassId,
  EquipSlot,
  Equipment,
  EquipmentStats,
  MonsterArchetype,
  Rarity,
  SetDefinition,
  SkillNode,
  ZoneDefinition,
} from "./types";

// ============ 职业定义 ============
export interface ClassDef {
  id: ClassId;
  name: string;
  title: string;
  desc: string;
  color: string;
  accent: string;
  baseStats: { str: number; agi: number; int: number; vit: number; luk: number };
  startingWeapon: string;
}

export const CLASSES: Record<ClassId, ClassDef> = {
  warrior: {
    id: "warrior",
    name: "战士",
    title: "钢铁守护者",
    desc: "近战物理输出，高生命与防御，专精力量与体力的均衡发展。",
    color: "#d63030",
    accent: "#ff8a65",
    baseStats: { str: 12, agi: 6, int: 3, vit: 10, luk: 4 },
    startingWeapon: "生锈阔剑",
  },
  mage: {
    id: "mage",
    name: "法师",
    title: "虚空织法者",
    desc: "远程魔法输出，元素精通，智力驱动法力与法术伤害。",
    color: "#4fc3f7",
    accent: "#b388ff",
    baseStats: { str: 3, agi: 6, int: 12, vit: 6, luk: 5 },
    startingWeapon: "学徒法杖",
  },
  assassin: {
    id: "assassin",
    name: "刺客",
    title: "暗影行者",
    desc: "高暴击高闪避的速攻手，敏捷决定攻击速度与暴击率。",
    color: "#76ff03",
    accent: "#c46bff",
    baseStats: { str: 6, agi: 12, int: 4, vit: 6, luk: 9 },
    startingWeapon: "黑铁双刃",
  },
};

// ============ 属性 → 派生属性 公式 ============
export function deriveStats(
  base: { str: number; agi: number; int: number; vit: number; luk: number },
  equipBonus: EquipmentStats,
  skillBonus: Partial<ReturnType<typeof emptyDerived>>,
  setId?: string,
  setBonus?: EquipmentStats,
) {
  const d = {
    maxHp: 50 + base.vit * 12,
    maxMp: 20 + base.int * 8,
    atk: base.str * 2 + Math.floor(base.agi * 0.6),
    def: Math.floor(base.vit * 0.8 + base.str * 0.3),
    critRate: 0.05 + base.agi * 0.004 + base.luk * 0.003,
    critDmg: 1.5 + base.str * 0.01,
    moveSpeed: 2.6 + base.agi * 0.02,
    fireMastery: base.int * 0.01,
    iceMastery: base.int * 0.01,
    lightningMastery: base.int * 0.01,
    dodge: Math.min(0.4, base.agi * 0.005 + base.luk * 0.003),
    lifesteal: 0,
    cdr: 0,
    luck: base.luk,
  };
  // 加装备
  for (const k of Object.keys(equipBonus) as (keyof EquipmentStats)[]) {
    const v = equipBonus[k] ?? 0;
    if (k === "atk") d.atk += v;
    else if (k === "def") d.def += v;
    else if (k === "hp") d.maxHp += v;
    else if (k === "mp") d.maxMp += v;
    else if (k === "critRate") d.critRate += v;
    else if (k === "critDmg") d.critDmg += v;
    else if (k === "moveSpeed") d.moveSpeed += v;
    else if (k === "fireMastery") d.fireMastery += v;
    else if (k === "iceMastery") d.iceMastery += v;
    else if (k === "lightningMastery") d.lightningMastery += v;
    else if (k === "dodge") d.dodge += v;
    else if (k === "lifesteal") d.lifesteal += v;
    else if (k === "str") d.atk += v * 2;
    else if (k === "agi") {
      d.critRate += v * 0.004;
      d.moveSpeed += v * 0.02;
    } else if (k === "int") {
      d.maxMp += v * 8;
      d.fireMastery += v * 0.01;
      d.iceMastery += v * 0.01;
      d.lightningMastery += v * 0.01;
    } else if (k === "vit") {
      d.maxHp += v * 12;
      d.def += Math.floor(v * 0.8);
    } else if (k === "luk") {
      d.critRate += v * 0.003;
      d.dodge += v * 0.003;
      d.luck += v;
    }
  }
  // 加技能
  for (const k of Object.keys(skillBonus) as (keyof typeof d)[]) {
    d[k] += skillBonus[k] ?? 0;
  }
  // 加套装
  if (setBonus) {
    if (setBonus.atk) d.atk = Math.round(d.atk * (1 + setBonus.atk));
    if (setBonus.hp) d.maxHp = Math.round(d.maxHp * (1 + setBonus.hp));
    if (setBonus.mp) d.maxMp = Math.round(d.maxMp * (1 + setBonus.mp));
    if (setBonus.critRate) d.critRate += setBonus.critRate;
    if (setBonus.dodge) d.dodge += setBonus.dodge;
    if (setBonus.lifesteal) d.lifesteal += setBonus.lifesteal;
  }
  d.critRate = Math.min(0.95, d.critRate);
  d.dodge = Math.min(0.6, d.dodge);
  d.cdr = Math.min(0.6, d.cdr);
  return d;
}
function emptyDerived() {
  return {
    maxHp: 0,
    maxMp: 0,
    atk: 0,
    def: 0,
    critRate: 0,
    critDmg: 0,
    moveSpeed: 0,
    fireMastery: 0,
    iceMastery: 0,
    lightningMastery: 0,
    dodge: 0,
    lifesteal: 0,
    cdr: 0,
    luck: 0,
  };
}

// ============ 装备生成模板 ============
export const SLOT_NAMES: Record<EquipSlot, string> = {
  weapon: "武器",
  helmet: "头盔",
  armor: "护甲",
  bracer: "护腕",
  belt: "腰带",
  boots: "靴子",
  ring1: "戒指",
  ring2: "戒指",
  amulet: "护身符",
};

export const RARITY_NAMES: Record<Rarity, string> = {
  common: "普通",
  fine: "优秀",
  rare: "稀有",
  epic: "史诗",
  legend: "传说",
};

export const RARITY_COLORS: Record<Rarity, string> = {
  common: "#cfcfcf",
  fine: "#6cff7a",
  rare: "#5aa9ff",
  epic: "#c46bff",
  legend: "#ffae42",
};

export const RARITY_MULTIPLIER: Record<Rarity, number> = {
  common: 1.0,
  fine: 1.4,
  rare: 1.9,
  epic: 2.6,
  legend: 3.6,
};

// 每种槽位可能的图标 / 名称词缀
const SLOT_DATA: Record<EquipSlot, { nouns: string[]; icon: string; color: string }> = {
  weapon: {
    nouns: ["阔剑", "长剑", "战斧", "法杖", "匕首", "巨锤", "弓", "权杖"],
    icon: "⚔",
    color: "#cfcfcf",
  },
  helmet: { nouns: ["头盔", "面甲", "兜帽", "王冠"], icon: "⛑", color: "#9aa4b2" },
  armor: { nouns: ["护甲", "胸甲", "长袍", "锁子甲"], icon: "🛡", color: "#7d8a99" },
  bracer: { nouns: ["护腕", "臂甲", "袖套"], icon: "🥽", color: "#8b94a3" },
  belt: { nouns: ["腰带", "束带", "扣链"], icon: "🔗", color: "#7a6a4a" },
  boots: { nouns: ["靴子", "战靴", "软靴"], icon: "👢", color: "#6a4a3a" },
  ring1: { nouns: ["戒指", "指环", "圣戒"], icon: "💍", color: "#e0c060" },
  ring2: { nouns: ["戒指", "指环", "圣戒"], icon: "💍", color: "#e0c060" },
  amulet: { nouns: ["护身符", "项链", "圣物"], icon: "📿", color: "#a070ff" },
};

const RARITY_PREFIX: Record<Rarity, string[]> = {
  common: ["破旧的", "普通的", "磨损的"],
  fine: ["精良的", "锋利的", "附魔的"],
  rare: ["稀有的", "淬火的", "血纹的"],
  epic: ["史诗·", "炽焰的", "霜寒的", "雷霆的"],
  legend: ["传说·", "远古的", "神铸的"],
};

const SET_PIECE_NAMES: Record<string, Record<EquipSlot, string>> = {
  barbarian: {
    weapon: "蛮荒裂地者",
    helmet: "蛮荒战盔",
    armor: "蛮荒战甲",
    bracer: "蛮荒护腕",
    belt: "蛮荒束腰",
    boots: "蛮荒战靴",
    ring1: "蛮荒战戒",
    ring2: "蛮荒战戒",
    amulet: "蛮荒之心",
  },
  void: {
    weapon: "虚空编织杖",
    helmet: "虚空冠冕",
    armor: "虚空法袍",
    bracer: "虚空护腕",
    belt: "虚空束腰",
    boots: "虚空行者",
    ring1: "虚空指环",
    ring2: "虚空指环",
    amulet: "虚空之眼",
  },
  shadow: {
    weapon: "暗影双刃",
    helmet: "暗影兜帽",
    armor: "暗影皮甲",
    bracer: "暗影护腕",
    belt: "暗影束带",
    boots: "暗影足音",
    ring1: "暗影圣戒",
    ring2: "暗影圣戒",
    amulet: "暗影心像",
  },
};

let equipIdCounter = 0;

export function generateEquipment(
  slot: EquipSlot,
  rarity: Rarity,
  level: number,
  setId?: string,
): Equipment {
  equipIdCounter += 1;
  const data = SLOT_DATA[slot];
  const mult = RARITY_MULTIPLIER[rarity];
  const base: EquipmentStats = {};

  const lvlScale = 1 + level * 0.18;
  // 主属性
  const mainRoll = Math.random();
  if (slot === "weapon") {
    base.atk = Math.round((6 + level * 1.6) * mult * lvlScale);
  } else if (slot === "helmet" || slot === "armor" || slot === "bracer" || slot === "belt" || slot === "boots") {
    base.def = Math.round((3 + level * 0.9) * mult * lvlScale);
    if (mainRoll < 0.3) base.hp = Math.round((15 + level * 4) * mult);
  } else if (slot === "ring1" || slot === "ring2") {
    base.critRate = +(0.03 * mult).toFixed(3);
    base.critDmg = +(0.1 * mult).toFixed(2);
  } else if (slot === "amulet") {
    base.critDmg = +(0.2 * mult).toFixed(2);
    base.lifesteal = +(0.02 * mult).toFixed(3);
  }

  // 副词条数量随品质
  const subCount = { common: 1, fine: 2, rare: 3, epic: 4, legend: 5 }[rarity];
  const subPool: (keyof EquipmentStats)[] = [
    "atk", "def", "hp", "mp", "critRate", "critDmg", "moveSpeed",
    "fireMastery", "iceMastery", "lightningMastery", "dodge",
    "str", "agi", "int", "vit", "luk",
  ];
  for (let i = 0; i < subCount; i++) {
    const key = subPool[Math.floor(Math.random() * subPool.length)];
    if (base[key] !== undefined) continue;
    const r = Math.random();
    if (key === "atk") base.atk = Math.round(2 * mult * lvlScale);
    else if (key === "def") base.def = Math.round(2 * mult * lvlScale);
    else if (key === "hp") base.hp = Math.round((10 + level * 3) * mult);
    else if (key === "mp") base.mp = Math.round((8 + level * 2) * mult);
    else if (key === "critRate") base.critRate = +(0.02 * mult).toFixed(3);
    else if (key === "critDmg") base.critDmg = +(0.08 * mult).toFixed(2);
    else if (key === "moveSpeed") base.moveSpeed = +(0.08 * mult).toFixed(2);
    else if (key === "fireMastery") base.fireMastery = +(0.05 * mult).toFixed(2);
    else if (key === "iceMastery") base.iceMastery = +(0.05 * mult).toFixed(2);
    else if (key === "lightningMastery") base.lightningMastery = +(0.05 * mult).toFixed(2);
    else if (key === "dodge") base.dodge = +(0.02 * mult).toFixed(3);
    else if (key === "str") base.str = Math.round(2 * mult);
    else if (key === "agi") base.agi = Math.round(2 * mult);
    else if (key === "int") base.int = Math.round(2 * mult);
    else if (key === "vit") base.vit = Math.round(2 * mult);
    else if (key === "luk") base.luk = Math.round(2 * mult);
  }

  let name: string;
  if (setId && SET_PIECE_NAMES[setId]) {
    name = SET_PIECE_NAMES[setId][slot];
  } else {
    const prefix = RARITY_PREFIX[rarity][Math.floor(Math.random() * RARITY_PREFIX[rarity].length)];
    const noun = data.nouns[Math.floor(Math.random() * data.nouns.length)];
    name = `${prefix}${noun}`;
  }

  return {
    id: `eq_${Date.now()}_${equipIdCounter}_${Math.floor(Math.random() * 9999)}`,
    slot,
    name,
    rarity,
    setId,
    level,
    enhanceLevel: 0,
    base,
    icon: data.icon,
    color: setId ? "#ffae42" : data.color,
  };
}

export function enhanceMultiplier(level: number) {
  return 1 + level * 0.1;
}

export function applyEnhance(eq: Equipment): EquipmentStats {
  const m = enhanceMultiplier(eq.enhanceLevel);
  const out: EquipmentStats = {};
  for (const k of Object.keys(eq.base) as (keyof EquipmentStats)[]) {
    const v = eq.base[k];
    if (typeof v === "number") {
      if (k === "critRate" || k === "critDmg" || k === "moveSpeed" || k === "dodge" || k === "lifesteal" ||
          k === "fireMastery" || k === "iceMastery" || k === "lightningMastery") {
        out[k] = +(v * m).toFixed(3);
      } else {
        out[k] = Math.round(v * m);
      }
    }
  }
  return out;
}

// ============ 套装定义 ============
export const SETS: Record<string, SetDefinition> = {
  barbarian: {
    id: "barbarian",
    name: "蛮荒战甲",
    classId: "warrior",
    pieces: ["weapon", "helmet", "armor", "bracer", "belt", "boots", "ring1", "ring2", "amulet"],
    bonus2: { atk: 0.15, desc: "+15% 物理攻击" },
    bonus4: { hp: 0.20, desc: "+20% 最大生命" },
    bonus6: { lifesteal: 0.05, desc: "攻击附带 5% 吸血 + 概率眩晕" },
  },
  void: {
    id: "void",
    name: "虚空法袍",
    classId: "mage",
    pieces: ["weapon", "helmet", "armor", "bracer", "belt", "boots", "ring1", "ring2", "amulet"],
    bonus2: { atk: 0.15, desc: "+15% 法术伤害" },
    bonus4: { mp: 0.30, desc: "+30% 最大法力" },
    bonus6: { critRate: 0.5, desc: "法术 50% 概率必暴 + 法力回复" },
  },
  shadow: {
    id: "shadow",
    name: "暗影行者",
    classId: "assassin",
    pieces: ["weapon", "helmet", "armor", "bracer", "belt", "boots", "ring1", "ring2", "amulet"],
    bonus2: { critRate: 0.15, desc: "+15% 暴击率" },
    bonus4: { dodge: 0.25, desc: "+25% 闪避" },
    bonus6: { lifesteal: 0.08, desc: "暴击回血 8% + 攻速 +30%" },
  },
};

export function getSetBonus(equipped: Record<EquipSlot, Equipment | null>): {
  setId: string | null;
  count: number;
  bonus2: EquipmentStats | null;
  bonus4: EquipmentStats | null;
  bonus6: EquipmentStats | null;
} {
  const counts: Record<string, number> = {};
  for (const slot of Object.keys(equipped) as EquipSlot[]) {
    const eq = equipped[slot];
    if (eq?.setId) counts[eq.setId] = (counts[eq.setId] ?? 0) + 1;
  }
  let best: { setId: string; count: number } | null = null;
  for (const id of Object.keys(counts)) {
    if (!best || counts[id] > best.count) best = { setId: id, count: counts[id] };
  }
  if (!best) return { setId: null, count: 0, bonus2: null, bonus4: null, bonus6: null };
  const set = SETS[best.setId];
  return {
    setId: best.setId,
    count: best.count,
    bonus2: best.count >= 2 ? set.bonus2 : null,
    bonus4: best.count >= 4 ? set.bonus4 : null,
    bonus6: best.count >= 6 ? set.bonus6 : null,
  };
}

// ============ 技能树 ============
export const SKILL_NODES: SkillNode[] = [
  // 战士
  {
    id: "w_slash", tree: "warrior", name: "横扫斩", desc: "挥砍前方扇形范围，造成 180% 物理伤害",
    maxLevel: 5, requires: [], pos: { x: 1, y: 1 }, type: "active", cooldown: 1.2, mpCost: 8,
    multiplier: 1.8, range: 90, element: "physical", icon: "⚔", color: "#ff6b35",
  },
  {
    id: "w_shout", tree: "warrior", name: "战吼", desc: "提升 10% 攻击与防御，持续 8 秒",
    maxLevel: 3, requires: ["w_slash"], pos: { x: 2, y: 0 }, type: "active", cooldown: 18, mpCost: 18,
    icon: "📢", color: "#ffae42",
    passive: () => ({}),
  },
  {
    id: "w_str_passive", tree: "warrior", name: "蛮力", desc: "+10 力量 / 级",
    maxLevel: 5, requires: ["w_slash"], pos: { x: 2, y: 2 }, type: "passive", icon: "💪", color: "#d63030",
    passive: (l) => ({ atk: l * 10 }),
  },
  {
    id: "w_whirl", tree: "warrior", name: "旋风斩", desc: "原地旋转 1.2 秒，每 0.2 秒造成 80% 物理伤害",
    maxLevel: 5, requires: ["w_str_passive"], pos: { x: 3, y: 2 }, type: "active", cooldown: 6, mpCost: 22,
    multiplier: 0.8, range: 80, element: "physical", icon: "🌀", color: "#ff8a65",
  },
  {
    id: "w_quake", tree: "warrior", name: "裂地猛击", desc: "震击地面，造成 320% 物理伤害 + 眩晕 1.5 秒",
    maxLevel: 5, requires: ["w_whirl"], pos: { x: 4, y: 2 }, type: "active", cooldown: 9, mpCost: 30,
    multiplier: 3.2, range: 130, element: "physical", icon: "💥", color: "#ff4500",
  },
  {
    id: "w_titan", tree: "warrior", name: "泰坦之躯", desc: "最大生命 +20% / 级，受击减伤 5%",
    maxLevel: 3, requires: ["w_quake"], pos: { x: 5, y: 2 }, type: "passive", icon: "🛡", color: "#ffd76a",
    passive: (l) => ({ maxHp: l * 200, def: l * 8 }),
  },
  // 法师
  {
    id: "m_firebolt", tree: "mage", name: "火球术", desc: "发射火球，造成 170% 火焰伤害，附带灼烧",
    maxLevel: 5, requires: [], pos: { x: 1, y: 1 }, type: "active", cooldown: 0.9, mpCost: 6,
    multiplier: 1.7, range: 320, element: "fire", icon: "🔥", color: "#ff6b35",
  },
  {
    id: "m_int_passive", tree: "mage", name: "心智专注", desc: "+10 智力 / 级",
    maxLevel: 5, requires: ["m_firebolt"], pos: { x: 2, y: 2 }, type: "passive", icon: "🧠", color: "#4fc3f7",
    passive: (l) => ({ maxMp: l * 30, fireMastery: l * 0.05, iceMastery: l * 0.05, lightningMastery: l * 0.05 }),
  },
  {
    id: "m_ice_nova", tree: "mage", name: "冰霜新星", desc: "以自身为中心爆发，造成 150% 冰霜伤害 + 减速",
    maxLevel: 5, requires: ["m_int_passive"], pos: { x: 3, y: 2 }, type: "active", cooldown: 4, mpCost: 18,
    multiplier: 1.5, range: 130, element: "ice", icon: "❄", color: "#4fc3f7",
  },
  {
    id: "m_chain", tree: "mage", name: "连锁闪电", desc: "射出闪电链，跳跃 3 次，每次 140% 闪电伤害",
    maxLevel: 5, requires: ["m_ice_nova"], pos: { x: 4, y: 2 }, type: "active", cooldown: 5, mpCost: 24,
    multiplier: 1.4, range: 220, element: "lightning", icon: "⚡", color: "#b388ff",
  },
  {
    id: "m_meteor", tree: "mage", name: "陨星术", desc: "召唤陨石，3 秒后造成 450% 火焰范围伤害",
    maxLevel: 3, requires: ["m_chain"], pos: { x: 5, y: 2 }, type: "active", cooldown: 12, mpCost: 40,
    multiplier: 4.5, range: 160, element: "fire", icon: "☄", color: "#ff4500",
  },
  {
    id: "m_archmage", tree: "mage", name: "大法师", desc: "法术冷却 -8% / 级，法力恢复 +20%",
    maxLevel: 3, requires: ["m_meteor"], pos: { x: 6, y: 2 }, type: "passive", icon: "✨", color: "#c46bff",
    passive: (l) => ({ cdr: l * 0.08 }),
  },
  // 刺客
  {
    id: "a_dash", tree: "assassin", name: "影袭", desc: "瞬移至鼠标位置，沿途造成 200% 物理伤害",
    maxLevel: 5, requires: [], pos: { x: 1, y: 1 }, type: "active", cooldown: 3, mpCost: 12,
    multiplier: 2.0, range: 220, element: "physical", icon: "🗡", color: "#76ff03",
  },
  {
    id: "a_crit_passive", tree: "assassin", name: "致命一击", desc: "+5% 暴击率 / 级",
    maxLevel: 5, requires: ["a_dash"], pos: { x: 2, y: 0 }, type: "passive", icon: "🎯", color: "#ffae42",
    passive: (l) => ({ critRate: l * 0.05 }),
  },
  {
    id: "a_dodge_passive", tree: "assassin", name: "幽灵步", desc: "+5% 闪避 / 级",
    maxLevel: 5, requires: ["a_dash"], pos: { x: 2, y: 2 }, type: "passive", icon: "💨", color: "#b388ff",
    passive: (l) => ({ dodge: l * 0.05 }),
  },
  {
    id: "a_fan", tree: "assassin", name: "飞刃风暴", desc: "向四周射出 8 把飞刃，每把 110% 物理伤害",
    maxLevel: 5, requires: ["a_dodge_passive"], pos: { x: 3, y: 2 }, type: "active", cooldown: 5, mpCost: 20,
    multiplier: 1.1, range: 240, element: "physical", icon: "🌟", color: "#c0c0c0",
  },
  {
    id: "a_shadow", tree: "assassin", name: "影分身", desc: "召唤 2 个分身协助攻击 10 秒",
    maxLevel: 3, requires: ["a_fan"], pos: { x: 4, y: 2 }, type: "active", cooldown: 18, mpCost: 30,
    icon: "👥", color: "#76ff03",
  },
  {
    id: "a_assassin", tree: "assassin", name: "暗杀者", desc: "暴击伤害 +30% / 级，攻击附带 5% 吸血",
    maxLevel: 3, requires: ["a_shadow"], pos: { x: 5, y: 2 }, type: "passive", icon: "💀", color: "#ff4500",
    passive: (l) => ({ critDmg: l * 0.3, lifesteal: l * 0.05 }),
  },
];

export const SKILL_MAP: Record<string, SkillNode> = Object.fromEntries(
  SKILL_NODES.map((s) => [s.id, s]),
);

// ============ 怪物原型 ============
export const MONSTERS: Record<string, MonsterArchetype> = {
  slime: {
    id: "slime", name: "腐烂史莱姆", kind: "melee",
    baseHp: 30, baseAtk: 6, baseDef: 1, expReward: 8, goldReward: [3, 8],
    color: "#76ff03", size: 18, attackRange: 30, attackCooldown: 1.2, moveSpeed: 0.9, sprite: "blob",
  },
  bat: {
    id: "bat", name: "暗影蝙蝠", kind: "charger",
    baseHp: 18, baseAtk: 8, baseDef: 0, expReward: 10, goldReward: [2, 7],
    color: "#5a4a8a", size: 14, attackRange: 24, attackCooldown: 1.0, moveSpeed: 1.8, sprite: "bat",
  },
  skeleton: {
    id: "skeleton", name: "枯骨战士", kind: "melee",
    baseHp: 45, baseAtk: 10, baseDef: 3, expReward: 14, goldReward: [5, 12],
    color: "#e0d4b0", size: 20, attackRange: 32, attackCooldown: 1.3, moveSpeed: 1.1, sprite: "skeleton",
  },
  archer: {
    id: "archer", name: "亡灵弓手", kind: "ranged",
    baseHp: 30, baseAtk: 9, baseDef: 1, expReward: 16, goldReward: [6, 14],
    color: "#8a6a3a", size: 18, attackRange: 220, attackCooldown: 1.8, moveSpeed: 0.7, sprite: "skeleton",
  },
  spider: {
    id: "spider", name: "幽冥蛛", kind: "charger",
    baseHp: 28, baseAtk: 9, baseDef: 1, expReward: 14, goldReward: [4, 10],
    color: "#3a2050", size: 16, attackRange: 26, attackCooldown: 1.0, moveSpeed: 1.6, sprite: "spider", element: "poison" as never,
  },
  wisp: {
    id: "wisp", name: "虚空火灵", kind: "ranged",
    baseHp: 35, baseAtk: 12, baseDef: 2, expReward: 18, goldReward: [6, 14],
    color: "#ff6b35", size: 16, attackRange: 240, attackCooldown: 1.6, moveSpeed: 1.0, sprite: "wisp", element: "fire",
  },
  ghost: {
    id: "ghost", name: "幽魂", kind: "ranged",
    baseHp: 50, baseAtk: 14, baseDef: 4, expReward: 22, goldReward: [8, 18],
    color: "#b388ff", size: 20, attackRange: 200, attackCooldown: 1.5, moveSpeed: 1.2, sprite: "ghost", element: "ice",
  },
  golem: {
    id: "golem", name: "熔岩石魔", kind: "melee",
    baseHp: 90, baseAtk: 18, baseDef: 8, expReward: 35, goldReward: [12, 25],
    color: "#8a4020", size: 26, attackRange: 36, attackCooldown: 1.6, moveSpeed: 0.8, sprite: "golem", element: "fire",
  },
  summoner: {
    id: "summoner", name: "虚空召唤者", kind: "summoner",
    baseHp: 60, baseAtk: 12, baseDef: 4, expReward: 30, goldReward: [10, 22],
    color: "#5aa9ff", size: 22, attackRange: 200, attackCooldown: 4.0, moveSpeed: 0.7, sprite: "wisp",
  },
};

// ============ Boss 定义 ============
export const BOSSES: Record<string, BossDefinition> = {
  twilight_guardian: {
    id: "twilight_guardian", name: "枯木守卫", title: "暮光森林的守望者", zoneId: "twilight",
    level: 5, baseHp: 800, baseAtk: 18, baseDef: 6, color: "#4a7a3a", accentColor: "#aaff66",
    sprite: "guardian", expReward: 300, goldReward: 200, setIdDrop: "barbarian", phases: 2,
    mechanics: ["投掷荆棘", "召唤小树精", "根须缠绕"],
    attackPattern: [
      { name: "荆棘投掷", cooldown: 2.5, type: "projectile_spread", damage: 1.0, element: "physical", range: 320 },
      { name: "根须缠绕", cooldown: 6, type: "aoe_circle", damage: 1.4, element: "physical", range: 140, duration: 1.2 },
      { name: "召唤树精", cooldown: 12, type: "summon", damage: 0, range: 0 },
    ],
  },
  lava_titan: {
    id: "lava_titan", name: "烈焰魔像", title: "熔炉核心的炽热主宰", zoneId: "lavaforge",
    level: 12, baseHp: 2200, baseAtk: 32, baseDef: 14, color: "#8a2010", accentColor: "#ff6b35",
    sprite: "golem", expReward: 700, goldReward: 450, setIdDrop: "void", phases: 3,
    mechanics: ["范围火焰", "熔岩喷发", "免疫近战阶段"],
    attackPattern: [
      { name: "熔岩喷射", cooldown: 2.2, type: "beam", damage: 1.2, element: "fire", range: 280, duration: 1.0 },
      { name: "烈焰新星", cooldown: 5, type: "aoe_circle", damage: 1.6, element: "fire", range: 180, duration: 1.5 },
      { name: "冲撞", cooldown: 8, type: "charge", damage: 2.0, element: "fire", range: 400 },
    ],
  },
  void_phantom: {
    id: "void_phantom", name: "虚空幻影", title: "幽冥裂隙的镜像之主", zoneId: "voidrift",
    level: 20, baseHp: 4800, baseAtk: 48, baseDef: 22, color: "#6a3aaa", accentColor: "#b388ff",
    sprite: "phantom", expReward: 1500, goldReward: 900, setIdDrop: "shadow", phases: 3,
    mechanics: ["分身", "瞬移", "闪避增益"],
    attackPattern: [
      { name: "幻影弹幕", cooldown: 1.8, type: "projectile_spread", damage: 1.1, element: "lightning", range: 360 },
      { name: "瞬移斩", cooldown: 5, type: "teleport_strike", damage: 1.8, element: "lightning", range: 240 },
      { name: "召唤分身", cooldown: 14, type: "summon", damage: 0, range: 0 },
    ],
  },
  abyss_lord: {
    id: "abyss_lord", name: "深渊君主", title: "终焉的灭世者", zoneId: "abyss",
    level: 30, baseHp: 12000, baseAtk: 80, baseDef: 38, color: "#1a0a2a", accentColor: "#ff4500",
    sprite: "lord", expReward: 5000, goldReward: 3000, setIdDrop: "shadow", phases: 3,
    mechanics: ["三阶段", "全屏 AOE", "终极毁灭"],
    attackPattern: [
      { name: "毁灭光束", cooldown: 2, type: "beam", damage: 1.3, element: "lightning", range: 380, duration: 1.2 },
      { name: "深渊震击", cooldown: 4, type: "aoe_circle", damage: 1.8, element: "fire", range: 220, duration: 1.8 },
      { name: "末日冲撞", cooldown: 9, type: "charge", damage: 2.5, element: "physical", range: 500 },
      { name: "召唤虚空生物", cooldown: 16, type: "summon", damage: 0, range: 0 },
    ],
  },
};

// ============ 区域定义 ============
export const ZONES: Record<string, ZoneDefinition> = {
  twilight: {
    id: "twilight", name: "暮光森林", sub: "第一区域",
    description: "迷雾笼罩的古老森林，藤蔓与树精守护着通向深处的小径。",
    floor: "#1a2418", wallColor: "#0e1410", floorAccent: "#2a3a26", fogColor: "rgba(50,80,40,0.25)",
    monsterPool: ["slime", "bat", "skeleton", "archer", "spider"],
    bossId: "twilight_guardian", levelRange: [1, 6], recommendedLevel: 3,
  },
  lavaforge: {
    id: "lavaforge", name: "熔岩熔炉", sub: "第二区域",
    description: "炽热岩浆流淌的熔炉核心，岩石缝隙间游荡着魔像与火灵。",
    floor: "#2a1410", wallColor: "#140805", floorAccent: "#5a2418", fogColor: "rgba(255,80,30,0.18)",
    monsterPool: ["skeleton", "archer", "wisp", "golem", "summoner"],
    bossId: "lava_titan", levelRange: [7, 14], recommendedLevel: 10,
  },
  voidrift: {
    id: "voidrift", name: "幽冥裂隙", sub: "第三区域",
    description: "时空错乱的裂隙，幽魂与镜像生物在此游荡。",
    floor: "#181030", wallColor: "#0a0518", floorAccent: "#2a1a4a", fogColor: "rgba(120,80,200,0.18)",
    monsterPool: ["ghost", "wisp", "spider", "summoner", "golem"],
    bossId: "void_phantom", levelRange: [14, 22], recommendedLevel: 18,
  },
  abyss: {
    id: "abyss", name: "深渊祭坛", sub: "终焉",
    description: "世界的尽头，深渊君主在此等待挑战者。",
    floor: "#0a0510", wallColor: "#000000", floorAccent: "#3a0a1a", fogColor: "rgba(180,30,60,0.20)",
    monsterPool: ["ghost", "golem", "wisp", "summoner", "spider"],
    bossId: "abyss_lord", levelRange: [22, 35], recommendedLevel: 28,
  },
};

export const ZONE_ORDER = ["twilight", "lavaforge", "voidrift", "abyss"];

// ============ 升级公式 ============
export function expToNext(level: number) {
  return Math.floor(40 * Math.pow(level, 1.5) + 80 * level);
}

// ============ 掉落品质概率 ============
export function rollRarity(luck: number, isBoss: boolean, isElite: boolean): Rarity {
  const baseL = Math.min(80, luck);
  const bossBonus = isBoss ? 60 : isElite ? 25 : 0;
  const total = baseL + bossBonus;
  const r = Math.random() * 100;
  const legend = 0.5 + total * 0.04;
  const epic = 2 + total * 0.12;
  const rare = 8 + total * 0.25;
  const fine = 28 + total * 0.3;
  if (r < legend) return "legend";
  if (r < legend + epic) return "epic";
  if (r < legend + epic + rare) return "rare";
  if (r < legend + epic + rare + fine) return "fine";
  return "common";
}

export function rollSlot(): EquipSlot {
  const slots: EquipSlot[] = ["weapon", "helmet", "armor", "bracer", "belt", "boots", "ring1", "ring2", "amulet"];
  return slots[Math.floor(Math.random() * slots.length)];
}

// 训练师任务：技能学习通过击杀一定数量怪物解锁
export const SKILL_UNLOCK_QUESTS: Record<string, { kills: number; desc: string }> = {
  w_slash: { kills: 0, desc: "初始技能" },
  m_firebolt: { kills: 0, desc: "初始技能" },
  a_dash: { kills: 0, desc: "初始技能" },
};
