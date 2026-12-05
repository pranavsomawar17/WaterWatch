import React from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, BellRing, ExternalLink, MapPin, X } from 'lucide-react';
import { IssueCategory, IssuePriority } from '../../types';
import { Button, IssueCategoryIcon, PriorityBadge } from '../ui/Primitives';

export interface LiveIssueAlert {
  issueId: string;
  issueCode: string;
  sourceCode: string;
  sourceName: string;
  communityName: string;
  category: IssueCategory;
  priority: IssuePriority;
  description?: string | null;
  reportedAt: string;
  reporterName?: string | null;
}

export const NewIssuePopup: React.FC<{
  alerts: LiveIssueAlert[];
  onDismiss: (issueId: string) => void;
  onViewIssue: (issueId: string) => void;
}> = ({ alerts, onDismiss, onViewIssue }) => {
  const { t } = useTranslation();

  if (alerts.length === 0) return null;

  const current = alerts[0];
  const isCritical = current.priority === 'CRITICAL' || current.priority === 'HIGH';

  return (
    <div
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[420px] z-50 animate-in fade-in slide-in-from-bottom-4 duration-200 no-print"
      role="alertdialog"
      aria-live="assertive"
      aria-label={t('notifications.popupNewTitle')}
    >
      <div
        className={`rounded-xl border-2 bg-white dark:bg-neutral-900 overflow-hidden ${
          current.priority === 'CRITICAL'
            ? 'border-rose-500'
            : isCritical
              ? 'border-amber-500'
              : 'border-water-500'
        }`}
      >
        {/* Header Bar */}
        <div
          className={`flex items-center justify-between px-4 py-3 text-white ${
            current.priority === 'CRITICAL'
              ? 'bg-rose-600'
              : isCritical
                ? 'bg-amber-600'
                : 'bg-water-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {current.priority === 'CRITICAL' ? (
              <AlertTriangle className="h-5 w-5 animate-pulse shrink-0" />
            ) : (
              <BellRing className="h-5 w-5 animate-bounce shrink-0" />
            )}
            <span className="font-extrabold text-sm">
              {current.priority === 'CRITICAL'
                ? t('notifications.popupCriticalTitle')
                : t('notifications.popupNewTitle')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(current.issueId)}
            className="rounded-lg p-1 text-white/80 hover:bg-white/20 hover:text-white"
            aria-label={t('notifications.popupDismiss')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-lg bg-slate-100 dark:bg-neutral-800 px-2.5 py-1 text-xs font-extrabold text-slate-900 dark:text-neutral-100">
              {current.issueCode}
            </span>
            <PriorityBadge priority={current.priority} />
          </div>

          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-slate-100 dark:bg-neutral-800 p-2.5 text-water-700 dark:text-water-300 shrink-0">
              <IssueCategoryIcon category={current.category} className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-sm text-slate-900 dark:text-neutral-100">
                {t(`issueCategories.${current.category}`)}
              </p>
              <p className="text-xs font-semibold text-slate-700 dark:text-neutral-200 mt-0.5">
                {current.sourceName} ({current.sourceCode})
              </p>
              {current.communityName && (
                <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                  <MapPin className="h-3 w-3 shrink-0" />
                  {current.communityName}
                </p>
              )}
            </div>
          </div>

          {current.description && (
            <p className="rounded-xl bg-slate-50 dark:bg-neutral-800 px-3 py-2 text-xs text-slate-700 dark:text-neutral-200 line-clamp-2">
              “{current.description}”
            </p>
          )}

          {alerts.length > 1 && (
            <p className="text-[11px] font-semibold text-water-700 dark:text-water-400">
              {t('notifications.popupMoreQueued', { count: alerts.length - 1 })}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onDismiss(current.issueId)}
            >
              {t('notifications.popupDismiss')}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => onViewIssue(current.issueId)}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {t('notifications.popupViewIssue')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
