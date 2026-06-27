import { useGame } from "../store";
import { engine } from "../game/engine";

export default function VictoryScreen() {
  const snapshot = useGame((s) => s.snapshot);

  const toMenu = () => {
    engine.returnToMenu();
    useGame.getState().setScene("menu");
  };

  const continueEndless = () => {
    engine.scene = "world";
    engine.resume();
    useGame.getState().setScene("world");
  };

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-50 overflow-hidden">
      {/* 胜利光环 */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full animate-pulse"
          style={{
            background: "radial-gradient(circle, rgba(255,215,106,0.3) 0%, transparent 60%)",
            filter: "blur(40px)",
          }}
        />
      </div>
      <div className="panel p-10 w-[640px] max-w-[92vw] text-center anim-scale-in relative z-10"
        style={{ borderColor: "#d4af37", boxShadow: "0 0 80px rgba(212, 175, 55, 0.6)" }}>
        <div className="font-pixel text-xs tracking-[0.4em] text-[#8a6e1f] mb-4">VICTORY</div>
        <h2 className="font-display text-7xl shimmer-text mb-2 leading-none">凯旋</h2>
        <div className="title-line w-72 mx-auto" />
        <p className="font-zh text-base text-[#ffd76a] mt-6 mb-2 glow-gold">
          深渊君主已被击败，世界重归光明。
        </p>
        <p className="font-zh text-sm text-[#a89a6e] mb-6">
          你的传奇将永远被吟游诗人传唱。
        </p>
        {snapshot && (
          <div className="bg-[#0a0814] border border-[#3a3050] rounded p-4 mb-6 grid grid-cols-2 gap-2 text-sm font-zh">
            <div className="text-[#a89a6e]">角色：<span className="text-[#ffd76a]">{snapshot.player.name}</span></div>
            <div className="text-[#a89a6e]">等级：<span className="text-[#ffd76a]">LV {snapshot.player.level}</span></div>
            <div className="text-[#a89a6e]">金币：<span className="text-[#ffd76a]">{snapshot.player.gold}</span></div>
            <div className="text-[#a89a6e]">击败 Boss：<span className="text-[#ffd76a]">4 / 4</span></div>
          </div>
        )}
        <div className="flex flex-col gap-3">
          <button className="btn-gold" onClick={continueEndless}>
            ⚔ 进入无尽模式
          </button>
          <button className="btn-ghost" onClick={toMenu}>
            返回主菜单
          </button>
        </div>
      </div>
    </div>
  );
}
