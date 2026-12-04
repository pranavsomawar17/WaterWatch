import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Archive,
  Camera,
  CheckCircle2,
  CloudOff,
  Droplets,
  Lock,
  MapPin,
  QrCode,
  Search,
  Send,
  Wifi,
} from 'lucide-react';
import { apiRequest, ApiError } from '../lib/api';
import { useOffline } from '../contexts/OfflineContext';
import { IssueCategory, IssuePriority, IssueStatus, WaterSource } from '../types';
import {
  Button,
  Card,
  IssueCategoryIcon,
  IssueStatusBadge,
  LanguageSwitcher,
  LoadingState,
  SourceStatusBadge,
  SourceTypeIcon,
} from '../components/ui/Primitives';
import { QrScannerModal } from '../components/qr/QrScannerModal';
import { SyncDrawer } from '../components/offline/SyncDrawer';

const ISSUE_CATEGORIES: IssueCategory[] = [
  'NO_WATER',
  'LOW_FLOW',
  'LEAK',
  'BROKEN_PUMP',
  'UNSAFE_APPEARANCE',
  'PHYSICAL_DAMAGE',
  'OTHER',
];

export const PublicReportPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { sourceCode: routeSourceCode } = useParams<{ sourceCode?: string }>();
  const navigate = useNavigate();
  const { isOnline, enqueueMutation, pendingCount } = useOffline();

  const [lookupCode, setLookupCode] = useState(routeSourceCode || '');
  const [source, setSource] = useState<WaterSource | null>(null);
  const [sourceState, setSourceState] = useState<
    'IDLE' | 'LOADING' | 'READY' | 'NOT_FOUND' | 'ARCHIVED'
  >('IDLE');
  const [archivedInfo, setArchivedInfo] = useState<{
    sourceCode: string;
    name: string;
  } | null>(null);

  const [category, setCategory] = useState<IssueCategory | null>(null);
  const [description, setDescription] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [reporterContact, setReporterContact] = useState('');
  const [websiteHoneypot, setWebsiteHoneypot] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [submittedReceipt, setSubmittedReceipt] = useState<{
    issueCode?: string;
    offlineQueued?: boolean;
    category: IssueCategory;
  } | null>(null);

  const [trackCode, setTrackCode] = useState('');
  const [trackedIssue, setTrackedIssue] = useState<{
    issueCode: string;
    status: IssueStatus;
    priority: IssuePriority;
    category: IssueCategory;
    reportedAt: string;
    waterSource: { sourceCode: string; name: string; communityName: string };
  } | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);

  const loadSource = useCallback(async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setSourceState('LOADING');
    setSubmittedReceipt(null);
    setSubmitError(null);
    try {
      const res = await apiRequest<{ source: WaterSource }>(
        `/api/public/sources/${encodeURIComponent(clean)}`,
        { skipAuth: true, cacheKey: `public_source_${clean}` }
      );
      setSource(res.source);
      setSourceState('READY');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 410 || err.code === 'SOURCE_ARCHIVED') {
          const payload = err.details as { source?: { sourceCode: string; name: string } };
          setArchivedInfo(payload?.source || { sourceCode: clean, name: '' });
          setSource(null);
          setSourceState('ARCHIVED');
          return;
        }
        if (err.status === 404) {
          setSource(null);
          setSourceState('NOT_FOUND');
          return;
        }
      }
      setSource(null);
      setSourceState('NOT_FOUND');
    }
  }, []);

  useEffect(() => {
    if (routeSourceCode) {
      setLookupCode(routeSourceCode.toUpperCase());
      loadSource(routeSourceCode);
    } else {
      setSourceState('IDLE');
      setSource(null);
    }
  }, [routeSourceCode, loadSource]);

  const handleFindSource = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = lookupCode.trim().toUpperCase();
    if (!clean) return;
    navigate(`/source/${encodeURIComponent(clean)}`);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!source || !category) return;
    setSubmitting(true);
    setSubmitError(null);

    const mutationId = crypto.randomUUID();
    const fields: Record<string, string> = {
      sourceCode: source.sourceCode,
      category,
      description: description.trim(),
      reporterName: reporterName.trim(),
      reporterContact: reporterContact.trim(),
      website: websiteHoneypot,
      clientMutationId: mutationId,
    };

    try {
      if (!isOnline) {
        await enqueueMutation({
          type: 'PUBLIC_REPORT',
          label: `${source.sourceCode} — ${t(`issueCategories.${category}`)}`,
          endpoint: '/api/public/reports',
          method: 'POST',
          isFormData: true,
          fields,
          files: photos.map((f) => ({
            fieldName: 'photos',
            name: f.name,
            type: f.type,
            blob: f,
          })),
        });
        setSubmittedReceipt({ offlineQueued: true, category });
      } else {
        const fd = new FormData();
        for (const [k, v] of Object.entries(fields)) {
          fd.append(k, v);
        }
        for (const file of photos) {
          fd.append('photos', file);
        }
        const res = await apiRequest<{
          issue: { issueCode: string; category: IssueCategory };
        }>('/api/public/reports', {
          method: 'POST',
          skipAuth: true,
          body: fd,
        });
        setSubmittedReceipt({
          issueCode: res.issue.issueCode,
          category: res.issue.category,
        });
      }
      setCategory(null);
      setDescription('');
      setReporterName('');
      setReporterContact('');
      setPhotos([]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) {
        await enqueueMutation({
          type: 'PUBLIC_REPORT',
          label: `${source.sourceCode} — ${t(`issueCategories.${category}`)}`,
          endpoint: '/api/public/reports',
          method: 'POST',
          isFormData: true,
          fields,
          files: photos.map((f) => ({
            fieldName: 'photos',
            name: f.name,
            type: f.type,
            blob: f,
          })),
        });
        setSubmittedReceipt({ offlineQueued: true, category });
      } else {
        setSubmitError(
          err instanceof Error ? err.message : 'Unable to submit report'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrackIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError(null);
    setTrackedIssue(null);
    if (!trackCode.trim()) return;
    try {
      const res = await apiRequest<{ issue: typeof trackedIssue }>(
        `/api/public/issues/${encodeURIComponent(trackCode.trim().toUpperCase())}/status`,
        { skipAuth: true }
      );
      setTrackedIssue(res.issue);
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : 'Issue ID not found');
    }
  };

  const localizedCommunity = (src: WaterSource) => {
    const lang = i18n.language.slice(0, 2);
    if (lang === 'hi' && src.community?.nameHi) return src.community.nameHi;
    if (lang === 'mr' && src.community?.nameMr) return src.community.nameMr;
    return src.communityName;
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-water-50 via-slate-50 to-slate-100 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-water-100 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-3">
          <Link to="/report" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-water-700 text-white shadow-sm">
              <Droplets className="h-6 w-6" />
            </div>
            <div>
              <span className="block text-base font-extrabold text-slate-900 dark:text-white leading-tight">
                WaterWatch
              </span>
              <span className="block text-[11px] text-slate-500">
                {t('app.tagline')}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSyncOpen(true)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold border ${
                isOnline
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-300'
              }`}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <CloudOff className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">
                {isOnline ? t('offline.online') : t('offline.offline')}
              </span>
              {pendingCount > 0 && (
                <span className="ml-1 rounded-full bg-sky-600 px-1.5 text-[10px] text-white">
                  {pendingCount}
                </span>
              )}
            </button>

            <LanguageSwitcher compact />

            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Lock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('public.staffLoginLink')}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 space-y-6">
        {/* Hero / Lookup Card */}
        <Card className="overflow-hidden border-water-200 dark:border-slate-800">
          <div className="bg-gradient-to-r from-water-800 to-water-600 px-6 py-6 text-white">
            <h1 className="text-xl sm:text-2xl font-extrabold">
              {t('public.heroTitle')}
            </h1>
            <p className="mt-1.5 text-sm text-water-100">{t('public.heroSubtitle')}</p>
          </div>

          <div className="p-5 space-y-4">
            <form onSubmit={handleFindSource} className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
                <input
                  type="text"
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  placeholder={t('public.enterSourceCode')}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-11 pr-4 py-3 text-base font-medium uppercase focus:border-water-600 focus:outline-none focus:ring-2 focus:ring-water-500/20"
                />
              </div>
              <Button type="submit" size="lg">
                {t('public.findSource')}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => setScannerOpen(true)}
              >
                <QrCode className="h-5 w-5 text-water-700" />
                <span className="sm:hidden md:inline">{t('public.scanQrButton')}</span>
              </Button>
            </form>
          </div>
        </Card>

        {sourceState === 'LOADING' && <LoadingState />}

        {sourceState === 'NOT_FOUND' && (
          <Card className="p-6 border-rose-200 bg-rose-50/70 dark:bg-rose-950/20 text-center space-y-2">
            <AlertTriangle className="h-10 w-10 text-rose-600 mx-auto" />
            <h2 className="text-lg font-bold text-rose-900 dark:text-rose-200">
              {t('public.sourceNotFoundTitle')}
            </h2>
            <p className="text-sm text-rose-700 dark:text-rose-300">
              {t('public.sourceNotFoundDesc')}
            </p>
          </Card>
        )}

        {sourceState === 'ARCHIVED' && (
          <Card className="p-6 border-amber-200 bg-amber-50/70 dark:bg-amber-950/20 text-center space-y-2">
            <Archive className="h-10 w-10 text-amber-600 mx-auto" />
            <h2 className="text-lg font-bold text-amber-900 dark:text-amber-200">
              {t('public.sourceArchivedTitle')} ({archivedInfo?.sourceCode})
            </h2>
            {archivedInfo?.name && (
              <p className="font-semibold text-sm text-amber-800 dark:text-amber-300">
                {archivedInfo.name}
              </p>
            )}
            <p className="text-sm text-amber-700 dark:text-amber-300">
              {t('public.sourceArchivedDesc')}
            </p>
          </Card>
        )}

        {/* Active Water Source + Report Form */}
        {sourceState === 'READY' && source && (
          <>
            <Card className="p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-water-100 text-water-800 px-2.5 py-0.5 text-xs font-extrabold">
                      {source.sourceCode}
                    </span>
                    <SourceStatusBadge status={source.status} />
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    {source.name}
                  </h2>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <SourceTypeIcon type={source.type} className="h-4 w-4 text-water-700" />
                      {t(`sourceTypes.${source.type}`)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      {localizedCommunity(source)} • {source.address}
                    </span>
                  </div>
                </div>

                <div className="flex gap-4 text-right text-xs">
                  <div>
                    <span className="block text-slate-500">{t('public.openIssuesLabel')}</span>
                    <span className="text-base font-bold text-slate-900 dark:text-white">
                      {source.openIssueCount ?? 0}
                    </span>
                  </div>
                  <div>
                    <span className="block text-slate-500">{t('public.lastInspectedLabel')}</span>
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {source.lastInspectionDate
                        ? new Date(source.lastInspectionDate).toLocaleDateString()
                        : t('public.neverInspected')}
                    </span>
                  </div>
                </div>
              </div>
              {source.description && (
                <p className="text-sm text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-3">
                  {source.description}
                </p>
              )}
            </Card>

            {submittedReceipt ? (
              <Card className="p-6 text-center space-y-4 border-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30">
                <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
                {submittedReceipt.offlineQueued ? (
                  <>
                    <h3 className="text-xl font-bold text-emerald-900 dark:text-emerald-200">
                      {t('public.savedOfflineTitle')}
                    </h3>
                    <p className="text-sm text-emerald-800 dark:text-emerald-300">
                      {t('public.savedOfflineDesc')}
                    </p>
                  </>
                ) : (
                  <>
                    <h3 className="text-xl font-bold text-emerald-900 dark:text-emerald-200">
                      {t('public.confirmationTitle')}
                    </h3>
                    <p className="text-sm text-emerald-800 dark:text-emerald-300">
                      {t('public.confirmationSubtitle')}
                    </p>
                    <div className="inline-block rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 px-5 py-3 shadow-sm">
                      <span className="block text-xs text-slate-500">
                        {t('public.yourIssueId')}
                      </span>
                      <span className="text-xl font-extrabold text-water-700">
                        {submittedReceipt.issueCode}
                      </span>
                    </div>
                  </>
                )}
                <div>
                  <Button onClick={() => setSubmittedReceipt(null)}>
                    {t('public.reportAnother')}
                  </Button>
                </div>
              </Card>
            ) : (
              <Card className="p-5 sm:p-6">
                <form onSubmit={handleSubmitReport} className="space-y-5">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3">
                      {t('public.selectProblemTitle')} *
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {ISSUE_CATEGORIES.map((cat) => {
                        const selected = category === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setCategory(cat)}
                            className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 p-4 text-center transition-all min-h-[96px] ${
                              selected
                                ? 'border-water-700 bg-water-50 dark:bg-water-950/60 text-water-900 dark:text-water-100 shadow-sm'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-water-400'
                            }`}
                          >
                            <IssueCategoryIcon
                              category={cat}
                              className={`h-7 w-7 ${
                                selected ? 'text-water-700 dark:text-water-300' : 'text-slate-500'
                              }`}
                            />
                            <span className="text-xs sm:text-sm font-bold leading-snug">
                              {t(`issueCategories.${cat}`)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Honeypot field hidden from human users */}
                  <input
                    type="text"
                    name="website"
                    value={websiteHoneypot}
                    onChange={(e) => setWebsiteHoneypot(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                    className="hidden"
                    aria-hidden="true"
                  />

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                      {t('public.descriptionLabel')}
                    </label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={t('public.descriptionPlaceholder')}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:border-water-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      {t('public.photoLabel')}
                    </label>
                    <p className="text-xs text-slate-500 mb-2">{t('public.photoHint')}</p>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-water-400 bg-water-50/50 dark:bg-slate-800 px-4 py-3 text-sm font-semibold text-water-800 dark:text-water-300 hover:bg-water-50">
                      <Camera className="h-5 w-5" />
                      <span>
                        {photos.length > 0
                          ? `${photos.length} photo(s) selected`
                          : t('sources.uploadPhotos')}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        capture="environment"
                        multiple
                        className="hidden"
                        onChange={(e) =>
                          setPhotos(Array.from(e.target.files || []).slice(0, 3))
                        }
                      />
                    </label>
                  </div>

                  <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
                    <p className="text-xs font-semibold text-slate-500">
                      {t('public.contactSection')}
                    </p>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={reporterName}
                        onChange={(e) => setReporterName(e.target.value)}
                        placeholder={t('public.reporterName')}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                      />
                      <input
                        type="tel"
                        value={reporterContact}
                        onChange={(e) => setReporterContact(e.target.value)}
                        placeholder={t('public.reporterPhone')}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>

                  {submitError && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">
                      {submitError}
                    </div>
                  )}

                  <Button
                    type="submit"
                    size="lg"
                    disabled={!category || submitting}
                    className="w-full text-base"
                  >
                    <Send className="h-5 w-5" />
                    {submitting ? t('public.submittingReport') : t('public.submitReport')}
                  </Button>
                </form>
              </Card>
            )}
          </>
        )}

        {/* Issue Status Tracker */}
        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
            {t('public.trackIssueTitle')}
          </h3>
          <form onSubmit={handleTrackIssue} className="flex gap-2">
            <input
              type="text"
              value={trackCode}
              onChange={(e) => setTrackCode(e.target.value)}
              placeholder={t('public.enterIssueCode')}
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm uppercase"
            />
            <Button type="submit" variant="outline">
              {t('public.checkStatus')}
            </Button>
          </form>
          {trackError && <p className="text-xs text-rose-600">{trackError}</p>}
          {trackedIssue && (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3.5 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold">
                  {trackedIssue.issueCode} — {trackedIssue.waterSource.name} (
                  {trackedIssue.waterSource.sourceCode})
                </p>
                <p className="text-xs text-slate-500">
                  {t(`issueCategories.${trackedIssue.category}`)} •{' '}
                  {new Date(trackedIssue.reportedAt).toLocaleDateString()}
                </p>
              </div>
              <IssueStatusBadge status={trackedIssue.status} />
            </div>
          )}
        </Card>
      </main>

      <QrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => navigate(`/source/${encodeURIComponent(code)}`)}
      />
      <SyncDrawer open={syncOpen} onClose={() => setSyncOpen(false)} />
    </div>
  );
};
