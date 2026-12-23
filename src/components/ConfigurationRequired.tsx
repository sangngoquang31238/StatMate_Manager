import { AlertCircle, Database, KeyRound, ShieldCheck } from 'lucide-react';
import { getFirebaseEnvStatus } from '../lib/firebase';

export function ConfigurationRequired() {
  const envStatus = getFirebaseEnvStatus();

  return (
    <div className="min-h-screen bg-slate-50 px-6 py-12 text-slate-900">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center justify-between border-b border-slate-200 pb-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              StatMate Quản lý
            </h1>
            <p className="mt-1 text-sm text-slate-600">Quản lý học tập &amp; Phân tích</p>
          </div>
          <span className="text-xs font-medium text-amber-700">Chưa kết nối cơ sở dữ liệu</span>
        </div>

        <div className="border border-slate-200 bg-white p-8">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Cần cấu hình dự án Firebase hiện hữu của StatMate
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Ứng dụng này tuyệt đối không tự tạo dự án mới hoặc hiển thị dữ liệu giả. Để kết nối
                trực tiếp với hệ thống xác thực và cơ sở dữ liệu hiện tại của StatMate, hãy khai báo
                các biến môi trường từ ứng dụng web <strong>StatMate Quản lý</strong> (nằm trong
                cùng dự án với StatMate).
              </p>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-200 pt-6">
            <h3 className="text-sm font-semibold text-slate-900">Biến môi trường còn thiếu</h3>
            <ul className="mt-3 space-y-2 font-mono text-xs text-slate-700">
              {envStatus.missingKeys.map((key) => (
                <li
                  key={key}
                  className="flex items-center justify-between border-b border-slate-100 py-1.5"
                >
                  <span>{key}</span>
                  <span className="font-sans text-amber-700">Chưa khai báo</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 border-t border-slate-200 pt-6">
            <h3 className="text-sm font-semibold text-slate-900">Các bước kết nối chính xác</h3>
            <ol className="mt-3 space-y-3 text-sm text-slate-700">
              <li className="flex items-start gap-3">
                <Database className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                <span>
                  Mở bảng điều khiển Firebase của dự án StatMate hiện có và đăng ký thêm ứng dụng
                  web tên <strong>StatMate Quản lý</strong> (không tạo dự án mới).
                </span>
              </li>
              <li className="flex items-start gap-3">
                <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                <span>
                  Sao chép tệp cấu hình mẫu thành tệp môi trường cục bộ và điền đầy đủ thông số kết
                  nối cùng mã cơ sở dữ liệu nếu không dùng cơ sở dữ liệu mặc định.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                <span>
                  Thêm tài liệu quyền chủ sở hữu vào danh bạ quyền quản trị bảo vệ với vai trò quản
                  lý đang kích hoạt, sau đó rà soát và triển khai quy tắc bảo mật.
                </span>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
