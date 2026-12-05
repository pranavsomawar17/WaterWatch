import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Archive,
  Crosshair,
  Edit3,
  Plus,
  QrCode,
  RotateCcw,
  Search,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import {
  Community,
  Organization,
  WaterSource,
  WaterSourceStatus,
  WaterSourceType,
} from '../types';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  Modal,
  SourceStatusBadge,
  SourceTypeIcon,
} from '../components/ui/Primitives';
import { QrModal } from '../components/qr/QrModal';
import { LocationPickerMap } from '../components/map/LocationPickerMap';

const TYPES: WaterSourceType[] = [
  'HAND_PUMP',
  'WELL',
  'COMMUNITY_TAP',
  'WATER_TANK',
  'BOREHOLE',
  'PIPELINE',
  'WATER_TREATMENT_POINT',
  'OTHER',
];

const VALID_STATUSES: WaterSourceStatus[] = [
  'OPERATIONAL',
  'LIMITED_SERVICE',
  'NEEDS_INSPECTION',
  'UNDER_REPAIR',
  'OUT_OF_SERVICE',
];

export const SourcesPage: React.FC = () => {
  const { t } = useTranslation();
  const { user, hasRole } = useAuth();
  const [searchParams] = useSearchParams();

  const [sources, setSources] = useState<WaterSource[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [communityFilter, setCommunityFilter] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);

  const [qrSource, setQrSource] = useState<WaterSource | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<WaterSource | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WaterSource | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [type, setType] = useState<WaterSourceType>('HAND_PUMP');
  const [status, setStatus] = useState<WaterSourceStatus>('OPERATIONAL');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [communityId, setCommunityId] = useState('');
  const [communityName, setCommunityName] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [latitude, setLatitude] = useState(19.845);
  const [longitude, setLongitude] = useState(73.998);
  const [installationDate, setInstallationDate] = useState('');
  const [nextInspectionDate, setNextInspectionDate] = useState('');
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);

  const loadData = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ all: 'true' });
    if (search.trim()) params.set('search', search.trim());
    if (typeFilter) params.set('type', typeFilter);
    if (statusFilter) params.set('status', statusFilter);
    if (communityFilter) params.set('communityId', communityFilter);
    if (includeArchived) params.set('includeArchived', 'true');

    apiRequest<{ sources: WaterSource[] }>(`/api/sources?${params.toString()}`, {
      cacheKey: `sources_${params.toString()}`,
    })
      .then((res) => setSources(res.sources))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [search, typeFilter, statusFilter, communityFilter, includeArchived]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    apiRequest<{ communities: Community[] }>('/api/organizations/communities/list', {
      cacheKey: 'communities',
    })
      .then((res) => setCommunities(res.communities))
      .catch(() => {});

    apiRequest<{ organizations: Organization[] }>('/api/organizations')
      .then((res) => setOrganizations(res.organizations))
      .catch(() => {});
  }, []);

  const canManage = hasRole(
    'SUPER_ADMIN',
    'ORG_ADMIN',
    'COMMITTEE_MEMBER',
    'INSPECTOR'
  );
  const canArchive = hasRole('SUPER_ADMIN', 'ORG_ADMIN', 'COMMITTEE_MEMBER');

  const openCreateModal = () => {
    setEditing(null);
    setName('');
    setType('HAND_PUMP');
    setStatus('OPERATIONAL');
    setDescription('');
    setAddress('');
    setCommunityId(communities[0]?.id || '');
    setCommunityName(communities[0]?.name || '');
    setOrganizationId(user?.organizationId || organizations[0]?.id || '');
    setLatitude(communities[0]?.latitude || 19.845);
    setLongitude(communities[0]?.longitude || 73.998);
    setInstallationDate('');
    setNextInspectionDate('');
    setNotes('');
    setPhotos([]);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (src: WaterSource) => {
    setEditing(src);
    setName(src.name);
    setType(src.type);
    setStatus(src.status);
    setDescription(src.description);
    setAddress(src.address);
    setCommunityId(src.communityId || '');
    setCommunityName(src.communityName);
    setOrganizationId(src.organizationId);
    setLatitude(src.latitude);
    setLongitude(src.longitude);
    setInstallationDate(
      src.installationDate ? src.installationDate.slice(0, 10) : ''
    );
    setNextInspectionDate(
      src.nextInspectionDate ? src.nextInspectionDate.slice(0, 10) : ''
    );
    setNotes(src.notes || '');
    setPhotos([]);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await apiRequest(`/api/sources/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name,
            type,
            status,
            description,
            address,
            communityId: communityId || null,
            communityName: communityName || address,
            latitude,
            longitude,
            installationDate: installationDate || null,
            nextInspectionDate: nextInspectionDate || null,
            notes: notes || null,
          }),
        });
        if (photos.length > 0) {
          const pfd = new FormData();
          photos.forEach((f) => pfd.append('photos', f));
          await apiRequest(`/api/sources/${editing.id}/photos`, {
            method: 'POST',
            body: pfd,
          });
        }
      } else {
        const fd = new FormData();
        fd.append('name', name);
        fd.append('type', type);
        fd.append('status', status);
        fd.append('description', description);
        fd.append('address', address);
        if (communityId) fd.append('communityId', communityId);
        fd.append('communityName', communityName || address);
        if (organizationId) fd.append('organizationId', organizationId);
        fd.append('latitude', String(latitude));
        fd.append('longitude', String(longitude));
        if (installationDate) fd.append('installationDate', installationDate);
        if (nextInspectionDate) fd.append('nextInspectionDate', nextInspectionDate);
        if (notes) fd.append('notes', notes);
        photos.forEach((f) => fd.append('photos', f));

        await apiRequest('/api/sources', {
          method: 'POST',
          body: fd,
        });
      }
      setFormOpen(false);
      loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveToggle = async (src: WaterSource) => {
    const endpoint = src.isArchived
      ? `/api/sources/${src.id}/restore`
      : `/api/sources/${src.id}/archive`;
    await apiRequest(endpoint, { method: 'POST' });
    loadData();
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setLatitude(Math.round(pos.coords.latitude * 1000000) / 1000000);
      setLongitude(Math.round(pos.coords.longitude * 1000000) / 1000000);
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-neutral-100">
            {t('sources.title')}
          </h1>
          <p className="text-sm text-slate-500">{t('sources.subtitle')}</p>
        </div>
        {canManage && (
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            {t('sources.addSource')}
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('sources.searchPlaceholder')}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
          >
            <option value="">
              {t('sources.type')}: {t('app.all')}
            </option>
            {TYPES.map((tp) => (
              <option key={tp} value={tp}>
                {t(`sourceTypes.${tp}`)}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
          >
            <option value="">
              {t('sources.status')}: {t('app.all')}
            </option>
            {VALID_STATUSES.map((st) => (
              <option key={st} value={st}>
                {t(`sourceStatuses.${st}`)}
              </option>
            ))}
          </select>
          <select
            value={communityFilter}
            onChange={(e) => setCommunityFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
          >
            <option value="">
              {t('sources.community')}: {t('app.all')}
            </option>
            {communities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-neutral-200 cursor-pointer">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>{t('sources.showArchived')}</span>
          </label>
          <span className="text-xs text-slate-500 font-medium">
            {sources.length} {t('dashboard.sourcesCount')}
          </span>
        </div>
      </Card>

      {loading ? (
        <LoadingState />
      ) : sources.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {sources.map((src) => (
            <Card
              key={src.id}
              className={`p-4 flex flex-col justify-between space-y-3 ${
                src.isArchived ? 'opacity-70 border-dashed' : ''
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-water-100 text-water-800 px-2.5 py-0.5 text-xs font-extrabold">
                    {src.sourceCode}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {src.isArchived && (
                      <span className="rounded bg-slate-200 text-slate-700 px-2 py-0.5 text-[10px] font-bold">
                        ARCHIVED
                      </span>
                    )}
                    <SourceStatusBadge status={src.status} />
                  </div>
                </div>

                <div>
                  <Link
                    to={`/app/sources/${src.sourceCode}`}
                    className="text-base font-bold text-slate-900 dark:text-neutral-100 hover:text-water-700"
                  >
                    {src.name}
                  </Link>
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                    <SourceTypeIcon type={src.type} className="h-3.5 w-3.5 text-water-700" />
                    <span>{t(`sourceTypes.${src.type}`)}</span>
                    <span>•</span>
                    <span>{src.communityName}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-1">{src.address}</p>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 dark:bg-neutral-800 p-2.5 text-xs">
                  <div>
                    <span className="text-slate-400 block">{t('sources.lastInspection')}</span>
                    <span className="font-semibold">
                      {src.lastInspectionDate
                        ? new Date(src.lastInspectionDate).toLocaleDateString()
                        : t('public.neverInspected')}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">{t('public.openIssuesLabel')}</span>
                    <span
                      className={`font-bold ${
                        (src.openIssueCount || 0) > 0 ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      {src.openIssueCount ?? 0}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-neutral-700 pt-3">
                <Link
                  to={`/app/sources/${src.sourceCode}`}
                  className="text-xs font-bold text-water-700 hover:underline"
                >
                  {t('app.viewDetails')} →
                </Link>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setQrSource(src)}
                    title={t('sources.qrCode')}
                  >
                    <QrCode className="h-4 w-4" />
                  </Button>
                  {canManage && !src.isArchived && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditModal(src)}
                      title={t('app.edit')}
                    >
                      <Edit3 className="h-4 w-4" />
                    </Button>
                  )}
                  {canArchive && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        src.isArchived
                          ? handleArchiveToggle(src)
                          : setArchiveTarget(src)
                      }
                      title={src.isArchived ? t('app.restore') : t('app.archive')}
                    >
                      {src.isArchived ? (
                        <RotateCcw className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Archive className="h-4 w-4 text-rose-500" />
                      )}
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `${t('sources.editSource')} (${editing.sourceCode})` : t('sources.addSource')}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{t('sources.name')} *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{t('sources.type')} *</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as WaterSourceType)}
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              >
                {TYPES.map((tp) => (
                  <option key={tp} value={tp}>
                    {t(`sourceTypes.${tp}`)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{t('sources.status')}</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as WaterSourceStatus)}
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              >
                {VALID_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {t(`sourceStatuses.${st}`)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{t('sources.community')} *</label>
              <select
                value={communityId}
                onChange={(e) => {
                  const id = e.target.value;
                  setCommunityId(id);
                  const found = communities.find((c) => c.id === id);
                  if (found) {
                    setCommunityName(found.name);
                    if (!editing && found.latitude && found.longitude) {
                      setLatitude(found.latitude);
                      setLongitude(found.longitude);
                    }
                  }
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              >
                <option value="">-- {t('app.optional')} --</option>
                {communities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {!communityId && (
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {t('sources.community')} (Text) *
                </label>
                <input
                  type="text"
                  required={!communityId}
                  value={communityName}
                  onChange={(e) => setCommunityName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
                />
              </div>
            )}

            {user?.role === 'SUPER_ADMIN' && !editing && (
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {t('sources.organization')}
                </label>
                <select
                  value={organizationId}
                  onChange={(e) => setOrganizationId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
                >
                  {organizations.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">{t('sources.address')} *</label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">
                {t('sources.description')} *
              </label>
              <textarea
                rows={2}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Map Location Picker */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold">
                {t('sources.coordinates')} ({t('sources.pickOnMap')})
              </span>
              <Button type="button" variant="outline" size="sm" onClick={handleUseGps}>
                <Crosshair className="h-3.5 w-3.5" />
                {t('sources.useCurrentGps')}
              </Button>
            </div>
            <LocationPickerMap
              latitude={latitude}
              longitude={longitude}
              onChange={(lat, lng) => {
                setLatitude(lat);
                setLongitude(lng);
              }}
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                step="any"
                required
                value={latitude}
                onChange={(e) => setLatitude(Number(e.target.value))}
                className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-1.5 text-xs"
                placeholder="Latitude"
              />
              <input
                type="number"
                step="any"
                required
                value={longitude}
                onChange={(e) => setLongitude(Number(e.target.value))}
                className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-1.5 text-xs"
                placeholder="Longitude"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                {t('sources.installationDate')}
              </label>
              <input
                type="date"
                value={installationDate}
                onChange={(e) => setInstallationDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {t('sources.nextInspection')}
              </label>
              <input
                type="date"
                value={nextInspectionDate}
                onChange={(e) => setNextInspectionDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{t('sources.notes')}</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{t('sources.photos')}</label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => setPhotos(Array.from(e.target.files || []).slice(0, 5))}
              className="text-xs"
            />
          </div>

          {formError && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              {t('app.cancel')}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? t('app.loading') : t('app.save')}
            </Button>
          </div>
        </form>
      </Modal>

      <QrModal source={qrSource} onClose={() => setQrSource(null)} />

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => archiveTarget && handleArchiveToggle(archiveTarget)}
        title={t('sources.archiveConfirmTitle')}
        body={t('sources.archiveConfirmBody')}
        confirmLabel={t('app.archive')}
        danger
      />
    </div>
  );
};
