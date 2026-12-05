import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Droplets, KeyRound, LogIn, QrCode } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';
import { Button, Card, LanguageSwitcher } from '../components/ui/Primitives';

const DEMO_ACCOUNTS = [
  { email: 'superadmin@waterwatch.org', label: 'Super Admin' },
  { email: 'admin@waterwatch.org', label: 'Org Admin' },
  { email: 'committee@waterwatch.org', label: 'Committee' },
  { email: 'inspector@waterwatch.org', label: 'Inspector' },
  { email: 'worker@waterwatch.org', label: 'Repair Worker' },
];

export const LoginPage: React.FC = () => {
  const { t } = useTranslation();
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [resetMode, setResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(email, password);
      if (user.role === 'REPAIR_WORKER') {
        navigate('/app/repairs');
      } else {
        navigate('/app/dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.invalidCredentials'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetNotice(null);
    try {
      const res = await apiRequest<{ message: string; devResetToken?: string }>(
        '/api/auth/password-reset/request',
        {
          method: 'POST',
          skipAuth: true,
          body: JSON.stringify({ email: resetEmail }),
        }
      );
      if (res.devResetToken) {
        setResetToken(res.devResetToken);
      }
      setResetNotice(res.message);
    } catch (err) {
      setResetNotice(err instanceof Error ? err.message : 'Request failed');
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetNotice(null);
    try {
      await apiRequest('/api/auth/password-reset/confirm', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ token: resetToken, newPassword }),
      });
      setResetMode(false);
      setError(null);
      setEmail(resetEmail);
      setPassword('');
      setResetNotice('Password updated! You may sign in now.');
    } catch (err) {
      setResetNotice(err instanceof Error ? err.message : 'Reset failed');
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-[#E6EBF1] dark:bg-[#0D0D0D] p-4">
      <div className="mx-auto w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-water-700 text-white border border-water-800">
              <Droplets className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-neutral-100">
                WaterWatch
              </h1>
              <p className="text-xs text-slate-500 dark:text-neutral-300">
                {t('app.motto')}
              </p>
            </div>
          </div>
          <LanguageSwitcher compact />
        </div>

        <Card className="p-6">
          {!resetMode ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-neutral-100">
                  {t('auth.signInTitle')}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {t('auth.signInSubtitle')}
                </p>
              </div>

              {resetNotice && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
                  {resetNotice}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-200 mb-1">
                  {t('auth.email')}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3.5 py-2.5 text-sm"
                  placeholder="admin@waterwatch.org"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-200 mb-1">
                  {t('auth.password')}
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3.5 py-2.5 text-sm"
                />
              </div>

              {error && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <Button type="submit" size="lg" disabled={submitting} className="w-full">
                <LogIn className="h-4 w-4" />
                {submitting ? t('auth.signingIn') : t('auth.signIn')}
              </Button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setResetMode(true);
                    setResetNotice(null);
                  }}
                  className="text-water-700 hover:underline font-medium"
                >
                  {t('auth.forgotPassword')}
                </button>
              </div>

              <div className="border-t border-slate-200 dark:border-neutral-700 pt-3">
                <p className="text-[11px] font-semibold text-slate-500 mb-2">
                  {t('auth.demoAccountsHint')}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => {
                        setEmail(acc.email);
                        setPassword('WaterWatch@2026');
                      }}
                      className="rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-neutral-800 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-neutral-100 hover:bg-water-50 hover:border-water-300"
                    >
                      {acc.label}
                    </button>
                  ))}
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-water-700" />
                  {t('auth.resetPasswordTitle')}
                </h2>
                <button
                  type="button"
                  onClick={() => setResetMode(false)}
                  className="text-xs text-slate-500 hover:underline"
                >
                  {t('app.back')}
                </button>
              </div>

              <form onSubmit={handleRequestReset} className="space-y-2">
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder={t('auth.email')}
                  className="w-full rounded-xl border border-slate-300 dark:border-neutral-700 px-3 py-2 text-sm"
                />
                <Button type="submit" variant="outline" size="sm" className="w-full">
                  {t('auth.requestReset')}
                </Button>
              </form>

              {resetNotice && (
                <div className="rounded-lg bg-sky-50 border border-sky-200 p-3 text-xs text-sky-900">
                  {resetNotice}
                </div>
              )}

              <form onSubmit={handleConfirmReset} className="space-y-2 border-t pt-3">
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder={t('auth.resetToken')}
                  className="w-full rounded-xl border border-slate-300 dark:border-neutral-700 px-3 py-2 text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t('auth.newPassword')}
                  className="w-full rounded-xl border border-slate-300 dark:border-neutral-700 px-3 py-2 text-sm"
                />
                <Button type="submit" size="sm" className="w-full">
                  {t('auth.confirmReset')}
                </Button>
              </form>
            </div>
          )}
        </Card>

        <Card className="p-4 text-center space-y-2">
          <p className="text-xs text-slate-600 dark:text-neutral-300">
            {t('auth.publicResidentBanner')}
          </p>
          <Link
            to="/report"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-water-800 bg-water-700 hover:bg-water-800 px-4 py-2.5 text-sm font-bold text-white transition-colors"
          >
            <QrCode className="h-4 w-4" />
            {t('auth.openPublicReport')}
          </Link>
        </Card>
      </div>
    </div>
  );
};
