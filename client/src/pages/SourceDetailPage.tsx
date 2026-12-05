import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  ExternalLink,
  MapPin,
  QrCode,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { Inspection, Issue, RepairAssignment, WaterSource } from '../types';
import {
  Button,
  Card,
  InspectionResultBadge,
  IssueStatusBadge,
  LoadingState,
  PriorityBadge,
  RepairStatusBadge,
  SourceStatusBadge,
  SourceTypeIcon,
} from '../components/ui/Primitives';
import { QrModal } from '../components/qr/QrModal';

interface SourceDetailPayload extends WaterSource {
  issues: Issue[];
  inspections: Inspection[];
  repairAssignments: RepairAssignment[];
}

export const SourceDetailPage: React.FC = () => {
  const { t } = useTranslation();
  const { idOrCode } = useParams<{ idOrCode: string }>();
  const [source, setSource] = useState<SourceDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [qrOpen, setQrOpen] = useState(false);

  useEffect(() => {
    if (!idOrCode) return;
    setLoading(true);
    apiRequest<{ source: SourceDetailPayload }>(`/api/sources/${idOrCode}`, {
      cacheKey: `source_detail_${idOrCode}`,
    })
      .then((res) => setSource(res.source))
      .catch(() => setSource(null))
      .finally(() => setLoading(false));
  }, [idOrCode]);

  if (loading) return <LoadingState />;
  if (!source) {
    return (
      <Card className="p-8 text-center">
        <p className="font-bold text-slate-800 dark:text-neutral-100">
          {t('public.sourceNotFoundTitle')}
        </p>
        <Link to="/app/sources" className="text-sm text-water-700 hover:underline mt-2 inline-block">
          {t('app.back')}
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/app/sources"
            className="rounded-lg border border-slate-200 dark:border-neutral-700 p-2 hover:bg-slate-100 dark:hover:bg-neutral-800"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-water-100 text-water-800 px-2.5 py-0.5 text-xs font-extrabold">
                {source.sourceCode}
              </span>
              <SourceStatusBadge status={source.status} />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-neutral-100 mt-1">
              {source.name}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setQrOpen(true)}>
            <QrCode className="h-4 w-4" />
            {t('sources.qrCode')}
          </Button>
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${source.latitude},${source.longitude}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-water-700 hover:bg-water-800 px-3.5 py-2 text-xs font-semibold text-white"
          >
            <ExternalLink className="h-4 w-4" />
            {t('map.openDirections')}
          </a>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-2 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-xs text-slate-500 block">{t('sources.type')}</span>
              <span className="font-semibold inline-flex items-center gap-1.5 mt-0.5">
                <SourceTypeIcon type={source.type} className="h-4 w-4 text-water-700" />
                {t(`sourceTypes.${source.type}`)}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">{t('sources.community')}</span>
              <span className="font-semibold inline-flex items-center gap-1 mt-0.5">
                <MapPin className="h-4 w-4 text-slate-400" />
                {source.communityName}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">{t('sources.address')}</span>
              <span className="font-medium">{source.address}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">{t('sources.coordinates')}</span>
              <span className="font-mono text-xs">
                {source.latitude}, {source.longitude}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">{t('sources.lastInspection')}</span>
              <span className="font-medium">
                {source.lastInspectionDate
                  ? new Date(source.lastInspectionDate).toLocaleDateString()
                  : t('public.neverInspected')}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">{t('sources.nextInspection')}</span>
              <span className="font-medium">
                {source.nextInspectionDate
                  ? new Date(source.nextInspectionDate).toLocaleDateString()
                  : '—'}
              </span>
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-neutral-700 pt-3">
            <span className="text-xs text-slate-500 block mb-1">{t('sources.description')}</span>
            <p className="text-sm text-slate-700 dark:text-neutral-200">{source.description}</p>
            {source.notes && (
              <p className="mt-2 text-xs text-slate-500">
                <strong>{t('sources.notes')}:</strong> {source.notes}
              </p>
            )}
          </div>

          {source.photos && source.photos.length > 0 && (
            <div className="border-t border-slate-100 dark:border-neutral-700 pt-3">
              <span className="text-xs text-slate-500 block mb-2">{t('sources.photos')}</span>
              <div className="flex flex-wrap gap-3">
                {source.photos.map((p) => (
                  <img
                    key={p.id}
                    src={p.url}
                    alt={p.originalName}
                    className="h-28 w-36 rounded-xl object-cover border border-slate-200"
                  />
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card className="p-5 flex flex-col items-center justify-center text-center space-y-3">
          <h3 className="text-sm font-bold">{t('sources.qrCode')}</h3>
          {source.qrPngDataUrl && (
            <img
              src={source.qrPngDataUrl}
              alt={source.sourceCode}
              className="h-44 w-44 rounded-xl border border-slate-200 p-2 bg-white"
            />
          )}
          <Link
            to={`/source/${source.sourceCode}`}
            className="text-xs text-water-700 hover:underline font-medium break-all"
          >
            /source/{source.sourceCode}
          </Link>
          <Button variant="outline" size="sm" onClick={() => setQrOpen(true)}>
            {t('sources.printQrLabel')}
          </Button>
        </Card>
      </div>

      {/* Related History */}
      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="p-5 space-y-3">
          <h3 className="font-bold text-sm">
            {t('nav.issues')} ({source.issues.length})
          </h3>
          {source.issues.length === 0 ? (
            <p className="text-xs text-slate-500">{t('app.noData')}</p>
          ) : (
            <div className="space-y-2.5">
              {source.issues.map((i) => (
                <div
                  key={i.id}
                  className="rounded-lg border border-slate-100 dark:border-neutral-700 p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold">{i.issueCode}</span>
                    <PriorityBadge priority={i.priority} />
                  </div>
                  <p>{t(`issueCategories.${i.category}`)}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">
                      {new Date(i.reportedAt).toLocaleDateString()}
                    </span>
                    <IssueStatusBadge status={i.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h3 className="font-bold text-sm">
            {t('nav.repairs')} ({source.repairAssignments.length})
          </h3>
          {source.repairAssignments.length === 0 ? (
            <p className="text-xs text-slate-500">{t('app.noData')}</p>
          ) : (
            <div className="space-y-2.5">
              {source.repairAssignments.map((r) => (
                <div
                  key={r.id}
                  className="rounded-lg border border-slate-100 dark:border-neutral-700 p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold">{r.repairCode}</span>
                    <RepairStatusBadge status={r.status} />
                  </div>
                  <p className="text-slate-600 dark:text-neutral-200">
                    {r.assignedWorker?.fullName}
                  </p>
                  {r.records?.[0] && (
                    <p className="text-slate-500">{r.records[0].workDescription}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h3 className="font-bold text-sm">
            {t('nav.inspections')} ({source.inspections.length})
          </h3>
          {source.inspections.length === 0 ? (
            <p className="text-xs text-slate-500">{t('app.noData')}</p>
          ) : (
            <div className="space-y-2.5">
              {source.inspections.map((ins) => (
                <div
                  key={ins.id}
                  className="rounded-lg border border-slate-100 dark:border-neutral-700 p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold">{ins.inspectionCode}</span>
                    {ins.result ? (
                      <InspectionResultBadge result={ins.result} />
                    ) : (
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px]">
                        {t(`inspectionStatuses.${ins.status}`)}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-500">
                    {new Date(ins.scheduledDate).toLocaleDateString()} •{' '}
                    {ins.inspector?.fullName || '—'}
                  </p>
                  {ins.observations && <p>{ins.observations}</p>}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <QrModal source={qrOpen ? source : null} onClose={() => setQrOpen(false)} />
    </div>
  );
};
