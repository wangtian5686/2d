// ============================================
// 幻境征途 · 类型定义
// ============================================

export type Vec2 = { x: number; y: number };

export type ClassId = "warrior" | "mage" | "assassin";

export type Rarity = "common" | "fine" | "rare" | "epic" | "legend";

export type EquipSlot =
  | "weapon"
  | "helmet"
  | "armor"
  | "bracer"
  | "belt"
  | "boots"
  | "ring1"
  | "ring2"
  | "amulet";

export type Element = "physical" | "fire" | "ice" | "lightning";

export type StatusType = "burn" | "chill" | "shock" | "stun" | "bleed";

export interface Status {
  type: StatusType;
  duration: number; // seconds
  stacks: number;
  power: number;
}

export interface Stats {
  str: number;
  agi: number;
  int: number;
  vit: number;
  luk: number;
}

export interface DerivedStats {
  maxHp: number;
  maxMp: number;
  atk: number;
  def: number;
  critRate: number; // 0~1
  critDmg: number; // 1.5 = 150%
  moveSpeed: number;
  fireMastery: number;
  iceMastery: number;
  lightningMastery: number;
  dodge: number;
  lifesteal: number;
  cdr: number; // cooldown reduction 0~1
  luck: number;
}

export interface EquipmentStats {
  atk?: number;
  def?: number;
  hp?: number;
  mp?: number;
  critRate?: number;
  critDmg?: number;
  moveSpeed?: number;
  fireMastery?: number;
  iceMastery?: number;
  lightningMastery?: number;
  dodge?: number;
  lifesteal?: number;
  str?: number;
  agi?: number;
  int?: number;
  vit?: number;
  luk?: number;
}

export interface Equipment {
  id: string;
  slot: EquipSlot;
  name: string;
  rarity: Rarity;
  setId?: string;
  level: number;
  enhanceLevel: number;
  base: EquipmentStats;
  icon: string;
  color: string;
}

export interface SetDefinition {
  id: string;
  name: string;
  classId: ClassId;
  pieces: EquipSlot[];
  bonus2: EquipmentStats & { desc: string };
  bonus4: EquipmentStats & { desc: string };
  bonus6: EquipmentStats & { desc: string };
}

export interface SkillNode {
  id: string;
  tree: ClassId;
  name: string;
  desc: string;
  maxLevel: number;
  requires: string[];
  pos: { x: number; y: number };
  // 战斗效果
  type: "active" | "passive";
  cooldown?: number; // seconds
  mpCost?: number;
  multiplier?: number; // 攻击倍率
  range?: number; // 像素
  element?: Element;
  // 被动效果
  passive?: (level: number) => Partial<DerivedStats>;
  icon: string;
  color: string;
}

export interface LearnedSkill {
  nodeId: string;
  level: number;
}

export interface MonsterArchetype {
  id: string;
  name: string;
  kind: "melee" | "ranged" | "charger" | "summoner";
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  expReward: number;
  goldReward: [number, number];
  color: string;
  size: number;
  attackRange: number;
  attackCooldown: number;
  moveSpeed: number;
  element?: Element;
  sprite: "blob" | "skeleton" | "bat" | "ghost" | "golem" | "wisp" | "spider";
}

export interface BossDefinition {
  id: string;
  name: string;
  title: string;
  zoneId: string;
  level: number;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  color: string;
  accentColor: string;
  sprite: "guardian" | "golem" | "phantom" | "lord";
  expReward: number;
  goldReward: number;
  setIdDrop: string;
  phases: number;
  mechanics: string[];
  attackPattern: BossAttack[];
}

export interface BossAttack {
  name: string;
  cooldown: number;
  type: "projectile_spread" | "aoe_circle" | "charge" | "summon" | "teleport_strike" | "beam";
  damage: number;
  element?: Element;
  range?: number;
  duration?: number;
}

export interface ZoneDefinition {
  id: string;
  name: string;
  sub: string;
  description: string;
  floor: string;
  wallColor: string;
  floorAccent: string;
  fogColor: string;
  monsterPool: string[];
  bossId: string;
  levelRange: [number, number];
  recommendedLevel: number;
}

export interface Material {
  enhanceStone: number;
  setShardWarrior: number;
  setShardMage: number;
  setShardAssassin: number;
  reviveStone: number;
}

export interface PlayerSave {
  classId: ClassId;
  name: string;
  level: number;
  exp: number;
  gold: number;
  baseStats: Stats;
  freeStatPoints: number;
  freeSkillPoints: number;
  skills: Record<string, number>;
  equipped: Record<EquipSlot, Equipment | null>;
  inventory: Equipment[];
  materials: Material;
  hp: number;
  mp: number;
}

export interface ProgressSave {
  currentZoneId: string;
  clearedBossIds: string[];
  visitedZones: string[];
  endlessUnlocked: boolean;
  playerX: number;
  playerY: number;
}

export interface SettingsSave {
  sfx: boolean;
  shake: boolean;
  showDamage: boolean;
}

export interface SaveSlot {
  version: string;
  createdAt: number;
  updatedAt: number;
  player: PlayerSave;
  progress: ProgressSave;
  settings: SettingsSave;
}

// ============ 运行时实体 ============
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
  shape: "circle" | "square" | "star" | "spark";
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
  size: number;
  crit: boolean;
}

export interface DropItem {
  x: number;
  y: number;
  vx: number;
  vy: number;
  equipment: Equipment;
  age: number;
  picked: boolean;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  element: Element;
  fromPlayer: boolean;
  radius: number;
  life: number;
  color: string;
  pierce: number;
  crit: boolean;
  homing?: boolean;
  targetId?: string;
}

export interface AoEZone {
  x: number;
  y: number;
  radius: number;
  damage: number;
  element: Element;
  fromPlayer: boolean;
  life: number;
  maxLife: number;
  color: string;
  hitSet: Set<string>;
  type: "circle" | "beam" | "line";
  angle?: number;
  length?: number;
}

export interface Monster {
  id: string;
  archetypeId: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  level: number;
  state: "idle" | "chase" | "attack" | "dead" | "summon" | "stunned";
  stateTimer: number;
  attackCooldown: number;
  statuses: Status[];
  isElite: boolean;
  isBoss: boolean;
  bossDef?: BossDefinition;
  phase: number;
  bossAttackIndex: number;
  bossAttackTimer: number;
  knockback: { x: number; y: number };
  hitFlash: number;
  sprite: string;
  color: string;
  size: number;
  element?: Element;
  expReward: number;
  goldReward: [number, number];
  attackRange: number;
  baseMoveSpeed: number;
  summonCount?: number;
  spawnAnim: number;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  hp: number;
  mp: number;
  level: number;
  exp: number;
  classId: ClassId;
  name: string;
  baseStats: Stats;
  freeStatPoints: number;
  freeSkillPoints: number;
  skills: Record<string, number>;
  equipped: Record<EquipSlot, Equipment | null>;
  inventory: Equipment[];
  gold: number;
  materials: Material;
  statuses: Status[];
  attackCooldown: number;
  skillCooldowns: Record<string, number>;
  hitFlash: number;
  invuln: number;
  moveDir: { x: number; y: number };
  attackAnim: number;
  hitstop: number;
  combo: number;
  comboTimer: number;
}

export interface Chest {
  x: number;
  y: number;
  opened: boolean;
  rarity: Rarity;
}

export interface Portal {
  x: number;
  y: number;
  targetZoneId: string;
  isExit: boolean;
}

export interface Room {
  x: number;
  y: number;
  w: number;
  h: number;
  type: "normal" | "elite" | "treasure" | "boss";
  cleared: boolean;
  monsterCount: number;
}

export interface ZoneState {
  zoneId: string;
  width: number;
  height: number;
  rooms: Room[];
  corridors: { x: number; y: number; w: number; h: number }[];
  spawnPoint: Vec2;
  bossPoint: Vec2;
  chests: Chest[];
  portals: Portal[];
  walls: Set<string>; // "x,y" keys for collision
}

// 引擎到 UI 的快照
export interface GameSnapshot {
  scene: "menu" | "create" | "world" | "boss" | "gameover" | "victory";
  zoneId: string;
  player: {
    hp: number;
    maxHp: number;
    mp: number;
    maxMp: number;
    level: number;
    exp: number;
    expToNext: number;
    gold: number;
    name: string;
    classId: ClassId;
    freeStatPoints: number;
    freeSkillPoints: number;
    baseStats: Stats;
    derived: DerivedStats;
    equipped: Record<EquipSlot, Equipment | null>;
    inventory: Equipment[];
    skills: Record<string, number>;
    materials: Material;
    statuses: { type: StatusType; stacks: number; duration: number }[];
  };
  boss: {
    name: string;
    title: string;
    hp: number;
    maxHp: number;
    phase: number;
    phases: number;
  } | null;
  activeSkillIds: string[];
  skillCooldowns: Record<string, number>;
  combo: number;
  comboTimer: number;
  paused: boolean;
  message: string | null;
  fps: number;
  monsterCount: number;
  minimap: {
    rooms: { x: number; y: number; w: number; h: number; type: string; cleared: boolean }[];
    player: { x: number; y: number };
    monsters: { x: number; y: number; isBoss: boolean }[];
    chests: { x: number; y: number; opened: boolean }[];
    portals: { x: number; y: number }[];
    bossPoint: { x: number; y: number } | null;
    zoneW: number;
    zoneH: number;
  };
}

export interface Toast {
  id: number;
  text: string;
  color: string;
  icon?: string;
}
