import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Filter,
  Gauge,
  Hammer,
  Loader2,
  MapPin,
  Pipette,
  ShieldAlert,
  Waves,
  Wrench,
  X,
} from 'lucide-react';
import { setAppLanguage, SupportedLang } from '../../i18n';
import {
  InspectionResult,
  IssueCategory,
  IssuePriority,
  IssueStatus,
  RepairStatus,
  WaterSourceStatus,
  WaterSourceType,
} from '../../types';

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ');
}

export const LanguageSwitcher: React.FC<{ compact?: boolean }> = ({ compact }) => {
  const { i18n } = useTranslation();
  const current = (i18n.language || 'en').slice(0, 2) as SupportedLang;

  const langs: Array<{ code: SupportedLang; short: string; full: string }> = [
    { code: 'en', short: 'EN', full: 'English' },
    { code: 'hi', short: 'हिं', full: 'हिन्दी' },
    { code: 'mr', short: 'मर', full: 'मराठी' },
  ];

  return (
    <div
      className="inline-flex items-center rounded-full border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#161618] p-0.5 shadow-sm"
      role="group"
      aria-label="Language selector"
    >
      {langs.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => setAppLanguage(l.code)}
          className={cn(
            'px-2.5 py-1 text-xs font-semibold rounded-full transition-colors min-h-[30px]',
            current === l.code
              ? 'bg-[var(--role-accent,#0d5c75)] text-white shadow-sm'
              : 'text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
          )}
          title={l.full}
        >
          {compact ? l.short : l.full}
        </button>
      ))}
    </div>
  );
};

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => (
  <div
    className={cn(
      'rounded-3xl border border-slate-200/80 dark:border-zinc-800/90 bg-white dark:bg-[#151517] shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)]',
      className
    )}
  >
    {children}
  </div>
);

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}) => {
  const variants = {
    primary:
      'bg-[var(--role-accent,#0d5c75)] hover:bg-[var(--role-accent-hover,#0f4c61)] text-white shadow-sm disabled:opacity-50',
    secondary:
      'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm disabled:opacity-50',
    outline:
      'border border-slate-200 dark:border-zinc-700 bg-white dark:bg-[#1a1a1d] text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 disabled:opacity-50',
    danger:
      'bg-rose-600 hover:bg-rose-700 text-white shadow-sm disabled:opacity-50',
    ghost:
      'text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-50',
  };
  const sizes = {
    sm: 'px-3.5 py-1.5 text-xs min-h-[34px]',
    md: 'px-4 py-2 text-sm min-h-[40px]',
    lg: 'px-5 py-3 text-base min-h-[48px]',
  };
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--role-accent,#0d5c75)] focus:ring-offset-1 cursor-pointer',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, maxWidth = 'max-w-2xl', children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm no-print">
      <div
        className={cn(
          'w-full max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl',
          maxWidth
        )}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-5 py-4 backdrop-blur">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  body: string;
  confirmLabel?: string;
  danger?: boolean;
}> = ({ open, onClose, onConfirm, title, body, confirmLabel, danger }) => {
  const { t } = useTranslation();
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">{body}</p>
      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>
          {t('app.cancel')}
        </Button>
        <Button
          variant={danger ? 'danger' : 'primary'}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel || t('app.confirm')}
        </Button>
      </div>
    </Modal>
  );
};

export const LoadingState: React.FC<{ label?: string }> = ({ label }) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-500">
      <Loader2 className="h-8 w-8 animate-spin text-water-600 mb-3" />
      <p className="text-sm font-medium">{label || t('app.loading')}</p>
    </div>
  );
};

export const EmptyState: React.FC<{
  title?: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40 px-6 py-12 text-center">
      <Droplets className="h-10 w-10 text-water-500 mb-3 opacity-80" />
      <p className="text-base font-semibold text-slate-800 dark:text-slate-200">
        {title || t('app.noData')}
      </p>
      {description && (
        <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};

export const SourceStatusBadge: React.FC<{ status: WaterSourceStatus }> = ({ status }) => {
  const { t } = useTranslation();
  const styles: Record<WaterSourceStatus, string> = {
    OPERATIONAL: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    LIMITED_SERVICE: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    NEEDS_INSPECTION: 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
    UNDER_REPAIR: 'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
    OUT_OF_SERVICE: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  };
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold', styles[status])}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {t(`sourceStatuses.${status}`)}
    </span>
  );
};

export const IssueStatusBadge: React.FC<{ status: IssueStatus }> = ({ status }) => {
  const { t } = useTranslation();
  const styles: Record<IssueStatus, string> = {
    REPORTED: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    CONFIRMED: 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300',
    ASSIGNED: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
    REPAIR_IN_PROGRESS: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
    RESOLVED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    UNABLE_TO_RESOLVE: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
    REJECTED: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400',
  };
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', styles[status])}>
      {t(`issueStatuses.${status}`)}
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: IssuePriority }> = ({ priority }) => {
  const { t } = useTranslation();
  const styles: Record<IssuePriority, string> = {
    LOW: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    MEDIUM: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
    HIGH: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    CRITICAL: 'bg-rose-600 text-white',
  };
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold', styles[priority])}>
      {priority === 'CRITICAL' && <AlertTriangle className="h-3 w-3" />}
      {t(`issuePriorities.${priority}`)}
    </span>
  );
};

export const RepairStatusBadge: React.FC<{ status: RepairStatus }> = ({ status }) => {
  const { t } = useTranslation();
  const styles: Record<RepairStatus, string> = {
    ASSIGNED: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
    IN_PROGRESS: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
    COMPLETED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    UNABLE_TO_COMPLETE: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
  };
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', styles[status])}>
      {t(`repairStatuses.${status}`)}
    </span>
  );
};

export const InspectionResultBadge: React.FC<{ result: InspectionResult }> = ({ result }) => {
  const { t } = useTranslation();
  const styles: Record<InspectionResult, string> = {
    SATISFACTORY: 'bg-emerald-100 text-emerald-800',
    MINOR_ISSUES: 'bg-amber-100 text-amber-800',
    MAJOR_ISSUES: 'bg-orange-100 text-orange-800',
    UNSAFE_NON_FUNCTIONAL: 'bg-rose-600 text-white',
  };
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', styles[result])}>
      {t(`inspectionResults.${result}`)}
    </span>
  );
};

export function SourceTypeIcon({
  type,
  className = 'h-4 w-4',
}: {
  type: WaterSourceType;
  className?: string;
}) {
  switch (type) {
    case 'HAND_PUMP':
      return <Wrench className={className} />;
    case 'WELL':
      return <Waves className={className} />;
    case 'COMMUNITY_TAP':
      return <Droplets className={className} />;
    case 'WATER_TANK':
      return <Gauge className={className} />;
    case 'BOREHOLE':
      return <MapPin className={className} />;
    case 'PIPELINE':
      return <Pipette className={className} />;
    case 'WATER_TREATMENT_POINT':
      return <Filter className={className} />;
    default:
      return <CheckCircle2 className={className} />;
  }
}

export function IssueCategoryIcon({
  category,
  className = 'h-5 w-5',
}: {
  category: IssueCategory;
  className?: string;
}) {
  switch (category) {
    case 'NO_WATER':
      return <Droplets className={className} />;
    case 'LOW_FLOW':
      return <Gauge className={className} />;
    case 'LEAK':
      return <Waves className={className} />;
    case 'BROKEN_PUMP':
      return <Wrench className={className} />;
    case 'UNSAFE_APPEARANCE':
      return <ShieldAlert className={className} />;
    case 'PHYSICAL_DAMAGE':
      return <Hammer className={className} />;
    default:
      return <AlertTriangle className={className} />;
  }
}
