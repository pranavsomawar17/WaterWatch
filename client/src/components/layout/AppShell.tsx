import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  BarChart3,
  Bell,
  Building2,
  ClipboardCheck,
  CloudOff,
  Download,
  Droplets,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  QrCode,
  RefreshCw,
  Settings,
  Sun,
  Users,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useOffline } from '../../contexts/OfflineContext';
import { apiRequest, getAuthToken } from '../../lib/api';
import { IssueCategory, IssuePriority, NotificationItem, RoleName } from '../../types';
import { cn, LanguageSwitcher } from '../ui/Primitives';
import { SyncDrawer } from '../offline/SyncDrawer';
import { QrScannerModal } from '../qr/QrScannerModal';
import { LiveIssueAlert, NewIssuePopup } from '../notifications/NewIssuePopup';

interface RoleThemeConfig {
  canvas: string;
  shellBg: string;
  logoCircle: string;
  pillActive: string;
  pillInactive: string;
  railActive: string;
  roleBadge: string;
  avatarBg: string;
}

const ROLE_THEMES: Record<RoleName, RoleThemeConfig> = {
  SUPER_ADMIN: {
    canvas: 'bg-[#f3f4fa] dark:bg-[#0b0b0e]',
    shellBg: 'bg-white/90 dark:bg-[#121215]/95 border-indigo-200/60 dark:border-zinc-800',
    logoCircle: 'bg-indigo-600 text-white',
    pillActive:
      'bg-indigo-600 text-white border-indigo-600 shadow-sm dark:bg-indigo-500 dark:border-indigo-500',
    pillInactive:
      'bg-slate-100/80 text-slate-600 border-transparent hover:bg-indigo-50 hover:text-indigo-700 dark:bg-[#1a1a1f] dark:text-zinc-300 dark:hover:bg-zinc-800',
    railActive: 'bg-indigo-600 text-white shadow-sm',
    roleBadge:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
    avatarBg: 'bg-indigo-600 text-white',
  },
  ORG_ADMIN: {
    canvas: 'bg-[#f4f6fa] dark:bg-[#0b0b0d]',
    shellBg: 'bg-white/90 dark:bg-[#121214]/95 border-slate-200/80 dark:border-zinc-800',
    logoCircle: 'bg-blue-600 text-white',
    pillActive:
      'bg-slate-900 text-white border-slate-900 shadow-sm dark:bg-blue-600 dark:border-blue-600',
    pillInactive:
      'bg-slate-100/80 text-slate-600 border-transparent hover:bg-blue-50 hover:text-blue-700 dark:bg-[#1a1a1d] dark:text-zinc-300 dark:hover:bg-zinc-800',
    railActive: 'bg-blue-600 text-white shadow-sm',
    roleBadge:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
    avatarBg: 'bg-blue-600 text-white',
  },
  COMMITTEE_MEMBER: {
    canvas: 'bg-[#f2f8f5] dark:bg-[#0b0e0d]',
    shellBg: 'bg-white/90 dark:bg-[#111513]/95 border-emerald-200/60 dark:border-zinc-800',
    logoCircle: 'bg-emerald-600 text-white',
    pillActive:
      'bg-emerald-600 text-white border-emerald-600 shadow-sm dark:bg-emerald-500 dark:border-emerald-500',
    pillInactive:
      'bg-emerald-50/70 text-slate-600 border-transparent hover:bg-emerald-100/70 hover:text-emerald-800 dark:bg-[#181d1a] dark:text-zinc-300 dark:hover:bg-zinc-800',
    railActive: 'bg-emerald-600 text-white shadow-sm',
    roleBadge:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    avatarBg: 'bg-emerald-600 text-white',
  },
  INSPECTOR: {
    canvas: 'bg-[#f2f8fa] dark:bg-[#0b0d0e]',
    shellBg: 'bg-white/90 dark:bg-[#111416]/95 border-cyan-200/60 dark:border-zinc-800',
    logoCircle: 'bg-cyan-600 text-white',
    pillActive:
      'bg-cyan-600 text-white border-cyan-600 shadow-sm dark:bg-cyan-500 dark:border-cyan-500',
    pillInactive:
      'bg-cyan-50/70 text-slate-600 border-transparent hover:bg-cyan-100/70 hover:text-cyan-800 dark:bg-[#181c1e] dark:text-zinc-300 dark:hover:bg-zinc-800',
    railActive: 'bg-cyan-600 text-white shadow-sm',
    roleBadge:
      'bg-cyan-50 text-cyan-800 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800',
    avatarBg: 'bg-cyan-600 text-white',
  },
  REPAIR_WORKER: {
    canvas: 'bg-[#faf6f0] dark:bg-[#0e0c0a]',
    shellBg: 'bg-white/90 dark:bg-[#161412]/95 border-amber-200/70 dark:border-zinc-800',
    logoCircle: 'bg-orange-500 text-white',
    pillActive:
      'bg-orange-500 text-white border-orange-500 shadow-sm dark:bg-orange-500 dark:border-orange-500',
    pillInactive:
      'bg-amber-50/80 text-stone-700 border-transparent hover:bg-amber-100 hover:text-orange-800 dark:bg-[#1d1a17] dark:text-zinc-300 dark:hover:bg-zinc-800',
    railActive: 'bg-orange-500 text-white shadow-sm',
    roleBadge:
      'bg-amber-50 text-orange-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    avatarBg: 'bg-orange-500 text-white',
  },
};

export const AppShell: React.FC = () => {
  const { t } = useTranslation();
  const { user, logout, hasRole } = useAuth();
  const {
    isOnline,
    isSyncing,
    pendingCount,
    conflictCount,
    canInstallApp,
    promptInstall,
    prefetchFieldData,
  } = useOffline();
  const navigate = useNavigate();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [syncDrawerOpen, setSyncDrawerOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [liveAlerts, setLiveAlerts] = useState<LiveIssueAlert[]>([]);
  const seenPopupIdsRef = useRef<Set<string>>(new Set());
  const sessionStartRef = useRef<number>(Date.now());

  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('waterwatch_theme') === 'dark';
  });

  const theme = ROLE_THEMES[user?.role || 'ORG_ADMIN'];

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('waterwatch_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    if (!user) return;
    prefetchFieldData();

    const fetchUnread = () => {
      apiRequest<{ unreadCount: number; notifications: NotificationItem[] }>(
        '/api/notifications?limit=10'
      )
        .then((res) => {
          setUnreadNotifications(res.unreadCount || 0);
          for (const n of res.notifications || []) {
            const createdMs = new Date(n.createdAt).getTime();
            if (
              !n.isRead &&
              (n.type === 'NEW_ISSUE' || n.type === 'CRITICAL_ISSUE') &&
              n.entityType === 'ISSUE' &&
              n.entityId &&
              createdMs >= sessionStartRef.current - 5000 &&
              !seenPopupIdsRef.current.has(n.entityId)
            ) {
              seenPopupIdsRef.current.add(n.entityId);
              const meta = n.metadata || {};
              setLiveAlerts((prev) => [
                ...prev,
                {
                  issueId: n.entityId!,
                  issueCode: meta.issueCode || 'NEW',
                  sourceCode: meta.sourceCode || '',
                  sourceName: meta.sourceName || n.title,
                  communityName: '',
                  category: (meta.category as IssueCategory) || 'OTHER',
                  priority:
                    (meta.priority as IssuePriority) ||
                    (n.type === 'CRITICAL_ISSUE' ? 'CRITICAL' : 'MEDIUM'),
                  reportedAt: n.createdAt,
                },
              ]);
            }
          }
        })
        .catch(() => {});
    };

    fetchUnread();
    const interval = setInterval(fetchUnread, 25000);
    window.addEventListener('waterwatch:notifications-changed', fetchUnread);

    const token = getAuthToken();
    let es: EventSource | null = null;
    if (token && typeof EventSource !== 'undefined') {
      es = new EventSource(
        `/api/notifications/stream?token=${encodeURIComponent(token)}`
      );
      es.addEventListener('issue_created', (evt) => {
        try {
          const payload = JSON.parse((evt as MessageEvent).data) as LiveIssueAlert;
          if (!seenPopupIdsRef.current.has(payload.issueId)) {
            seenPopupIdsRef.current.add(payload.issueId);
            setLiveAlerts((prev) => [...prev, payload]);
          }
          setUnreadNotifications((c) => c + 1);
          window.dispatchEvent(new CustomEvent('waterwatch:issue-created'));
        } catch {
          // ignore malformed SSE payload
        }
      });
    }

    return () => {
      clearInterval(interval);
      window.removeEventListener('waterwatch:notifications-changed', fetchUnread);
      es?.close();
    };
  }, [user, prefetchFieldData]);

  interface NavItem {
    to: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    show: boolean;
    badge?: number;
  }

  const primaryTabs: NavItem[] = [
    { to: '/app/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard, show: true },
    { to: '/app/sources', label: t('nav.sources'), icon: Droplets, show: true },
    { to: '/app/map', label: t('nav.map'), icon: MapIcon, show: true },
    {
      to: '/app/issues',
      label: t('nav.issues'),
      icon: AlertCircle,
      show: hasRole('SUPER_ADMIN', 'ORG_ADMIN', 'COMMITTEE_MEMBER', 'INSPECTOR'),
    },
    {
      to: '/app/repairs',
      label: t('nav.repairs'),
      icon: Wrench,
      show: hasRole('SUPER_ADMIN', 'ORG_ADMIN', 'COMMITTEE_MEMBER', 'REPAIR_WORKER'),
    },
    {
      to: '/app/inspections',
      label: t('nav.inspections'),
      icon: ClipboardCheck,
      show: hasRole('SUPER_ADMIN', 'ORG_ADMIN', 'COMMITTEE_MEMBER', 'INSPECTOR'),
    },
    {
      to: '/app/analytics',
      label: t('nav.analytics'),
      icon: BarChart3,
      show: hasRole('SUPER_ADMIN', 'ORG_ADMIN', 'COMMITTEE_MEMBER', 'INSPECTOR'),
    },
  ].filter((item) => item.show);

  const railItems: NavItem[] = [
    {
      to: '/app/notifications',
      label: t('nav.notifications'),
      icon: Bell,
      badge: unreadNotifications > 0 ? unreadNotifications : undefined,
      show: true,
    },
    {
      to: '/app/users',
      label: t('nav.users'),
      icon: Users,
      show: hasRole('SUPER_ADMIN', 'ORG_ADMIN'),
    },
    {
      to: '/app/organizations',
      label: t('nav.organizations'),
      icon: Building2,
      show: hasRole('SUPER_ADMIN', 'ORG_ADMIN', 'COMMITTEE_MEMBER'),
    },
    { to: '/app/settings', label: t('nav.settings'), icon: Settings, show: true },
  ].filter((item) => item.show);

  const allNavItems = [...primaryTabs, ...railItems];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const initials = (user?.fullName || 'WW')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={cn('min-h-screen flex flex-col role-themed-app transition-colors', theme.canvas)}
      data-role={user?.role}
    >
      {/* Sleek Top Bento Capsule Header */}
      <header
        className={cn(
          'sticky top-0 z-30 border-b backdrop-blur-md no-print',
          theme.shellBg
        )}
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3">
          {/* Left: Brand Mark + Pill Tabs */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden rounded-full border border-slate-200 dark:border-zinc-700 p-2 text-slate-600 dark:text-zinc-300"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <NavLink to="/app/dashboard" className="flex items-center gap-2.5 shrink-0">
              <div
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-full shadow-sm',
                  theme.logoCircle
                )}
              >
                <Droplets className="h-5 w-5" />
              </div>
            </NavLink>

            {/* Primary Pill Navigation */}
            <nav className="hidden lg:flex items-center gap-1.5 overflow-x-auto">
              {primaryTabs.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      cn(
                        'inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-all',
                        isActive ? theme.pillActive : theme.pillInactive
                      )
                    }
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* Right: Minimal Pill Controls + User Chip */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSyncDrawerOpen(true)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors',
                conflictCount > 0
                  ? 'bg-rose-50 text-rose-700 border-rose-300'
                  : !isOnline
                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                    : pendingCount > 0
                      ? 'bg-sky-50 text-sky-800 border-sky-300'
                      : 'bg-emerald-50/90 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
              )}
              title={isOnline ? t('offline.online') : t('offline.offline')}
            >
              {isSyncing ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : isOnline ? (
                <Wifi className="h-3.5 w-3.5" />
              ) : (
                <CloudOff className="h-3.5 w-3.5" />
              )}
              <span className="hidden xl:inline">
                {isOnline ? t('offline.online') : t('offline.offline')}
              </span>
              {pendingCount > 0 && (
                <span className="rounded-full bg-sky-600 px-1.5 text-[10px] text-white">
                  {pendingCount}
                </span>
              )}
              {conflictCount > 0 && (
                <span className="rounded-full bg-rose-600 px-1.5 text-[10px] text-white">
                  !{conflictCount}
                </span>
              )}
            </button>

            {canInstallApp && (
              <button
                type="button"
                onClick={promptInstall}
                className="hidden md:inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-zinc-800"
                title={t('app.installApp')}
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-[#1a1a1d] text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800"
              title={t('nav.scanQr')}
            >
              <QrCode className="h-4 w-4" />
            </button>

            <LanguageSwitcher compact />

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-[#1a1a1d] text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800"
              title={darkMode ? t('app.lightMode') : t('app.darkMode')}
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <NavLink
              to="/app/notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-[#1a1a1d] text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800"
              title={t('nav.notifications')}
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </NavLink>

            {/* User Profile & Role Badge */}
            <div className="hidden sm:flex items-center gap-2.5 pl-1">
              <div className="text-right leading-tight">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  {user?.fullName}
                </p>
                <span
                  className={cn(
                    'inline-block mt-0.5 rounded-full border px-2 py-0 text-[10px] font-bold',
                    theme.roleBadge
                  )}
                >
                  {user?.role ? t(`roles.${user.role}`) : ''}
                </span>
              </div>
              <div
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-full text-xs font-extrabold shadow-sm',
                  theme.avatarBg
                )}
              >
                {initials}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 dark:border-zinc-700 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                title={t('nav.logout')}
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Layout: Minimal Floating Left Icon Rail + Bento Content */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 gap-5 px-4 py-5">
        <aside className="hidden lg:flex flex-col items-center justify-between py-2 no-print">
          <div className="flex flex-col items-center gap-2.5 sticky top-24">
            {railItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={item.label}
                  className={({ isActive }) =>
                    cn(
                      'relative flex h-11 w-11 items-center justify-center rounded-full border transition-all',
                      isActive
                        ? `${theme.railActive} border-transparent`
                        : 'border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-[#151517] text-slate-600 dark:text-zinc-300 hover:scale-105'
                    )
                  }
                >
                  <Icon className="h-4 w-4" />
                  {item.badge !== undefined && (
                    <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white">
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}

            <div className="my-1 h-px w-6 bg-slate-200 dark:bg-zinc-800" />

            <NavLink
              to="/report"
              title={t('nav.publicPortal')}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-[#151517] text-slate-600 dark:text-zinc-300 hover:scale-105 transition-transform"
            >
              <ExternalLink className="h-4 w-4" />
            </NavLink>
          </div>
        </aside>

        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-white dark:bg-[#141416] shadow-2xl">
            <div className="flex items-center justify-between px-4 py-4 border-b border-slate-200 dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-full',
                    theme.logoCircle
                  )}
                >
                  <Droplets className="h-5 w-5" />
                </div>
                <div>
                  <span className="font-bold text-sm block">WaterWatch</span>
                  <span className="text-[11px] text-slate-500">
                    {user?.role ? t(`roles.${user.role}`) : ''}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-2 rounded-full text-slate-500"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {allNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileNavOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center justify-between rounded-full px-4 py-2.5 text-sm font-medium',
                        isActive ? theme.pillActive : 'text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800'
                      )
                    }
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {item.badge !== undefined && (
                      <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold text-white">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 dark:border-zinc-800 p-3 space-y-2">
              <NavLink
                to="/report"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center justify-between rounded-full border border-slate-200 dark:border-zinc-700 px-4 py-2 text-xs font-semibold"
              >
                <span>{t('nav.publicPortal')}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </NavLink>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                <LogOut className="h-4 w-4" />
                {t('nav.logout')}
              </button>
            </div>
          </aside>
        </div>
      )}

      <NewIssuePopup
        alerts={liveAlerts}
        onDismiss={(issueId) =>
          setLiveAlerts((prev) => prev.filter((a) => a.issueId !== issueId))
        }
        onViewIssue={(issueId) => {
          setLiveAlerts((prev) => prev.filter((a) => a.issueId !== issueId));
          navigate(`/app/issues?issueId=${encodeURIComponent(issueId)}`);
        }}
      />
      <SyncDrawer open={syncDrawerOpen} onClose={() => setSyncDrawerOpen(false)} />
      <QrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => navigate(`/app/sources/${code}`)}
      />
    </div>
  );
};
