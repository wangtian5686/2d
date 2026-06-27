import { useGame } from "../store";
import type { Toast } from "../game/types";

export default function ToastStack() {
  const toasts = useGame((s) => s.toasts);
  return (
    <div className="fixed bottom-32 right-6 flex flex-col-reverse gap-2 pointer-events-none z-40">
      {toasts.map((t) => (
        <ToastCard key={t.id} toast={t} />
      ))}
    </div>
  );
}

function ToastCard({ toast }: { toast: Toast }) {
  return (
    <div
      className="panel px-4 py-2 anim-scale-in flex items-center gap-2 min-w-[200px]"
      style={{ borderColor: toast.color }}
    >
      <div className="w-1.5 h-1.5 rounded-full" style={{ background: toast.color, boxShadow: `0 0 8px ${toast.color}` }} />
      <span className="font-zh text-sm" style={{ color: toast.color }}>
        {toast.text}
      </span>
    </div>
  );
}
