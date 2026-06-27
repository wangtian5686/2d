import { useGame } from "../store";
import { engine } from "../game/engine";
import { CLASSES, SKILL_MAP, ZONES } from "../game/data";
import type { Equipment } from "../game/types";

export default function HUD() {
  const snapshot = useGame((s) => s.snapshot);
  const panel = useGame((s) => s.panel);
  if (!snapshot) return null;
  const p = snapshot.player;
  const cls = CLASSES[p.classId];
  const zone = ZONES[snapshot.zoneId];

  const hpPct = (p.hp / p.maxHp) * 100;
  const mpPct = (p.mp / p.maxMp) * 100;
  const xpPct = (p.exp / p.expToNext) * 100;

  return (
    <>
      {/* 顶部：区域信息 */}
      <div className="fixed top-4 left-4 z-30 anim-fade-up">
        <div className="panel px-4 py-2 flex items-center gap-3">
          <div className="text-2xl">🗺</div>
          <div>
            <div className="font-display text-lg text-[#ffd76a] glow-gold leading-tight">{zone.name}</div>
            <div className="text-[10px] text-[#a89a6e] font-zh">{zone.sub} · 推荐 LV {zone.recommendedLevel}</div>
          </div>
        </div>
      </div>

      {/* 顶部右侧：玩家信息 */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-30 anim-fade-up">
        <div className="panel px-4 py-1.5 flex items-center gap-3">
          <ClassBadge classId={p.classId} />
          <div className="text-sm">
            <span className="font-zh text-[#ffd76a]">{p.name}</span>
            <span className="text-xs text-[#a89a6e] ml-2">LV {p.level}</span>
          </div>
          <div className="text-xs text-[#ffd76a] flex items-center gap-1 ml-2">
            <span>💰</span>{p.gold}
          </div>
          {p.freeStatPoints > 0 && (
            <div className="text-xs text-[#76ff03] anim-float ml-1">+{p.freeStatPoints}属性</div>
          )}
          {p.freeSkillPoints > 0 && (
            <div className="text-xs text-[#c46bff] anim-float ml-1">+{p.freeSkillPoints}技能</div>
          )}
        </div>
      </div>

      {/* 左下：HP/MP/XP 球 */}
      <div className="fixed bottom-6 left-6 z-30 anim-fade-up flex items-end gap-3">
        <Orb label="HP" value={p.hp} max={p.maxHp} pct={hpPct} color="#d63030" glowColor="#ff5050" />
        <Orb label="MP" value={p.mp} max={p.maxMp} pct={mpPct} color="#2b6cff" glowColor="#5aa9ff" />
        <div className="flex flex-col gap-1 ml-1">
          {/* XP 条 */}
          <div className="w-44">
            <div className="flex justify-between text-[10px] text-[#a89a6e] font-pixel mb-0.5">
              <span>XP</span><span>{Math.floor(p.exp)}/{p.expToNext}</span>
            </div>
            <div className="bar-track h-2">
              <div className="bar-fill" style={{ width: `${xpPct}%`, background: "linear-gradient(90deg, #ffd76a, #ff8a65)" }} />
            </div>
          </div>
          {/* 状态 */}
          <div className="flex gap-1 mt-1">
            {p.statuses.map((s, i) => (
              <StatusIcon key={i} type={s.type} stacks={s.stacks} />
            ))}
          </div>
        </div>
      </div>

      {/* 右下：技能栏 */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 anim-fade-up">
        <SkillBar />
      </div>

      {/* 右下角：菜单按钮 */}
      <div className="fixed bottom-6 right-6 z-30 flex flex-col gap-2">
        <button
          className="btn-ghost flex items-center gap-1"
          onClick={() => useGame.getState().togglePanel("inventory")}
        >
          🎒 背包 <span className="text-[10px] text-[#a89a6e]">B</span>
        </button>
        <div className="flex gap-2">
          <button
            className="btn-ghost flex items-center gap-1"
            onClick={() => useGame.getState().togglePanel("character")}
          >
            👤 <span className="text-[10px] text-[#a89a6e]">C</span>
          </button>
          <button
            className="btn-ghost flex items-center gap-1"
            onClick={() => useGame.getState().togglePanel("skills")}
          >
            🌳 <span className="text-[10px] text-[#a89a6e]">K</span>
          </button>
          <button
            className="btn-ghost"
            onClick={() => {
              engine.saveGame();
              useGame.getState().pushToast({ id: Date.now(), text: "已保存", color: "#76ff03" });
            }}
          >
            💾
          </button>
          <button
            className="btn-ghost"
            onClick={() => useGame.getState().pause()}
          >
            ⏸
          </button>
        </div>
      </div>

      {/* FPS 显示 */}
      <div className="fixed top-4 right-[210px] z-30 text-[10px] text-[#5a4a3a] font-pixel">
        {snapshot.fps} FPS · {snapshot.monsterCount} 怪
      </div>

      {/* Boss 血条 */}
      {snapshot.boss && <BossBar />}
    </>
  );
}

function ClassBadge({ classId }: { classId: "warrior" | "mage" | "assassin" }) {
  const cls = CLASSES[classId];
  return (
    <div
      className="w-7 h-7 rounded-full flex items-center justify-center text-xs"
      style={{ background: cls.color, boxShadow: `0 0 8px ${cls.color}` }}
    >
      {classId === "warrior" ? "⚔" : classId === "mage" ? "✦" : "✷"}
    </div>
  );
}

function Orb({ label, value, max, pct, color, glowColor }: {
  label: string; value: number; max: number; pct: number; color: string; glowColor: string;
}) {
  return (
    <div className="relative">
      <div
        className="w-20 h-20 rounded-full border-2 flex items-end justify-center overflow-hidden"
        style={{
          borderColor: color,
          background: "radial-gradient(circle at 50% 30%, #1a1428, #050308)",
          boxShadow: `0 0 16px ${color}80, inset 0 0 12px rgba(0,0,0,0.7)`,
        }}
      >
        <div
          className="w-full transition-all duration-300"
          style={{
            height: `${pct}%`,
            background: `linear-gradient(180deg, ${glowColor}, ${color})`,
            boxShadow: `inset 0 4px 6px rgba(255,255,255,0.3)`,
          }}
        />
        {/* 高光 */}
        <div className="absolute top-1 left-3 w-6 h-3 rounded-full bg-white/30 blur-sm pointer-events-none" />
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <div className="font-pixel text-[9px]" style={{ color: glowColor }}>{label}</div>
        <div className="font-pixel text-[10px] text-white" style={{ textShadow: "0 0 4px #000" }}>
          {Math.max(0, Math.floor(value))}
        </div>
      </div>
    </div>
  );
}

function StatusIcon({ type, stacks }: { type: string; stacks: number }) {
  const map: Record<string, { icon: string; color: string }> = {
    burn: { icon: "🔥", color: "#ff6b35" },
    chill: { icon: "❄", color: "#4fc3f7" },
    shock: { icon: "⚡", color: "#b388ff" },
    stun: { icon: "💫", color: "#ffd76a" },
    bleed: { icon: "🩸", color: "#d63030" },
  };
  const m = map[type] ?? { icon: "?", color: "#fff" };
  return (
    <div
      className="w-6 h-6 rounded flex items-center justify-center text-xs"
      style={{ background: "rgba(0,0,0,0.6)", border: `1px solid ${m.color}` }}
      title={`${type} x${stacks}`}
    >
      {m.icon}
    </div>
  );
}

function SkillBar() {
  const snapshot = useGame((s) => s.snapshot);
  if (!snapshot) return null;
  const activeSkills = engine.getActiveSkills();
  const keys = ["1", "2", "3", "4"];
  return (
    <div className="flex gap-2">
      {activeSkills.map((sk, i) => (
        <SkillSlot
          key={i}
          skill={sk}
          hotkey={keys[i]}
          cooldown={sk ? (snapshot.skillCooldowns[sk.id] ?? 0) : 0}
        />
      ))}
    </div>
  );
}

function SkillSlot({ skill, hotkey, cooldown }: {
  skill: ReturnType<typeof engine.getActiveSkills>[number];
  hotkey: string;
  cooldown: number;
}) {
  if (!skill) {
    return (
      <div className="w-14 h-14 panel flex items-center justify-center" style={{ borderColor: "#3a3050", opacity: 0.5 }}>
        <span className="text-[#3a3050] text-xs">空</span>
      </div>
    );
  }
  const cdPct = skill.cooldown ? Math.min(100, (cooldown / skill.cooldown) * 100) : 0;
  return (
    <div
      className="w-14 h-14 panel relative flex items-center justify-center cursor-pointer"
      style={{ borderColor: skill.color }}
      title={`${skill.name} (${hotkey})\n${skill.desc}`}
    >
      <span className="text-2xl" style={{ filter: cdPct > 0 ? "grayscale(1)" : "none" }}>{skill.icon}</span>
      {/* 冷却遮罩 */}
      {cdPct > 0 && (
        <div
          className="absolute inset-0 bg-black/70 flex items-center justify-center"
          style={{ clipPath: `polygon(0 ${100 - cdPct}%, 100% ${100 - cdPct}%, 100% 100%, 0 100%)` }}
        >
          <span className="font-pixel text-xs text-[#ffd76a]">{cooldown.toFixed(1)}</span>
        </div>
      )}
      {/* 快捷键 */}
      <div className="absolute -top-1 -right-1 w-4 h-4 bg-[#1a1428] border border-[#d4af37] rounded text-[10px] flex items-center justify-center text-[#ffd76a]">
        {hotkey}
      </div>
      {/* 法力消耗 */}
      {skill.mpCost && (
        <div className="absolute -bottom-1 left-1 text-[9px] text-[#5aa9ff] font-pixel">
          {skill.mpCost}
        </div>
      )}
    </div>
  );
}

function BossBar() {
  const snapshot = useGame((s) => s.snapshot);
  if (!snapshot?.boss) return null;
  const b = snapshot.boss;
  const pct = (b.hp / b.maxHp) * 100;
  return (
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 anim-fade-up w-[640px] max-w-[90vw]">
      <div className="text-center mb-1">
        <span className="font-display text-xl text-[#ff5050] glow-red">{b.name}</span>
        <span className="text-xs text-[#a89a6e] ml-2 font-zh">{b.title}</span>
      </div>
      <div className="flex items-center gap-2">
        {/* 阶段指示 */}
        <div className="flex flex-col gap-0.5">
          {Array.from({ length: b.phases }).map((_, i) => (
            <div
              key={i}
              className="w-2 h-3 rounded-sm"
              style={{
                background: i < b.phase ? "#ff4500" : "#3a2030",
                boxShadow: i < b.phase ? "0 0 6px #ff4500" : undefined,
              }}
            />
          ))}
        </div>
        {/* 血条 */}
        <div className="flex-1 bar-track h-5" style={{ borderColor: "#ff4500" }}>
          <div
            className="bar-fill transition-all duration-300"
            style={{
              width: `${pct}%`,
              background: "linear-gradient(90deg, #5a1010, #ff3030, #ff8050)",
            }}
          />
        </div>
      </div>
      <div className="text-center text-xs text-[#ff8080] mt-0.5 font-pixel">
        {Math.max(0, Math.ceil(b.hp))} / {Math.ceil(b.maxHp)}
      </div>
    </div>
  );
}
