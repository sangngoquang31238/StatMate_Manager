import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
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
import { formatDuration, formatPercent, getDefaultDateRange } from '../lib/formatters';
import { fetchOverviewData, type OverviewDataBundle } from '../services/managerApi';
import type { DateRangeFilter } from '../types/schema';

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function AnalyticsPage() {
  const [range, setRange] = useState<DateRangeFilter>(() => getDefaultDateRange('30d'));
  const [data, setData] = useState<OverviewDataBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = async (currentRange: DateRangeFilter) => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchOverviewData(currentRange);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu phân tích.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAnalytics(range);
  }, [range]);

  const analytics = useMemo(() => {
    if (!data) return null;

    const hourBuckets = Array.from({ length: 24 }, (_, hour) => ({
      hour: `${String(hour).padStart(2, '0')}h`,
      sessions: 0,
    }));
    const weekdayBuckets = WEEKDAYS.map((day) => ({ day, minutes: 0 }));
    const moduleMinutes = { Learn: 0, Practice: 0, Challenge: 0 };

    for (const s of data.sessions) {
      if (s.isRefreshRestored || !s.startedAt) continue;
      hourBuckets[s.startedAt.getHours()].sessions += 1;
      if (s.activeDurationSec !== null) {
        const mins = Math.round(s.activeDurationSec / 60);
        weekdayBuckets[s.startedAt.getDay()].minutes += mins;
        if (s.sessionType === 'learn') moduleMinutes.Learn += mins;
        else if (s.sessionType === 'practice') moduleMinutes.Practice += mins;
        else if (s.sessionType === 'challenge') moduleMinutes.Challenge += mins;
      }
    }

    const guided = data.practiceAttempts.filter((a) => a.mode === 'guided' && a.accuracyPct !== null);
    const independent = data.practiceAttempts.filter(
      (a) => a.mode === 'independent' && a.accuracyPct !== null,
    );
    const guidedAvg =
      guided.length > 0 ? guided.reduce((s, a) => s + (a.accuracyPct ?? 0), 0) / guided.length : null;
    const independentAvg =
      independent.length > 0
        ? independent.reduce((s, a) => s + (a.accuracyPct ?? 0), 0) / independent.length
        : null;

    const challengeCounts = {
      'Strategic Thinking': data.challengeSessions.filter(
        (c) => c.activityType === 'strategic_thinking',
      ).length,
      'Observation Game': data.challengeSessions.filter(
        (c) => c.activityType === 'observation_game',
      ).length,
      'Mock Exam': data.challengeSessions.filter((c) => c.activityType === 'mock_exam').length,
    };

    const activeDurationTotal =
      (moduleMinutes.Learn + moduleMinutes.Practice + moduleMinutes.Challenge) * 60;

    return {
      hourBuckets,
      weekdayBuckets,
      moduleSeries: [
        { module: 'Learn', minutes: moduleMinutes.Learn },
        { module: 'Practice', minutes: moduleMinutes.Practice },
        { module: 'Challenge', minutes: moduleMinutes.Challenge },
      ],
      challengeSeries: Object.entries(challengeCounts).map(([type, count]) => ({ type, count })),
      guidedAvg,
      independentAvg,
      activeDurationTotal: activeDurationTotal > 0 ? activeDurationTotal : null,
      hasSessions: data.sessions.length > 0,
      hasChallenges: data.challengeSessions.length > 0,
    };
  }, [data]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Phân tích học tập</h1>
          <p className="mt-1 text-sm text-slate-600">
            Xu hướng sử dụng nền tảng, phân bổ thời lượng active và độ chính xác theo chế độ học.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <DateRangeBar value={range} onChange={setRange} />
          <button
            type="button"
            onClick={() => void loadAnalytics(range)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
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

      {loading || !analytics ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-64 animate-pulse border border-slate-200 bg-white" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-px border border-slate-200 bg-slate-200 sm:grid-cols-3">
            <div className="bg-white p-5">
              <div className="text-xs text-slate-500">Tổng thời lượng active theo module</div>
              <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
                {formatDuration(analytics.activeDurationTotal)}
              </div>
            </div>
            <div className="bg-white p-5">
              <div className="text-xs text-slate-500">Độ chính xác TB — Guided Practice</div>
              <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
                {formatPercent(analytics.guidedAvg, 1)}
              </div>
            </div>
            <div className="bg-white p-5">
              <div className="text-xs text-slate-500">Độ chính xác TB — Independent Practice</div>
              <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
                {formatPercent(analytics.independentAvg, 1)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">Phiên học theo khung giờ</h2>
              {!analytics.hasSessions ? (
                <div className="mt-4">
                  <EmptyState
                    title="Chưa có dữ liệu phiên học"
                    description="Chưa có bản ghi learningSessions trong khoảng thời gian đã chọn."
                  />
                </div>
              ) : (
                <div className="mt-4 h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.hourBuckets}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#64748b' }} interval={2} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                      <Tooltip />
                      <Bar dataKey="sessions" name="Số phiên" fill="#0f766e" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">Phút học active theo thứ</h2>
              {!analytics.hasSessions ? (
                <div className="mt-4">
                  <EmptyState
                    title="Chưa có dữ liệu thời lượng"
                    description="Cần dữ liệu activeDurationSec trong learningSessions."
                  />
                </div>
              ) : (
                <div className="mt-4 h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.weekdayBuckets}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                      <Tooltip />
                      <Bar dataKey="minutes" name="Phút active" fill="#0f172a" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">Thời gian active theo phân hệ</h2>
              {!analytics.activeDurationTotal ? (
                <div className="mt-4">
                  <EmptyState
                    title="Chưa có dữ liệu thời lượng theo module"
                    description="Không ghi nhận thời gian học riêng cho Learn, Practice hoặc Challenge."
                  />
                </div>
              ) : (
                <div className="mt-4 h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.moduleSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="module" tick={{ fontSize: 12, fill: '#334155' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                      <Tooltip />
                      <Bar dataKey="minutes" name="Phút active" fill="#0f766e" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">Phân bổ hoạt động Challenge</h2>
              {!analytics.hasChallenges ? (
                <div className="mt-4">
                  <EmptyState
                    title="Chưa có dữ liệu Challenge"
                    description="Chưa ghi nhận phiên hoạt động nào trong challengeSessions."
                  />
                </div>
              ) : (
                <div className="mt-4 h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.challengeSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="type" tick={{ fontSize: 11, fill: '#334155' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Số phiên" fill="#1e293b" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
