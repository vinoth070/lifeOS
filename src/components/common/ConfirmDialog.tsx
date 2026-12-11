import React from 'react';
import { AlertCircle } from 'lucide-react';
import { useLanguage } from '../../i18n/language-context';

interface ConfirmDialogProps {
  open: boolean;
  title?: string;
  body?: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  body,
  confirmLabel,
  danger = true,
  onConfirm,
  onCancel,
}) => {
  const { t } = useLanguage();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141a16]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title || t.app.confirmDeleteTitle}
    >
      <div className="w-full max-w-md rounded-2xl bg-surface border border-natural p-6 shadow-natural-lg">
        <div className="flex items-start gap-3.5">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              danger
                ? 'bg-[#fceae7] dark:bg-[#451f1b] text-[#b43c2f] dark:text-[#f29b91]'
                : 'bg-accent-soft text-accent'
            }`}
          >
            <AlertCircle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-lg font-bold text-primary-natural">
              {title || t.app.confirmDeleteTitle}
            </h3>
            <p className="mt-1.5 text-sm text-secondary-natural leading-relaxed">
              {body || t.app.confirmDeleteBody}
            </p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-natural bg-subtle text-sm font-semibold text-primary-natural hover:opacity-90 transition-colors"
          >
            {t.app.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold text-white transition-colors ${
              danger
                ? 'bg-[#b43c2f] hover:bg-[#993025]'
                : 'btn-accent'
            }`}
          >
            {confirmLabel || t.app.delete}
          </button>
        </div>
      </div>
    </div>
  );
};
