import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getInitials } from '../lib/formatters';

const PRIMARY_NAV = [
  { to: '/manager', label: 'Tổng quan', icon: LayoutDashboard, end: true },
  { to: '/manager/learners', label: 'Người học', icon: Users, end: false },
  { to: '/manager/analytics', label: 'Phân tích học tập', icon: BarChart3, end: false },
];

const INSTRUCTOR_AVATAR_URL = '/src/assets/images/avatar_instructor_1798032270160.jpg';

function resolveBreadcrumb(pathname: string): { section: string; detail?: string } {
  if (pathname === '/manager') return { section: 'Tổng quan' };
  if (pathname === '/manager/learners') return { section: 'Người học' };
  if (pathname.startsWith('/manager/learners/')) {
    return { section: 'Người học', detail: 'Hồ sơ cá nhân' };
  }
  if (pathname === '/manager/analytics') return { section: 'Phân tích học tập' };
  if (pathname === '/manager/settings') return { section: 'Cài đặt hệ thống' };
  return { section: 'Tổng quan' };
}

export function ManagerLayout() {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const crumb = resolveBreadcrumb(location.pathname);
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Chủ sở hữu';
  const email = user?.email || '';

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const avatarSrc = user?.photoURL || (!avatarFailed ? INSTRUCTOR_AVATAR_URL : null);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
          <div className="min-w-0">
            <div className="truncate font-display text-lg font-bold tracking-tight text-slate-900">
              StatMate Manager
            </div>
            <p className="mt-0.5 text-xs text-slate-500">Learning Management &amp; Analytics</p>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="ml-2 p-1 text-slate-500 hover:text-slate-900 lg:hidden"
            aria-label="Đóng menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Điều hướng chính">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-teal-50 text-teal-800'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 px-3 py-3">
          <NavLink
            to="/manager/settings"
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-teal-50 text-teal-800'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Cài đặt</span>
          </NavLink>
        </div>

        <div className="border-t border-slate-200 p-4">
          <div className="flex items-center gap-3">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-9 w-9 shrink-0 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                {getInitials(displayName)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-slate-900">{displayName}</div>
              <div className="truncate text-xs text-slate-500">{email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="mt-3 flex w-full items-center justify-center gap-2 border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="p-1.5 text-slate-600 hover:text-slate-900 lg:hidden"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden whitespace-nowrap text-slate-400 sm:inline">
                StatMate Manager
              </span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-medium text-slate-900">{crumb.section}</span>
              {crumb.detail && (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    /
                  </span>
                  <span className="truncate text-slate-600">{crumb.detail}</span>
                </>
              )}
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-3 text-xs text-slate-500">
            <span className="hidden whitespace-nowrap sm:inline">Vai trò: Manager</span>
          </div>
        </header>

        <main className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
