import { useEffect, useState } from 'react';
import { SeoHead } from '../components/SeoHead';
import { clearAdminToken, fetchCurrentAdmin, getAdminToken } from '../services/api';
import type { AdminUser } from '../types/hero';
import { AdminDashboardPage } from './AdminDashboardPage';
import { AdminLoginPage } from './AdminLoginPage';

export function AdminApp() {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const token = getAdminToken();
    if (!token) {
      setChecking(false);
      return;
    }

    fetchCurrentAdmin()
      .then(({ admin: current }) => {
        setAdmin(current);
      })
      .catch(() => {
        clearAdminToken();
        setAdmin(null);
      })
      .finally(() => {
        setChecking(false);
      });
  }, []);

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-xs uppercase tracking-[0.25em] text-slate-500">
        Verifying session...
      </div>
    );
  }

  if (!admin) {
    return (
      <>
        <SeoHead
          title="Admin Login | Mixly"
          description="Mixly Storefront Manager"
          canonicalPath="/admin"
          robots="noindex, nofollow"
        />
        <AdminLoginPage onSuccess={(loggedIn) => setAdmin(loggedIn)} />
      </>
    );
  }

  return (
    <>
      <SeoHead
        title="Admin Dashboard | Mixly"
        description="Mixly Storefront Manager"
        canonicalPath="/admin"
        robots="noindex, nofollow"
      />
      <AdminDashboardPage admin={admin} onLogout={() => setAdmin(null)} />
    </>
  );
}
