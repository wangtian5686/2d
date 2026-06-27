import { useEffect } from "react";
import { useGame } from "./store";
import MainMenu from "./components/MainMenu";
import CharacterCreate from "./components/CharacterCreate";
import GameView from "./components/GameView";
import GameOverScreen from "./components/GameOverScreen";
import VictoryScreen from "./components/VictoryScreen";
import SaveSlotsModal from "./components/SaveSlotsModal";
import HelpModal from "./components/HelpModal";
import ToastStack from "./components/ToastStack";

export default function App() {
  const scene = useGame((s) => s.scene);
  const showSaveSlots = useGame((s) => s.showSaveSlots);
  const showHelp = useGame((s) => s.showHelp);
  const initEngine = useGame((s) => s.initEngine);

  useEffect(() => {
    initEngine();
  }, [initEngine]);

  return (
    <div className="w-screen h-screen overflow-hidden bg-[#07060d] no-select">
      {scene === "menu" && <MainMenu />}
      {scene === "create" && <CharacterCreate />}
      {(scene === "world" || scene === "boss") && <GameView />}
      {scene === "gameover" && (
        <>
          <GameView />
          <GameOverScreen />
        </>
      )}
      {scene === "victory" && (
        <>
          <GameView />
          <VictoryScreen />
        </>
      )}

      {/* 全局弹窗 */}
      {showSaveSlots && <SaveSlotsModal />}
      {showHelp && <HelpModal />}
      <ToastStack />
    </div>
  );
}
