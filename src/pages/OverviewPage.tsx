import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DateRangeBar } from '../components/DateRangeBar';
import { EmptyState } from '../components/EmptyState';
import {
  formatDate,
  formatDuration,
  formatNumber,
  formatPercent,
  getDefaultDateRange,
} from '../lib/formatters';
import { fetchOverviewData, type OverviewDataBundle } from '../services/managerApi';
import type { DateRangeFilter } from '../types/schema';

export function OverviewPage() {
  const [range, setRange] = useState<DateRangeFilter>(() => getDefaultDateRange('30d'));
  const [data, setData] = useState<OverviewDataBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async (currentRange: DateRangeFilter) => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchOverviewData(currentRange);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu tổng quan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData(range);
  }, [range]);

  const dailySessionsSeries = useMemo(() => {
    if (!data || data.sessions.length === 0) return [];
    const buckets = new Map<string, number>();
    for (const s of data.sessions) {
      if (s.isRefreshRestored || !s.startedAt) continue;
      const key = `${String(s.startedAt.getDate()).padStart(2, '0')}/${String(
        s.startedAt.getMonth() + 1,
      ).padStart(2, '0')}`;
      buckets.set(key, (buckets.get(key) ?? 0) + 1);
    }
    return Array.from(buckets.entries())
      .map(([date, sessions]) => ({ date, sessions }))
      .reverse();
  }, [data]);

  const moduleBreakdownSeries = useMemo(() => {
    if (!data || data.events.length === 0) return [];
    const counts = { Learn: 0, Practice: 0, Challenge: 0 };
    for (const e of data.events) {
      if (e.module === 'learn') counts.Learn += 1;
      else if (e.module === 'practice') counts.Practice += 1;
      else if (e.module === 'challenge') counts.Challenge += 1;
    }
    return [
      { module: 'Learn', count: counts.Learn },
      { module: 'Practice', count: counts.Practice },
      { module: 'Challenge', count: counts.Challenge },
    ];
  }, [data]);

  const kpis = data
    ? [
        {
          label: 'Tổng người học đã đăng ký',
          value: formatNumber(data.metrics.totalRegisteredLearners),
          sub: 'Trên toàn bộ bộ sưu tập users',
        },
        {
          label: 'Người học hoạt động',
          value:
            data.metrics.activeLearnersInPeriod === null
              ? 'Chưa có dữ liệu'
              : formatNumber(data.metrics.activeLearnersInPeriod),
          sub: 'Trong khoảng thời gian đã chọn',
        },
        {
          label: 'Người học đăng ký mới',
          value: formatNumber(data.metrics.newlyRegisteredInPeriod),
          sub: `${formatDate(range.startDate)} – ${formatDate(range.endDate)}`,
        },
        {
          label: 'Tổng phiên học hợp lệ',
          value:
            data.metrics.totalMeaningfulSessions === null
              ? 'Chưa có dữ liệu'
              : formatNumber(data.metrics.totalMeaningfulSessions),
          sub: 'Đã loại trừ phiên khôi phục do tải lại trang',
        },
        {
          label: 'Tổng thời gian học tích cực',
          value: formatDuration(data.metrics.totalActiveDurationSec),
          sub: 'Chỉ tính thời gian active, không tính tab nền',
        },
        {
          label: 'Tiến độ học trung bình',
          value:
            data.metrics.averageProgressPct === null
              ? 'Chưa có dữ liệu'
              : formatPercent(data.metrics.averageProgressPct, 1),
          sub: 'Trung bình từ hồ sơ có ghi nhận tiến độ',
        },
        {
          label: 'Tổng lượt hoàn thành bài học',
          value:
            data.metrics.totalLessonCompletions === null
              ? 'Chưa có dữ liệu'
              : formatNumber(data.metrics.totalLessonCompletions),
          sub: 'Cộng dồn từ completedLessonsCount',
        },
        {
          label: 'Lượt tham gia Practice',
          value:
            data.metrics.practiceParticipationCount === null
              ? 'Chưa có dữ liệu'
              : formatNumber(data.metrics.practiceParticipationCount),
          sub: 'Trong khoảng thời gian đã chọn',
        },
        {
          label: 'Lượt tham gia Challenge',
          value:
            data.metrics.challengeParticipationCount === null
              ? 'Chưa có dữ liệu'
              : formatNumber(data.metrics.challengeParticipationCount),
          sub: 'Strategic, Observation, Mock Exam',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Tổng quan</h1>
          <p className="mt-1 text-sm text-slate-600">
            Chỉ số nền tảng thực tế đọc trực tiếp từ cơ sở dữ liệu StatMate.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <DateRangeBar value={range} onChange={setRange} />
          <button
            type="button"
            onClick={() => void loadData(range)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {data && data.warnings.length > 0 && (
        <div className="border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <div className="font-semibold">Lưu ý về mức độ sẵn có của dữ liệu</div>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            {data.warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* KPI Grid (9 platform metrics) */}
      {loading ? (
        <div className="grid grid-cols-1 gap-px border border-slate-200 bg-slate-200 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div key={idx} className="bg-white p-5">
              <div className="h-3.5 w-32 animate-pulse bg-slate-100" />
              <div className="mt-3 h-7 w-24 animate-pulse bg-slate-100" />
              <div className="mt-2 h-3 w-44 animate-pulse bg-slate-100" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-px border border-slate-200 bg-slate-200 sm:grid-cols-2 lg:grid-cols-3">
          {kpis.map((item) => (
            <div key={item.label} className="bg-white p-5">
              <div className="text-xs font-medium text-slate-500">{item.label}</div>
              <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {item.value}
              </div>
              <div className="mt-1 text-xs text-slate-500">{item.sub}</div>
            </div>
          ))}
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Phiên học theo ngày</h2>
              <p className="text-xs text-slate-500">
                Tổng hợp từ tài liệu learningSessions trong khoảng thời gian đã chọn
              </p>
            </div>
            {data?.metrics.sessionsSampledLimitReached && (
              <span className="text-xs text-amber-700">Đang giới hạn 1.000 phiên mới nhất</span>
            )}
          </div>

          {dailySessionsSeries.length === 0 ? (
            <EmptyState
              title="Chưa có phiên học nào được ghi nhận"
              description="Khi người học tạo phiên học trong khoảng thời gian đã chọn, biểu đồ sẽ tự động hiển thị tại đây."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailySessionsSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      fontSize: '12px',
                      borderColor: '#cbd5e1',
                      borderRadius: '0px',
                    }}
                  />
                  <Bar dataKey="sessions" name="Số phiên học" fill="#0f766e" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">Truy cập theo phân hệ</h2>
            <p className="text-xs text-slate-500">
              Số lượng sự kiện trong learningEvents theo Learn, Practice và Challenge
            </p>
          </div>

          {moduleBreakdownSeries.length === 0 ? (
            <EmptyState
              title="Chưa có sự kiện truy cập module"
              description="Chưa phát hiện dữ liệu tương tác trong learningEvents cho khoảng thời gian này."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={moduleBreakdownSeries} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="module"
                    width={72}
                    tick={{ fontSize: 12, fill: '#334155' }}
                  />
                  <Tooltip
                    contentStyle={{
                      fontSize: '12px',
                      borderColor: '#cbd5e1',
                      borderRadius: '0px',
                    }}
                  />
                  <Bar dataKey="count" name="Số sự kiện" fill="#0f172a" radius={[0, 2, 2, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Quick navigation strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-slate-200 bg-white px-6 py-4">
        <div className="text-sm text-slate-700">
          Quản lý lớp học, học kỳ, trạng thái ghi danh và xem chi tiết từng người học.
        </div>
        <Link
          to="/manager/learners"
          className="inline-flex items-center gap-2 text-sm font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
        >
          <span>Mở Danh sách người học</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
