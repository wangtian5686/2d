import { useGame } from "../store";
import { engine } from "../game/engine";

export default function GameOverScreen() {
  const snapshot = useGame((s) => s.snapshot);

  const revive = () => {
    engine.respawn();
  };

  const toMenu = () => {
    engine.returnToMenu();
    useGame.getState().setScene("menu");
  };

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-50">
      <div className="panel p-8 w-[480px] max-w-[92vw] text-center anim-scale-in"
        style={{ borderColor: "#5a2030", boxShadow: "0 0 60px rgba(214, 48, 48, 0.5)" }}>
        <div className="font-pixel text-xs tracking-[0.4em] text-[#5a2030] mb-4">YOU DIED</div>
        <h2 className="font-display text-6xl text-[#ff5050] glow-red mb-2">陨落</h2>
        <div className="title-line w-48 mx-auto" />
        <p className="font-zh text-sm text-[#a89a6e] mt-4 mb-6">
          你的征途暂告一段落，但传奇并未终结。<br />
          {snapshot && (
            <span className="text-xs text-[#6a5a3a]">
              {snapshot.player.name} · LV {snapshot.player.level} · {snapshot.player.gold} 金币
            </span>
          )}
        </p>
        <div className="flex flex-col gap-3">
          <button className="btn-gold" onClick={revive}>
            🕯 就地复活（损失 10% 金币）
          </button>
          <button className="btn-ghost" onClick={toMenu}>
            返回主菜单
          </button>
        </div>
      </div>
    </div>
  );
}
