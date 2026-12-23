import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ChevronLeft, ChevronRight, Pencil, RefreshCw, Search } from 'lucide-react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { EditLearnerModal } from '../components/EditLearnerModal';
import { EmptyState } from '../components/EmptyState';
import {
  formatDate,
  formatDuration,
  formatNumber,
  formatPercent,
  formatRelativeTime,
  getEnrollmentStatusLabel,
  getEnrollmentStatusTextClass,
} from '../lib/formatters';
import { fetchLearnersPage, updateLearnerAdminMetadata } from '../services/managerApi';
import type { EnrollmentStatus, LearnerAdminUpdate, LearnerProfile } from '../types/schema';

const PAGE_SIZE = 20;

export function LearnersPage() {
  const [learners, setLearners] = useState<LearnerProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<EnrollmentStatus | 'all'>('all');
  const [classFilter, setClassFilter] = useState('all');
  const [semesterFilter, setSemesterFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'registrationDate' | 'lastActivityAt' | 'overallCompletionPct'>(
    'lastActivityAt',
  );
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  // Cursor pagination history
  const [pageIndex, setPageIndex] = useState(0);
  const [cursors, setCursors] = useState<Array<QueryDocumentSnapshot<DocumentData> | null>>([null]);
  const [hasMore, setHasMore] = useState(false);

  // Edit modal
  const [editingLearner, setEditingLearner] = useState<LearnerProfile | null>(null);

  const loadPage = async (
    targetPageIndex: number,
    cursor: QueryDocumentSnapshot<DocumentData> | null,
  ) => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchLearnersPage({
        pageSize: PAGE_SIZE,
        cursor,
        enrollmentStatus: statusFilter,
        className: classFilter,
        semester: semesterFilter,
        sortBy,
        sortDirection,
      });
      setLearners(result.learners);
      setHasMore(result.hasMore);
      setPageIndex(targetPageIndex);
      if (result.lastDoc) {
        setCursors((prev) => {
          const next = [...prev];
          next[targetPageIndex + 1] = result.lastDoc;
          return next;
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách người học.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setCursors([null]);
    void loadPage(0, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, classFilter, semesterFilter, sortBy, sortDirection]);

  const classOptions = useMemo(() => {
    const set = new Set<string>();
    learners.forEach((l) => {
      if (l.className) set.add(l.className);
    });
    return Array.from(set).sort();
  }, [learners]);

  const semesterOptions = useMemo(() => {
    const set = new Set<string>();
    learners.forEach((l) => {
      if (l.semester) set.add(l.semester);
    });
    return Array.from(set).sort();
  }, [learners]);

  const visibleLearners = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return learners;
    return learners.filter(
      (l) =>
        l.fullName.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        l.uid.toLowerCase().includes(q),
    );
  }, [learners, searchQuery]);

  const handleSaveMetadata = async (uid: string, payload: LearnerAdminUpdate) => {
    await updateLearnerAdminMetadata(uid, payload);
    setLearners((prev) =>
      prev.map((item) =>
        item.uid === uid
          ? {
              ...item,
              className: payload.className || null,
              semester: payload.semester || null,
              enrollmentStatus: payload.enrollmentStatus,
              updatedAt: new Date(),
            }
          : item,
      ),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            DANH SÁCH NGƯỜI HỌC
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Dữ liệu đồng bộ tự động từ bộ sưu tập người dùng StatMate theo phân trang.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadPage(pageIndex, cursors[pageIndex] ?? null)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo họ tên hoặc email (trong trang hiện tại)..."
            className="w-full border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc trạng thái ghi danh"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as EnrollmentStatus | 'all')}
            className="border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang học</option>
            <option value="paused">Tạm dừng</option>
            <option value="completed">Hoàn thành</option>
          </select>

          <select
            aria-label="Lọc lớp học"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
          >
            <option value="all">Tất cả lớp</option>
            {classOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc học kỳ"
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value)}
            className="border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
          >
            <option value="all">Tất cả học kỳ</option>
            {semesterOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Sắp xếp theo"
            value={`${sortBy}:${sortDirection}`}
            onChange={(e) => {
              const [field, dir] = e.target.value.split(':') as [
                'registrationDate' | 'lastActivityAt' | 'overallCompletionPct',
                'asc' | 'desc',
              ];
              setSortBy(field);
              setSortDirection(dir);
            }}
            className="border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
          >
            <option value="lastActivityAt:desc">Hoạt động gần nhất</option>
            <option value="overallCompletionPct:desc">Tiến độ cao nhất</option>
            <option value="overallCompletionPct:asc">Tiến độ thấp nhất</option>
            <option value="registrationDate:desc">Đăng ký mới nhất</option>
            <option value="registrationDate:asc">Đăng ký cũ nhất</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* High-density Table */}
      <div className="border border-slate-200 bg-white">
        {loading ? (
          <div className="divide-y divide-slate-100">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="flex items-center justify-between gap-4 px-5 py-3.5">
                <div className="h-4 w-48 animate-pulse bg-slate-100" />
                <div className="h-4 w-24 animate-pulse bg-slate-100" />
                <div className="h-4 w-20 animate-pulse bg-slate-100" />
                <div className="h-4 w-16 animate-pulse bg-slate-100" />
              </div>
            ))}
          </div>
        ) : visibleLearners.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="Không tìm thấy người học phù hợp"
              description="Chưa có hồ sơ người học nào khớp với bộ lọc hiện tại trong bộ sưu tập users của StatMate."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="px-4 py-3">Người học</th>
                  <th className="px-4 py-3">Lớp · Học kỳ</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Ngày đăng ký</th>
                  <th className="px-4 py-3">Hoạt động gần nhất</th>
                  <th className="px-4 py-3 text-right">Bài hoàn thành</th>
                  <th className="px-4 py-3 text-right">Tiến độ</th>
                  <th className="px-4 py-3 text-right">Thời lượng học</th>
                  <th className="px-4 py-3 text-right">Tác vụ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleLearners.map((learner) => (
                  <tr key={learner.uid} className="transition-colors hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link
                        to={`/manager/learners/${learner.uid}`}
                        className="block font-medium text-slate-900 hover:text-teal-700"
                      >
                        {learner.fullName}
                      </Link>
                      <div className="text-xs text-slate-500">{learner.email || learner.uid}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      <span>{learner.className || 'Chưa gán lớp'}</span>
                      <span className="mx-1.5 text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-500">{learner.semester || 'Chưa gán kỳ'}</span>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium whitespace-nowrap">
                      <span className={getEnrollmentStatusTextClass(learner.enrollmentStatus)}>
                        {getEnrollmentStatusLabel(learner.enrollmentStatus)}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDate(learner.registrationDate)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatRelativeTime(learner.lastActivityAt)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-900 tabular-nums">
                      {formatNumber(learner.completedLessonsCount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-medium text-slate-900 tabular-nums">
                      {formatPercent(learner.overallCompletionPct)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {formatDuration(learner.totalActiveDurationSec)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setEditingLearner(learner)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                          title="Chỉnh sửa lớp, học kỳ, trạng thái"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sửa</span>
                        </button>
                        <Link
                          to={`/manager/learners/${learner.uid}`}
                          className="text-xs font-medium text-teal-700 hover:underline"
                        >
                          Hồ sơ
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination footer */}
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <span>Trang {pageIndex + 1} · Tối đa {PAGE_SIZE} người học mỗi trang</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pageIndex === 0 || loading}
              onClick={() => void loadPage(pageIndex - 1, cursors[pageIndex - 1] ?? null)}
              className="inline-flex items-center gap-1 border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Trước
            </button>
            <button
              type="button"
              disabled={!hasMore || loading}
              onClick={() => void loadPage(pageIndex + 1, cursors[pageIndex + 1] ?? null)}
              className="inline-flex items-center gap-1 border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Sau
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <EditLearnerModal
        learner={editingLearner}
        onClose={() => setEditingLearner(null)}
        onSave={handleSaveMetadata}
      />
    </div>
  );
}
