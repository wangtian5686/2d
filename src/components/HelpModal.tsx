import { useGame } from "../store";

const KEY_ROWS: { keys: string; desc: string }[] = [
  { keys: "W A S D", desc: "角色移动" },
  { keys: "鼠标左键", desc: "普通攻击（按住连续攻击）" },
  { keys: "1 / 2 / 3 / 4", desc: "释放主动技能" },
  { keys: "Q E R F", desc: "技能快捷键（同 1-4）" },
  { keys: "B", desc: "打开 / 关闭背包" },
  { keys: "C", desc: "打开 / 关闭角色面板" },
  { keys: "K", desc: "打开 / 关闭技能树" },
  { keys: "ESC", desc: "暂停 / 关闭面板" },
];

const TIPS: { title: string; body: string; color: string }[] = [
  {
    title: "装备与品质",
    body: "装备按品质分为普通（白）→ 优秀（绿）→ 稀有（蓝）→ 史诗（紫）→ 传说（橙）。传说装备自带光晕动画， Boss 掉落必为传说。",
    color: "#ffae42",
  },
  {
    title: "套装加成",
    body: "集齐同套装 2/4/6 件可激活递增加成。蛮荒战甲适合战士，虚空法袍适合法师，暗影行者适合刺客。Boss 必掉对应套装部件。",
    color: "#c46bff",
  },
  {
    title: "强化与材料",
    body: "消耗金币与强化石可提升装备等级，每级 +10% 主属性。强化有失败概率，等级越高成功率越低。",
    color: "#ffd76a",
  },
  {
    title: "Boss 战",
    body: "每个区域有专属 Boss，击败后解锁下一区域。Boss 具有多阶段与独特技能机制。难度随玩家等级动态调整。",
    color: "#ff4500",
  },
  {
    title: "属性加点",
    body: "升级后获得 5 自由属性点 + 1 技能点。力量→攻击、敏捷→暴击/移速、智力→法力/元素、体力→生命/防御、幸运→掉落/暴击。",
    color: "#76ff03",
  },
];

export default function HelpModal() {
  const { setShowHelp } = useGame();
  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 anim-scale-in p-4"
      onClick={() => setShowHelp(false)}
    >
      <div className="panel p-6 w-[760px] max-w-[94vw] max-h-[88vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-display text-3xl text-center text-[#ffd76a] glow-gold mb-1">
          操作与玩法指南
        </h3>
        <div className="title-line w-72 mx-auto" />

        {/* 按键 */}
        <h4 className="font-display text-lg text-[#ffd76a] mt-4 mb-2">⌨ 按键操作</h4>
        <div className="grid grid-cols-2 gap-2">
          {KEY_ROWS.map((k) => (
            <div key={k.keys} className="flex items-center gap-3 bg-[#0e0a18] border border-[#2a2438] rounded px-3 py-2">
              <span className="font-pixel text-xs text-[#ffd76a] min-w-[80px]">{k.keys}</span>
              <span className="font-zh text-sm text-[#ccc]">{k.desc}</span>
            </div>
          ))}
        </div>

        {/* 玩法提示 */}
        <h4 className="font-display text-lg text-[#ffd76a] mt-6 mb-2">★ 核心玩法</h4>
        <div className="space-y-2">
          {TIPS.map((t) => (
            <div key={t.title} className="bg-[#0e0a18] border-l-2 rounded-r px-3 py-2" style={{ borderColor: t.color }}>
              <div className="font-zh text-sm mb-1" style={{ color: t.color }}>{t.title}</div>
              <div className="text-xs text-[#bbb] leading-relaxed font-zh">{t.body}</div>
            </div>
          ))}
        </div>

        <div className="flex justify-end mt-4">
          <button className="btn-gold" onClick={() => setShowHelp(false)}>开始征途</button>
        </div>
      </div>
    </div>
  );
}
