import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, MapPin, Plus } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { Community, Organization } from '../types';
import { Button, Card, LoadingState, Modal } from '../components/ui/Primitives';

export const OrganizationsPage: React.FC = () => {
  const { t } = useTranslation();
  const { user, hasRole } = useAuth();

  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);

  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [orgName, setOrgName] = useState('');
  const [orgCode, setOrgCode] = useState('');
  const [orgType, setOrgType] = useState('GRAM_PANCHAYAT');
  const [orgDistrict, setOrgDistrict] = useState('');
  const [orgState, setOrgState] = useState('Maharashtra');

  const [commModalOpen, setCommModalOpen] = useState(false);
  const [commName, setCommName] = useState('');
  const [commNameHi, setCommNameHi] = useState('');
  const [commNameMr, setCommNameMr] = useState('');
  const [commBlock, setCommBlock] = useState('');
  const [commDistrict, setCommDistrict] = useState('');
  const [commPop, setCommPop] = useState('');
  const [commOrgId, setCommOrgId] = useState('');

  const loadData = useCallback(() => {
    setLoading(true);
    Promise.all([
      apiRequest<{ organizations: Organization[] }>('/api/organizations'),
      apiRequest<{ communities: Community[] }>('/api/organizations/communities/list'),
    ])
      .then(([oRes, cRes]) => {
        setOrgs(oRes.organizations);
        setCommunities(cRes.communities);
        if (oRes.organizations[0]) {
          setCommOrgId(user?.organizationId || oRes.organizations[0].id);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user?.organizationId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/organizations', {
      method: 'POST',
      body: JSON.stringify({
        name: orgName,
        code: orgCode,
        type: orgType,
        district: orgDistrict,
        state: orgState,
      }),
    });
    setOrgModalOpen(false);
    setOrgName('');
    setOrgCode('');
    loadData();
  };

  const handleCreateCommunity = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/organizations/communities', {
      method: 'POST',
      body: JSON.stringify({
        name: commName,
        nameHi: commNameHi || null,
        nameMr: commNameMr || null,
        block: commBlock || null,
        district: commDistrict || null,
        population: commPop ? Number(commPop) : null,
        organizationId: commOrgId || undefined,
      }),
    });
    setCommModalOpen(false);
    setCommName('');
    setCommNameHi('');
    setCommNameMr('');
    loadData();
  };

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-neutral-100">
            {t('organizations.title')}
          </h1>
          <p className="text-sm text-slate-500">{t('organizations.subtitle')}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setCommModalOpen(true)}>
            <Plus className="h-4 w-4" />
            {t('organizations.addCommunity')}
          </Button>
          {hasRole('SUPER_ADMIN') && (
            <Button size="sm" onClick={() => setOrgModalOpen(true)}>
              <Plus className="h-4 w-4" />
              {t('organizations.addOrg')}
            </Button>
          )}
        </div>
      </div>

      {/* Organizations */}
      <div className="grid md:grid-cols-2 gap-4">
        {orgs.map((org) => (
          <Card key={org.id} className="p-5 space-y-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="rounded-xl bg-water-50 dark:bg-water-950/50 p-2.5 text-water-700">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base">{org.name}</h3>
                  <p className="text-xs text-slate-500">
                    {org.code} • {org.type} • {[org.district, org.state].filter(Boolean).join(', ')}
                  </p>
                </div>
              </div>
            </div>
            {org._count && (
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 dark:bg-neutral-800 p-3 text-xs text-center">
                <div>
                  <span className="text-slate-500 block">{t('nav.sources')}</span>
                  <strong className="text-base">{org._count.waterSources}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">{t('nav.users')}</span>
                  <strong className="text-base">{org._count.users}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">{t('nav.issues')}</span>
                  <strong className="text-base">{org._count.issues}</strong>
                </div>
              </div>
            )}
          </Card>
        ))}
      </div>

      {/* Communities */}
      <Card className="p-5 space-y-4">
        <h2 className="font-bold text-base flex items-center gap-2">
          <MapPin className="h-5 w-5 text-water-700" />
          {t('sources.community')} ({communities.length})
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {communities.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-slate-200 dark:border-neutral-700 p-3.5 text-xs space-y-1"
            >
              <p className="font-bold text-sm text-slate-900 dark:text-neutral-100">
                {c.name}
              </p>
              {(c.nameHi || c.nameMr) && (
                <p className="text-slate-500">
                  {[c.nameHi, c.nameMr].filter(Boolean).join(' / ')}
                </p>
              )}
              <p className="text-slate-500">
                {[c.block, c.district, c.state].filter(Boolean).join(', ')}
              </p>
              <p className="text-water-700 font-semibold pt-1">
                {c._count?.waterSources ?? 0} {t('dashboard.sourcesCount')}
                {c.population ? ` • Pop: ${c.population}` : ''}
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* Add Org Modal */}
      <Modal
        open={orgModalOpen}
        onClose={() => setOrgModalOpen(false)}
        title={t('organizations.addOrg')}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateOrg} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">{t('organizations.orgName')} *</label>
            <input
              type="text"
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{t('organizations.orgCode')} *</label>
            <input
              type="text"
              required
              value={orgCode}
              onChange={(e) => setOrgCode(e.target.value.toUpperCase())}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm uppercase"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{t('organizations.orgType')}</label>
            <select
              value={orgType}
              onChange={(e) => setOrgType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            >
              <option value="GRAM_PANCHAYAT">Gram Panchayat</option>
              <option value="MUNICIPALITY">Municipality</option>
              <option value="NGO">NGO</option>
              <option value="WATER_COMMITTEE">Water Committee</option>
              <option value="SCHOOL">School</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              value={orgDistrict}
              onChange={(e) => setOrgDistrict(e.target.value)}
              placeholder={t('organizations.district')}
              className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={orgState}
              onChange={(e) => setOrgState(e.target.value)}
              placeholder={t('organizations.state')}
              className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOrgModalOpen(false)}>
              {t('app.cancel')}
            </Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>

      {/* Add Community Modal */}
      <Modal
        open={commModalOpen}
        onClose={() => setCommModalOpen(false)}
        title={t('organizations.addCommunity')}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateCommunity} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">{t('organizations.communityName')} *</label>
            <input
              type="text"
              required
              value={commName}
              onChange={(e) => setCommName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{t('organizations.communityNameHi')}</label>
              <input
                type="text"
                value={commNameHi}
                onChange={(e) => setCommNameHi(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('organizations.communityNameMr')}</label>
              <input
                type="text"
                value={commNameMr}
                onChange={(e) => setCommNameMr(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              value={commBlock}
              onChange={(e) => setCommBlock(e.target.value)}
              placeholder={t('organizations.block')}
              className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={commDistrict}
              onChange={(e) => setCommDistrict(e.target.value)}
              placeholder={t('organizations.district')}
              className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={commPop}
              onChange={(e) => setCommPop(e.target.value)}
              placeholder={t('organizations.population')}
              className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>
          {user?.role === 'SUPER_ADMIN' && (
            <select
              value={commOrgId}
              onChange={(e) => setCommOrgId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            >
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCommModalOpen(false)}>
              {t('app.cancel')}
            </Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
