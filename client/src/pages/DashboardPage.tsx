import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  AlertTriangle,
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
    return () => window.removeEventListener('waterwatch:synced', loadDashboard);
  }, []);

  if (loading) return <LoadingState />;
  if (!data) return null;

  const { metrics, geographicSummary, activityFeed } = data;
  const lang = i18n.language.slice(0, 2);

  const kpis = [
    {
      label: t('dashboard.totalSources'),
      value: metrics.totalWaterSources,
      icon: Droplets,
      tone: 'text-water-700 bg-water-50 dark:bg-water-950/50',
      to: '/app/sources',
    },
    {
      label: t('dashboard.operational'),
      value: metrics.operationalSources,
      icon: CheckCircle2,
      tone: 'text-emerald-700 bg-emerald-50 dark:bg-emerald-950/50',
      to: '/app/sources?status=OPERATIONAL',
    },
    {
      label: t('dashboard.limitedService'),
      value: metrics.limitedServiceSources,
      icon: AlertCircle,
      tone: 'text-amber-700 bg-amber-50 dark:bg-amber-950/50',
      to: '/app/sources?status=LIMITED_SERVICE',
    },
    {
      label: t('dashboard.needsInspection'),
      value: metrics.needsInspectionSources,
      icon: ClipboardCheck,
      tone: 'text-orange-700 bg-orange-50 dark:bg-orange-950/50',
      to: '/app/sources?status=NEEDS_INSPECTION',
    },
    {
      label: t('dashboard.underRepair'),
      value: metrics.underRepairSources,
      icon: Wrench,
      tone: 'text-indigo-700 bg-indigo-50 dark:bg-indigo-950/50',
      to: '/app/sources?status=UNDER_REPAIR',
    },
    {
      label: t('dashboard.outOfService'),
      value: metrics.outOfServiceSources,
      icon: AlertTriangle,
      tone: 'text-rose-700 bg-rose-50 dark:bg-rose-950/50',
      to: '/app/sources?status=OUT_OF_SERVICE',
    },
    {
      label: t('dashboard.openIssues'),
      value: metrics.openIssues,
      icon: AlertCircle,
      tone: 'text-amber-700 bg-amber-50 dark:bg-amber-950/50',
      to: '/app/issues',
    },
    {
      label: t('dashboard.criticalIssues'),
      value: metrics.criticalIssues,
      icon: AlertTriangle,
      tone: 'text-rose-700 bg-rose-100 dark:bg-rose-950/70',
      to: '/app/issues?priority=CRITICAL',
    },
    {
      label: t('dashboard.pendingRepairs'),
      value: metrics.pendingRepairs,
      icon: Wrench,
      tone: 'text-indigo-700 bg-indigo-50 dark:bg-indigo-950/50',
      to: '/app/repairs',
    },
    {
      label: t('dashboard.completedRepairs'),
      value: metrics.completedRepairs,
      icon: CheckCircle2,
      tone: 'text-emerald-700 bg-emerald-50 dark:bg-emerald-950/50',
      to: '/app/repairs',
    },
    {
      label: t('dashboard.upcomingInspections'),
      value: metrics.upcomingInspections,
      icon: CalendarClock,
      tone: 'text-sky-700 bg-sky-50 dark:bg-sky-950/50',
      to: '/app/inspections',
    },
    {
      label: t('dashboard.overdueInspections'),
      value: metrics.overdueInspections,
      icon: AlertTriangle,
      tone: 'text-rose-700 bg-rose-50 dark:bg-rose-950/50',
      to: '/app/inspections',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          {t('dashboard.title')}
        </h1>
        <p className="text-sm text-slate-500">{t('dashboard.subtitle')}</p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Link key={k.label} to={k.to}>
              <Card className="p-4 hover:border-water-400 transition-colors h-full">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {k.label}
                    </p>
                    <p className="mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-white">
                      {k.value}
                    </p>
                  </div>
                  <div className={`rounded-xl p-2.5 ${k.tone}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Geographic Summary */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <MapPin className="h-5 w-5 text-water-700" />
            {t('dashboard.villageSummary')}
          </h2>
          <Link to="/app/map" className="text-xs font-semibold text-water-700 hover:underline">
            {t('nav.map')} →
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/50 dark:bg-slate-800/40"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-sm text-slate-900 dark:text-white">
                      {label}
                    </p>
                    <p className="text-xs text-slate-500">
                      {[c.block, c.district].filter(Boolean).join(', ')}
                    </p>
                  </div>
                  <span className="rounded-full bg-water-100 text-water-800 px-2.5 py-0.5 text-xs font-bold">
                    {pct}%
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>
                    {t('dashboard.sourcesCount')}: <strong>{c.totalSources}</strong>
                  </span>
                  <span>
                    {t('dashboard.operationalCount')}:{' '}
                    <strong className="text-emerald-600">{c.operationalSources}</strong>
                  </span>
                  <span>
                    {t('dashboard.openIssuesCount')}:{' '}
                    <strong className={c.openIssues > 0 ? 'text-rose-600' : ''}>
                      {c.openIssues}
                    </strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Activity Feeds */}
      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-sm">{t('dashboard.recentIssues')}</h3>
            <Link to="/app/issues" className="text-xs text-water-700 hover:underline">
              {t('app.all')}
            </Link>
          </div>
          <div className="space-y-3">
            {activityFeed.recentIssues.map((iss) => (
              <div
                key={iss.id}
                className="rounded-lg border border-slate-100 dark:border-slate-800 p-3 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-water-700">{iss.issueCode}</span>
                  <PriorityBadge priority={iss.priority} />
                </div>
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  {iss.waterSource.name} ({iss.waterSource.sourceCode})
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">
                    {t(`issueCategories.${iss.category}`)}
                  </span>
                  <IssueStatusBadge status={iss.status} />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-sm">{t('dashboard.recentRepairs')}</h3>
            <Link to="/app/repairs" className="text-xs text-water-700 hover:underline">
              {t('app.all')}
            </Link>
          </div>
          <div className="space-y-3">
            {activityFeed.recentRepairs.map((rep) => (
              <div
                key={rep.id}
                className="rounded-lg border border-slate-100 dark:border-slate-800 p-3 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {rep.repairCode}
                  </span>
                  <RepairStatusBadge status={rep.status} />
                </div>
                <p className="font-medium text-slate-700 dark:text-slate-300">
                  {rep.waterSource.name} ({rep.waterSource.sourceCode})
                </p>
                <p className="text-slate-500">{rep.assignedWorker.fullName}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-sm">{t('dashboard.recentInspections')}</h3>
            <Link to="/app/inspections" className="text-xs text-water-700 hover:underline">
              {t('app.all')}
            </Link>
          </div>
          <div className="space-y-3">
            {activityFeed.recentInspections.map((ins) => (
              <div
                key={ins.id}
                className="rounded-lg border border-slate-100 dark:border-slate-800 p-3 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {ins.inspectionCode}
                  </span>
                  <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold">
                    {t(`inspectionStatuses.${ins.status}`)}
                  </span>
                </div>
                <p className="font-medium text-slate-700 dark:text-slate-300">
                  {ins.waterSource.name} ({ins.waterSource.sourceCode})
                </p>
                <p className="text-slate-500">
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
