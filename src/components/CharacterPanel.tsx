import { useState } from "react";
import { useGame } from "../store";
import { engine } from "../game/engine";
import { CLASSES, RARITY_COLORS, RARITY_NAMES, SLOT_NAMES, SETS, getSetBonus } from "../game/data";
import type { EquipSlot, Equipment } from "../game/types";
import ItemTooltip from "./ItemTooltip";

const SLOT_LAYOUT: { slot: EquipSlot; label: string; row: number; col: number }[] = [
  { slot: "helmet", label: "头盔", row: 0, col: 1 },
  { slot: "amulet", label: "护符", row: 0, col: 3 },
  { slot: "weapon", label: "武器", row: 1, col: 0 },
  { slot: "armor", label: "护甲", row: 1, col: 1 },
  { slot: "bracer", label: "护腕", row: 1, col: 2 },
  { slot: "ring1", label: "戒指", row: 1, col: 3 },
  { slot: "belt", label: "腰带", row: 2, col: 1 },
  { slot: "boots", label: "靴子", row: 2, col: 2 },
  { slot: "ring2", label: "戒指", row: 2, col: 3 },
];

const STAT_INFO: { key: "str" | "agi" | "int" | "vit" | "luk"; name: string; color: string; effect: string }[] = [
  { key: "str", name: "力量", color: "#ff5050", effect: "+2 攻击 / 点" },
  { key: "agi", name: "敏捷", color: "#76ff03", effect: "+0.4% 暴击 / 点" },
  { key: "int", name: "智力", color: "#4fc3f7", effect: "+8 法力 / 点" },
  { key: "vit", name: "体力", color: "#ffd76a", effect: "+12 生命 / 点" },
  { key: "luk", name: "幸运", color: "#c46bff", effect: "+0.3% 暴击 / +掉落" },
];

const DERIVED_DISPLAY: { key: string; label: string; fmt: (v: number) => string; color?: string }[] = [
  { key: "maxHp", label: "最大生命", fmt: (v) => `${Math.round(v)}`, color: "#ff5050" },
  { key: "maxMp", label: "最大法力", fmt: (v) => `${Math.round(v)}`, color: "#5aa9ff" },
  { key: "atk", label: "攻击力", fmt: (v) => `${Math.round(v)}`, color: "#ff8a65" },
  { key: "def", label: "防御力", fmt: (v) => `${Math.round(v)}`, color: "#a89a6e" },
  { key: "critRate", label: "暴击率", fmt: (v) => `${(v * 100).toFixed(1)}%`, color: "#ffd76a" },
  { key: "critDmg", label: "暴击伤害", fmt: (v) => `${(v * 100).toFixed(0)}%`, color: "#ffae42" },
  { key: "dodge", label: "闪避", fmt: (v) => `${(v * 100).toFixed(1)}%`, color: "#76ff03" },
  { key: "lifesteal", label: "吸血", fmt: (v) => `${(v * 100).toFixed(1)}%`, color: "#d63030" },
  { key: "moveSpeed", label: "移动速度", fmt: (v) => v.toFixed(2), color: "#b388ff" },
  { key: "fireMastery", label: "火焰精通", fmt: (v) => `${(v * 100).toFixed(0)}%`, color: "#ff6b35" },
  { key: "iceMastery", label: "冰霜精通", fmt: (v) => `${(v * 100).toFixed(0)}%`, color: "#4fc3f7" },
  { key: "lightningMastery", label: "闪电精通", fmt: (v) => `${(v * 100).toFixed(0)}%`, color: "#b388ff" },
  { key: "cdr", label: "冷却缩减", fmt: (v) => `${(v * 100).toFixed(0)}%`, color: "#c46bff" },
  { key: "luck", label: "幸运", fmt: (v) => `${Math.round(v)}`, color: "#c46bff" },
];

export default function CharacterPanel() {
  const snapshot = useGame((s) => s.snapshot);
  const closePanel = useGame((s) => s.closePanel);
  const setHoveredItem = useGame((s) => s.setHoveredItem);
  const hoveredItem = useGame((s) => s.hoveredItem);
  const hoveredAnchor = useGame((s) => s.hoveredItemAnchor);
  const [hoverSlot, setHoverSlot] = useState<EquipSlot | null>(null);

  if (!snapshot) return null;
  const p = snapshot.player;
  const cls = CLASSES[p.classId];
  const setBonus = getSetBonus(p.equipped);

  if (!snapshot) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none">
      <div className="panel p-5 w-[1000px] max-w-[96vw] max-h-[92vh] overflow-y-auto pointer-events-auto anim-scale-in">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-3xl text-[#ffd76a] glow-gold">角色面板</h2>
          <div className="flex items-center gap-3">
            <span className="text-xs text-[#a89a6e] font-zh">{p.name} · {cls.name}</span>
            <button className="btn-ghost" onClick={closePanel}>✕ 关闭</button>
          </div>
        </div>
        <div className="title-line" />

        <div className="grid grid-cols-[400px_1fr] gap-5 mt-3">
          {/* 左侧：纸娃娃 + 套装 */}
          <div>
            <h3 className="font-display text-base text-[#ffd76a] mb-2">⚔ 装备</h3>
            <div className="relative bg-[#0a0814] border border-[#2a2438] rounded p-4">
              {/* 角色预览 */}
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-20 pointer-events-none">
                <CharacterPreview classId={p.classId} />
              </div>
              <div className="grid grid-cols-4 gap-2 relative">
                {SLOT_LAYOUT.map(({ slot, label, row, col }) => {
                  const eq = p.equipped[slot];
                  return (
                    <div
                      key={slot}
                      style={{ gridColumn: col + 1, gridRow: row + 1 }}
                      className="flex flex-col items-center gap-1"
                      onMouseEnter={(e) => { setHoverSlot(slot); if (eq) setHoveredItem(eq, { x: e.clientX, y: e.clientY }); }}
                      onMouseLeave={() => { setHoverSlot(null); setHoveredItem(null); }}
                    >
                      <EquipSlotBox eq={eq} label={label} onUnequip={eq ? () => engine.unequipSlot(slot) : undefined} />
                      <span className="text-[9px] text-[#5a4a3a] font-zh">{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 套装状态 */}
            <h3 className="font-display text-base text-[#ffd76a] mt-4 mb-2">★ 套装</h3>
            <div className="bg-[#0a0814] border border-[#2a2438] rounded p-3">
              {setBonus.setId ? (
                <SetBonusView setId={setBonus.setId} count={setBonus.count} />
              ) : (
                <div className="text-xs text-[#5a4a3a] font-zh text-center py-2">
                  未装备任何套装
                </div>
              )}
            </div>

            {/* 材料 */}
            <h3 className="font-display text-base text-[#ffd76a] mt-4 mb-2">💎 材料</h3>
            <div className="bg-[#0a0814] border border-[#2a2438] rounded p-3 grid grid-cols-2 gap-2 text-xs font-zh">
              <div className="text-[#a89a6e]">强化石：<span className="text-[#ffd76a]">{p.materials.enhanceStone}</span></div>
              <div className="text-[#a89a6e]">复活石：<span className="text-[#ffd76a]">{p.materials.reviveStone}</span></div>
              <div className="text-[#a89a6e]">蛮荒碎片：<span className="text-[#ff8a65]">{p.materials.setShardWarrior}</span></div>
              <div className="text-[#a89a6e]">虚空碎片：<span className="text-[#4fc3f7]">{p.materials.setShardMage}</span></div>
              <div className="text-[#a89a6e]">暗影碎片：<span className="text-[#76ff03]">{p.materials.setShardAssassin}</span></div>
            </div>
          </div>

          {/* 右侧：属性 + 派生 */}
          <div>
            <h3 className="font-display text-base text-[#ffd76a] mb-2">📊 基础属性</h3>
            <div className="bg-[#0a0814] border border-[#2a2438] rounded p-3 space-y-2">
              {STAT_INFO.map((s) => (
                <div key={s.key} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-zh text-sm w-12" style={{ color: s.color }}>{s.name}</span>
                    <span className="text-xs text-[#6a5a3a]">{s.effect}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-pixel text-sm text-[#ffd76a] w-8 text-right">{p.baseStats[s.key]}</span>
                    <button
                      className="w-6 h-6 rounded border border-[#d4af37] text-[#ffd76a] text-xs hover:bg-[#d4af37]/20 disabled:opacity-30"
                      disabled={p.freeStatPoints <= 0}
                      onClick={() => engine.allocateStat(s.key)}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
              <div className="border-t border-[#2a2438] pt-2 mt-2 flex items-center justify-between">
                <span className="text-xs text-[#a89a6e] font-zh">剩余属性点</span>
                <span className="font-pixel text-sm text-[#76ff03]">{p.freeStatPoints}</span>
              </div>
            </div>

            <h3 className="font-display text-base text-[#ffd76a] mt-4 mb-2">📈 派生属性</h3>
            <div className="bg-[#0a0814] border border-[#2a2438] rounded p-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
              {DERIVED_DISPLAY.map((d) => {
                const v = (p.derived as unknown as Record<string, number>)[d.key] ?? 0;
                return (
                  <div key={d.key} className="flex items-center justify-between">
                    <span className="text-[#a89a6e] font-zh">{d.label}</span>
                    <span style={{ color: d.color ?? "#fff" }}>{d.fmt(v)}</span>
                  </div>
                );
              })}
            </div>

            {/* 已学技能概览 */}
            <h3 className="font-display text-base text-[#ffd76a] mt-4 mb-2">🌟 已学技能</h3>
            <div className="bg-[#0a0814] border border-[#2a2438] rounded p-3 grid grid-cols-2 gap-2 text-xs">
              {Object.keys(p.skills).filter((id) => p.skills[id] > 0).length === 0 ? (
                <div className="text-[#5a4a3a] font-zh col-span-2 text-center py-1">尚未学习技能</div>
              ) : (
                Object.keys(p.skills).filter((id) => p.skills[id] > 0).map((id) => {
                  const node = engine.getActiveSkills().find((s) => s?.id === id);
                  return (
                    <div key={id} className="flex items-center gap-2">
                      <span className="text-lg">{node?.icon ?? "✦"}</span>
                      <div>
                        <div className="text-[#ccc] font-zh text-xs">{node?.name ?? id}</div>
                        <div className="text-[10px] text-[#6a5a3a]">Lv.{p.skills[id]}</div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Tooltip */}
        {hoveredItem && hoveredAnchor && (
          <div
            className="fixed z-50 pointer-events-none"
            style={{
              left: Math.min(hoveredAnchor.x + 16, window.innerWidth - 280),
              top: Math.min(hoveredAnchor.y + 16, window.innerHeight - 280),
            }}
          >
            <ItemTooltip item={hoveredItem} footer="右键卸下" />
          </div>
        )}
      </div>
    </div>
  );
}

function EquipSlotBox({ eq, label, onUnequip }: { eq: Equipment | null; label: string; onUnequip?: () => void }) {
  if (!eq) {
    return (
      <div className="w-16 h-16 bg-[#0a0814] border border-[#2a2438] rounded flex items-center justify-center text-[#3a3050]">
        <span className="text-[10px]">空</span>
      </div>
    );
  }
  const color = RARITY_COLORS[eq.rarity];
  return (
    <div
      className={`w-16 h-16 rounded flex items-center justify-center relative cursor-pointer rarity-${eq.rarity}`}
      style={{ background: "linear-gradient(180deg, rgba(20,16,32,0.95), rgba(8,6,16,0.98))", border: "2px solid" }}
      onContextMenu={(e) => { e.preventDefault(); onUnequip?.(); }}
      title={`${eq.name} +${eq.enhanceLevel}（右键卸下）`}
    >
      <span className="text-2xl">{eq.icon}</span>
      {eq.enhanceLevel > 0 && (
        <span className="absolute -bottom-1 -right-1 text-[10px] text-[#ffd76a] bg-[#1a1428] border border-[#d4af37] rounded px-1">
          +{eq.enhanceLevel}
        </span>
      )}
      {eq.setId && (
        <span className="absolute -top-1 -left-1 text-[10px] text-[#ffae42]">★</span>
      )}
    </div>
  );
}

function SetBonusView({ setId, count }: { setId: string; count: number }) {
  const set = SETS[setId];
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="font-display text-base text-[#ffae42]">{set.name}</span>
        <span className="text-xs text-[#ffd76a]">{count} / {set.pieces.length} 件</span>
      </div>
      <div className="space-y-1 text-xs font-zh">
        <BonusLine active={count >= 2} count={2} desc={set.bonus2.desc} />
        <BonusLine active={count >= 4} count={4} desc={set.bonus4.desc} />
        <BonusLine active={count >= 6} count={6} desc={set.bonus6.desc} />
      </div>
    </div>
  );
}

function BonusLine({ active, count, desc }: { active: boolean; count: number; desc: string }) {
  return (
    <div className={active ? "text-[#ffd76a] glow-gold" : "text-[#5a4a3a]"}>
      {active ? "●" : "○"} {count} 件：{desc}
    </div>
  );
}

function CharacterPreview({ classId }: { classId: "warrior" | "mage" | "assassin" }) {
  const cls = CLASSES[classId];
  return (
    <svg width={120} height={120} viewBox="0 0 16 16" style={{ imageRendering: "pixelated" }}>
      <ellipse cx="8" cy="15" rx="4" ry="1" fill="rgba(0,0,0,0.5)" />
      <rect x="5" y="10" width="2" height="3" fill="#2a2030" />
      <rect x="9" y="10" width="2" height="3" fill="#2a2030" />
      <rect x="4" y="6" width="8" height="5" fill={cls.color} />
      <rect x="4" y="6" width="8" height="1" fill={cls.accent} />
      <rect x="5" y="2" width="6" height="4" fill="#e0c0a0" />
      <rect x="4" y="1" width="8" height="2" fill={cls.accent} />
      <rect x="6" y="3" width="1" height="1" fill="#000" />
      <rect x="9" y="3" width="1" height="1" fill="#000" />
    </svg>
  );
}
