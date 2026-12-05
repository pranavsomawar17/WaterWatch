import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, FileText } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { apiRequest, downloadAuthenticatedFile } from '../lib/api';
import { Button, Card, LoadingState } from '../components/ui/Primitives';

interface AnalyticsPayload {
  summary: {
    totalSources: number;
    totalIssues: number;
    resolvedIssues: number;
    avgResolutionHours: number;
    totalRepairs: number;
    completedRepairs: number;
    inspectionComplianceRate: number;
    overdueInspections: number;
  };
  statusDistribution: Array<{ status: string; count: number }>;
  issuesByCategory: Array<{ category: string; count: number }>;
  issuesByArea: Array<{ area: string; count: number }>;
  monthlyTrends: Array<{
    month: string;
    reported: number;
    resolved: number;
    repairsCompleted: number;
  }>;
  recurringFailures: Array<{
    sourceId: string;
    sourceCode: string;
    name: string;
    communityName: string;
    issueCount: number;
  }>;
  organizationPerformance: Array<{
    organizationId: string;
    name: string;
    code: string;
    totalSources: number;
    operationalRate: number;
    totalIssues: number;
    resolvedIssues: number;
    inspectionCompliance: number;
  }>;
}

const PIE_COLORS = ['#10b981', '#f59e0b', '#f97316', '#0284c7', '#ef4444'];

export const AnalyticsPage: React.FC = () => {
  const { t } = useTranslation();
  const reportContainerRef = useRef<HTMLDivElement | null>(null);

  const [from, setFrom] = useState(
    new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 10)
  );
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportingPdf, setExportingPdf] = useState(false);

  const loadAnalytics = useCallback(() => {
    setLoading(true);
    const p = new URLSearchParams({ from, to });
    apiRequest<AnalyticsPayload>(`/api/analytics/reports?${p.toString()}`)
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [from, to]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleExportPdf = async () => {
    if (!reportContainerRef.current) return;
    setExportingPdf(true);
    try {
      const canvas = await html2canvas(reportContainerRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, Math.min(pdfHeight, 290));
      pdf.save(`waterwatch-analytics-${to}.pdf`);
    } finally {
      setExportingPdf(false);
    }
  };

  if (loading && !data) return <LoadingState />;
  if (!data) return null;

  const statusData = data.statusDistribution.map((d) => ({
    name: t(`sourceStatuses.${d.status}`),
    value: d.count,
  }));

  const categoryData = data.issuesByCategory.map((d) => ({
    name: t(`issueCategories.${d.category}`),
    count: d.count,
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-neutral-100">
            {t('analytics.title')}
          </h1>
          <p className="text-sm text-slate-500">{t('analytics.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs">
            <label className="text-slate-500">{t('analytics.fromDate')}</label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-2.5 py-1.5"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <label className="text-slate-500">{t('analytics.toDate')}</label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-2.5 py-1.5"
            />
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadAuthenticatedFile(
                '/api/analytics/export/csv',
                'waterwatch-infrastructure-report.csv'
              )
            }
          >
            <Download className="h-4 w-4" />
            {t('app.exportCsv')}
          </Button>

          <Button size="sm" onClick={handleExportPdf} disabled={exportingPdf}>
            <FileText className="h-4 w-4" />
            {t('app.exportPdf')}
          </Button>
        </div>
      </div>

      <div ref={reportContainerRef} className="space-y-5">
        {/* Top Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <Card className="p-4">
            <p className="text-xs text-slate-500">{t('dashboard.totalSources')}</p>
            <p className="text-2xl font-extrabold mt-1">{data.summary.totalSources}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">{t('analytics.avgResolutionHours')}</p>
            <p className="text-2xl font-extrabold mt-1 text-water-700">
              {data.summary.avgResolutionHours}h
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">{t('analytics.inspectionCompliance')}</p>
            <p className="text-2xl font-extrabold mt-1 text-emerald-600">
              {data.summary.inspectionComplianceRate}%
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">{t('dashboard.completedRepairs')}</p>
            <p className="text-2xl font-extrabold mt-1">
              {data.summary.completedRepairs} / {data.summary.totalRepairs}
            </p>
          </Card>
        </div>

        {/* Charts Grid */}
        <div className="grid lg:grid-cols-2 gap-4">
          <Card className="p-5">
            <h3 className="font-bold text-sm mb-4">{t('analytics.statusDistribution')}</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {statusData.map((_entry, index) => (
                      <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="font-bold text-sm mb-4">{t('analytics.issuesByCategory')}</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0d5c75" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="font-bold text-sm mb-4">{t('analytics.issuesByArea')}</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.issuesByArea} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis type="category" dataKey="area" width={110} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#14b8a6" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="font-bold text-sm mb-4">{t('analytics.monthlyTrends')}</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.monthlyTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="reported"
                    stroke="#f59e0b"
                    fill="#fef3c7"
                    name={t('issueStatuses.REPORTED')}
                  />
                  <Area
                    type="monotone"
                    dataKey="resolved"
                    stroke="#10b981"
                    fill="#d1fae5"
                    name={t('issueStatuses.RESOLVED')}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Recurring Failures + Org Performance */}
        <div className="grid lg:grid-cols-2 gap-4">
          <Card className="p-5">
            <h3 className="font-bold text-sm mb-3">{t('analytics.recurringFailures')}</h3>
            {data.recurringFailures.length === 0 ? (
              <p className="text-xs text-slate-500">{t('analytics.noRecurring')}</p>
            ) : (
              <div className="space-y-2">
                {data.recurringFailures.map((rf) => (
                  <div
                    key={rf.sourceId}
                    className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50/50 dark:bg-rose-950/20 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-bold text-water-800 dark:text-water-300">
                        {rf.sourceCode}
                      </span>{' '}
                      — <span className="font-semibold">{rf.name}</span>
                      <span className="block text-slate-500">{rf.communityName}</span>
                    </div>
                    <span className="rounded-full bg-rose-600 px-2.5 py-0.5 font-bold text-white">
                      {rf.issueCount}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 overflow-x-auto">
            <h3 className="font-bold text-sm mb-3">{t('analytics.orgPerformance')}</h3>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-neutral-700 text-slate-500">
                <tr>
                  <th className="py-2">{t('sources.organization')}</th>
                  <th className="py-2">{t('dashboard.sourcesCount')}</th>
                  <th className="py-2">{t('dashboard.operational')}</th>
                  <th className="py-2">{t('analytics.inspectionCompliance')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-neutral-700">
                {data.organizationPerformance.map((op) => (
                  <tr key={op.organizationId}>
                    <td className="py-2.5 font-semibold">{op.name}</td>
                    <td className="py-2.5">{op.totalSources}</td>
                    <td className="py-2.5 text-emerald-600 font-bold">{op.operationalRate}%</td>
                    <td className="py-2.5 font-bold">{op.inspectionCompliance}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      </div>
    </div>
  );
};
