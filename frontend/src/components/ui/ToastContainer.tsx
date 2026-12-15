import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();

  return (
    <div className="fixed bottom-5 right-5 z-[100] flex max-w-sm flex-col gap-2.5">
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon =
            t.type === 'success' ? CheckCircle2 : t.type === 'error' ? AlertCircle : Info;
          const accent =
            t.type === 'success'
              ? 'text-emerald-400 border-emerald-500/40'
              : t.type === 'error'
              ? 'text-rose-400 border-rose-500/40'
              : 'text-[var(--blue)] border-[var(--blue)]/40';

          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 18, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.95 }}
              className={`neu-surface flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm ${accent}`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="flex-1 text-[var(--text-primary)]">{t.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
