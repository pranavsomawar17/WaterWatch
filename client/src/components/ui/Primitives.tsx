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
      className="inline-flex items-center rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-0.5"
      role="group"
      aria-label="Language selector"
    >
      {langs.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => setAppLanguage(l.code)}
          className={cn(
            'px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors min-h-[32px]',
            current === l.code
              ? 'bg-water-700 text-white'
              : 'text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800'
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
      'rounded-xl border-2 border-slate-400/80 dark:border-neutral-600 bg-white dark:bg-[#1C1C1C]',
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
      'bg-water-700 hover:bg-water-800 text-white border border-water-800 disabled:opacity-50',
    secondary:
      'bg-emerald-700 hover:bg-emerald-800 text-white border border-emerald-800 disabled:opacity-50',
    outline:
      'border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-800 disabled:opacity-50',
    danger:
      'bg-rose-700 hover:bg-rose-800 text-white border border-rose-800 disabled:opacity-50',
    ghost:
      'text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800 disabled:opacity-50',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs min-h-[34px]',
    md: 'px-4 py-2 text-sm min-h-[42px]',
    lg: 'px-5 py-3 text-base min-h-[48px]',
  };
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-water-500 focus:ring-offset-1 cursor-pointer',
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 no-print">
      <div
        className={cn(
          'w-full max-h-[92vh] overflow-y-auto rounded-xl border-2 border-slate-300 dark:border-[#404040] bg-white dark:bg-[#1C1C1C]',
          maxWidth
        )}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b-2 border-slate-200 dark:border-[#333333] bg-white dark:bg-[#1C1C1C] px-5 py-4">
          <h3 className="text-lg font-bold text-slate-900 dark:text-neutral-100">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-transparent p-1.5 text-slate-500 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800"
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
      <p className="text-sm text-slate-600 dark:text-neutral-200 mb-6">{body}</p>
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
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-neutral-700 bg-slate-50/50 dark:bg-neutral-900/40 px-6 py-12 text-center">
      <Droplets className="h-10 w-10 text-water-500 mb-3 opacity-80" />
      <p className="text-base font-semibold text-slate-800 dark:text-neutral-100">
        {title || t('app.noData')}
      </p>
      {description && (
        <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-neutral-300">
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
    OPERATIONAL: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    LIMITED_SERVICE: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    NEEDS_INSPECTION: 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
    UNDER_REPAIR: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    OUT_OF_SERVICE: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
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
    REPORTED: 'bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    CONFIRMED: 'bg-orange-50 text-orange-800 border border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
    ASSIGNED: 'bg-sky-50 text-sky-800 border border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    REPAIR_IN_PROGRESS: 'bg-sky-100 text-sky-900 border border-sky-300 dark:bg-sky-900/50 dark:text-sky-200 dark:border-sky-700',
    RESOLVED: 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    UNABLE_TO_RESOLVE: 'bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
    REJECTED: 'bg-neutral-100 text-neutral-700 border border-neutral-300 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700',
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
    LOW: 'bg-slate-100 text-slate-700 dark:bg-neutral-800 dark:text-neutral-200',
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
    ASSIGNED: 'bg-sky-50 text-sky-800 border border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    IN_PROGRESS: 'bg-sky-100 text-sky-900 border border-sky-300 dark:bg-sky-900/50 dark:text-sky-200 dark:border-sky-700',
    COMPLETED: 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    UNABLE_TO_COMPLETE: 'bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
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
