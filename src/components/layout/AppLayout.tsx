import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  Plus,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useMediCare } from '../../context/MediCareContext';
import { BrandLogo } from '../common/BrandLogo';
import { LanguageSelector } from '../common/LanguageSelector';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { ReminderPopupModal } from './ReminderPopupModal';

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const { user, logout, updateProfile } = useAuth();
  const {
    dbSyncState,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    requestBrowserNotificationPermission,
    sendTestNotification,
  } = useMediCare();
  const navigate = useNavigate();
  const location = useLocation();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems = [
    { to: '/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
    { to: '/medicines', label: t('nav.medicines'), icon: Pill },
    { to: '/prescriptions', label: t('nav.prescriptions'), icon: FileText },
    { to: '/health', label: t('nav.health'), icon: Activity },
    { to: '/reports', label: 'Reports & Logs', icon: BarChart3 },
    { to: '/caregivers', label: t('nav.caregivers'), icon: Users },
    { to: '/settings', label: t('nav.settings'), icon: Settings },
  ];

  const activeNav = navItems.find((item) => location.pathname.startsWith(item.to));

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#172B3A] dark:bg-[#0B1319] dark:text-slate-100">
      {/* Desktop SaaS Sidebar (240px) */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-[#E8EDF2] bg-white lg:flex dark:border-slate-800 dark:bg-slate-900">
        <div className="flex h-14 items-center border-b border-[#E8EDF2] px-5 dark:border-slate-800">
          <Link to="/dashboard">
            <BrandLogo size="sm" />
          </Link>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#E6F4F6] text-[#0D7377] font-semibold dark:bg-teal-950/60 dark:text-teal-300'
                      : 'text-[#4A5D70] hover:bg-slate-50 hover:text-[#172B3A] dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-[#E8EDF2] p-3 space-y-2 dark:border-slate-800">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#738294] hover:bg-red-50 hover:text-red-700 transition-colors dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('nav.logout')}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Slide Drawer */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white dark:bg-slate-900">
            <div className="flex h-14 items-center justify-between border-b border-[#E8EDF2] px-5 dark:border-slate-800">
              <BrandLogo size="sm" />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation drawer"
                className="rounded-lg p-2 text-[#738294] hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav aria-label="Mobile navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setDrawerOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-[44px] items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium ${
                        isActive
                          ? 'bg-[#E6F4F6] text-[#0D7377] font-semibold dark:bg-teal-950/60 dark:text-teal-300'
                          : 'text-[#4A5D70] hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`
                    }
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="border-t border-[#E8EDF2] p-3 space-y-2 dark:border-slate-800">
              <PWAInstallButton variant="sidebar" label="Install Web App" />
              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <LogOut className="h-5 w-5 shrink-0" />
                <span>{t('nav.logout')}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-h-screen flex-col lg:pl-60">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-[#E8EDF2] bg-white/95 px-4 backdrop-blur-sm sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E8EDF2] text-[#172B3A] lg:hidden dark:border-slate-700 dark:text-slate-200"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="lg:hidden">
              <BrandLogo size="sm" />
            </span>
            <div className="hidden lg:flex items-center gap-2 text-xs text-[#738294] dark:text-slate-400">
              <Link to="/dashboard" className="font-medium hover:text-[#172B3A] dark:hover:text-slate-200">
                Workspace
              </Link>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-[#172B3A] dark:text-slate-100">
                {activeNav?.label || 'Console'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <PWAInstallButton variant="compact" label="Install App" />

            <Link
              to="/medicines/new"
              className="hidden sm:inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#0D7377] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0A5C5F] transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Medicine</span>
            </Link>

            <div className="hidden md:block">
              <LanguageSelector
                compact
                onChangeLanguage={(lang) => updateProfile({ preferredLanguage: lang })}
              />
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileMenuOpen(false);
                }}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E8EDF2] bg-white text-[#4A5D70] hover:bg-slate-50 hover:text-[#172B3A] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#0D7377] px-1 text-[10px] font-bold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="region"
                  aria-label="Notification Center"
                  className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-[#E8EDF2] bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900 z-40"
                >
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E8EDF2] dark:border-slate-800">
                    <h3 className="text-sm font-display font-semibold text-[#172B3A] dark:text-slate-100">
                      Notifications
                    </h3>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void sendTestNotification()}
                        className="text-xs font-medium text-[#4A5D70] hover:text-[#0D7377] dark:text-slate-300"
                      >
                        Test Alert
                      </button>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-xs font-medium text-[#0D7377] hover:underline dark:text-teal-400"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                  </div>
                  {typeof Notification !== 'undefined' && Notification.permission !== 'granted' && (
                    <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-[#DCE4EC] bg-[#F7F9FC] px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/70">
                      <span className="text-[#4A5D70] dark:text-slate-300">
                        {Notification.permission === 'denied'
                          ? 'Browser alerts blocked in site settings'
                          : 'Enable device notifications for due doses'}
                      </span>
                      {Notification.permission !== 'denied' && (
                        <button
                          type="button"
                          onClick={() => void requestBrowserNotificationPermission()}
                          className="shrink-0 rounded-md bg-[#0D7377] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0A5C5F]"
                        >
                          Enable
                        </button>
                      )}
                    </div>
                  )}
                  <div className="mt-2 max-h-72 overflow-y-auto divide-y divide-[#E8EDF2] dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[#738294]">
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.slice(0, 10).map((n) => (
                        <button
                          key={n.notificationId}
                          type="button"
                          onClick={() => markNotificationRead(n.notificationId)}
                          className={`w-full py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg px-2 ${
                            !n.read ? 'bg-[#F3FAFB] dark:bg-teal-950/20' : ''
                          }`}
                        >
                          <p className="text-xs font-semibold text-[#172B3A] dark:text-slate-100">
                            {n.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[#738294] dark:text-slate-400">
                            {n.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((v) => !v);
                  setNotifOpen(false);
                }}
                aria-label="Open profile menu"
                className="flex items-center gap-2 rounded-lg border border-[#E8EDF2] bg-white py-1 pl-1 pr-2.5 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
              >
                {user?.profileImage ? (
                  <img
                    src={user.profileImage}
                    alt={user.fullName}
                    referrerPolicy="no-referrer"
                    className="h-6.5 w-6.5 rounded-md object-cover"
                  />
                ) : (
                  <span className="flex h-6.5 w-6.5 items-center justify-center rounded-md bg-[#0D7377] text-xs font-bold text-white">
                    {user?.fullName?.charAt(0).toUpperCase() || 'M'}
                  </span>
                )}
                <span className="hidden sm:inline max-w-[130px] truncate text-xs font-semibold text-[#172B3A] dark:text-slate-100">
                  {user?.fullName?.trim().split(/\s+/)[0] || 'User'}
                </span>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-[#E8EDF2] bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900 z-40">
                  <div className="border-b border-[#E8EDF2] px-3 py-2 dark:border-slate-800">
                    <p className="truncate text-sm font-semibold text-[#172B3A] dark:text-slate-100">
                      {user?.fullName}
                    </p>
                    <p className="truncate text-xs text-[#738294] dark:text-slate-400">
                      {user?.email}
                    </p>
                  </div>
                  <div className="pt-1 space-y-0.5">
                    <Link
                      to="/settings"
                      onClick={() => setProfileMenuOpen(false)}
                      className="block rounded-lg px-3 py-2 text-sm text-[#172B3A] hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {t('nav.settings')}
                    </Link>
                    <Link
                      to="/caregivers"
                      onClick={() => setProfileMenuOpen(false)}
                      className="block rounded-lg px-3 py-2 text-sm text-[#172B3A] hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {t('nav.caregivers')}
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      {t('nav.logout')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          {(dbSyncState.status === 'permission-denied' ||
            dbSyncState.status === 'quota-exceeded' ||
            dbSyncState.status === 'error') &&
            dbSyncState.errorMessage && (
              <div
                role="alert"
                className="no-print mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200"
              >
                <strong className="font-semibold">Firebase Realtime Database Notice:</strong>{' '}
                {dbSyncState.errorMessage}
              </div>
            )}
          {children}
        </main>

        {/* Mobile Bottom Nav */}
        <nav
          aria-label="Quick mobile navigation"
          className="no-print fixed bottom-0 inset-x-0 z-30 flex h-14 items-center justify-around border-t border-[#E8EDF2] bg-white/95 backdrop-blur-sm lg:hidden dark:border-slate-800 dark:bg-slate-900/95"
        >
          {[
            { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
            { to: '/medicines', label: 'Medicines', icon: Pill },
            { to: '/health', label: 'Health', icon: Activity },
            { to: '/reports', label: 'Reports', icon: BarChart3 },
            { to: '/settings', label: 'Settings', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 px-2 py-1 text-[11px] font-medium ${
                    isActive
                      ? 'text-[#0D7377] dark:text-teal-400'
                      : 'text-[#738294] dark:text-slate-400'
                  }`
                }
              >
                <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <ReminderPopupModal />
    </div>
  );
}
