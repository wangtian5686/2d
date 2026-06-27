import { useState } from "react";
import { useGame } from "../store";
import { engine } from "../game/engine";
import { RARITY_COLORS, RARITY_NAMES, SLOT_NAMES, getSetBonus, SETS } from "../game/data";
import type { Equipment, EquipSlot } from "../game/types";
import ItemTooltip from "./ItemTooltip";

const FILTERS: { key: "all" | "weapon" | "armor" | "accessory"; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "weapon", label: "武器" },
  { key: "armor", label: "护甲" },
  { key: "accessory", label: "饰品" },
];

function categoryOf(slot: EquipSlot): "weapon" | "armor" | "accessory" {
  if (slot === "weapon") return "weapon";
  if (slot === "ring1" || slot === "ring2" || slot === "amulet") return "accessory";
  return "armor";
}

export default function InventoryPanel() {
  const snapshot = useGame((s) => s.snapshot);
  const closePanel = useGame((s) => s.closePanel);
  const setHoveredItem = useGame((s) => s.setHoveredItem);
  const hoveredItem = useGame((s) => s.hoveredItem);
  const hoveredAnchor = useGame((s) => s.hoveredItemAnchor);
  const [filter, setFilter] = useState<"all" | "weapon" | "armor" | "accessory">("all");
  const [selected, setSelected] = useState<Equipment | null>(null);

  if (!snapshot) return null;
  const p = snapshot.player;
  const items = p.inventory.filter((it) => filter === "all" || categoryOf(it.slot) === filter);

  const handleEquip = (it: Equipment) => {
    engine.equipItem(it);
    setSelected(null);
  };
  const handleDrop = (it: Equipment) => {
    if (!confirm(`丢弃 ${it.name}？`)) return;
    engine.dropItem(it);
    setSelected(null);
  };
  const handleEnhance = (it: Equipment) => {
    engine.enhanceItem(it);
  };

  // 当前装备槽映射（用于对比）
  const getCompare = (it: Equipment): Equipment | null => {
    if (it.slot === "ring1" || it.slot === "ring2") {
      return p.equipped.ring1 ?? p.equipped.ring2 ?? null;
    }
    return p.equipped[it.slot] ?? null;
  };

  // 计算套装 projected count
  const getProjectedSetCount = (it: Equipment): number => {
    if (!it.setId) return 0;
    const setDef = SETS[it.setId];
    if (!setDef) return 0;
    let count = 1; // 自己算 1
    for (const slot of Object.keys(p.equipped) as EquipSlot[]) {
      const eq = p.equipped[slot];
      if (eq && eq.setId === it.setId) count++;
    }
    // 如果是替换，则减去被替换的同套装
    const compare = getCompare(it);
    if (compare && compare.setId === it.setId) count--;
    return count;
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none">
      <div className="panel p-5 w-[1000px] max-w-[96vw] max-h-[92vh] flex flex-col pointer-events-auto anim-scale-in">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-3xl text-[#ffd76a] glow-gold">背包</h2>
          <div className="flex items-center gap-3 text-xs text-[#a89a6e]">
            <span className="font-zh">{items.length} / 30</span>
            <button className="btn-ghost" onClick={closePanel}>✕ 关闭</button>
          </div>
        </div>
        <div className="title-line" />

        <div className="grid grid-cols-[1fr_300px] gap-4 mt-3 flex-1 min-h-0">
          {/* 左：物品网格 */}
          <div className="flex flex-col min-h-0">
            <div className="flex gap-2 mb-3">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  className={`btn-ghost text-xs ${filter === f.key ? "!border-[#d4af37] !text-[#ffd76a]" : ""}`}
                  onClick={() => setFilter(f.key)}
                >
                  {f.label}
                </button>
              ))}
              <div className="ml-auto text-xs text-[#a89a6e] flex items-center gap-2 font-zh">
                💰 {p.gold}
              </div>
            </div>

            <div className="grid grid-cols-8 gap-2 overflow-y-auto pr-1 flex-1 content-start">
              {Array.from({ length: 30 }).map((_, i) => {
                const it = items[i];
                if (!it) {
                  return (
                    <div key={i} className="item-slot" />
                  );
                }
                const color = RARITY_COLORS[it.rarity];
                return (
                  <div
                    key={it.id}
                    className="item-slot relative"
                    style={{ borderColor: color, boxShadow: `0 0 6px ${color}55` }}
                    onMouseEnter={(e) => { setHoveredItem(it, { x: e.clientX, y: e.clientY }); setSelected(it); }}
                    onMouseLeave={() => { setHoveredItem(null); }}
                    onClick={() => setSelected(it)}
                    onDoubleClick={() => handleEquip(it)}
                    onContextMenu={(e) => { e.preventDefault(); handleDrop(it); }}
                  >
                    <span className="text-xl">{it.icon}</span>
                    {it.enhanceLevel > 0 && (
                      <span className="absolute -bottom-0.5 -right-0.5 text-[9px] text-[#ffd76a] bg-[#1a1428] border border-[#d4af37] rounded px-0.5 leading-tight">
                        +{it.enhanceLevel}
                      </span>
                    )}
                    {it.setId && (
                      <span className="absolute -top-0.5 -left-0.5 text-[10px] text-[#ffae42] leading-none">★</span>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="text-[10px] text-[#5a4a3a] mt-2 font-zh">
              双击装备 · 右键丢弃 · 悬停查看详情
            </div>
          </div>

          {/* 右：详情 */}
          <div className="bg-[#0a0814] border border-[#2a2438] rounded p-3 overflow-y-auto">
            {selected ? (
              <SelectedItemDetails
                item={selected}
                compare={getCompare(selected)}
                projectedSetCount={getProjectedSetCount(selected)}
                onEquip={() => handleEquip(selected)}
                onDrop={() => handleDrop(selected)}
                onEnhance={() => handleEnhance(selected)}
                gold={p.gold}
                stones={p.materials.enhanceStone}
              />
            ) : (
              <div className="text-center text-[#5a4a3a] py-12 font-zh text-sm">
                选择物品查看详情
              </div>
            )}
          </div>
        </div>

        {/* 悬停 tooltip */}
        {hoveredItem && hoveredAnchor && !selected && (
          <div
            className="fixed z-50 pointer-events-none"
            style={{
              left: Math.min(hoveredAnchor.x + 16, window.innerWidth - 280),
              top: Math.min(hoveredAnchor.y + 16, window.innerHeight - 280),
            }}
          >
            <ItemTooltip item={hoveredItem} compare={getCompare(hoveredItem)} projectedSetCount={getProjectedSetCount(hoveredItem)} />
          </div>
        )}
      </div>
    </div>
  );
}

function SelectedItemDetails({
  item, compare, projectedSetCount, onEquip, onDrop, onEnhance, gold, stones,
}: {
  item: Equipment;
  compare: Equipment | null;
  projectedSetCount: number;
  onEquip: () => void;
  onDrop: () => void;
  onEnhance: () => void;
  gold: number;
  stones: number;
}) {
  return (
    <div>
      <ItemTooltip item={item} compare={compare} projectedSetCount={projectedSetCount} />

      <div className="mt-3 space-y-2">
        <button
          className="btn-gold w-full text-sm py-2"
          onClick={onEquip}
        >
          ⚔ 装备
        </button>
        <button
          className="btn-ghost w-full text-sm"
          onClick={onEnhance}
          disabled={item.enhanceLevel >= 15}
        >
          🔨 强化 +{item.enhanceLevel} → +{item.enhanceLevel + 1}
          <span className="text-[10px] text-[#a89a6e] ml-2">
            (需 {50 * (item.enhanceLevel + 1) * (item.rarity === "legend" ? 3 : item.rarity === "epic" ? 2 : 1)}金 / {1 + Math.floor(item.enhanceLevel / 3)}石)
          </span>
        </button>
        <button
          className="btn-ghost w-full text-sm"
          style={{ color: "#ff5050", borderColor: "#5a2030" }}
          onClick={onDrop}
        >
          🗑 丢弃
        </button>
      </div>

      <div className="mt-3 text-[10px] text-[#5a4a3a] font-zh">
        当前金币：{gold}　强化石：{stones}
      </div>
    </div>
  );
}
