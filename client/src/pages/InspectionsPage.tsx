import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Plus,
} from 'lucide-react';
import { apiRequest, ApiError } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useOffline } from '../contexts/OfflineContext';
import {
  Inspection,
  InspectionResult,
  WaterSource,
  WaterSourceStatus,
} from '../types';
import {
  Button,
  Card,
  EmptyState,
  InspectionResultBadge,
  LoadingState,
  Modal,
  SourceStatusBadge,
} from '../components/ui/Primitives';

const RESULTS: InspectionResult[] = [
  'SATISFACTORY',
  'MINOR_ISSUES',
  'MAJOR_ISSUES',
  'UNSAFE_NON_FUNCTIONAL',
];

const SOURCE_CONDITIONS: WaterSourceStatus[] = [
  'OPERATIONAL',
  'LIMITED_SERVICE',
  'NEEDS_INSPECTION',
  'UNDER_REPAIR',
  'OUT_OF_SERVICE',
];

const CHECKLIST_KEYS = [
  'structureIntact',
  'drainageClean',
  'waterClarityGood',
  'qrLabelReadable',
  'noVisibleLeaks',
] as const;

export const InspectionsPage: React.FC = () => {
  const { t } = useTranslation();
  const { hasRole } = useAuth();
  const { isOnline, enqueueMutation } = useOffline();

  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [sources, setSources] = useState<WaterSource[]>([]);
  const [inspectors, setInspectors] = useState<
    Array<{ id: string; fullName: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'SCHEDULED' | 'COMPLETED' | 'CALENDAR'>(
    'SCHEDULED'
  );
  const [notice, setNotice] = useState<string | null>(null);

  // Schedule modal
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [schedSourceId, setSchedSourceId] = useState('');
  const [schedInspectorId, setSchedInspectorId] = useState('');
  const [schedDate, setSchedDate] = useState(
    new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  );
  const [schedObs, setSchedObs] = useState('');

  // Complete / Ad-hoc modal
  const [completeTarget, setCompleteTarget] = useState<Inspection | null>(null);
  const [adHocMode, setAdHocMode] = useState(false);
  const [adHocSourceId, setAdHocSourceId] = useState('');
  const [result, setResult] = useState<InspectionResult>('SATISFACTORY');
  const [sourceCondition, setSourceCondition] =
    useState<WaterSourceStatus>('OPERATIONAL');
  const [observations, setObservations] = useState('');
  const [nextInspectionDate, setNextInspectionDate] = useState(
    new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10)
  );
  const [checklist, setChecklist] = useState<Record<string, boolean>>({
    structureIntact: true,
    drainageClean: true,
    waterClarityGood: true,
    qrLabelReadable: true,
    noVisibleLeaks: true,
  });
  const [photos, setPhotos] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(() => {
    setLoading(true);
    apiRequest<{ inspections: Inspection[] }>('/api/inspections?all=true', {
      cacheKey: 'inspections_list',
    })
      .then((res) => setInspections(res.inspections))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadData();
    window.addEventListener('waterwatch:synced', loadData);
    return () => window.removeEventListener('waterwatch:synced', loadData);
  }, [loadData]);

  useEffect(() => {
    apiRequest<{ sources: WaterSource[] }>('/api/sources?all=true')
      .then((res) => {
        setSources(res.sources);
        if (res.sources[0]) {
          setSchedSourceId(res.sources[0].id);
          setAdHocSourceId(res.sources[0].id);
        }
      })
      .catch(() => {});

    apiRequest<{ users: Array<{ id: string; fullName: string }> }>(
      '/api/users?role=INSPECTOR&activeOnly=true'
    )
      .then((res) => {
        setInspectors(res.users);
        if (res.users[0]) setSchedInspectorId(res.users[0].id);
      })
      .catch(() => {});
  }, []);

  const scheduledList = useMemo(
    () => inspections.filter((i) => i.status === 'SCHEDULED'),
    [inspections]
  );
  const completedList = useMemo(
    () =>
      inspections
        .filter((i) => i.status === 'COMPLETED')
        .sort((a, b) =>
          (b.completedDate || b.scheduledDate).localeCompare(
            a.completedDate || a.scheduledDate
          )
        ),
    [inspections]
  );

  const calendarGroups = useMemo(() => {
    const map = new Map<string, Inspection[]>();
    for (const ins of inspections) {
      const key = ins.scheduledDate.slice(0, 10);
      const list = map.get(key) || [];
      list.push(ins);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [inspections]);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/inspections', {
      method: 'POST',
      body: JSON.stringify({
        waterSourceId: schedSourceId,
        inspectorId: schedInspectorId || null,
        scheduledDate: schedDate,
        observations: schedObs || null,
      }),
    });
    setScheduleOpen(false);
    setSchedObs('');
    loadData();
  };

  const openComplete = (ins: Inspection | null, isAdHoc = false) => {
    setCompleteTarget(ins);
    setAdHocMode(isAdHoc);
    setResult('SATISFACTORY');
    setSourceCondition('OPERATIONAL');
    setObservations(ins?.observations || '');
    setNextInspectionDate(
      new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10)
    );
    setChecklist({
      structureIntact: true,
      drainageClean: true,
      waterClarityGood: true,
      qrLabelReadable: true,
      noVisibleLeaks: true,
    });
    setPhotos([]);
  };

  const handleSubmitCompletion = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setNotice(null);

    const endpoint = adHocMode
      ? '/api/inspections/record-ad-hoc'
      : `/api/inspections/${completeTarget!.id}/complete`;
    const mutationId = crypto.randomUUID();
    const fields: Record<string, string> = {
      ...(adHocMode ? { waterSourceId: adHocSourceId } : {}),
      result,
      sourceCondition,
      observations,
      nextInspectionDate,
      checklist: JSON.stringify(checklist),
      clientMutationId: mutationId,
      ...(completeTarget ? { expectedUpdatedAt: completeTarget.updatedAt } : {}),
    };
    const filePayload = photos.map((f) => ({
      fieldName: 'photos',
      name: f.name,
      type: f.type,
      blob: f,
    }));

    try {
      if (!isOnline) {
        await enqueueMutation({
          type: adHocMode ? 'INSPECTION_ADHOC' : 'INSPECTION_COMPLETE',
          label: adHocMode
            ? `Field Inspection (${sources.find((s) => s.id === adHocSourceId)?.sourceCode || ''})`
            : `Inspection ${completeTarget!.inspectionCode}`,
          endpoint,
          method: 'POST',
          isFormData: true,
          fields,
          files: filePayload,
          expectedUpdatedAt: completeTarget?.updatedAt,
        });
        setNotice(t('public.savedOfflineTitle'));
      } else {
        const fd = new FormData();
        Object.entries(fields).forEach(([k, v]) => fd.append(k, v));
        photos.forEach((f) => fd.append('photos', f));
        await apiRequest(endpoint, { method: 'POST', body: fd });
        loadData();
      }
      setCompleteTarget(null);
      setAdHocMode(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) {
        await enqueueMutation({
          type: adHocMode ? 'INSPECTION_ADHOC' : 'INSPECTION_COMPLETE',
          label: adHocMode
            ? 'Field Inspection'
            : `Inspection ${completeTarget!.inspectionCode}`,
          endpoint,
          method: 'POST',
          isFormData: true,
          fields,
          files: filePayload,
          expectedUpdatedAt: completeTarget?.updatedAt,
        });
        setNotice(t('public.savedOfflineTitle'));
        setCompleteTarget(null);
        setAdHocMode(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-neutral-100">
            {t('inspections.title')}
          </h1>
          <p className="text-sm text-slate-500">{t('inspections.subtitle')}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => openComplete(null, true)}>
            <ClipboardCheck className="h-4 w-4" />
            {t('inspections.recordAdHoc')}
          </Button>
          {hasRole('SUPER_ADMIN', 'ORG_ADMIN', 'COMMITTEE_MEMBER', 'INSPECTOR') && (
            <Button size="sm" onClick={() => setScheduleOpen(true)}>
              <Plus className="h-4 w-4" />
              {t('inspections.scheduleInspection')}
            </Button>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 text-xs font-semibold text-sky-900">
          {notice}
        </div>
      )}

      {/* Tabs */}
      <div className="inline-flex rounded-xl border border-slate-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-1 gap-1">
        {(['SCHEDULED', 'COMPLETED', 'CALENDAR'] as const).map((tb) => (
          <button
            key={tb}
            type="button"
            onClick={() => setTab(tb)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === tb
                ? 'bg-water-700 text-white'
                : 'text-slate-600 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800'
            }`}
          >
            {tb === 'SCHEDULED'
              ? `${t('inspections.scheduledTab')} (${scheduledList.length})`
              : tb === 'COMPLETED'
                ? `${t('inspections.completedTab')} (${completedList.length})`
                : t('inspections.calendarTab')}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState />
      ) : tab === 'CALENDAR' ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {calendarGroups.map(([dateStr, items]) => (
            <Card key={dateStr} className="p-4 space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-100 dark:border-neutral-700 pb-2">
                <Calendar className="h-4 w-4 text-water-700" />
                <span className="font-bold text-sm">
                  {new Date(dateStr).toLocaleDateString(undefined, {
                    weekday: 'short',
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
              <div className="space-y-2">
                {items.map((ins) => (
                  <div
                    key={ins.id}
                    className="rounded-lg bg-slate-50 dark:bg-neutral-800 p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold">{ins.inspectionCode}</span>
                      {ins.isOverdue && (
                        <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {t('inspections.overdueBadge')}
                        </span>
                      )}
                    </div>
                    <p className="font-semibold">
                      {ins.waterSource.sourceCode} — {ins.waterSource.name}
                    </p>
                    <p className="text-slate-500">
                      {ins.inspector?.fullName || '—'}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {(tab === 'SCHEDULED' ? scheduledList : completedList).length === 0 ? (
            <EmptyState />
          ) : (
            <div className="space-y-3">
              {(tab === 'SCHEDULED' ? scheduledList : completedList).map((ins) => (
                <Card
                  key={ins.id}
                  className={`w-full rounded-lg p-5 space-y-3 ${
                    ins.isOverdue ? 'border-rose-300 bg-rose-50/30 dark:bg-rose-950/10' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-sm text-water-700">
                          {ins.inspectionCode}
                        </span>
                        {ins.isOverdue && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                            <AlertTriangle className="h-3 w-3" />
                            {t('inspections.overdueBadge')}
                          </span>
                        )}
                        {ins.result && <InspectionResultBadge result={ins.result} />}
                      </div>
                      <Link
                        to={`/app/sources/${ins.waterSource.sourceCode}`}
                        className="block text-base font-bold text-slate-900 dark:text-neutral-100 mt-1 hover:text-water-700"
                      >
                        {ins.waterSource.name} ({ins.waterSource.sourceCode})
                      </Link>
                      <p className="text-xs text-slate-500">
                        {ins.waterSource.communityName} •{' '}
                        {new Date(ins.scheduledDate).toLocaleDateString()}
                      </p>
                    </div>
                    {ins.sourceCondition && (
                      <SourceStatusBadge status={ins.sourceCondition} />
                    )}
                  </div>

                  <div className="text-xs text-slate-600 dark:text-neutral-200 space-y-1">
                    <p>
                      <strong>{t('inspections.inspector')}:</strong>{' '}
                      {ins.inspector?.fullName || 'Unassigned'}
                    </p>
                    {ins.observations && <p>{ins.observations}</p>}
                  </div>

                  {ins.photos && ins.photos.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {ins.photos.map((p) => (
                        <img
                          key={p.id}
                          src={p.url}
                          alt={p.originalName}
                          className="h-16 w-20 rounded-lg object-cover border"
                        />
                      ))}
                    </div>
                  )}

                  {ins.status === 'SCHEDULED' && (
                    <div className="pt-2 border-t border-slate-100 dark:border-neutral-700 flex justify-end">
                      <Button size="sm" onClick={() => openComplete(ins, false)}>
                        <CheckCircle2 className="h-4 w-4" />
                        {t('inspections.completeInspection')}
                      </Button>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Schedule Modal */}
      <Modal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        title={t('inspections.scheduleInspection')}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSchedule} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">{t('nav.sources')} *</label>
            <select
              required
              value={schedSourceId}
              onChange={(e) => setSchedSourceId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            >
              {sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.sourceCode} — {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              {t('inspections.inspector')}
            </label>
            <select
              value={schedInspectorId}
              onChange={(e) => setSchedInspectorId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            >
              <option value="">-- {t('app.optional')} --</option>
              {inspectors.map((ins) => (
                <option key={ins.id} value={ins.id}>
                  {ins.fullName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              {t('inspections.scheduledDate')} *
            </label>
            <input
              type="date"
              required
              value={schedDate}
              onChange={(e) => setSchedDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              {t('inspections.observations')}
            </label>
            <textarea
              rows={2}
              value={schedObs}
              onChange={(e) => setSchedObs(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setScheduleOpen(false)}>
              {t('app.cancel')}
            </Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>

      {/* Complete / Ad-hoc Inspection Modal */}
      <Modal
        open={Boolean(completeTarget) || adHocMode}
        onClose={() => {
          setCompleteTarget(null);
          setAdHocMode(false);
        }}
        title={
          adHocMode
            ? t('inspections.recordAdHoc')
            : `${t('inspections.completeInspection')} — ${completeTarget?.inspectionCode || ''}`
        }
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmitCompletion} className="space-y-4">
          {adHocMode && (
            <div>
              <label className="block text-xs font-semibold mb-1">
                {t('nav.sources')} *
              </label>
              <select
                required
                value={adHocSourceId}
                onChange={(e) => setAdHocSourceId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              >
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.sourceCode} — {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 dark:border-neutral-700 p-3.5 space-y-2">
            <p className="text-xs font-bold text-slate-700 dark:text-neutral-100">
              {t('inspections.checklistTitle')}
            </p>
            {CHECKLIST_KEYS.map((key) => (
              <label key={key} className="flex items-center gap-2.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(checklist[key])}
                  onChange={(e) =>
                    setChecklist((prev) => ({ ...prev, [key]: e.target.checked }))
                  }
                  className="rounded border-slate-300"
                />
                <span>{t(`inspections.checklistItems.${key}`)}</span>
              </label>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                {t('inspections.result')} *
              </label>
              <select
                value={result}
                onChange={(e) => setResult(e.target.value as InspectionResult)}
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              >
                {RESULTS.map((r) => (
                  <option key={r} value={r}>
                    {t(`inspectionResults.${r}`)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {t('inspections.sourceCondition')} *
              </label>
              <select
                value={sourceCondition}
                onChange={(e) =>
                  setSourceCondition(e.target.value as WaterSourceStatus)
                }
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              >
                {SOURCE_CONDITIONS.map((st) => (
                  <option key={st} value={st}>
                    {t(`sourceStatuses.${st}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              {t('inspections.nextInspectionDate')}
            </label>
            <input
              type="date"
              value={nextInspectionDate}
              onChange={(e) => setNextInspectionDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              {t('inspections.observations')}
            </label>
            <textarea
              rows={3}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              {t('sources.uploadPhotos')}
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => setPhotos(Array.from(e.target.files || []).slice(0, 4))}
              className="text-xs"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setCompleteTarget(null);
                setAdHocMode(false);
              }}
            >
              {t('app.cancel')}
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? t('app.loading') : t('app.submit')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
