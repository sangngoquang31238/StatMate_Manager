import { EXCLUDED_PRIVATE_COLLECTIONS, getSchemaAuditEntries } from '../config/collections';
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
          Trạng thái kết nối Firebase dùng chung, quyền Manager hiện tại và sơ đồ ánh xạ bộ sưu
          tập Firestore.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">Kết nối Firebase dùng chung</h2>
          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            {[
              ['Project ID', envStatus.projectId || 'Chưa cấu hình'],
              ['Firestore Database ID', envStatus.databaseId],
              ['Auth Domain', envStatus.authDomain || 'Chưa cấu hình'],
              [
                'Nguồn cấu hình',
                envStatus.configSource === 'env'
                  ? 'Biến môi trường VITE_FIREBASE_*'
                  : envStatus.configSource === 'applet-config'
                    ? 'firebase-applet-config.json'
                    : 'Chưa cấu hình',
              ],
              ['Google Sign-In', envStatus.googleSignInEnabled ? 'Bật' : 'Tắt'],
              ['Hosting Target', 'manager (site: statmate-manager)'],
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
          <h2 className="text-base font-semibold text-slate-900">Phiên xác thực &amp; Quyền Manager</h2>
          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            {[
              ['Email đang đăng nhập', user?.email || '—'],
              ['Firebase UID', user?.uid || '—'],
              ['Vai trò trong admin_roles', adminRole?.role || '—'],
              ['Trạng thái kích hoạt', adminRole?.enabled ? 'enabled: true' : 'enabled: false'],
              ['Ngày cấp quyền', formatDate(adminRole?.createdAt, true)],
            ].map(([label, val]) => (
              <div key={label} className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-slate-500">{label}</dt>
                <dd className="text-right font-mono text-xs text-slate-900 break-all">{val}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            Bộ sưu tập bị loại trừ hoàn toàn khỏi Manager:{' '}
            <code className="font-mono text-slate-700">
              {EXCLUDED_PRIVATE_COLLECTIONS.join(', ')}
            </code>
            .
          </p>
        </section>
      </div>

      <section className="border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Ánh xạ bộ sưu tập Firestore</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Có thể ghi đè từng đường dẫn qua biến môi trường <code className="font-mono">VITE_COLLECTION_*</code>{' '}
            sau khi xác nhận chính xác schema của kho mã nguồn StatMate gốc.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="px-4 py-3">Bộ sưu tập</th>
                <th className="px-4 py-3">Mục đích</th>
                <th className="px-4 py-3">Quyền Manager</th>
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
                    {entry.status === 'confirmed_env' ? 'Ghi đè qua env' : 'Mặc định đề xuất'}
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
