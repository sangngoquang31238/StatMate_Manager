import { getSchemaAuditEntries } from '../config/collections';
import { useAuth } from '../contexts/AuthContext';
import { getFirebaseEnvStatus } from '../lib/firebase';
import { formatDate } from '../lib/formatters';

export function SettingsPage() {
  const { user, adminRole } = useAuth();
  const envStatus = getFirebaseEnvStatus();
  const auditEntries = getSchemaAuditEntries();

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Cài đặt hệ thống</h1>
        <p className="mt-1 text-sm text-slate-600">
          Trạng thái kết nối cơ sở dữ liệu dùng chung, quyền quản lý hiện tại và sơ đồ dữ liệu.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">Kết nối cơ sở dữ liệu dùng chung</h2>
          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            {[
              ['Mã dự án', envStatus.projectId || 'Chưa cấu hình'],
              ['Mã cơ sở dữ liệu', envStatus.databaseId],
              ['Tên miền xác thực', envStatus.authDomain || 'Chưa cấu hình'],
              [
                'Nguồn cấu hình',
                envStatus.configSource === 'env'
                  ? 'Biến môi trường cục bộ'
                  : envStatus.configSource === 'applet-config'
                    ? 'Tệp cấu hình dự án tự động'
                    : 'Chưa cấu hình',
              ],
              ['Đăng nhập bằng Google', envStatus.googleSignInEnabled ? 'Đang bật' : 'Đã tắt'],
              ['Đích triển khai', 'trang quản lý (statmate-manager)'],
              ['Tên miền dự kiến', 'https://statmate-manager.web.app'],
              ['Tên miền tùy chỉnh tương lai', 'https://manage.statmate.vn'],
            ].map(([label, val]) => (
              <div key={label} className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-slate-500">{label}</dt>
                <dd className="text-right font-mono text-xs text-slate-900 break-all">{val}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">Phiên xác thực &amp; Quyền quản lý</h2>
          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            {[
              ['Thư điện tử đang đăng nhập', user?.email || '—'],
              ['Mã định danh người dùng', user?.uid || '—'],
              [
                'Vai trò quản trị',
                adminRole?.role === 'manager'
                  ? 'Quản lý'
                  : adminRole?.role === 'learner'
                    ? 'Người học'
                    : '—',
              ],
              [
                'Trạng thái kích hoạt',
                adminRole?.enabled ? 'Đang kích hoạt' : 'Đã vô hiệu hóa',
              ],
              ['Ngày cấp quyền', formatDate(adminRole?.createdAt, true)],
            ].map(([label, val]) => (
              <div key={label} className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-slate-500">{label}</dt>
                <dd className="text-right font-mono text-xs text-slate-900 break-all">{val}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            Các dữ liệu bị loại trừ hoàn toàn khỏi quyền truy cập của quản lý: ghi chú cá nhân, sổ
            tay riêng tư và nội dung đã lưu riêng tư của người học.
          </p>
        </section>
      </div>

      <section className="border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Sơ đồ ánh xạ dữ liệu</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Có thể tùy chỉnh đường dẫn từng bộ sưu tập thông qua tệp cấu hình môi trường sau khi đối
            chiếu với ứng dụng StatMate gốc.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="px-4 py-3">Mã bộ sưu tập</th>
                <th className="px-4 py-3">Mục đích sử dụng</th>
                <th className="px-4 py-3">Quyền của quản lý</th>
                <th className="px-4 py-3">Nguồn cấu hình</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditEntries.map((entry) => (
                <tr key={entry.key}>
                  <td className="px-4 py-2.5 font-mono text-xs font-medium text-slate-900">
                    {entry.collection}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-700">{entry.purpose}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{entry.access}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                    {entry.status === 'confirmed_env' ? 'Ghi đè qua cấu hình' : 'Mặc định đề xuất'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
