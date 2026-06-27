import { useEffect } from "react";
import { useGame } from "../store";
import ParticleBackground from "./ParticleBackground";

const SAVES_KEY = "realm_quest_saves_v1";

export default function MainMenu() {
  const { saveSlots, refreshSaves, setShowSaveSlots } = useGame();

  useEffect(() => {
    refreshSaves();
  }, [refreshSaves]);

  const hasSave = saveSlots.some((s) => s !== null);

  return (
    <div className="menu-bg relative w-screen h-screen overflow-hidden flex flex-col items-center justify-center">
      <ParticleBackground />

      {/* 装饰光环 */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
        <div className="w-[640px] h-[640px] rounded-full opacity-30"
          style={{
            background: "radial-gradient(circle, rgba(212,175,55,0.25) 0%, transparent 60%)",
            filter: "blur(20px)",
          }}
        />
      </div>

      <div className="relative z-10 flex flex-col items-center anim-fade-up">
        {/* 标题 */}
        <div className="text-center mb-2">
          <div className="font-pixel text-xs tracking-[0.4em] text-[#8a6e1f] mb-3">
            REALM QUEST
          </div>
          <h1 className="font-display text-7xl md:text-8xl mb-1 shimmer-text leading-none">
            幻境征途
          </h1>
          <div className="title-line w-96 max-w-[80vw] mx-auto" />
          <p className="font-zh text-base text-[#a89a6e] tracking-widest mt-2">
            暗黑奇幻动作角色扮演 · ARPG
          </p>
        </div>

        {/* 菜单按钮 */}
        <div className="flex flex-col gap-3 mt-10 w-72">
          <button
            className="btn-gold text-lg anim-fade-up"
            style={{ animationDelay: "0.15s" }}
            onClick={() => useGame.getState().setScene("create")}
          >
            ⚔ 开始新冒险
          </button>
          <button
            className="btn-gold text-lg anim-fade-up"
            style={{ animationDelay: "0.25s" }}
            disabled={!hasSave}
            onClick={() => setShowSaveSlots(true)}
          >
            📜 继续征途
          </button>
          <button
            className="btn-ghost anim-fade-up"
            style={{ animationDelay: "0.35s" }}
            onClick={() => useGame.getState().setShowHelp(true)}
          >
            ❓ 操作说明
          </button>
        </div>

        {/* 存档状态 */}
        <div className="mt-12 text-xs text-[#6a5a3a] font-zh text-center">
          {hasSave ? "检测到存档，可继续上次的征途" : "暂无存档，开始新的冒险吧"}
        </div>

        {/* 版本信息 */}
        <div className="absolute bottom-6 left-0 right-0 text-center text-xs text-[#3a3050] font-pixel">
          v1.0 · Single-File ARPG · 2026
        </div>
      </div>
    </div>
  );
}
