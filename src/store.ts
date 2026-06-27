// ============================================
// 幻境征途 · UI 状态管理
// ============================================
import { create } from "zustand";
import { engine } from "./game/engine";
import type { Equipment, EquipSlot, GameSnapshot, Toast } from "./game/types";
import { listSaves } from "./game/save";

export type PanelId = "character" | "inventory" | "skills" | "equipment" | null;

export interface UIState {
  scene: "menu" | "create" | "world" | "boss" | "gameover" | "victory";
  snapshot: GameSnapshot | null;
  panel: PanelId;
  toasts: Toast[];
  hoveredItem: Equipment | null;
  hoveredItemAnchor: { x: number; y: number } | null;
  compareItem: Equipment | null;
  pendingEquip: Equipment | null;
  showSaveSlots: boolean;
  saveSlots: ReturnType<typeof listSaves>;
  showHelp: boolean;
  bossWarning: string | null;
  paused: boolean;
  // 引擎事件回调注入
  initEngine: () => void;
  setScene: (s: UIState["scene"]) => void;
  openPanel: (p: PanelId) => void;
  closePanel: () => void;
  togglePanel: (p: NonNullable<PanelId>) => void;
  pushToast: (t: Toast) => void;
  removeToast: (id: number) => void;
  setHoveredItem: (item: Equipment | null, anchor?: { x: number; y: number } | null) => void;
  setPendingEquip: (item: Equipment | null) => void;
  refreshSaves: () => void;
  setShowSaveSlots: (v: boolean) => void;
  setShowHelp: (v: boolean) => void;
  setBossWarning: (s: string | null) => void;
  pause: () => void;
  resume: () => void;
}

let toastId = 0;

export const useGame = create<UIState>((set, get) => ({
  scene: "menu",
  snapshot: null,
  panel: null,
  toasts: [],
  hoveredItem: null,
  hoveredItemAnchor: null,
  compareItem: null,
  pendingEquip: null,
  showSaveSlots: false,
  saveSlots: listSaves(),
  showHelp: false,
  bossWarning: null,
  paused: false,

  initEngine: () => {
    engine.setEvents({
      onToast: (t) => get().pushToast(t),
      onLevelUp: () => {},
      onBossDefeated: () => {},
      onPlayerDeath: () => set({ scene: "gameover" }),
      onZoneChange: () => {},
    });
    engine.subscribe(() => {
      const snap = engine.getSnapshot();
      set((s) => ({
        snapshot: snap,
        scene: snap.scene,
        paused: snap.paused,
      }));
    });
  },

  setScene: (scene) => set({ scene }),
  openPanel: (p) => set({ panel: p }),
  closePanel: () => set({ panel: null }),
  togglePanel: (p) => set((s) => ({ panel: s.panel === p ? null : p })),

  pushToast: (t) => {
    const id = ++toastId;
    set((s) => ({ toasts: [...s.toasts, { ...t, id }] }));
    setTimeout(() => {
      get().removeToast(id);
    }, 3000);
  },
  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  setHoveredItem: (item, anchor = null) =>
    set({ hoveredItem: item, hoveredItemAnchor: anchor }),

  setPendingEquip: (item) => set({ pendingEquip: item }),

  refreshSaves: () => set({ saveSlots: listSaves() }),
  setShowSaveSlots: (v) => set({ showSaveSlots: v }),
  setShowHelp: (v) => set({ showHelp: v }),
  setBossWarning: (s) => set({ bossWarning: s }),
  pause: () => { engine.pause(); set({ paused: true }); },
  resume: () => { engine.resume(); set({ paused: false }); },
}));
