import type { Equipment, EquipmentStats } from "../game/types";
import {
  RARITY_COLORS,
  RARITY_NAMES,
  SLOT_NAMES,
  applyEnhance,
  SETS,
} from "../game/data";

const STAT_LABELS: Record<keyof EquipmentStats, { name: string; fmt: (v: number) => string; color?: string }> = {
  atk: { name: "攻击", fmt: (v) => `+${v}` },
  def: { name: "防御", fmt: (v) => `+${v}` },
  hp: { name: "生命", fmt: (v) => `+${v}` },
  mp: { name: "法力", fmt: (v) => `+${v}` },
  critRate: { name: "暴击率", fmt: (v) => `+${(v * 100).toFixed(1)}%` },
  critDmg: { name: "暴击伤害", fmt: (v) => `+${(v * 100).toFixed(0)}%` },
  moveSpeed: { name: "移动速度", fmt: (v) => `+${v.toFixed(2)}` },
  fireMastery: { name: "火焰精通", fmt: (v) => `+${(v * 100).toFixed(0)}%`, color: "#ff6b35" },
  iceMastery: { name: "冰霜精通", fmt: (v) => `+${(v * 100).toFixed(0)}%`, color: "#4fc3f7" },
  lightningMastery: { name: "闪电精通", fmt: (v) => `+${(v * 100).toFixed(0)}%`, color: "#b388ff" },
  dodge: { name: "闪避", fmt: (v) => `+${(v * 100).toFixed(1)}%` },
  lifesteal: { name: "吸血", fmt: (v) => `+${(v * 100).toFixed(1)}%` },
  str: { name: "力量", fmt: (v) => `+${v}` },
  agi: { name: "敏捷", fmt: (v) => `+${v}` },
  int: { name: "智力", fmt: (v) => `+${v}` },
  vit: { name: "体力", fmt: (v) => `+${v}` },
  luk: { name: "幸运", fmt: (v) => `+${v}` },
};

const STAT_ORDER: (keyof EquipmentStats)[] = [
  "atk", "def", "hp", "mp", "critRate", "critDmg", "moveSpeed",
  "fireMastery", "iceMastery", "lightningMastery", "dodge", "lifesteal",
  "str", "agi", "int", "vit", "luk",
];

interface TooltipProps {
  item: Equipment;
  compare?: Equipment | null;
  projectedSetCount?: number;
  footer?: React.ReactNode;
}

export default function ItemTooltip({ item, compare, projectedSetCount, footer }: TooltipProps) {
  const color = RARITY_COLORS[item.rarity];
  const stats = applyEnhance(item);
  const setDef = item.setId ? SETS[item.setId] : null;

  const compareStats: EquipmentStats | null = compare ? applyEnhance(compare) : null;
  const compareDiff = (key: keyof EquipmentStats): number | null => {
    if (!compareStats) return null;
    const a = stats[key] ?? 0;
    const b = compareStats[key] ?? 0;
    if (a === 0 && b === 0) return null;
    return a - b;
  };

  return (
    <div className="panel p-3 w-[260px] text-sm anim-scale-in" style={{ borderColor: color }}>
      <div className="font-display text-base mb-0.5" style={{ color }}>
        {item.name}
        {item.enhanceLevel > 0 && (
          <span className="text-[#ffd76a] ml-1">+{item.enhanceLevel}</span>
        )}
      </div>
      <div className="text-xs text-[#a89a6e] mb-2 font-zh flex items-center gap-2">
        <span>{RARITY_NAMES[item.rarity]} · {SLOT_NAMES[item.slot]}</span>
        <span className="text-[#6a5a3a]">LV {item.level}</span>
      </div>

      <div className="space-y-1 border-t border-[#2a2438] pt-2">
        {STAT_ORDER.map((k) => {
          const v = stats[k];
          if (v === undefined || v === 0) return null;
          const meta = STAT_LABELS[k];
          const diff = compareDiff(k);
          return (
            <div key={k} className="flex items-center justify-between text-xs">
              <span className="text-[#ccc] font-zh">{meta.name}</span>
              <div className="flex items-center gap-2">
                <span style={{ color: meta.color ?? "#fff" }}>{meta.fmt(v)}</span>
                {diff !== null && diff !== 0 && (
                  <span style={{ color: diff > 0 ? "#76ff03" : "#ff5050", fontSize: 10 }}>
                    {diff > 0 ? "▲" : "▼"}{Math.abs(diff).toFixed(2)}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {setDef && (
        <div className="mt-2 pt-2 border-t border-[#2a2438]">
          <div className="font-zh text-xs text-[#ffae42] mb-1">
            {setDef.name} 套装 ({projectedSetCount ?? 0}/{setDef.pieces.length})
          </div>
          <div className="text-[10px] font-zh space-y-0.5">
            <SetBonusLine count={2} current={projectedSetCount ?? 0} desc={setDef.bonus2.desc} />
            <SetBonusLine count={4} current={projectedSetCount ?? 0} desc={setDef.bonus4.desc} />
            <SetBonusLine count={6} current={projectedSetCount ?? 0} desc={setDef.bonus6.desc} />
          </div>
        </div>
      )}

      {footer && (
        <div className="mt-2 pt-2 border-t border-[#2a2438] text-[10px] text-[#6a5a3a]">
          {footer}
        </div>
      )}
    </div>
  );
}

function SetBonusLine({ count, current, desc }: { count: number; current: number; desc: string }) {
  const active = current >= count;
  return (
    <div className={active ? "text-[#ffd76a]" : "text-[#5a4a3a]"}>
      {active ? "●" : "○"} {count} 件: {desc}
    </div>
  );
}
