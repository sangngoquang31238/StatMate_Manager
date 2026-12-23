import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Lock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getFirebaseEnvStatus } from '../lib/firebase';
import { ConfigurationRequired } from '../components/ConfigurationRequired';

function mapAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email hoặc mật khẩu không chính xác.';
    case 'auth/too-many-requests':
      return 'Quá nhiều lần đăng nhập thất bại. Vui lòng thử lại sau.';
    case 'auth/popup-closed-by-user':
      return 'Cửa sổ đăng nhập Google đã bị đóng trước khi hoàn tất.';
    case 'auth/unauthorized-domain':
      return 'Tên miền này chưa được thêm vào Authorized Domains trong Firebase Authentication.';
    default:
      return err instanceof Error ? err.message : 'Đăng nhập không thành công.';
  }
}

export function LoginPage() {
  const { status, signInWithEmail, signInWithGoogle, resetPassword, errorMessage } = useAuth();
  const envStatus = getFirebaseEnvStatus();
  const location = useLocation();
  const fromPath =
    (location.state as { from?: string } | null)?.from &&
    (location.state as { from?: string }).from !== '/login'
      ? (location.state as { from?: string }).from!
      : '/manager';

  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  if (status === 'not_configured') {
    return <ConfigurationRequired />;
  }

  if (status === 'authorized') {
    return <Navigate to={fromPath} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetSent(false);
    setSubmitting(true);
    try {
      if (mode === 'reset') {
        await resetPassword(email);
        setResetSent(true);
      } else {
        await signInWithEmail(email, password);
      }
    } catch (err) {
      setLocalError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLocalError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setLocalError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = localError || (status === 'unauthorized' ? errorMessage : null);

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Left editorial panel */}
      <div className="hidden w-[44%] flex-col justify-between bg-slate-900 p-12 text-white lg:flex">
        <div>
          <div className="font-display text-xl font-bold tracking-tight">StatMate Manager</div>
          <p className="mt-1 text-sm text-slate-400">Learning Management &amp; Analytics</p>
        </div>

        <div className="max-w-md">
          <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-white">
            Theo dõi người học và hiệu suất trên toàn nền tảng StatMate.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Sử dụng chung dự án Firebase, Authentication và cơ sở dữ liệu Firestore của StatMate.
            Chỉ tài khoản chủ sở hữu được cấp quyền trong danh bạ bảo vệ{' '}
            <code className="font-mono text-xs text-teal-300">admin_roles</code> mới được phép truy
            cập.
          </p>
        </div>

        <div className="border-t border-slate-800 pt-6 text-xs text-slate-400">
          Không hỗ trợ đăng ký tài khoản Manager công khai. Mọi tài khoản mới trên StatMate mặc định
          giữ vai trò <code className="font-mono text-slate-200">learner</code>.
        </div>
      </div>

      {/* Right login form */}
      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-md border border-slate-200 bg-white p-8">
          <div className="mb-6 lg:hidden">
            <div className="font-display text-xl font-bold tracking-tight text-slate-900">
              StatMate Manager
            </div>
            <p className="mt-0.5 text-xs text-slate-500">Learning Management &amp; Analytics</p>
          </div>

          <div className="flex items-center gap-2 text-slate-900">
            <Lock className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <h2 className="text-lg font-semibold">
              {mode === 'login' ? 'Đăng nhập quản lý' : 'Khôi phục mật khẩu'}
            </h2>
          </div>
          <p className="mt-1.5 text-sm text-slate-600">
            {mode === 'login'
              ? 'Đăng nhập bằng tài khoản StatMate đã được chủ sở hữu cấp quyền Manager.'
              : 'Nhập email tài khoản để nhận liên kết đặt lại mật khẩu từ Firebase Authentication.'}
          </p>

          {displayError && (
            <div className="mt-5 flex items-start gap-2.5 border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{displayError}</span>
            </div>
          )}

          {resetSent && (
            <div className="mt-5 flex items-start gap-2.5 border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs leading-relaxed text-teal-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Đã gửi email khôi phục mật khẩu. Vui lòng kiểm tra hộp thư của bạn.</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-slate-700">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@statmate.vn"
                className="mt-1.5 w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            {mode === 'login' && (
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Mật khẩu
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setLocalError(null);
                      setResetSent(false);
                    }}
                    className="text-xs font-medium text-teal-700 hover:underline"
                  >
                    Quên mật khẩu?
                  </button>
                </div>
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  className="mt-1.5 w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || status === 'verifying_role'}
              className="w-full bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting || status === 'verifying_role'
                ? 'Đang xử lý...'
                : mode === 'login'
                  ? 'Đăng nhập'
                  : 'Gửi liên kết đặt lại mật khẩu'}
            </button>
          </form>

          {mode === 'login' && envStatus.googleSignInEnabled && (
            <div className="mt-4">
              <div className="relative my-4 flex items-center">
                <div className="flex-1 border-t border-slate-200" />
                <span className="px-3 text-xs text-slate-400">hoặc</span>
                <div className="flex-1 border-t border-slate-200" />
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleGoogleSignIn()}
                className="flex w-full items-center justify-center gap-2 border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>Đăng nhập bằng Google</span>
              </button>
            </div>
          )}

          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setLocalError(null);
                setResetSent(false);
              }}
              className="mt-4 w-full text-center text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Quay lại đăng nhập
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
