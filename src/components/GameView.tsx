import { useEffect, useRef } from "react";
import { useGame } from "../store";
import { engine } from "../game/engine";
import HUD from "./HUD";
import CharacterPanel from "./CharacterPanel";
import InventoryPanel from "./InventoryPanel";
import SkillTreePanel from "./SkillTreePanel";

export default function GameView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const panel = useGame((s) => s.panel);
  const paused = useGame((s) => s.paused);

  // 初始化 canvas 与引擎
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    engine.start(canvas);
    return () => engine.stop();
  }, []);

  // 监听全局按键（面板开关）
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "b") {
        e.preventDefault();
        useGame.getState().togglePanel("inventory");
      } else if (k === "c") {
        e.preventDefault();
        useGame.getState().togglePanel("character");
      } else if (k === "k") {
        e.preventDefault();
        useGame.getState().togglePanel("skills");
      } else if (k === "escape") {
        const s = useGame.getState();
        if (s.panel) s.closePanel();
        else if (s.paused) s.resume();
        else s.pause();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // 暂停时面板依然可操作
  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
        style={{ cursor: "crosshair" }}
      />

      {/* HUD（除 panel 外） */}
      <HUD />

      {/* 暂停遮罩 */}
      {paused && !panel && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-30">
          <div className="panel p-8 text-center anim-scale-in">
            <h2 className="font-display text-4xl text-[#ffd76a] glow-gold mb-2">已暂停</h2>
            <div className="title-line w-48 mx-auto" />
            <p className="text-sm text-[#a89a6e] mt-4 mb-6 font-zh">
              按 ESC 继续游戏
            </p>
            <div className="flex flex-col gap-2">
              <button className="btn-gold" onClick={() => useGame.getState().resume()}>继续</button>
              <button
                className="btn-ghost"
                onClick={() => {
                  engine.saveGame();
                  useGame.getState().pushToast({ id: Date.now(), text: "已保存", color: "#76ff03" });
                }}
              >
                💾 保存
              </button>
              <button
                className="btn-ghost"
                onClick={() => {
                  if (!confirm("返回主菜单？未保存进度将丢失。")) return;
                  engine.saveGame();
                  engine.returnToMenu();
                  useGame.getState().setScene("menu");
                }}
              >
                🏠 返回主菜单
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 面板 */}
      {panel === "character" && <CharacterPanel />}
      {panel === "inventory" && <InventoryPanel />}
      {panel === "skills" && <SkillTreePanel />}

      {/* 消息提示 */}
      <MessageOverlay />
    </div>
  );
}

function MessageOverlay() {
  const snapshot = useGame((s) => s.snapshot);
  if (!snapshot?.message) return null;
  return (
    <div className="absolute top-32 left-1/2 -translate-x-1/2 z-30 anim-fade-up pointer-events-none">
      <div className="panel px-6 py-3">
        <span className="font-display text-lg text-[#ffd76a] glow-gold">{snapshot.message}</span>
      </div>
    </div>
  );
}
