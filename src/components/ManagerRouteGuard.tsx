import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldAlert, LogOut, RefreshCw } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ConfigurationRequired } from './ConfigurationRequired';

export function ManagerRouteGuard() {
  const { status, user, errorMessage, signOut, recheckRole } = useAuth();
  const location = useLocation();

  if (status === 'not_configured') {
    return <ConfigurationRequired />;
  }

  if (status === 'loading' || status === 'verifying_role') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="w-full max-w-sm border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-teal-700" />
          <p className="mt-4 text-sm font-medium text-slate-900">
            {status === 'verifying_role'
              ? 'Đang xác minh quyền quản lý...'
              : 'Đang kiểm tra phiên đăng nhập...'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Không truy vấn dữ liệu trước khi xác thực.</p>
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (status === 'unauthorized' || status === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12">
        <div className="w-full max-w-lg border border-slate-200 bg-white p-8">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
            <div>
              <h1 className="text-xl font-semibold text-slate-900">Từ chối truy cập</h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {errorMessage ||
                  'Tài khoản này không có quyền truy cập StatMate Quản lý. Chỉ tài khoản chủ sở hữu được cấp quyền trong danh bạ bảo vệ mới có thể xem dữ liệu quản lý.'}
              </p>
              {user && (
                <dl className="mt-5 space-y-1.5 border-t border-slate-200 pt-4 text-xs">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Thư điện tử</dt>
                    <dd className="font-mono text-slate-900">{user.email || '—'}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Mã định danh người dùng</dt>
                    <dd className="select-all font-mono text-slate-900">{user.uid}</dd>
                  </div>
                </dl>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-5">
            <button
              type="button"
              onClick={() => void recheckRole()}
              className="inline-flex items-center gap-2 border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Kiểm tra lại quyền
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-2 bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Đăng xuất
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <Outlet />;
}
