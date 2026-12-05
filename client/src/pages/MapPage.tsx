import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Crosshair, ExternalLink, Layers } from 'lucide-react';
import L from 'leaflet';
import 'leaflet.markercluster';
import { apiRequest } from '../lib/api';
import { Community, WaterSource, WaterSourceStatus, WaterSourceType } from '../types';
import {
  Button,
  Card,
  LoadingState,
  SourceStatusBadge,
} from '../components/ui/Primitives';

const STATUS_COLORS: Record<WaterSourceStatus, string> = {
  OPERATIONAL: '#10b981',
  LIMITED_SERVICE: '#f59e0b',
  NEEDS_INSPECTION: '#f97316',
  UNDER_REPAIR: '#0284c7',
  OUT_OF_SERVICE: '#ef4444',
};

const SOURCE_TYPES: WaterSourceType[] = [
  'HAND_PUMP',
  'WELL',
  'COMMUNITY_TAP',
  'WATER_TANK',
  'BOREHOLE',
  'PIPELINE',
  'WATER_TREATMENT_POINT',
  'OTHER',
];

const SOURCE_STATUSES: WaterSourceStatus[] = [
  'OPERATIONAL',
  'LIMITED_SERVICE',
  'NEEDS_INSPECTION',
  'UNDER_REPAIR',
  'OUT_OF_SERVICE',
];

export const MapPage: React.FC = () => {
  const { t } = useTranslation();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  const [sources, setSources] = useState<WaterSource[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [communityFilter, setCommunityFilter] = useState('');
  const [needsInspection, setNeedsInspection] = useState(false);
  const [hasOpenIssue, setHasOpenIssue] = useState(false);
  const [clusterEnabled, setClusterEnabled] = useState(true);
  const [selectedSource, setSelectedSource] = useState<WaterSource | null>(null);

  useEffect(() => {
    apiRequest<{ communities: Community[] }>('/api/organizations/communities/list', {
      cacheKey: 'communities',
    })
      .then((res) => setCommunities(res.communities))
      .catch(() => {});
  }, []);

  const queryParams = useMemo(() => {
    const p = new URLSearchParams({ all: 'true' });
    if (typeFilter) p.set('type', typeFilter);
    if (statusFilter) p.set('status', statusFilter);
    if (communityFilter) p.set('communityId', communityFilter);
    if (needsInspection) p.set('needsInspection', 'true');
    if (hasOpenIssue) p.set('hasOpenIssue', 'true');
    return p.toString();
  }, [typeFilter, statusFilter, communityFilter, needsInspection, hasOpenIssue]);

  useEffect(() => {
    setLoading(true);
    apiRequest<{ sources: WaterSource[] }>(`/api/sources?${queryParams}`, {
      cacheKey: `map_sources_${queryParams}`,
    })
      .then((res) => setSources(res.sources))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [queryParams]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: [19.845, 73.998],
      zoom: 12,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (layerRef.current) {
      map.removeLayer(layerRef.current);
    }

    const group: L.LayerGroup = clusterEnabled
      ? (L as unknown as { markerClusterGroup: () => L.LayerGroup }).markerClusterGroup()
      : L.layerGroup();

    const bounds: L.LatLngExpression[] = [];

    for (const s of sources) {
      if (!Number.isFinite(s.latitude) || !Number.isFinite(s.longitude)) continue;
      const color = STATUS_COLORS[s.status] || '#0d5c75';
      const icon = L.divIcon({
        className: 'custom-water-marker',
        html: `<div style="width:24px;height:24px;border-radius:9999px;background:${color};border:3px solid #ffffff;display:flex;align-items:center;justify-content:center;color:#fff;font-size:10px;font-weight:800;">${
          (s.openIssueCount || 0) > 0 ? s.openIssueCount : ''
        }</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      const marker = L.marker([s.latitude, s.longitude], { icon });

      const lastInsStr = s.lastInspectionDate
        ? new Date(s.lastInspectionDate).toLocaleDateString()
        : t('public.neverInspected');

      const popupHtml = `
        <div style="min-width:210px;font-family:system-ui,sans-serif;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
            <span style="background:#e0f2fe;color:#0d5c75;padding:2px 8px;border-radius:999px;font-weight:700;font-size:11px;">${s.sourceCode}</span>
            <span style="color:${color};font-weight:700;font-size:11px;">${t(`sourceStatuses.${s.status}`)}</span>
          </div>
          <div style="font-weight:700;font-size:14px;color:#0f172a;margin-bottom:3px;">${s.name}</div>
          <div style="font-size:12px;color:#475569;margin-bottom:6px;">
            ${t(`sourceTypes.${s.type}`)} • ${s.communityName}
          </div>
          <div style="font-size:11px;color:#334155;border-top:1px solid #e2e8f0;padding-top:6px;line-height:1.5;">
            <div><strong>${t('sources.lastInspection')}:</strong> ${lastInsStr}</div>
            <div><strong>${t('public.openIssuesLabel')}:</strong> ${s.openIssueCount ?? 0}</div>
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.on('click', () => setSelectedSource(s));
      group.addLayer(marker);
      bounds.push([s.latitude, s.longitude]);
    }

    group.addTo(map);
    layerRef.current = group;

    if (bounds.length > 0) {
      map.fitBounds(bounds as L.LatLngBoundsExpression, { padding: [36, 36], maxZoom: 14 });
    }
  }, [sources, clusterEnabled, t]);

  const handleLocateMe = () => {
    if (!navigator.geolocation || !mapRef.current) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const { latitude, longitude } = pos.coords;
      mapRef.current?.setView([latitude, longitude], 15);
      L.circleMarker([latitude, longitude], {
        radius: 8,
        color: '#0284c7',
        fillColor: '#38bdf8',
        fillOpacity: 0.9,
      }).addTo(mapRef.current!);
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-neutral-100">
            {t('map.title')}
          </h1>
          <p className="text-sm text-slate-500">
            {t('map.subtitle')} — <strong>{sources.length}</strong> {t('map.sourceCountLabel')}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleLocateMe}>
            <Crosshair className="h-4 w-4" />
            {t('map.locateMe')}
          </Button>
          <Button
            variant={clusterEnabled ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setClusterEnabled((v) => !v)}
          >
            <Layers className="h-4 w-4" />
            {t('map.clusterToggle')}
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-center">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-xs font-medium"
          >
            <option value="">{t('sources.type')}: {t('app.all')}</option>
            {SOURCE_TYPES.map((tp) => (
              <option key={tp} value={tp}>
                {t(`sourceTypes.${tp}`)}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-xs font-medium"
          >
            <option value="">{t('sources.status')}: {t('app.all')}</option>
            {SOURCE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {t(`sourceStatuses.${st}`)}
              </option>
            ))}
          </select>

          <select
            value={communityFilter}
            onChange={(e) => setCommunityFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-xs font-medium"
          >
            <option value="">{t('sources.community')}: {t('app.all')}</option>
            {communities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-2 text-xs font-medium px-2 cursor-pointer">
            <input
              type="checkbox"
              checked={needsInspection}
              onChange={(e) => setNeedsInspection(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>{t('sources.needsInspectionOnly')}</span>
          </label>

          <label className="flex items-center gap-2 text-xs font-medium px-2 cursor-pointer">
            <input
              type="checkbox"
              checked={hasOpenIssue}
              onChange={(e) => setHasOpenIssue(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>{t('sources.hasOpenIssueOnly')}</span>
          </label>
        </div>
      </Card>

      <div className="grid lg:grid-cols-4 gap-4">
        <div className="lg:col-span-3 relative">
          <Card className="overflow-hidden">
            <div ref={mapContainerRef} className="h-[520px] w-full" />
          </Card>
          {loading && (
            <div className="absolute inset-0 bg-white/50 dark:bg-neutral-950/50 flex items-center justify-center rounded-xl">
              <LoadingState />
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Card className="p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {t('map.legend')}
            </h3>
            {SOURCE_STATUSES.map((st) => (
              <div key={st} className="flex items-center gap-2.5 text-xs font-medium">
                <span
                  className="h-3.5 w-3.5 rounded-full border border-slate-300 dark:border-neutral-600 shrink-0"
                  style={{ backgroundColor: STATUS_COLORS[st] }}
                />
                <span>{t(`sourceStatuses.${st}`)}</span>
              </div>
            ))}
          </Card>

          {selectedSource && (
            <Card className="p-4 space-y-3 border-water-300">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-water-100 text-water-800 px-2 py-0.5 text-xs font-bold">
                  {selectedSource.sourceCode}
                </span>
                <SourceStatusBadge status={selectedSource.status} />
              </div>
              <div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-neutral-100">
                  {selectedSource.name}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedSource.communityName} • {selectedSource.address}
                </p>
              </div>
              <div className="text-xs text-slate-600 dark:text-neutral-200 space-y-1">
                <p>
                  {t('sources.lastInspection')}:{' '}
                  <strong>
                    {selectedSource.lastInspectionDate
                      ? new Date(selectedSource.lastInspectionDate).toLocaleDateString()
                      : t('public.neverInspected')}
                  </strong>
                </p>
                <p>
                  {t('public.openIssuesLabel')}:{' '}
                  <strong>{selectedSource.openIssueCount ?? 0}</strong>
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <Link
                  to={`/app/sources/${selectedSource.sourceCode}`}
                  className="inline-flex items-center justify-center rounded-lg bg-water-700 hover:bg-water-800 px-3 py-2 text-xs font-semibold text-white"
                >
                  {t('app.viewDetails')}
                </Link>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${selectedSource.latitude},${selectedSource.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-neutral-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {t('map.openDirections')}
                </a>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
