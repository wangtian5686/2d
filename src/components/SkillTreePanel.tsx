import { useState } from "react";
import { useGame } from "../store";
import { engine } from "../game/engine";
import { CLASSES, SKILL_NODES, SKILL_MAP } from "../game/data";
import type { ClassId, SkillNode } from "../game/types";

const TREE_TABS: { id: ClassId; name: string }[] = [
  { id: "warrior", name: "战士" },
  { id: "mage", name: "法师" },
  { id: "assassin", name: "刺客" },
];

export default function SkillTreePanel() {
  const snapshot = useGame((s) => s.snapshot);
  const closePanel = useGame((s) => s.closePanel);
  if (!snapshot) return null;
  const p = snapshot.player;
  const myTree = p.classId;
  const nodes = SKILL_NODES.filter((n) => n.tree === myTree);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none">
      <div className="panel p-5 w-[960px] max-w-[96vw] max-h-[92vh] flex flex-col pointer-events-auto anim-scale-in">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-3xl text-[#ffd76a] glow-gold">技能树</h2>
          <div className="flex items-center gap-3 text-xs text-[#a89a6e]">
            <span>剩余技能点：<span className="text-[#c46bff] font-pixel">{p.freeSkillPoints}</span></span>
            <button className="btn-ghost" onClick={closePanel}>✕ 关闭</button>
          </div>
        </div>
        <div className="title-line" />

        <div className="flex items-center gap-2 mt-3">
          <span className="text-xs text-[#a89a6e] font-zh">职业：</span>
          {TREE_TABS.map((t) => {
            const cls = CLASSES[t.id];
            const mine = myTree === t.id;
            return (
              <div
                key={t.id}
                className="px-3 py-1 rounded text-xs border flex items-center gap-2"
                style={{
                  borderColor: mine ? cls.color : "#3a3050",
                  background: mine ? `${cls.color}20` : "transparent",
                  color: mine ? cls.color : "#5a4a3a",
                  opacity: mine ? 1 : 0.4,
                }}
              >
                {t.name}
              </div>
            );
          })}
          <span className="text-xs text-[#5a4a3a] ml-2 font-zh">仅可学习本职业技能</span>
        </div>

        <div className="relative bg-[#0a0814] border border-[#2a2438] rounded mt-3 flex-1 min-h-[480px] overflow-hidden">
          {/* SVG 连线层 */}
          <svg className="absolute inset-0 w-full h-full" style={{ pointerEvents: "none" }}>
            {nodes.map((n) => {
              const learned = (p.skills[n.id] ?? 0) > 0;
              return n.requires.map((reqId) => {
                const req = SKILL_MAP[reqId];
                if (!req) return null;
                const x1 = req.pos.x * 140 + 80;
                const y1 = req.pos.y * 100 + 80;
                const x2 = n.pos.x * 140 + 80;
                const y2 = n.pos.y * 100 + 80;
                const reqLearned = (p.skills[reqId] ?? 0) > 0;
                const active = reqLearned && learned;
                return (
                  <line
                    key={`${reqId}-${n.id}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={active ? "#ffd76a" : reqLearned ? "#8a6e1f" : "#3a3050"}
                    strokeWidth={active ? 2 : 1.5}
                    strokeDasharray={reqLearned ? "0" : "4 4"}
                  />
                );
              });
            })}
          </svg>

          {/* 节点 */}
          {nodes.map((n) => {
            const lvl = p.skills[n.id] ?? 0;
            const learned = lvl > 0;
            const canLearn = p.freeSkillPoints > 0 &&
              n.requires.every((r) => (p.skills[r] ?? 0) > 0) &&
              (lvl === 0 || lvl < n.maxLevel);
            const isMaxed = lvl >= n.maxLevel;
            const locked = !n.requires.every((r) => (p.skills[r] ?? 0) > 0);

            return (
              <SkillNodeView
                key={n.id}
                node={n}
                level={lvl}
                learned={learned}
                canLearn={canLearn}
                isMaxed={isMaxed}
                locked={locked}
                onClick={() => engine.learnSkill(n.id)}
                isActiveSlot={engine.getActiveSkills().some((s) => s?.id === n.id)}
                onSetActive={() => {
                  const idx = engine.getActiveSkills().findIndex((s) => s === null);
                  if (idx >= 0) engine.setActiveSkill(idx, n.id);
                  else engine.setActiveSkill(0, n.id);
                }}
              />
            );
          })}
        </div>

        <div className="text-[10px] text-[#5a4a3a] mt-2 font-zh">
          点击节点学习/升级 · 已学技能自动加入技能槽（可在角色面板查看）
        </div>
      </div>
    </div>
  );
}

function SkillNodeView({
  node, level, learned, canLearn, isMaxed, locked, onClick, isActiveSlot, onSetActive,
}: {
  node: SkillNode;
  level: number;
  learned: boolean;
  canLearn: boolean;
  isMaxed: boolean;
  locked: boolean;
  onClick: () => void;
  isActiveSlot: boolean;
  onSetActive: () => void;
}) {
  const [hover, setHover] = useState(false);
  const x = node.pos.x * 140 + 80;
  const y = node.pos.y * 100 + 80;

  const borderColor = learned ? node.color : canLearn ? "#ffd76a" : locked ? "#3a3050" : "#5a4a3a";
  const bgOpacity = learned ? 1 : canLearn ? 0.5 : 0.2;

  return (
    <div
      className="absolute -translate-x-1/2 -translate-y-1/2"
      style={{ left: x, top: y }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <button
        className="relative w-16 h-16 rounded-full flex items-center justify-center transition-all duration-200"
        style={{
          border: `2px solid ${borderColor}`,
          background: `radial-gradient(circle, ${node.color}30, rgba(8,6,16,0.95))`,
          boxShadow: learned ? `0 0 16px ${node.color}80` : canLearn ? "0 0 8px #ffd76a80" : undefined,
          opacity: bgOpacity,
          cursor: canLearn ? "pointer" : "default",
        }}
        onClick={canLearn ? onClick : undefined}
        onContextMenu={(e) => { e.preventDefault(); if (learned) onSetActive(); }}
      >
        <span className="text-2xl" style={{ filter: locked ? "grayscale(1)" : "none" }}>{node.icon}</span>
        {/* 等级指示 */}
        {learned && (
          <span className="absolute -bottom-1 -right-1 bg-[#1a1428] border border-[#d4af37] rounded-full text-[10px] text-[#ffd76a] px-1 leading-tight">
            {level}/{node.maxLevel}
          </span>
        )}
        {/* 主动技能标记 */}
        {node.type === "active" && (
          <span className="absolute -top-1 -left-1 text-[8px] bg-[#1a1428] border border-[#5aa9ff] rounded text-[#5aa9ff] px-1 leading-tight">
            主动
          </span>
        )}
        {isActiveSlot && (
          <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-[8px] text-[#76ff03]">●</span>
        )}
      </button>

      {/* 标签 */}
      <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1 text-[10px] text-center whitespace-nowrap font-zh"
        style={{ color: learned ? node.color : "#6a5a3a" }}>
        {node.name}
      </div>

      {/* 悬停详情 */}
      {hover && (
        <div className="absolute z-50 left-full top-0 ml-2 w-[240px] panel p-3 text-xs anim-scale-in"
          style={{ borderColor: node.color }}>
          <div className="font-display text-sm mb-1" style={{ color: node.color }}>
            {node.icon} {node.name}
            {learned && <span className="text-[#ffd76a] ml-2">Lv.{level}</span>}
          </div>
          <div className="text-[10px] text-[#a89a6e] mb-2 font-zh">
            {node.type === "active" ? "主动技能" : "被动技能"}
            {node.cooldown ? ` · 冷却 ${node.cooldown}s` : ""}
            {node.mpCost ? ` · 法力 ${node.mpCost}` : ""}
          </div>
          <div className="text-xs text-[#ccc] leading-relaxed font-zh mb-2">{node.desc}</div>
          <div className="border-t border-[#2a2438] pt-2 text-[10px] font-zh">
            {isMaxed ? (
              <span className="text-[#ffd76a]">★ 已达满级</span>
            ) : learned ? (
              <span className="text-[#76ff03]">点击升级至 Lv.{level + 1}</span>
            ) : locked ? (
              <span className="text-[#ff5050]">需要前置技能</span>
            ) : canLearn ? (
              <span className="text-[#76ff03]">点击学习（消耗 1 技能点）</span>
            ) : (
              <span className="text-[#a89a6e]">技能点不足</span>
            )}
          </div>
          {learned && (
            <div className="text-[10px] text-[#5a4a3a] mt-1 font-zh">
              右键设为技能槽
            </div>
          )}
        </div>
      )}
    </div>
  );
}

