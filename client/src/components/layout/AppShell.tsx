import React, { useEffect, useState } from 'react';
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
  LayoutDashboard,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useOffline } from '../../contexts/OfflineContext';
import { apiRequest } from '../../lib/api';
import { cn, LanguageSwitcher } from '../ui/Primitives';
import { SyncDrawer } from '../offline/SyncDrawer';
import { QrScannerModal } from '../qr/QrScannerModal';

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
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('waterwatch_theme') === 'dark';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('waterwatch_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    if (!user) return;
    prefetchFieldData();
    const fetchUnread = () => {
      apiRequest<{ unreadCount: number }>('/api/notifications?limit=1')
        .then((res) => setUnreadNotifications(res.unreadCount || 0))
        .catch(() => {});
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    window.addEventListener('waterwatch:notifications-changed', fetchUnread);
    return () => {
      clearInterval(interval);
      window.removeEventListener('waterwatch:notifications-changed', fetchUnread);
    };
  }, [user, prefetchFieldData]);

  const navItems = [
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

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 no-print">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-water-700 text-white shadow">
            <Droplets className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
              WaterWatch
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {user?.organization?.name || t('app.tagline')}
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-water-700 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  )
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 dark:border-slate-800 p-3 space-y-2">
          <NavLink
            to="/report"
            className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <span>{t('nav.publicPortal')}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </NavLink>
          <div className="flex items-center justify-between px-2 py-1">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {user?.fullName}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {user?.role ? t(`roles.${user.role}`) : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
              title={t('nav.logout')}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-white dark:bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between px-4 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-water-700 text-white">
                  <Droplets className="h-5 w-5" />
                </div>
                <span className="font-bold text-slate-900 dark:text-white">WaterWatch</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-2 rounded-lg text-slate-500"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileNavOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center justify-between rounded-xl px-3.5 py-3 text-sm font-medium',
                        isActive
                          ? 'bg-water-700 text-white'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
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
            <div className="border-t border-slate-200 dark:border-slate-800 p-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                {t('nav.logout')}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-4 py-2.5 backdrop-blur no-print">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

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
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
              )}
            >
              {isSyncing ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : isOnline ? (
                <Wifi className="h-3.5 w-3.5" />
              ) : (
                <CloudOff className="h-3.5 w-3.5" />
              )}
              <span>{isOnline ? t('offline.online') : t('offline.offline')}</span>
              {pendingCount > 0 && (
                <span className="rounded-full bg-sky-600 px-1.5 py-0.2 text-[10px] text-white">
                  {pendingCount}
                </span>
              )}
              {conflictCount > 0 && (
                <span className="rounded-full bg-rose-600 px-1.5 py-0.2 text-[10px] text-white">
                  !{conflictCount}
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {canInstallApp && (
              <button
                type="button"
                onClick={promptInstall}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-water-50 text-water-800 border border-water-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-water-100"
              >
                <Download className="h-3.5 w-3.5" />
                {t('app.installApp')}
              </button>
            )}

            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              title={t('nav.scanQr')}
            >
              <QrCode className="h-4 w-4 text-water-700 dark:text-water-400" />
              <span className="hidden md:inline">{t('nav.scanQr')}</span>
            </button>

            <LanguageSwitcher compact />

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              title={darkMode ? t('app.lightMode') : t('app.darkMode')}
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <NavLink
              to="/app/notifications"
              className="relative rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </NavLink>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <SyncDrawer open={syncDrawerOpen} onClose={() => setSyncDrawerOpen(false)} />
      <QrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => navigate(`/app/sources/${code}`)}
      />
    </div>
  );
};
