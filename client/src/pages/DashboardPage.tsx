import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { apiRequest } from '../lib/api';
import {
  Card,
  LoadingState,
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

  const unifiedActions = useMemo(() => {
    if (!data) return [];
    const items: Array<{
      id: string;
      dotColor: string;
      title: string;
      subtitle: string;
      date: string;
      to: string;
    }> = [];

    for (const iss of data.activityFeed.recentIssues) {
      items.push({
        id: `iss-${iss.id}`,
        dotColor:
          iss.priority === 'CRITICAL'
            ? 'bg-rose-500'
            : iss.status === 'RESOLVED'
              ? 'bg-lime-400'
              : 'bg-orange-400',
        title: `${iss.issueCode} • ${t(`issueCategories.${iss.category}`)}`,
        subtitle: `${iss.waterSource.name} (${t(`issueStatuses.${iss.status}`)})`,
        date: iss.reportedAt,
        to: `/app/issues?issueId=${iss.id}`,
      });
    }

    for (const rep of data.activityFeed.recentRepairs) {
      items.push({
        id: `rep-${rep.id}`,
        dotColor: rep.status === 'COMPLETED' ? 'bg-lime-400' : 'bg-blue-500',
        title: `${rep.repairCode} • ${t(`repairStatuses.${rep.status}`)}`,
        subtitle: `${rep.waterSource.name} — ${rep.assignedWorker.fullName}`,
        date: rep.updatedAt,
        to: '/app/repairs',
      });
    }

    for (const ins of data.activityFeed.recentInspections) {
      items.push({
        id: `ins-${ins.id}`,
        dotColor: ins.status === 'COMPLETED' ? 'bg-emerald-500' : 'bg-sky-400',
        title: `${ins.inspectionCode} • ${t(`inspectionStatuses.${ins.status}`)}`,
        subtitle: ins.waterSource.name,
        date: ins.scheduledDate,
        to: '/app/inspections',
      });
    }

    return items
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 7);
  }, [data, t]);

  if (loading) return <LoadingState />;
  if (!data) return null;

  const { metrics, geographicSummary } = data;
  const lang = i18n.language.slice(0, 2);

  const total = Math.max(1, metrics.totalWaterSources);
  const workingPct = Math.round((metrics.operationalSources / total) * 100);
  const attentionCount = metrics.limitedServiceSources + metrics.needsInspectionSources;
  const downCount = metrics.underRepairSources + metrics.outOfServiceSources;

  const repairTotal = Math.max(1, metrics.pendingRepairs + metrics.completedRepairs);
  const pendingBarH = Math.max(24, Math.round((metrics.pendingRepairs / repairTotal) * 76));
  const doneBarH = Math.max(24, Math.round((metrics.completedRepairs / repairTotal) * 76));

  const inspectionMax = Math.max(
    1,
    metrics.upcomingInspections + metrics.overdueInspections + metrics.needsInspectionSources
  );

  // Build simple 20-dot visual matrix for Open vs Critical issues
  const issueDots = Array.from({ length: 20 }, (_, i) => {
    if (i < metrics.criticalIssues) return 'bg-rose-500';
    if (i < metrics.openIssues) return 'bg-orange-400';
    return 'bg-slate-200 dark:bg-zinc-800';
  });

  const filterChips = [
    { label: t('dashboard.totalSources'), count: metrics.totalWaterSources, to: '/app/sources', active: true },
    { label: t('dashboard.operational'), count: metrics.operationalSources, to: '/app/sources?status=OPERATIONAL' },
    { label: t('dashboard.openIssues'), count: metrics.openIssues, to: '/app/issues' },
    { label: t('dashboard.pendingRepairs'), count: metrics.pendingRepairs, to: '/app/repairs' },
    { label: t('dashboard.overdueInspections'), count: metrics.overdueInspections, to: '/app/inspections' },
  ];

  return (
    <div className="space-y-5">
      {/* Minimal Header + Pill Count Chips */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {t('dashboard.title')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
            {t('dashboard.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filterChips.map((chip) => (
            <Link
              key={chip.label}
              to={chip.to}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all hover:scale-[1.02] ${
                chip.active
                  ? 'border-slate-900 bg-white text-slate-900 dark:border-zinc-500 dark:bg-[#1a1a1e] dark:text-white shadow-xs'
                  : 'border-slate-200/90 bg-white/80 text-slate-600 dark:border-zinc-800 dark:bg-[#151517] dark:text-zinc-300'
              }`}
            >
              <span>{chip.label}</span>
              <span className="rounded-full bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 text-[11px] font-bold">
                {chip.count}
              </span>
            </Link>
          ))}
        </div>
      </div>

      {/* Row 1: 4 Minimal Visual Bento Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Dark Contrast Health Card (like reference Image 2 dark highlight) */}
        <Link to="/app/sources" className="group block">
          <div className="h-full rounded-3xl bg-[#131417] dark:bg-[#18191d] border border-zinc-800 p-5 text-white flex flex-col justify-between transition-transform group-hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-400">
                {t('dashboard.operational')}
              </span>
              <ArrowUpRight className="h-4 w-4 text-zinc-500 group-hover:text-lime-400 transition-colors" />
            </div>

            <div className="my-4">
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-extrabold tracking-tight tabular-nums">
                  {workingPct}%
                </span>
                <span className="text-xs font-semibold text-lime-400">
                  {metrics.operationalSources}/{metrics.totalWaterSources}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 mt-1">
                {t('dashboard.totalSources')}
              </p>
            </div>

            {/* Clean Stacked Pill Bar */}
            <div className="space-y-2">
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-800 gap-0.5 p-0.5">
                {metrics.operationalSources > 0 && (
                  <div
                    className="rounded-full bg-lime-400"
                    style={{ width: `${(metrics.operationalSources / total) * 100}%` }}
                  />
                )}
                {attentionCount > 0 && (
                  <div
                    className="rounded-full bg-orange-400"
                    style={{ width: `${(attentionCount / total) * 100}%` }}
                  />
                )}
                {downCount > 0 && (
                  <div
                    className="rounded-full bg-rose-500"
                    style={{ width: `${(downCount / total) * 100}%` }}
                  />
                )}
              </div>
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-lime-400" />
                  {metrics.operationalSources}
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-orange-400" />
                  {attentionCount}
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-rose-500" />
                  {downCount}
                </span>
              </div>
            </div>
          </div>
        </Link>

        {/* Card 2: Open Issues + Dot Matrix */}
        <Link to="/app/issues" className="group block">
          <Card className="h-full p-5 flex flex-col justify-between transition-transform group-hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
                {t('dashboard.openIssues')}
              </span>
              {metrics.criticalIssues > 0 ? (
                <span className="rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 px-2.5 py-0.5 text-[11px] font-bold">
                  {metrics.criticalIssues} {t('issuePriorities.CRITICAL')}
                </span>
              ) : (
                <ArrowUpRight className="h-4 w-4 text-slate-400" />
              )}
            </div>

            <div className="my-3 flex items-baseline gap-2">
              <span className="text-4xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white">
                {metrics.openIssues}
              </span>
              <span className="text-xs text-slate-500">
                {t('dashboard.criticalIssues')}: {metrics.criticalIssues}
              </span>
            </div>

            {/* Clean Visual Block Grid (inspired by Image 2 Weekly Clicks matrix) */}
            <div className="grid grid-cols-10 gap-1.5 pt-1">
              {issueDots.map((color, idx) => (
                <span key={idx} className={`h-3 rounded-sm ${color}`} />
              ))}
            </div>
          </Card>
        </Link>

        {/* Card 3: Repairs Overview (inspired by Image 3 week/month/year pill bars) */}
        <Link to="/app/repairs" className="group block">
          <Card className="h-full p-5 flex flex-col justify-between transition-transform group-hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
                {t('nav.repairs')}
              </span>
              <ArrowUpRight className="h-4 w-4 text-slate-400" />
            </div>

            <div className="my-2 flex items-baseline gap-2">
              <span className="text-4xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white">
                {metrics.pendingRepairs}
              </span>
              <span className="text-xs font-semibold text-emerald-600">
                + {metrics.completedRepairs} {t('repairStatuses.COMPLETED')}
              </span>
            </div>

            <div className="flex items-end gap-2.5 h-20 pt-2">
              <div className="flex-1 flex flex-col items-center gap-1">
                <div
                  className="w-full rounded-xl bg-orange-400 transition-all"
                  style={{ height: `${pendingBarH}px` }}
                />
                <span className="text-[10px] font-semibold text-slate-500 truncate max-w-full">
                  {t('dashboard.pendingRepairs')}
                </span>
              </div>
              <div className="flex-1 flex flex-col items-center gap-1">
                <div
                  className="w-full rounded-xl bg-lime-400 transition-all"
                  style={{ height: `${doneBarH}px` }}
                />
                <span className="text-[10px] font-semibold text-slate-500 truncate max-w-full">
                  {t('dashboard.completedRepairs')}
                </span>
              </div>
              <div className="flex-1 flex flex-col items-center gap-1">
                <div
                  className="w-full rounded-xl bg-blue-500 transition-all"
                  style={{
                    height: `${Math.max(
                      20,
                      Math.round((metrics.underRepairSources / total) * 76)
                    )}px`,
                  }}
                />
                <span className="text-[10px] font-semibold text-slate-500 truncate max-w-full">
                  {t('dashboard.underRepair')}
                </span>
              </div>
            </div>
          </Card>
        </Link>

        {/* Card 4: Inspections Overview */}
        <Link to="/app/inspections" className="group block">
          <Card className="h-full p-5 flex flex-col justify-between transition-transform group-hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
                {t('nav.inspections')}
              </span>
              {metrics.overdueInspections > 0 ? (
                <span className="rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 px-2.5 py-0.5 text-[11px] font-bold">
                  {metrics.overdueInspections} {t('inspections.overdueBadge')}
                </span>
              ) : (
                <ArrowUpRight className="h-4 w-4 text-slate-400" />
              )}
            </div>

            <div className="my-2 flex items-baseline gap-2">
              <span className="text-4xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white">
                {metrics.upcomingInspections}
              </span>
              <span className="text-xs text-slate-500">
                {t('dashboard.upcomingInspections')}
              </span>
            </div>

            {/* Clean Capsule Indicators */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2 text-xs">
                <span className="w-20 text-[11px] text-slate-500 truncate">
                  {t('dashboard.upcomingInspections')}
                </span>
                <div className="flex-1 h-2.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-500"
                    style={{
                      width: `${Math.round(
                        (metrics.upcomingInspections / inspectionMax) * 100
                      )}%`,
                    }}
                  />
                </div>
                <span className="w-5 text-right font-bold tabular-nums">
                  {metrics.upcomingInspections}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-20 text-[11px] text-slate-500 truncate">
                  {t('dashboard.overdueInspections')}
                </span>
                <div className="flex-1 h-2.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-rose-500"
                    style={{
                      width: `${Math.round(
                        (metrics.overdueInspections / inspectionMax) * 100
                      )}%`,
                    }}
                  />
                </div>
                <span className="w-5 text-right font-bold tabular-nums">
                  {metrics.overdueInspections}
                </span>
              </div>
            </div>
          </Card>
        </Link>
      </div>

      {/* Row 2: Simple Village Status Timeline + Plain-Language Last Actions */}
      <div className="grid lg:grid-cols-12 gap-4">
        {/* Village Summary Pill Bars (7 cols) */}
        <Card className="p-5 lg:col-span-7 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MapPin className="h-4 w-4 text-slate-400" />
              {t('dashboard.villageSummary')}
            </h2>
            <Link
              to="/app/map"
              className="rounded-full border border-slate-200 dark:border-zinc-700 px-3 py-1 text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800"
            >
              {t('nav.map')} →
            </Link>
          </div>

          <div className="space-y-3">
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
              return (
                <div
                  key={c.id}
                  className="flex flex-wrap sm:flex-nowrap items-center gap-3 rounded-2xl bg-slate-50/90 dark:bg-[#1a1a1e] px-4 py-3"
                >
                  <div className="w-36 shrink-0">
                    <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                      {label}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {[c.block, c.district].filter(Boolean).join(', ')}
                    </p>
                  </div>

                  {/* Pill Progress Track */}
                  <div className="flex-1 min-w-[140px]">
                    <div className="h-6 w-full rounded-full bg-slate-200/80 dark:bg-zinc-800 p-0.5 flex items-center">
                      <div
                        className="h-full rounded-full bg-lime-400 flex items-center justify-end pr-2 text-[11px] font-extrabold text-slate-900 transition-all"
                        style={{ width: `${Math.max(pct, 18)}%` }}
                      >
                        {c.operationalSources}/{c.totalSources}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {c.openIssues > 0 ? (
                      <span className="rounded-full bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300 px-2.5 py-1 text-[11px] font-bold">
                        {c.openIssues} {t('dashboard.openIssuesCount')}
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 px-2.5 py-1 text-[11px] font-bold">
                        {pct}% OK
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Last Actions Feed (5 cols — directly inspired by Image 2) */}
        <Card className="p-5 lg:col-span-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {t('dashboard.recentIssues')} & {t('nav.repairs')}
            </h2>
            <Link
              to="/app/issues"
              className="rounded-full border border-slate-200 dark:border-zinc-700 px-3 py-1 text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800"
            >
              {t('app.all')}
            </Link>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-zinc-800/80">
            {unifiedActions.map((act) => (
              <Link
                key={act.id}
                to={act.to}
                className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0 hover:opacity-80 transition-opacity"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 ${act.dotColor}`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {act.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                      {act.subtitle}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] text-slate-400 shrink-0 whitespace-nowrap">
                  {new Date(act.date).toLocaleDateString()}
                </span>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
