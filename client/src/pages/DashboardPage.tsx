import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Droplets,
  MapPin,
  Wrench,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import {
  Card,
  IssueStatusBadge,
  LoadingState,
  PriorityBadge,
  RepairStatusBadge,
} from '../components/ui/Primitives';
import { IssuePriority, IssueStatus, RepairStatus } from '../types';

interface DashboardResponse {
  metrics: {
    totalWaterSources: number;
    operationalSources: number;
    limitedServiceSources: number;
    needsInspectionSources: number;
    underRepairSources: number;
    outOfServiceSources: number;
    openIssues: number;
    criticalIssues: number;
    pendingRepairs: number;
    completedRepairs: number;
    upcomingInspections: number;
    overdueInspections: number;
  };
  geographicSummary: Array<{
    id: string;
    name: string;
    nameHi?: string | null;
    nameMr?: string | null;
    block?: string | null;
    district?: string | null;
    totalSources: number;
    operationalSources: number;
    openIssues: number;
  }>;
  activityFeed: {
    recentIssues: Array<{
      id: string;
      issueCode: string;
      category: string;
      priority: IssuePriority;
      status: IssueStatus;
      reportedAt: string;
      waterSource: { sourceCode: string; name: string; communityName: string };
    }>;
    recentRepairs: Array<{
      id: string;
      repairCode: string;
      status: RepairStatus;
      updatedAt: string;
      assignedWorker: { fullName: string };
      waterSource: { sourceCode: string; name: string };
    }>;
    recentInspections: Array<{
      id: string;
      inspectionCode: string;
      status: string;
      result?: string | null;
      scheduledDate: string;
      waterSource: { sourceCode: string; name: string };
    }>;
  };
}

export const DashboardPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = () => {
    apiRequest<DashboardResponse>('/api/analytics/dashboard', { cacheKey: 'dashboard' })
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
    window.addEventListener('waterwatch:synced', loadDashboard);
    window.addEventListener('waterwatch:issue-created', loadDashboard);
    return () => {
      window.removeEventListener('waterwatch:synced', loadDashboard);
      window.removeEventListener('waterwatch:issue-created', loadDashboard);
    };
  }, []);

  if (loading) return <LoadingState />;
  if (!data) return null;

  const { metrics, geographicSummary, activityFeed } = data;
  const lang = i18n.language.slice(0, 2);

  const operationalPct =
    metrics.totalWaterSources > 0
      ? Math.round((metrics.operationalSources / metrics.totalWaterSources) * 100)
      : 0;

  const secondaryStats = [
    {
      label: t('dashboard.limitedService'),
      value: metrics.limitedServiceSources,
      icon: AlertCircle,
      accent: 'text-amber-700 dark:text-amber-300',
      to: '/app/sources?status=LIMITED_SERVICE',
    },
    {
      label: t('dashboard.needsInspection'),
      value: metrics.needsInspectionSources,
      icon: ClipboardCheck,
      accent: 'text-amber-700 dark:text-amber-300',
      to: '/app/sources?status=NEEDS_INSPECTION',
    },
    {
      label: t('dashboard.underRepair'),
      value: metrics.underRepairSources,
      icon: Wrench,
      accent: 'text-sky-700 dark:text-sky-300',
      to: '/app/sources?status=UNDER_REPAIR',
    },
    {
      label: t('dashboard.outOfService'),
      value: metrics.outOfServiceSources,
      icon: AlertTriangle,
      accent: 'text-rose-700 dark:text-rose-300',
      to: '/app/sources?status=OUT_OF_SERVICE',
    },
    {
      label: t('dashboard.criticalIssues'),
      value: metrics.criticalIssues,
      icon: AlertTriangle,
      accent: 'text-rose-700 dark:text-rose-300',
      to: '/app/issues?priority=CRITICAL',
    },
    {
      label: t('dashboard.completedRepairs'),
      value: metrics.completedRepairs,
      icon: CheckCircle2,
      accent: 'text-emerald-700 dark:text-emerald-300',
      to: '/app/repairs',
    },
    {
      label: t('dashboard.upcomingInspections'),
      value: metrics.upcomingInspections,
      icon: CalendarClock,
      accent: 'text-sky-700 dark:text-sky-300',
      to: '/app/inspections',
    },
    {
      label: t('dashboard.overdueInspections'),
      value: metrics.overdueInspections,
      icon: AlertTriangle,
      accent: 'text-amber-700 dark:text-amber-300',
      to: '/app/inspections',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="border-b-[3px] border-slate-400/80 dark:border-neutral-600 pb-4">
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-neutral-100 tracking-tight">
          {t('dashboard.title')}
        </h1>
        <p className="text-sm text-slate-600 dark:text-neutral-300 mt-0.5">
          {t('dashboard.subtitle')}
        </p>
      </div>

      {/* Primary 4 Hero KPIs — 4-column layout even on mobile */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-4">
        <Link to="/app/sources" className="block group min-w-0">
          <Card className="h-full overflow-hidden hover:border-slate-700 dark:hover:border-neutral-200 transition-colors">
            <div className="p-2 sm:p-4 flex items-start justify-between gap-1 border-b-2 border-slate-300 dark:border-neutral-700">
              <div className="min-w-0">
                <p className="text-[9px] sm:text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-neutral-300 leading-tight break-words">
                  {t('dashboard.totalSources')}
                </p>
                <p className="mt-1 sm:mt-1.5 text-lg sm:text-3xl font-extrabold text-slate-900 dark:text-neutral-100">
                  {metrics.totalWaterSources}
                </p>
              </div>
              <div className="hidden sm:flex rounded-lg border-2 border-slate-200 dark:border-[#3D3D3D] bg-slate-100 dark:bg-[#262626] p-2 text-water-700 dark:text-sky-400">
                <Droplets className="h-5 w-5" />
              </div>
            </div>
            <div className="px-2 py-1.5 sm:px-4 sm:py-3 bg-slate-100/80 dark:bg-[#262626]">
              <div className="flex items-center justify-between text-[9px] sm:text-xs text-slate-700 dark:text-neutral-300 mb-1 sm:mb-1.5 gap-1">
                <span className="truncate">{t('dashboard.operational')}</span>
                <span className="font-bold text-slate-900 dark:text-neutral-100 shrink-0">
                  {operationalPct}%
                </span>
              </div>
              <div className="h-1.5 sm:h-2 w-full rounded-full bg-slate-200 dark:bg-[#3A3A3A] overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500"
                  style={{ width: `${operationalPct}%` }}
                />
              </div>
            </div>
          </Card>
        </Link>

        <Link to="/app/sources?status=OPERATIONAL" className="block group min-w-0">
          <Card className="h-full overflow-hidden hover:border-slate-700 dark:hover:border-neutral-200 transition-colors">
            <div className="p-2 sm:p-4 flex items-start justify-between gap-1 border-b-2 border-slate-300 dark:border-neutral-700">
              <div className="min-w-0">
                <p className="text-[9px] sm:text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-neutral-300 leading-tight break-words">
                  {t('dashboard.operational')}
                </p>
                <p className="mt-1 sm:mt-1.5 text-lg sm:text-3xl font-extrabold text-emerald-700 dark:text-emerald-400">
                  {metrics.operationalSources}
                </p>
              </div>
              <div className="hidden sm:flex rounded-lg border-2 border-emerald-200 dark:border-[#3D3D3D] bg-emerald-50 dark:bg-[#262626] p-2 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
              </div>
            </div>
            <div className="px-2 py-1.5 sm:px-4 sm:py-3 bg-slate-100/80 dark:bg-[#262626] text-[9px] sm:text-xs text-slate-700 dark:text-neutral-300 flex items-center justify-between gap-1">
              <span className="truncate">
                {metrics.operationalSources}/{metrics.totalWaterSources}
                <span className="hidden sm:inline">
                  {' '}
                  {t('dashboard.sourcesCount').toLowerCase()}
                </span>
              </span>
              <ArrowUpRight className="hidden sm:block h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            </div>
          </Card>
        </Link>

        <Link to="/app/issues" className="block group min-w-0">
          <Card className="h-full overflow-hidden hover:border-slate-700 dark:hover:border-neutral-200 transition-colors">
            <div className="p-2 sm:p-4 flex items-start justify-between gap-1 border-b-2 border-slate-300 dark:border-neutral-700">
              <div className="min-w-0">
                <p className="text-[9px] sm:text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-neutral-300 leading-tight break-words">
                  {t('dashboard.openIssues')}
                </p>
                <p className="mt-1 sm:mt-1.5 text-lg sm:text-3xl font-extrabold text-slate-900 dark:text-neutral-100">
                  {metrics.openIssues}
                </p>
              </div>
              <div className="hidden sm:flex rounded-lg border-2 border-amber-200 dark:border-[#3D3D3D] bg-amber-50 dark:bg-[#262626] p-2 text-amber-700 dark:text-amber-400">
                <AlertCircle className="h-5 w-5" />
              </div>
            </div>
            <div className="px-2 py-1.5 sm:px-4 sm:py-3 bg-slate-100/80 dark:bg-[#262626] flex items-center justify-between text-[9px] sm:text-xs gap-1">
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-1.5 sm:px-2 py-0.5 font-semibold truncate ${
                  metrics.criticalIssues > 0
                    ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-[#171717] dark:text-rose-400 dark:border-rose-700'
                    : 'bg-white text-slate-600 border-slate-200 dark:bg-[#171717] dark:text-neutral-300 dark:border-[#3A3A3A]'
                }`}
              >
                <AlertTriangle className="hidden sm:block h-3 w-3 shrink-0" />
                <span className="truncate">
                  {t('dashboard.criticalIssues')}: {metrics.criticalIssues}
                </span>
              </span>
              <ArrowUpRight className="hidden sm:block h-3.5 w-3.5 text-slate-500 dark:text-neutral-300 shrink-0" />
            </div>
          </Card>
        </Link>

        <Link to="/app/repairs" className="block group min-w-0">
          <Card className="h-full overflow-hidden hover:border-slate-700 dark:hover:border-neutral-200 transition-colors">
            <div className="p-2 sm:p-4 flex items-start justify-between gap-1 border-b-2 border-slate-300 dark:border-neutral-700">
              <div className="min-w-0">
                <p className="text-[9px] sm:text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-neutral-300 leading-tight break-words">
                  {t('dashboard.pendingRepairs')}
                </p>
                <p className="mt-1 sm:mt-1.5 text-lg sm:text-3xl font-extrabold text-slate-900 dark:text-neutral-100">
                  {metrics.pendingRepairs}
                </p>
              </div>
              <div className="hidden sm:flex rounded-lg border-2 border-sky-200 dark:border-[#3D3D3D] bg-sky-50 dark:bg-[#262626] p-2 text-sky-700 dark:text-sky-400">
                <Wrench className="h-5 w-5" />
              </div>
            </div>
            <div className="px-2 py-1.5 sm:px-4 sm:py-3 bg-slate-100/80 dark:bg-[#262626] flex items-center justify-between text-[9px] sm:text-xs gap-1">
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-1.5 sm:px-2 py-0.5 font-semibold truncate ${
                  metrics.overdueInspections > 0
                    ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-[#171717] dark:text-amber-300 dark:border-amber-700'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#171717] dark:text-emerald-400 dark:border-[#3A3A3A]'
                }`}
              >
                <span className="truncate">
                  {t('dashboard.overdueInspections')}: {metrics.overdueInspections}
                </span>
              </span>
              <ArrowUpRight className="hidden sm:block h-3.5 w-3.5 text-slate-500 dark:text-neutral-300 shrink-0" />
            </div>
          </Card>
        </Link>
      </div>

      {/* Compact Bordered Status Grid — 4 columns on mobile, 8 on desktop */}
      <div className="grid grid-cols-4 lg:grid-cols-8 gap-1.5 sm:gap-2.5">
        {secondaryStats.map((s) => {
          const Icon = s.icon;
          return (
            <Link key={s.label} to={s.to} className="min-w-0">
              <div className="rounded-xl border-2 border-slate-400/80 dark:border-neutral-600 bg-white dark:bg-[#1C1C1C] hover:border-slate-700 dark:hover:border-neutral-200 p-2 sm:px-3 sm:py-2.5 transition-colors h-full flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1 border-b-2 border-slate-200 dark:border-neutral-700 pb-1 sm:pb-1.5">
                  <span className="text-[9px] sm:text-[11px] font-semibold leading-tight text-slate-600 dark:text-neutral-300 break-words">
                    {s.label}
                  </span>
                  <Icon className={`hidden sm:block h-3.5 w-3.5 shrink-0 ${s.accent}`} />
                </div>
                <p className="mt-1.5 sm:mt-2 text-base sm:text-xl font-extrabold text-slate-900 dark:text-neutral-100">
                  {s.value}
                </p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Geographic Summary */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b-2 border-slate-300 dark:border-neutral-600 bg-slate-100/80 dark:bg-[#262626]">
          <h2 className="text-base font-bold text-slate-900 dark:text-neutral-100 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-water-700 dark:text-sky-400" />
            {t('dashboard.villageSummary')}
          </h2>
          <Link
            to="/app/map"
            className="text-xs font-semibold text-water-700 hover:underline dark:text-sky-400"
          >
            {t('nav.map')} →
          </Link>
        </div>

        <div className="p-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {geographicSummary.map((c) => {
            const label =
              lang === 'hi' && c.nameHi
                ? c.nameHi
                : lang === 'mr' && c.nameMr
                  ? c.nameMr
                  : c.name;
            const pct =
              c.totalSources > 0
                ? Math.round((c.operationalSources / c.totalSources) * 100)
                : 0;
            const barColor =
              pct >= 75
                ? 'bg-emerald-600 dark:bg-emerald-500'
                : pct >= 40
                  ? 'bg-amber-500'
                  : 'bg-rose-600 dark:bg-rose-500';
            const badgeTone =
              pct >= 75
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#171717] dark:text-emerald-400 dark:border-emerald-700'
                : pct >= 40
                  ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-[#171717] dark:text-amber-300 dark:border-amber-700'
                  : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-[#171717] dark:text-rose-400 dark:border-rose-700';

            return (
              <div
                key={c.id}
                className="rounded-xl border-2 border-slate-300 dark:border-neutral-600 bg-slate-100/70 dark:bg-[#262626] overflow-hidden"
              >
                <div className="p-3.5 flex items-start justify-between gap-2 border-b-2 border-slate-300/80 dark:border-neutral-700">
                  <div>
                    <p className="font-bold text-sm text-slate-900 dark:text-neutral-100">
                      {label}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-neutral-300">
                      {[c.block, c.district].filter(Boolean).join(', ')}
                    </p>
                  </div>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-xs font-bold ${badgeTone}`}
                  >
                    {pct}%
                  </span>
                </div>

                <div className="px-3.5 py-3 space-y-2.5">
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-neutral-700 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-neutral-300">
                    <span>
                      {t('dashboard.sourcesCount')}:{' '}
                      <strong className="text-slate-900 dark:text-neutral-100">
                        {c.totalSources}
                      </strong>
                    </span>
                    <span>
                      {t('dashboard.operationalCount')}:{' '}
                      <strong className="text-emerald-700 dark:text-emerald-400">
                        {c.operationalSources}
                      </strong>
                    </span>
                    <span>
                      {t('dashboard.openIssuesCount')}:{' '}
                      <strong
                        className={
                          c.openIssues > 0
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-slate-700 dark:text-neutral-200'
                        }
                      >
                        {c.openIssues}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Activity Feeds with Crisp 2px Darker Internal Borders */}
      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3.5 border-b-2 border-slate-300 dark:border-neutral-600 bg-slate-100/80 dark:bg-[#262626]">
            <h3 className="font-bold text-sm text-slate-900 dark:text-neutral-100">
              {t('dashboard.recentIssues')}
            </h3>
            <Link
              to="/app/issues"
              className="text-xs font-semibold text-water-700 hover:underline dark:text-sky-400"
            >
              {t('app.all')} →
            </Link>
          </div>
          <div className="divide-y-2 divide-slate-300/80 dark:divide-neutral-700">
            {activityFeed.recentIssues.map((iss) => (
              <Link
                key={iss.id}
                to={`/app/issues?issueId=${encodeURIComponent(iss.id)}`}
                className="block p-3.5 text-xs space-y-1.5 hover:bg-slate-100/70 dark:hover:bg-[#262626] transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-water-700 dark:text-sky-400">
                    {iss.issueCode}
                  </span>
                  <PriorityBadge priority={iss.priority} />
                </div>
                <p className="font-semibold text-slate-800 dark:text-neutral-100">
                  {iss.waterSource.name} ({iss.waterSource.sourceCode})
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-neutral-300">
                    {t(`issueCategories.${iss.category}`)}
                  </span>
                  <IssueStatusBadge status={iss.status} />
                </div>
              </Link>
            ))}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3.5 border-b-2 border-slate-300 dark:border-neutral-600 bg-slate-100/80 dark:bg-[#262626]">
            <h3 className="font-bold text-sm text-slate-900 dark:text-neutral-100">
              {t('dashboard.recentRepairs')}
            </h3>
            <Link
              to="/app/repairs"
              className="text-xs font-semibold text-water-700 hover:underline dark:text-sky-400"
            >
              {t('app.all')} →
            </Link>
          </div>
          <div className="divide-y-2 divide-slate-300/80 dark:divide-neutral-700">
            {activityFeed.recentRepairs.map((rep) => (
              <div key={rep.id} className="p-3.5 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-neutral-100">
                    {rep.repairCode}
                  </span>
                  <RepairStatusBadge status={rep.status} />
                </div>
                <p className="font-semibold text-slate-800 dark:text-neutral-200">
                  {rep.waterSource.name} ({rep.waterSource.sourceCode})
                </p>
                <p className="text-slate-500 dark:text-neutral-300">
                  {rep.assignedWorker.fullName}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3.5 border-b-2 border-slate-300 dark:border-neutral-600 bg-slate-100/80 dark:bg-[#262626]">
            <h3 className="font-bold text-sm text-slate-900 dark:text-neutral-100">
              {t('dashboard.recentInspections')}
            </h3>
            <Link
              to="/app/inspections"
              className="text-xs font-semibold text-water-700 hover:underline dark:text-sky-400"
            >
              {t('app.all')} →
            </Link>
          </div>
          <div className="divide-y-2 divide-slate-300/80 dark:divide-neutral-700">
            {activityFeed.recentInspections.map((ins) => (
              <div key={ins.id} className="p-3.5 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-neutral-100">
                    {ins.inspectionCode}
                  </span>
                  <span className="rounded-md border border-slate-200 bg-slate-100 text-slate-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 px-2 py-0.5 text-[11px] font-semibold">
                    {t(`inspectionStatuses.${ins.status}`)}
                  </span>
                </div>
                <p className="font-semibold text-slate-800 dark:text-neutral-200">
                  {ins.waterSource.name} ({ins.waterSource.sourceCode})
                </p>
                <p className="text-slate-500 dark:text-neutral-300">
                  {new Date(ins.scheduledDate).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
