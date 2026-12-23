import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { EnrollmentStatus, LearnerAdminUpdate, LearnerProfile } from '../types/schema';

interface EditLearnerModalProps {
  learner: LearnerProfile | null;
  onClose: () => void;
  onSave: (uid: string, payload: LearnerAdminUpdate) => Promise<void>;
}

export function EditLearnerModal({ learner, onClose, onSave }: EditLearnerModalProps) {
  const [className, setClassName] = useState('');
  const [semester, setSemester] = useState('');
  const [enrollmentStatus, setEnrollmentStatus] = useState<EnrollmentStatus>('active');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!learner) return;
    setClassName(learner.className ?? '');
    setSemester(learner.semester ?? '');
    setEnrollmentStatus(learner.enrollmentStatus);
    setError(null);
  }, [learner]);

  if (!learner) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSave(learner.uid, {
        className: className.trim(),
        semester: semester.trim(),
        enrollmentStatus,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật thông tin người học.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-learner-title"
    >
      <div className="w-full max-w-md border border-slate-200 bg-white">
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="edit-learner-title" className="text-base font-semibold text-slate-900">
              Cập nhật thông tin hành chính
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {learner.fullName} · <span className="font-mono">{learner.email || learner.uid}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-500 hover:text-slate-900"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 px-6 py-5">
          <p className="text-xs leading-relaxed text-slate-500">
            Manager chỉ được phép cập nhật 3 trường hành chính (<code className="font-mono">className</code>,{' '}
            <code className="font-mono">semester</code>,{' '}
            <code className="font-mono">enrollmentStatus</code>). Điểm số, lịch sử học tập và thông
            tin xác thực không thể bị chỉnh sửa.
          </p>

          <div>
            <label htmlFor="learner-class" className="block text-xs font-medium text-slate-700">
              Lớp học
            </label>
            <input
              id="learner-class"
              type="text"
              maxLength={80}
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="Ví dụ: XSTK-K24A"
              className="mt-1.5 w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="learner-semester" className="block text-xs font-medium text-slate-700">
              Học kỳ
            </label>
            <input
              id="learner-semester"
              type="text"
              maxLength={40}
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              placeholder="Ví dụ: HK1 2026-2027"
              className="mt-1.5 w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="learner-status" className="block text-xs font-medium text-slate-700">
              Trạng thái ghi danh
            </label>
            <select
              id="learner-status"
              value={enrollmentStatus}
              onChange={(e) => setEnrollmentStatus(e.target.value as EnrollmentStatus)}
              className="mt-1.5 w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              <option value="active">Đang học (Active)</option>
              <option value="paused">Tạm dừng (Paused)</option>
              <option value="completed">Hoàn thành (Completed)</option>
            </select>
          </div>

          {error && (
            <p className="border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
