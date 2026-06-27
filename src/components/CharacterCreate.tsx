import { useState } from "react";
import { useGame } from "../store";
import { engine } from "../game/engine";
import { CLASSES } from "../game/data";
import type { ClassId } from "../game/types";
import ParticleBackground from "./ParticleBackground";
import { listSaves, saveToSlot, SAVE_VERSION } from "../game/save";

export default function CharacterCreate() {
  const [classId, setClassId] = useState<ClassId>("warrior");
  const [name, setName] = useState("");
  const [slot, setSlot] = useState(0);

  const slots = listSaves();

  const start = () => {
    // 选定存档槽
    const cls = CLASSES[classId];
    engine.newGame(classId, name || cls.title);
    // 保存到选择的槽
    const slotIdx = slot;
    engine.currentSlot = slotIdx;
    engine.saveGame();
    useGame.getState().refreshSaves();
  };

  return (
    <div className="menu-bg relative w-screen h-screen overflow-hidden flex flex-col items-center justify-center">
      <ParticleBackground />

      <div className="relative z-10 panel p-8 w-[920px] max-w-[94vw] anim-scale-in">
        <h2 className="font-display text-4xl text-center text-[#ffd76a] glow-gold mb-1">
          角色创建
        </h2>
        <div className="title-line w-72 mx-auto" />
        <p className="text-center text-sm text-[#a89a6e] mb-6 font-zh">
          选择你的觉醒者职业，迈出传奇第一步
        </p>

        {/* 职业选择 */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          {(Object.keys(CLASSES) as ClassId[]).map((id) => {
            const c = CLASSES[id];
            const active = classId === id;
            return (
              <button
                key={id}
                onClick={() => setClassId(id)}
                className="panel p-4 text-left transition-all duration-200 hover:scale-[1.02]"
                style={{
                  borderColor: active ? c.color : "#3a3050",
                  boxShadow: active
                    ? `0 0 24px ${c.color}80, inset 0 0 16px ${c.color}30`
                    : undefined,
                  transform: active ? "scale(1.03)" : undefined,
                }}
              >
                {/* 职业图标 - 像素绘制 */}
                <div className="flex justify-center mb-3">
                  <ClassIcon classId={id} size={64} />
                </div>
                <div className="font-display text-xl text-center mb-1" style={{ color: c.color }}>
                  {c.name}
                </div>
                <div className="text-xs text-center text-[#a89a6e] mb-2 font-zh">{c.title}</div>
                <div className="text-xs text-[#ccc] leading-relaxed font-zh mb-2 min-h-[3.5em]">
                  {c.desc}
                </div>
                <div className="text-[10px] text-[#8a7a5a] font-pixel grid grid-cols-5 gap-1 text-center pt-2 border-t border-[#2a2438]">
                  <div>
                    <div className="text-[#ff5050]">力</div>
                    <div>{c.baseStats.str}</div>
                  </div>
                  <div>
                    <div className="text-[#76ff03]">敏</div>
                    <div>{c.baseStats.agi}</div>
                  </div>
                  <div>
                    <div className="text-[#4fc3f7]">智</div>
                    <div>{c.baseStats.int}</div>
                  </div>
                  <div>
                    <div className="text-[#ffd76a]">体</div>
                    <div>{c.baseStats.vit}</div>
                  </div>
                  <div>
                    <div className="text-[#c46bff]">幸</div>
                    <div>{c.baseStats.luk}</div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* 名字 */}
        <div className="flex items-center gap-3 mb-4">
          <label className="font-zh text-sm text-[#a89a6e] w-20">角色名</label>
          <input
            type="text"
            maxLength={12}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={CLASSES[classId].title}
            className="flex-1 bg-[#0a0814] border border-[#3a3050] rounded px-3 py-2 text-[#ffd76a] font-zh focus:outline-none focus:border-[#d4af37] transition-colors"
          />
        </div>

        {/* 存档槽选择 */}
        <div className="mb-6">
          <div className="font-zh text-sm text-[#a89a6e] mb-2">选择存档槽</div>
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => {
              const s = slots[i];
              const active = slot === i;
              return (
                <button
                  key={i}
                  onClick={() => setSlot(i)}
                  className="panel p-3 text-left text-xs transition-all"
                  style={{
                    borderColor: active ? "#d4af37" : "#3a3050",
                    background: active ? "rgba(212,175,55,0.1)" : undefined,
                  }}
                >
                  <div className="font-pixel text-[10px] text-[#a89a6e] mb-1">SLOT {i + 1}</div>
                  {s ? (
                    <div>
                      <div className="text-[#ffd76a] font-zh">{s.player.name}</div>
                      <div className="text-[#8a7a5a]">
                        LV {s.player.level} · {s.player.classId === "warrior" ? "战士" : s.player.classId === "mage" ? "法师" : "刺客"}
                      </div>
                      <div className="text-[#5a4a3a] mt-1">
                        {new Date(s.updatedAt).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </div>
                  ) : (
                    <div className="text-[#5a4a3a] font-zh py-2">[ 空槽位 ]</div>
                  )}
                </button>
              );
            })}
          </div>
          {slots[slot] && (
            <div className="text-xs text-[#ff8080] mt-2 font-zh">
              ⚠ 该槽位已有存档，开始新游戏将覆盖
            </div>
          )}
        </div>

        {/* 按钮 */}
        <div className="flex gap-3 justify-end">
          <button className="btn-ghost" onClick={() => useGame.getState().setScene("menu")}>
            返回
          </button>
          <button className="btn-gold text-base" onClick={start}>
            ⚔ 开始冒险
          </button>
        </div>
      </div>
    </div>
  );
}

function ClassIcon({ classId, size }: { classId: ClassId; size: number }) {
  const color =
    classId === "warrior" ? "#d63030" : classId === "mage" ? "#4fc3f7" : "#76ff03";
  const accent =
    classId === "warrior" ? "#ff8a65" : classId === "mage" ? "#b388ff" : "#c46bff";
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" style={{ imageRendering: "pixelated" }}>
      {/* 影子 */}
      <ellipse cx="8" cy="15" rx="4" ry="1" fill="rgba(0,0,0,0.5)" />
      {/* 腿 */}
      <rect x="5" y="10" width="2" height="3" fill="#2a2030" />
      <rect x="9" y="10" width="2" height="3" fill="#2a2030" />
      {/* 身体 */}
      <rect x="4" y="6" width="8" height="5" fill={color} />
      <rect x="4" y="6" width="8" height="1" fill={accent} />
      {/* 头 */}
      <rect x="5" y="2" width="6" height="4" fill="#e0c0a0" />
      <rect x="4" y="1" width="8" height="2" fill={accent} />
      {/* 眼睛 */}
      <rect x="6" y="3" width="1" height="1" fill="#000" />
      <rect x="9" y="3" width="1" height="1" fill="#000" />
      {/* 武器 */}
      {classId === "warrior" && <rect x="12" y="6" width="2" height="6" fill="#cfcfcf" />}
      {classId === "mage" && (
        <>
          <rect x="12" y="4" width="1" height="9" fill="#8a6e1f" />
          <circle cx="12.5" cy="3.5" r="1.5" fill="#b388ff" />
        </>
      )}
      {classId === "assassin" && (
        <>
          <rect x="12" y="7" width="3" height="1" fill="#cfcfcf" />
          <rect x="12" y="9" width="3" height="1" fill="#cfcfcf" />
        </>
      )}
    </svg>
  );
}
