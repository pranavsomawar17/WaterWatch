import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Check,
  Download,
  Plus,
  Search,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import {
  Issue,
  IssueCategory,
  IssuePriority,
  IssueStatus,
  WaterSource,
} from '../types';
import {
  Button,
  Card,
  EmptyState,
  IssueStatusBadge,
  LoadingState,
  Modal,
  PriorityBadge,
} from '../components/ui/Primitives';

const PRIORITIES: IssuePriority[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const STATUSES: IssueStatus[] = [
  'REPORTED',
  'CONFIRMED',
  'ASSIGNED',
  'REPAIR_IN_PROGRESS',
  'RESOLVED',
  'UNABLE_TO_RESOLVE',
  'REJECTED',
];
const CATEGORIES: IssueCategory[] = [
  'NO_WATER',
  'LOW_FLOW',
  'LEAK',
  'BROKEN_PUMP',
  'UNSAFE_APPEARANCE',
  'PHYSICAL_DAMAGE',
  'OTHER',
];

interface StaffMember {
  id: string;
  fullName: string;
  role: string;
  phone?: string;
}

export const IssuesPage: React.FC = () => {
  const { t } = useTranslation();
  const { hasRole } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [issues, setIssues] = useState<Issue[]>([]);
  const [sources, setSources] = useState<WaterSource[]>([]);
  const [workers, setWorkers] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState(
    searchParams.get('priority') || ''
  );
  const [categoryFilter, setCategoryFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [editStatus, setEditStatus] = useState<IssueStatus>('CONFIRMED');
  const [editPriority, setEditPriority] = useState<IssuePriority>('MEDIUM');
  const [internalNotes, setInternalNotes] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [statusNote, setStatusNote] = useState('');

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignWorkerId, setAssignWorkerId] = useState('');
  const [assignNotes, setAssignNotes] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [newSourceId, setNewSourceId] = useState('');
  const [newCategory, setNewCategory] = useState<IssueCategory>('LEAK');
  const [newPriority, setNewPriority] = useState<IssuePriority>('MEDIUM');
  const [newDesc, setNewDesc] = useState('');

  const canManage = hasRole('SUPER_ADMIN', 'ORG_ADMIN', 'COMMITTEE_MEMBER');

  const loadIssues = useCallback(() => {
    setLoading(true);
    const p = new URLSearchParams({ pageSize: '50' });
    if (search.trim()) p.set('search', search.trim());
    if (statusFilter) p.set('status', statusFilter);
    if (priorityFilter) p.set('priority', priorityFilter);
    if (categoryFilter) p.set('category', categoryFilter);
    if (dateFrom) p.set('dateFrom', dateFrom);
    if (dateTo) p.set('dateTo', dateTo);

    apiRequest<{ issues: Issue[] }>(`/api/issues?${p.toString()}`, {
      cacheKey: `issues_${p.toString()}`,
    })
      .then((res) => setIssues(res.issues))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [search, statusFilter, priorityFilter, categoryFilter, dateFrom, dateTo]);

  useEffect(() => {
    loadIssues();
    window.addEventListener('waterwatch:issue-created', loadIssues);
    return () => window.removeEventListener('waterwatch:issue-created', loadIssues);
  }, [loadIssues]);

  const openIssueDetail = useCallback(async (issueId: string) => {
    const res = await apiRequest<{ issue: Issue }>(`/api/issues/${issueId}`);
    setSelectedIssue(res.issue);
    setEditStatus(res.issue.status);
    setEditPriority(res.issue.priority);
    setInternalNotes(res.issue.internalNotes || '');
    setResolutionNotes(res.issue.resolutionNotes || '');
    setStatusNote('');
  }, []);

  useEffect(() => {
    const issueIdParam = searchParams.get('issueId');
    if (issueIdParam) {
      openIssueDetail(issueIdParam).catch(() => {});
      const next = new URLSearchParams(searchParams);
      next.delete('issueId');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, openIssueDetail]);

  useEffect(() => {
    apiRequest<{ sources: WaterSource[] }>('/api/sources?all=true')
      .then((res) => {
        setSources(res.sources);
        if (res.sources[0]) setNewSourceId(res.sources[0].id);
      })
      .catch(() => {});

    apiRequest<{ users: StaffMember[] }>('/api/users?role=REPAIR_WORKER&activeOnly=true')
      .then((res) => {
        setWorkers(res.users);
        if (res.users[0]) setAssignWorkerId(res.users[0].id);
      })
      .catch(() => {});
  }, []);

  const handleUpdateIssue = async (overrideStatus?: IssueStatus) => {
    if (!selectedIssue) return;
    await apiRequest(`/api/issues/${selectedIssue.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: overrideStatus || editStatus,
        priority: editPriority,
        internalNotes,
        resolutionNotes,
        note: statusNote || undefined,
      }),
    });
    await openIssueDetail(selectedIssue.id);
    loadIssues();
  };

  const handleAssignRepair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIssue || !assignWorkerId) return;
    await apiRequest(`/api/issues/${selectedIssue.id}/assign-repair`, {
      method: 'POST',
      body: JSON.stringify({
        workerId: assignWorkerId,
        priority: editPriority,
        notes: assignNotes,
      }),
    });
    setAssignModalOpen(false);
    setAssignNotes('');
    await openIssueDetail(selectedIssue.id);
    loadIssues();
  };

  const handleCreateInternal = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/issues', {
      method: 'POST',
      body: JSON.stringify({
        waterSourceId: newSourceId,
        category: newCategory,
        priority: newPriority,
        description: newDesc,
      }),
    });
    setCreateOpen(false);
    setNewDesc('');
    loadIssues();
  };

  const handleExportCsv = () => {
    const p = new URLSearchParams();
    if (statusFilter) p.set('status', statusFilter);
    if (priorityFilter) p.set('priority', priorityFilter);
    if (categoryFilter) p.set('category', categoryFilter);
    downloadAuthenticatedFile(`/api/issues/export/csv?${p.toString()}`, 'waterwatch-issues.csv');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-neutral-100">
            {t('issues.title')}
          </h1>
          <p className="text-sm text-slate-500">{t('issues.subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            {t('app.exportCsv')}
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            {t('issues.logIssue')}
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5 items-end">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('issues.searchPlaceholder')}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 pl-9 pr-3 py-2 text-xs"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-2.5 py-2 text-xs"
          >
            <option value="">
              {t('issues.status')}: {t('app.all')}
            </option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`issueStatuses.${s}`)}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-2.5 py-2 text-xs"
          >
            <option value="">
              {t('issues.priority')}: {t('app.all')}
            </option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {t(`issuePriorities.${p}`)}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-2.5 py-2 text-xs"
          >
            <option value="">
              {t('issues.category')}: {t('app.all')}
            </option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`issueCategories.${c}`)}
              </option>
            ))}
          </select>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">
              {t('issues.startDate')}
            </label>
            <input
              type="date"
              aria-label={t('issues.startDate')}
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-2.5 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-neutral-300 mb-1">
              {t('issues.endDate')}
            </label>
            <input
              type="date"
              aria-label={t('issues.endDate')}
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-2.5 py-2 text-xs"
            />
          </div>
        </div>
      </Card>

      {loading ? (
        <LoadingState />
      ) : issues.length === 0 ? (
        <EmptyState />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-neutral-800 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">{t('nav.sources')}</th>
                <th className="px-4 py-3">{t('issues.category')}</th>
                <th className="px-4 py-3">{t('issues.priority')}</th>
                <th className="px-4 py-3">{t('issues.status')}</th>
                <th className="px-4 py-3">{t('app.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-neutral-700">
              {issues.map((iss) => (
                <tr key={iss.id} className="hover:bg-slate-50/70 dark:hover:bg-neutral-800">
                  <td className="px-4 py-3 font-bold text-water-700 whitespace-nowrap">
                    {iss.issueCode}
                    <span className="block text-[11px] font-normal text-slate-400">
                      {new Date(iss.reportedAt).toLocaleDateString()}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900 dark:text-neutral-100">
                      {iss.waterSource.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {iss.waterSource.sourceCode} • {iss.waterSource.communityName}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs font-medium">
                    {t(`issueCategories.${iss.category}`)}
                  </td>
                  <td className="px-4 py-3">
                    <PriorityBadge priority={iss.priority} />
                  </td>
                  <td className="px-4 py-3">
                    <IssueStatusBadge status={iss.status} />
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openIssueDetail(iss.id)}
                    >
                      {t('app.viewDetails')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Issue Detail Modal */}
      <Modal
        open={Boolean(selectedIssue)}
        onClose={() => setSelectedIssue(null)}
        title={selectedIssue ? `${selectedIssue.issueCode} — ${selectedIssue.waterSource.name}` : ''}
        maxWidth="max-w-3xl"
      >
        {selectedIssue && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <PriorityBadge priority={selectedIssue.priority} />
                <IssueStatusBadge status={selectedIssue.status} />
                <span className="rounded bg-slate-100 dark:bg-neutral-800 px-2.5 py-0.5 text-xs font-medium">
                  {t(`issueCategories.${selectedIssue.category}`)}
                </span>
              </div>
              {canManage &&
                !['RESOLVED', 'REJECTED'].includes(selectedIssue.status) && (
                  <div className="flex flex-wrap gap-2">
                    {selectedIssue.status === 'REPORTED' && (
                      <>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleUpdateIssue('CONFIRMED')}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {t('issues.confirmIssue')}
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => handleUpdateIssue('REJECTED')}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          {t('issues.rejectIssue')}
                        </Button>
                      </>
                    )}
                    <Button size="sm" onClick={() => setAssignModalOpen(true)}>
                      <UserPlus className="h-3.5 w-3.5" />
                      {t('issues.assignRepair')}
                    </Button>
                  </div>
                )}
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-neutral-800 p-4 text-sm space-y-2">
              <p>
                <strong>{t('sources.sourceCode')}:</strong>{' '}
                {selectedIssue.waterSource.sourceCode} ({selectedIssue.waterSource.communityName})
              </p>
              <p>
                <strong>{t('issues.reporterInfo')}:</strong>{' '}
                {selectedIssue.reporterName || t('issues.anonymousResident')}
                {selectedIssue.reporterContact ? ` (${selectedIssue.reporterContact})` : ''}
              </p>
              {selectedIssue.description && (
                <p className="text-slate-700 dark:text-neutral-100">{selectedIssue.description}</p>
              )}
            </div>

            {selectedIssue.photos && selectedIssue.photos.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {selectedIssue.photos.map((p) => (
                  <img
                    key={p.id}
                    src={p.url}
                    alt={p.originalName}
                    className="h-32 w-44 rounded-xl object-cover border border-slate-200"
                  />
                ))}
              </div>
            )}

            {canManage && (
              <div className="rounded-xl border border-slate-200 dark:border-neutral-700 p-4 space-y-3">
                <h4 className="font-bold text-sm">{t('issues.updateStatus')}</h4>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {t('issues.status')}
                    </label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as IssueStatus)}
                      className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-xs"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {t(`issueStatuses.${s}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {t('issues.priority')}
                    </label>
                    <select
                      value={editPriority}
                      onChange={(e) => setEditPriority(e.target.value as IssuePriority)}
                      className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-xs"
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {t(`issuePriorities.${p}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {t('issues.internalNotes')}
                    </label>
                    <textarea
                      rows={2}
                      value={internalNotes}
                      onChange={(e) => setInternalNotes(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {t('issues.resolutionNotes')}
                    </label>
                    <textarea
                      rows={2}
                      value={resolutionNotes}
                      onChange={(e) => setResolutionNotes(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button size="sm" onClick={() => handleUpdateIssue()}>
                    {t('app.save')}
                  </Button>
                </div>
              </div>
            )}

            {/* Status Timeline */}
            <div>
              <h4 className="font-bold text-sm mb-2">{t('issues.statusHistory')}</h4>
              <div className="space-y-2 border-l-2 border-water-300 pl-4">
                {selectedIssue.history?.map((h) => (
                  <div key={h.id} className="text-xs">
                    <div className="flex items-center gap-2">
                      <IssueStatusBadge status={h.toStatus} />
                      <span className="font-semibold">{h.changedByName}</span>
                      <span className="text-slate-400">
                        {new Date(h.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {h.note && <p className="text-slate-600 dark:text-neutral-200 mt-0.5">{h.note}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Assign Repair Modal */}
      <Modal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title={t('issues.assignRepair')}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAssignRepair} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">
              {t('issues.selectWorker')} *
            </label>
            <select
              required
              value={assignWorkerId}
              onChange={(e) => setAssignWorkerId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            >
              {workers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.fullName} {w.phone ? `(${w.phone})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              {t('issues.assignmentNotes')}
            </label>
            <textarea
              rows={3}
              value={assignNotes}
              onChange={(e) => setAssignNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAssignModalOpen(false)}>
              {t('app.cancel')}
            </Button>
            <Button type="submit">{t('issues.assignRepair')}</Button>
          </div>
        </form>
      </Modal>

      {/* Internal Issue Create Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('issues.logIssue')}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateInternal} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">{t('nav.sources')} *</label>
            <select
              required
              value={newSourceId}
              onChange={(e) => setNewSourceId(e.target.value)}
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
            <label className="block text-xs font-semibold mb-1">{t('issues.category')} *</label>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as IssueCategory)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(`issueCategories.${c}`)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{t('issues.priority')} *</label>
            <select
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as IssuePriority)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {t(`issuePriorities.${p}`)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              {t('sources.description')}
            </label>
            <textarea
              rows={3}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              {t('app.cancel')}
            </Button>
            <Button type="submit">{t('app.submit')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
