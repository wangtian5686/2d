import { useGame } from "../store";
import { engine } from "../game/engine";
import { deleteSlot, listSaves } from "../game/save";

export default function SaveSlotsModal() {
  const { saveSlots, refreshSaves, setShowSaveSlots } = useGame();

  const load = (i: number) => {
    const s = saveSlots[i];
    if (!s) return;
    engine.currentSlot = i;
    engine.loadGame(s, i);
    setShowSaveSlots(false);
  };

  const del = (i: number) => {
    if (!confirm(`确认删除存档槽 ${i + 1}？此操作不可撤销。`)) return;
    deleteSlot(i);
    refreshSaves();
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 anim-scale-in"
      onClick={() => setShowSaveSlots(false)}
    >
      <div className="panel p-6 w-[640px] max-w-[92vw]" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-display text-2xl text-center text-[#ffd76a] glow-gold mb-1">
          选择存档
        </h3>
        <div className="title-line w-48 mx-auto" />
        <div className="space-y-2 mt-4">
          {[0, 1, 2].map((i) => {
            const s = saveSlots[i];
            return (
              <div
                key={i}
                className="panel p-4 flex items-center justify-between"
                style={{ borderColor: s ? "#d4af37" : "#3a3050" }}
              >
                <div className="flex-1">
                  <div className="font-pixel text-xs text-[#a89a6e] mb-1">SLOT {i + 1}</div>
                  {s ? (
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="text-[#ffd76a] font-zh text-base">{s.player.name}</span>
                        <span className="text-xs px-2 py-0.5 rounded bg-[#2a2438] text-[#a89a6e]">
                          LV {s.player.level}
                        </span>
                        <span className="text-xs text-[#a89a6e]">
                          {s.player.classId === "warrior" ? "战士" : s.player.classId === "mage" ? "法师" : "刺客"}
                        </span>
                      </div>
                      <div className="text-xs text-[#6a5a3a] mt-1 font-zh">
                        {s.progress.currentZoneId === "twilight" ? "暮光森林" :
                         s.progress.currentZoneId === "lavaforge" ? "熔岩熔炉" :
                         s.progress.currentZoneId === "voidrift" ? "幽冥裂隙" : "深渊祭坛"}
                        {" · "}击败 Boss: {s.progress.clearedBossIds.length} / 4
                        {" · "}{s.player.gold} 金币
                      </div>
                      <div className="text-xs text-[#5a4a3a] mt-1">
                        {new Date(s.updatedAt).toLocaleString("zh-CN")}
                      </div>
                    </div>
                  ) : (
                    <div className="text-[#5a4a3a] font-zh py-2">[ 空槽位 ]</div>
                  )}
                </div>
                <div className="flex gap-2">
                  {s && (
                    <>
                      <button className="btn-ghost" onClick={() => load(i)}>读档</button>
                      <button
                        className="btn-ghost"
                        style={{ color: "#ff5050", borderColor: "#5a2030" }}
                        onClick={() => del(i)}
                      >
                        删除
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex justify-end mt-4">
          <button className="btn-ghost" onClick={() => setShowSaveSlots(false)}>关闭</button>
        </div>
      </div>
    </div>
  );
}
