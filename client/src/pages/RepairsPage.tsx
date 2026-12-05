import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  ExternalLink,
  Play,
  Wrench,
} from 'lucide-react';
import { apiRequest, ApiError } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useOffline } from '../contexts/OfflineContext';
import { RepairAssignment, WaterSourceStatus } from '../types';
import {
  Button,
  Card,
  EmptyState,
  LoadingState,
  Modal,
  PriorityBadge,
  RepairStatusBadge,
} from '../components/ui/Primitives';

export const RepairsPage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isOnline, enqueueMutation } = useOffline();

  const [repairs, setRepairs] = useState<RepairAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [mineOnly, setMineOnly] = useState(user?.role === 'REPAIR_WORKER');

  const [activeRepair, setActiveRepair] = useState<RepairAssignment | null>(null);
  const [workDescription, setWorkDescription] = useState('');
  const [materialsUsed, setMaterialsUsed] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [outcome, setOutcome] = useState<'COMPLETED' | 'UNABLE_TO_COMPLETE'>('COMPLETED');
  const [resultingStatus, setResultingStatus] =
    useState<WaterSourceStatus>('OPERATIONAL');
  const [beforePhotos, setBeforePhotos] = useState<File[]>([]);
  const [afterPhotos, setAfterPhotos] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadRepairs = useCallback(() => {
    setLoading(true);
    const url = mineOnly ? '/api/repairs?mine=true' : '/api/repairs';
    apiRequest<{ repairs: RepairAssignment[] }>(url, {
      cacheKey: mineOnly ? 'repairs_mine' : 'repairs_list',
    })
      .then((res) => setRepairs(res.repairs))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [mineOnly]);

  useEffect(() => {
    loadRepairs();
    window.addEventListener('waterwatch:synced', loadRepairs);
    return () => window.removeEventListener('waterwatch:synced', loadRepairs);
  }, [loadRepairs]);

  const handleStartRepair = async (repair: RepairAssignment) => {
    setNotice(null);
    if (!isOnline) {
      await enqueueMutation({
        type: 'REPAIR_START',
        label: `Start ${repair.repairCode} (${repair.waterSource.sourceCode})`,
        endpoint: `/api/repairs/${repair.id}/start`,
        method: 'POST',
        isFormData: false,
        fields: {},
        files: [],
        expectedUpdatedAt: repair.updatedAt,
      });
      setNotice(t('public.savedOfflineTitle'));
      return;
    }

    try {
      await apiRequest(`/api/repairs/${repair.id}/start`, {
        method: 'POST',
        body: JSON.stringify({ expectedUpdatedAt: repair.updatedAt }),
      });
      loadRepairs();
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) {
        await enqueueMutation({
          type: 'REPAIR_START',
          label: `Start ${repair.repairCode}`,
          endpoint: `/api/repairs/${repair.id}/start`,
          method: 'POST',
          isFormData: false,
          fields: {},
          files: [],
          expectedUpdatedAt: repair.updatedAt,
        });
        setNotice(t('public.savedOfflineTitle'));
      }
    }
  };

  const openCompleteModal = (rep: RepairAssignment) => {
    setActiveRepair(rep);
    setWorkDescription('');
    setMaterialsUsed('');
    setResolutionNotes('');
    setOutcome('COMPLETED');
    setResultingStatus('OPERATIONAL');
    setBeforePhotos([]);
    setAfterPhotos([]);
  };

  const handleCompleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRepair) return;
    setSubmitting(true);
    setNotice(null);

    const mutationId = crypto.randomUUID();
    const fields: Record<string, string> = {
      workDescription,
      materialsUsed,
      resolutionNotes,
      outcome,
      resultingSourceStatus: resultingStatus,
      expectedUpdatedAt: activeRepair.updatedAt,
      clientMutationId: mutationId,
    };

    const files = [
      ...beforePhotos.map((f) => ({
        fieldName: 'beforePhotos',
        name: f.name,
        type: f.type,
        blob: f,
      })),
      ...afterPhotos.map((f) => ({
        fieldName: 'afterPhotos',
        name: f.name,
        type: f.type,
        blob: f,
      })),
    ];

    try {
      if (!isOnline) {
        await enqueueMutation({
          type: 'REPAIR_COMPLETE',
          label: `Complete ${activeRepair.repairCode} (${activeRepair.waterSource.sourceCode})`,
          endpoint: `/api/repairs/${activeRepair.id}/complete`,
          method: 'POST',
          isFormData: true,
          fields,
          files,
          expectedUpdatedAt: activeRepair.updatedAt,
        });
        setNotice(t('public.savedOfflineTitle'));
      } else {
        const fd = new FormData();
        Object.entries(fields).forEach(([k, v]) => fd.append(k, v));
        beforePhotos.forEach((f) => fd.append('beforePhotos', f));
        afterPhotos.forEach((f) => fd.append('afterPhotos', f));

        await apiRequest(`/api/repairs/${activeRepair.id}/complete`, {
          method: 'POST',
          body: fd,
        });
        loadRepairs();
      }
      setActiveRepair(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) {
        await enqueueMutation({
          type: 'REPAIR_COMPLETE',
          label: `Complete ${activeRepair.repairCode}`,
          endpoint: `/api/repairs/${activeRepair.id}/complete`,
          method: 'POST',
          isFormData: true,
          fields,
          files,
          expectedUpdatedAt: activeRepair.updatedAt,
        });
        setNotice(t('public.savedOfflineTitle'));
        setActiveRepair(null);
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
            {t('repairs.title')}
          </h1>
          <p className="text-sm text-slate-500">{t('repairs.subtitle')}</p>
        </div>

        {user?.role !== 'REPAIR_WORKER' && (
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-neutral-700 p-0.5 bg-white dark:bg-neutral-900">
            <button
              type="button"
              onClick={() => setMineOnly(false)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                !mineOnly ? 'bg-water-700 text-white' : 'text-slate-600'
              }`}
            >
              {t('repairs.allRepairs')}
            </button>
            <button
              type="button"
              onClick={() => setMineOnly(true)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                mineOnly ? 'bg-water-700 text-white' : 'text-slate-600'
              }`}
            >
              {t('repairs.myTasksOnly')}
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 text-xs font-semibold text-sky-900">
          {notice}
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : repairs.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="space-y-3">
          {repairs.map((rep) => (
            <Card key={rep.id} className="w-full rounded-lg p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm text-water-700">
                      {rep.repairCode}
                    </span>
                    <RepairStatusBadge status={rep.status} />
                    <PriorityBadge priority={rep.issue.priority} />
                  </div>
                  <Link
                    to={`/app/sources/${rep.waterSource.sourceCode}`}
                    className="block text-base font-bold text-slate-900 dark:text-neutral-100 mt-1 hover:text-water-700"
                  >
                    {rep.waterSource.name} ({rep.waterSource.sourceCode})
                  </Link>
                  <p className="text-xs text-slate-500">
                    {rep.waterSource.communityName} • {rep.waterSource.address}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-neutral-800 p-3 text-xs space-y-1">
                <p>
                  <strong>{rep.issue.issueCode}:</strong>{' '}
                  {t(`issueCategories.${rep.issue.category}`)}
                </p>
                {rep.issue.description && (
                  <p className="text-slate-600 dark:text-neutral-200">
                    {rep.issue.description}
                  </p>
                )}
                <p className="text-slate-500">
                  Technician: <strong>{rep.assignedWorker?.fullName}</strong>
                </p>
                {rep.notes && <p className="text-slate-500">Notes: {rep.notes}</p>}
              </div>

              {rep.records && rep.records.length > 0 && (
                <div className="border-t border-slate-100 dark:border-neutral-700 pt-3 space-y-2 text-xs">
                  <p className="font-bold text-slate-700 dark:text-neutral-100">
                    {t('repairs.repairRecords')}
                  </p>
                  {rep.records.map((rec) => (
                    <div key={rec.id} className="space-y-1.5">
                      <p>{rec.workDescription}</p>
                      {rec.materialsUsed && (
                        <p className="text-slate-500">
                          <strong>{t('repairs.materialsUsed')}:</strong> {rec.materialsUsed}
                        </p>
                      )}
                      {rec.durationMinutes !== undefined && rec.durationMinutes !== null && (
                        <p className="text-slate-500">
                          <strong>{t('repairs.duration')}:</strong> {rec.durationMinutes} min
                        </p>
                      )}
                      {rec.photos && rec.photos.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {rec.photos.map((p) => (
                            <img
                              key={p.id}
                              src={p.url}
                              alt={p.originalName}
                              className="h-16 w-20 rounded-lg object-cover border"
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-neutral-700 pt-3">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${rep.waterSource.latitude},${rep.waterSource.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-water-700 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {t('repairs.openMapDirections')}
                </a>

                <div className="flex gap-2">
                  {rep.status === 'ASSIGNED' && (
                    <Button size="sm" variant="secondary" onClick={() => handleStartRepair(rep)}>
                      <Play className="h-3.5 w-3.5" />
                      {t('repairs.startRepair')}
                    </Button>
                  )}
                  {(rep.status === 'ASSIGNED' || rep.status === 'IN_PROGRESS') && (
                    <Button size="sm" onClick={() => openCompleteModal(rep)}>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t('repairs.completeRepair')}
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(activeRepair)}
        onClose={() => setActiveRepair(null)}
        title={
          activeRepair
            ? `${t('repairs.completeRepair')} — ${activeRepair.repairCode}`
            : ''
        }
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCompleteSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">
              {t('repairs.workDescription')} *
            </label>
            <textarea
              rows={3}
              required
              value={workDescription}
              onChange={(e) => setWorkDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              {t('repairs.materialsUsed')}
            </label>
            <input
              type="text"
              value={materialsUsed}
              onChange={(e) => setMaterialsUsed(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                {t('repairs.outcome')}
              </label>
              <select
                value={outcome}
                onChange={(e) => {
                  const val = e.target.value as 'COMPLETED' | 'UNABLE_TO_COMPLETE';
                  setOutcome(val);
                  setResultingStatus(
                    val === 'COMPLETED' ? 'OPERATIONAL' : 'OUT_OF_SERVICE'
                  );
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              >
                <option value="COMPLETED">{t('repairs.outcomeCompleted')}</option>
                <option value="UNABLE_TO_COMPLETE">{t('repairs.outcomeUnable')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {t('repairs.resultingStatus')}
              </label>
              <select
                value={resultingStatus}
                onChange={(e) =>
                  setResultingStatus(e.target.value as WaterSourceStatus)
                }
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              >
                <option value="OPERATIONAL">{t('sourceStatuses.OPERATIONAL')}</option>
                <option value="LIMITED_SERVICE">{t('sourceStatuses.LIMITED_SERVICE')}</option>
                <option value="UNDER_REPAIR">{t('sourceStatuses.UNDER_REPAIR')}</option>
                <option value="OUT_OF_SERVICE">{t('sourceStatuses.OUT_OF_SERVICE')}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              {t('repairs.resolutionNotes')}
            </label>
            <textarea
              rows={2}
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">
                {t('repairs.beforePhotos')}
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) =>
                  setBeforePhotos(Array.from(e.target.files || []).slice(0, 3))
                }
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">
                {t('repairs.afterPhotos')}
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) =>
                  setAfterPhotos(Array.from(e.target.files || []).slice(0, 3))
                }
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setActiveRepair(null)}>
              {t('app.cancel')}
            </Button>
            <Button type="submit" disabled={submitting}>
              <Wrench className="h-4 w-4" />
              {submitting ? t('app.loading') : t('app.submit')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
