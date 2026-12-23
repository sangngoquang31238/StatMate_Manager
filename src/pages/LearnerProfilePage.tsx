import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Pencil, Shield } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EditLearnerModal } from '../components/EditLearnerModal';
import { EmptyState } from '../components/EmptyState';
import {
  formatDate,
  formatDuration,
  formatNumber,
  formatPercent,
  formatRelativeTime,
  getAttemptStatusLabel,
  getEnrollmentStatusLabel,
  getEnrollmentStatusTextClass,
} from '../lib/formatters';
import { fetchLearnerDetailBundle, updateLearnerAdminMetadata } from '../services/managerApi';
import type { LearnerAdminUpdate, LearnerDetailedBundle } from '../types/schema';

type ProfileTab = 'overview' | 'modules' | 'progress' | 'behavior' | 'performance';

const TABS: Array<{ id: ProfileTab; label: string }> = [
  { id: 'overview', label: 'Thông tin & Nền tảng' },
  { id: 'modules', label: 'Learn · Practice · Challenge' },
  { id: 'progress', label: 'Tiến độ học tập' },
  { id: 'behavior', label: 'Hành vi học tập' },
  { id: 'performance', label: 'Kết quả & Hiệu suất' },
];

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

function computeCurrentStreakDays(dates: Date[]): number {
  if (dates.length === 0) return 0;
  const dayKeys = new Set(
    dates.map((d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`),
  );
  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  while (true) {
    const key = `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
    if (dayKeys.has(key)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else if (streak === 0) {
      // Allow checking yesterday if no activity yet today
      cursor.setDate(cursor.getDate() - 1);
      const yKey = `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
      if (dayKeys.has(yKey)) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    } else {
      break;
    }
  }
  return streak;
}

export function LearnerProfilePage() {
  const { uid } = useParams<{ uid: string }>();
  const [bundle, setBundle] = useState<LearnerDetailedBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [editing, setEditing] = useState(false);

  const loadProfile = async (targetUid: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchLearnerDetailBundle(targetUid);
      setBundle(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải hồ sơ người học.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!uid) return;
    void loadProfile(uid);
  }, [uid]);

  const stats = useMemo(() => {
    if (!bundle) return null;

    // B. Platform Usage (distinguishing login sessions vs visits, ignoring refresh-restored)
    const loginSessions = bundle.sessions.filter(
      (s) => s.sessionType === 'login' && !s.isRefreshRestored,
    );
    const platformSessions = bundle.sessions.filter(
      (s) => s.sessionType === 'platform' && !s.isRefreshRestored,
    );
    const platformVisits = bundle.events.filter((e) => e.module === 'platform').length;
    const totalPlatformActiveSec = platformSessions.reduce(
      (sum, s) => sum + (s.activeDurationSec ?? 0),
      0,
    );
    const lastPlatformSession = platformSessions
      .map((s) => s.startedAt)
      .filter((d): d is Date => d !== null)
      .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;

    // C. Module Usage
    const learnEvents = bundle.events.filter((e) => e.module === 'learn');
    const practiceEvents = bundle.events.filter((e) => e.module === 'practice');
    const challengeEvents = bundle.events.filter((e) => e.module === 'challenge');

    const learnActiveSec = bundle.sessions
      .filter((s) => s.sessionType === 'learn' && !s.isRefreshRestored)
      .reduce((sum, s) => sum + (s.activeDurationSec ?? 0), 0);
    const practiceActiveSec = bundle.sessions
      .filter((s) => s.sessionType === 'practice' && !s.isRefreshRestored)
      .reduce((sum, s) => sum + (s.activeDurationSec ?? 0), 0);
    const challengeActiveSec = bundle.sessions
      .filter((s) => s.sessionType === 'challenge' && !s.isRefreshRestored)
      .reduce((sum, s) => sum + (s.activeDurationSec ?? 0), 0);

    const uniqueLessonIds = new Set(bundle.progress.map((p) => p.lessonId));
    const lessonVisitCounts = new Map<string, { title: string; visits: number }>();
    for (const p of bundle.progress) {
      lessonVisitCounts.set(p.lessonId, {
        title: p.lessonTitle,
        visits: p.visitCount ?? 0,
      });
    }
    const mostVisitedLessons = Array.from(lessonVisitCounts.values())
      .filter((item) => item.visits > 0)
      .sort((a, b) => b.visits - a.visits)
      .slice(0, 6);

    // D. Learning Progress
    const eligibleTotal =
      bundle.eligibleLessons.length > 0
        ? bundle.eligibleLessons.length
        : bundle.profile.totalEligibleLessons;
    const completedLessons = bundle.progress.filter((p) => p.status === 'completed');
    const inProgressLessons = bundle.progress.filter((p) => p.status === 'in_progress');
    const notAccessedCount =
      eligibleTotal !== null
        ? Math.max(eligibleTotal - bundle.progress.length, 0)
        : null;
    const computedCompletionPct =
      eligibleTotal && eligibleTotal > 0
        ? (completedLessons.length / eligibleTotal) * 100
        : bundle.profile.overallCompletionPct;

    const chapterMap = new Map<
      string,
      { chapterTitle: string; completed: number; inProgress: number; total: number }
    >();
    if (bundle.eligibleLessons.length > 0) {
      for (const l of bundle.eligibleLessons) {
        const entry = chapterMap.get(l.chapterId) ?? {
          chapterTitle: l.chapterTitle,
          completed: 0,
          inProgress: 0,
          total: 0,
        };
        entry.total += 1;
        chapterMap.set(l.chapterId, entry);
      }
    }
    for (const p of bundle.progress) {
      const entry = chapterMap.get(p.chapterId) ?? {
        chapterTitle: p.chapterTitle,
        completed: 0,
        inProgress: 0,
        total: bundle.eligibleLessons.length > 0 ? 0 : 0,
      };
      if (bundle.eligibleLessons.length === 0) entry.total += 1;
      if (p.status === 'completed') entry.completed += 1;
      else if (p.status === 'in_progress') entry.inProgress += 1;
      chapterMap.set(p.chapterId, entry);
    }

    // E. Behavior charts
    const activityDates = [
      ...bundle.sessions.filter((s) => !s.isRefreshRestored).map((s) => s.startedAt),
      ...bundle.events.map((e) => e.timestamp),
    ].filter((d): d is Date => d !== null);

    const byDay = new Map<string, number>();
    const byHour = Array.from({ length: 24 }, (_, hour) => ({
      hour: `${String(hour).padStart(2, '0')}h`,
      count: 0,
    }));
    const byWeekday = WEEKDAYS.map((day) => ({ day, minutes: 0 }));

    for (const d of activityDates) {
      const dayKey = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(
        2,
        '0',
      )}`;
      byDay.set(dayKey, (byDay.get(dayKey) ?? 0) + 1);
      byHour[d.getHours()].count += 1;
    }

    for (const s of bundle.sessions) {
      if (s.isRefreshRestored || !s.startedAt || s.activeDurationSec === null) continue;
      byWeekday[s.startedAt.getDay()].minutes += Math.round(s.activeDurationSec / 60);
    }

    const avgSessionSec =
      platformSessions.length > 0
        ? totalPlatformActiveSec / platformSessions.length
        : null;

    // F. Performance
    const guidedAttempts = bundle.practiceAttempts.filter((a) => a.mode === 'guided');
    const independentAttempts = bundle.practiceAttempts.filter((a) => a.mode === 'independent');
    const calcAvgAcc = (items: typeof bundle.practiceAttempts) => {
      const valid = items.filter((a) => a.accuracyPct !== null);
      if (valid.length === 0) return null;
      return valid.reduce((sum, a) => sum + (a.accuracyPct ?? 0), 0) / valid.length;
    };

    const errorFreq = new Map<string, number>();
    for (const a of bundle.practiceAttempts) {
      for (const cat of a.errorCategories) {
        errorFreq.set(cat, (errorFreq.get(cat) ?? 0) + 1);
      }
    }

    const strategicSessions = bundle.challengeSessions.filter(
      (c) => c.activityType === 'strategic_thinking',
    );
    const observationSessions = bundle.challengeSessions.filter(
      (c) => c.activityType === 'observation_game',
    );
    const mockExamSessions = bundle.challengeSessions.filter((c) => c.activityType === 'mock_exam');

    const observationAccValues = observationSessions.filter((o) => o.accuracyPct !== null);
    const observationAccuracy =
      observationAccValues.length > 0
        ? observationAccValues.reduce((s, o) => s + (o.accuracyPct ?? 0), 0) /
          observationAccValues.length
        : null;

    const duelWins = bundle.duelMatches.filter((m) => m.result === 'win').length;
    const duelLosses = bundle.duelMatches.filter((m) => m.result === 'loss').length;
    const duelDraws = bundle.duelMatches.filter((m) => m.result === 'draw').length;

    return {
      loginSessionsCount: loginSessions.length,
      platformSessionsCount: platformSessions.length,
      platformVisits,
      totalPlatformActiveSec: platformSessions.length > 0 ? totalPlatformActiveSec : null,
      lastPlatformSession,
      learnEventsCount: learnEvents.length,
      practiceEventsCount: practiceEvents.length,
      challengeEventsCount: challengeEvents.length,
      learnActiveSec: learnActiveSec > 0 ? learnActiveSec : null,
      practiceActiveSec: practiceActiveSec > 0 ? practiceActiveSec : null,
      challengeActiveSec: challengeActiveSec > 0 ? challengeActiveSec : null,
      uniqueLessonsAccessed: uniqueLessonIds.size,
      totalLessonVisits: bundle.progress.reduce((sum, p) => sum + (p.visitCount ?? 0), 0),
      mostVisitedLessons,
      eligibleTotal,
      completedLessons,
      inProgressLessons,
      notAccessedCount,
      computedCompletionPct,
      chapters: Array.from(chapterMap.values()),
      dailyActivity: Array.from(byDay.entries()).map(([date, count]) => ({ date, count })).slice(-14),
      hourlyActivity: byHour,
      weekdayDuration: byWeekday,
      avgSessionSec,
      streakDays: computeCurrentStreakDays(activityDates),
      activeByModule: [
        { module: 'Learn', minutes: Math.round(learnActiveSec / 60) },
        { module: 'Practice', minutes: Math.round(practiceActiveSec / 60) },
        { module: 'Challenge', minutes: Math.round(challengeActiveSec / 60) },
      ],
      practiceModesUsed: Array.from(
        new Set(bundle.practiceAttempts.map((a) => a.mode).filter((m) => m !== 'unknown')),
      ),
      guidedCount: guidedAttempts.length,
      independentCount: independentAttempts.length,
      guidedAvgAccuracy: calcAvgAcc(guidedAttempts),
      independentAvgAccuracy: calcAvgAcc(independentAttempts),
      errorCategories: Array.from(errorFreq.entries())
        .map(([category, count]) => ({ category, count }))
        .sort((a, b) => b.count - a.count),
      strategicSessions,
      observationSessions,
      observationAccuracy,
      mockExamSessions,
      duelWins,
      duelLosses,
      duelDraws,
    };
  }, [bundle]);

  const handleSaveMetadata = async (targetUid: string, payload: LearnerAdminUpdate) => {
    await updateLearnerAdminMetadata(targetUid, payload);
    setBundle((prev) =>
      prev
        ? {
            ...prev,
            profile: {
              ...prev.profile,
              className: payload.className || null,
              semester: payload.semester || null,
              enrollmentStatus: payload.enrollmentStatus,
              updatedAt: new Date(),
            },
          }
        : prev,
    );
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-6 w-48 animate-pulse bg-slate-200" />
        <div className="h-32 w-full animate-pulse border border-slate-200 bg-white" />
        <div className="h-64 w-full animate-pulse border border-slate-200 bg-white" />
      </div>
    );
  }

  if (error || !bundle || !stats) {
    return (
      <div className="space-y-4">
        <Link
          to="/manager/learners"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay lại danh sách người học
        </Link>
        <div className="flex items-start gap-2.5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error || 'Không tìm thấy hồ sơ người học.'}</span>
        </div>
      </div>
    );
  }

  const { profile } = bundle;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            to="/manager/learners"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Danh sách người học
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            {profile.fullName}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
            <span>{profile.email || profile.uid}</span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>{profile.className || 'Chưa gán lớp'}</span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>{profile.semester || 'Chưa gán học kỳ'}</span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className={`font-medium ${getEnrollmentStatusTextClass(profile.enrollmentStatus)}`}>
              {getEnrollmentStatusLabel(profile.enrollmentStatus)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setEditing(true)}
          className="inline-flex items-center gap-2 border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Cập nhật lớp · học kỳ · trạng thái
        </button>
      </div>

      {bundle.errors.length > 0 && (
        <div className="border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <div className="font-semibold">Một số bộ sưu tập chưa thể đọc</div>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {bundle.errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Privacy Notice */}
      <div className="flex items-center gap-2 border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
        <Shield className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
        <span>
          Sổ tay cá nhân (<code className="font-mono">notes</code>) và nội dung lưu riêng tư của
          người học được bảo vệ và không bao giờ hiển thị trong StatMate Manager.
        </span>
      </div>

      {/* Section Tabs */}
      <div className="overflow-x-auto border-b border-slate-200">
        <nav className="flex gap-6" aria-label="Các mục hồ sơ người học">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`border-b-2 pb-3 text-sm font-medium whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'border-teal-700 text-teal-800'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab A: Overview & Platform Usage */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">A. Thông tin cơ bản</h2>
            <dl className="mt-4 divide-y divide-slate-100 text-sm">
              {[
                ['Họ và tên', profile.fullName],
                ['Email', profile.email || 'Chưa ghi nhận'],
                ['Firebase UID', profile.uid],
                ['Lớp học', profile.className || 'Chưa gán'],
                ['Học kỳ', profile.semester || 'Chưa gán'],
                ['Trạng thái ghi danh', getEnrollmentStatusLabel(profile.enrollmentStatus)],
                ['Ngày đăng ký', formatDate(profile.registrationDate, true)],
                ['Lần đăng nhập cuối', formatDate(profile.lastLoginAt, true)],
                ['Hoạt động học tập gần nhất', formatRelativeTime(profile.lastActivityAt)],
              ].map(([label, val]) => (
                <div key={label} className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-slate-500">{label}</dt>
                  <dd className="text-right font-mono text-xs text-slate-900 break-all">{val}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">B. Mức độ sử dụng nền tảng</h2>
            <p className="mt-1 text-xs text-slate-500">
              Tách biệt rõ lượt đăng nhập thành công với lượt truy cập trang; tải lại trình duyệt
              không được tính là đăng nhập mới.
            </p>
            <dl className="mt-4 divide-y divide-slate-100 text-sm">
              {[
                [
                  'Phiên đăng nhập thành công',
                  bundle.availability.sessions
                    ? formatNumber(stats.loginSessionsCount)
                    : 'Chưa ghi nhận',
                ],
                [
                  'Lượt truy cập nền tảng (events)',
                  bundle.availability.events
                    ? formatNumber(stats.platformVisits)
                    : 'Chưa ghi nhận',
                ],
                [
                  'Phiên nền tảng gần nhất',
                  formatDate(stats.lastPlatformSession, true),
                ],
                [
                  'Số phiên hoạt động hợp lệ',
                  bundle.availability.sessions
                    ? formatNumber(stats.platformSessionsCount)
                    : 'Chưa ghi nhận',
                ],
                [
                  'Tổng thời lượng hoạt động tích cực',
                  formatDuration(stats.totalPlatformActiveSec),
                ],
              ].map(([label, val]) => (
                <div key={label} className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-slate-500">{label}</dt>
                  <dd className="font-mono text-xs font-medium text-slate-900 tabular-nums">
                    {val}
                  </dd>
                </div>
              ))}
            </dl>

            {bundle.badges.length > 0 && (
              <div className="mt-6 border-t border-slate-200 pt-4">
                <h3 className="text-xs font-semibold text-slate-900">
                  Huy hiệu đã đạt ({bundle.badges.length})
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                  {bundle.badges.map((b) => (
                    <li key={b.id} className="flex items-center justify-between gap-2">
                      <span>{b.title}</span>
                      <span className="font-mono text-slate-500">{formatDate(b.awardedAt)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab C: Module Usage */}
      {activeTab === 'modules' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section className="border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">Learn</h2>
            <dl className="mt-4 divide-y divide-slate-100 text-sm">
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Lượt vào Learn</dt>
                <dd className="font-mono text-xs tabular-nums">{formatNumber(stats.learnEventsCount)}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Bài học duy nhất đã mở</dt>
                <dd className="font-mono text-xs tabular-nums">{formatNumber(stats.uniqueLessonsAccessed)}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Tổng lượt xem bài học</dt>
                <dd className="font-mono text-xs tabular-nums">{formatNumber(stats.totalLessonVisits)}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Bài đã hoàn thành</dt>
                <dd className="font-mono text-xs tabular-nums">{formatNumber(stats.completedLessons.length)}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Bài chưa hoàn thành</dt>
                <dd className="font-mono text-xs tabular-nums">
                  {formatNumber(
                    stats.eligibleTotal !== null
                      ? Math.max(stats.eligibleTotal - stats.completedLessons.length, 0)
                      : stats.inProgressLessons.length,
                  )}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Thời gian active</dt>
                <dd className="font-mono text-xs tabular-nums">{formatDuration(stats.learnActiveSec)}</dd>
              </div>
            </dl>
          </section>

          <section className="border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">Practice</h2>
            <dl className="mt-4 divide-y divide-slate-100 text-sm">
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Lượt vào Practice</dt>
                <dd className="font-mono text-xs tabular-nums">{formatNumber(stats.practiceEventsCount)}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Chế độ đã dùng</dt>
                <dd className="text-right text-xs text-slate-800">
                  {stats.practiceModesUsed.length > 0
                    ? stats.practiceModesUsed.join(' · ')
                    : 'Chưa ghi nhận'}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Số bài đã thử</dt>
                <dd className="font-mono text-xs tabular-nums">
                  {formatNumber(new Set(bundle.practiceAttempts.map((a) => a.exerciseId)).size)}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Bài đã hoàn thành</dt>
                <dd className="font-mono text-xs tabular-nums">
                  {formatNumber(
                    bundle.practiceAttempts.filter((a) => a.status === 'completed').length,
                  )}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Tổng số lần làm</dt>
                <dd className="font-mono text-xs tabular-nums">
                  {formatNumber(bundle.practiceAttempts.length)}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Thời gian active</dt>
                <dd className="font-mono text-xs tabular-nums">{formatDuration(stats.practiceActiveSec)}</dd>
              </div>
            </dl>
          </section>

          <section className="border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">Challenge</h2>
            <dl className="mt-4 divide-y divide-slate-100 text-sm">
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Lượt vào Challenge</dt>
                <dd className="font-mono text-xs tabular-nums">{formatNumber(stats.challengeEventsCount)}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Strategic Thinking</dt>
                <dd className="font-mono text-xs tabular-nums">
                  {formatNumber(stats.strategicSessions.length)}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Observation Game</dt>
                <dd className="font-mono text-xs tabular-nums">
                  {formatNumber(stats.observationSessions.length)}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Mock Exam</dt>
                <dd className="font-mono text-xs tabular-nums">
                  {formatNumber(stats.mockExamSessions.length)}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Duel Arena (T/B/H)</dt>
                <dd className="font-mono text-xs tabular-nums">
                  {stats.duelWins} / {stats.duelLosses} / {stats.duelDraws}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Thời gian active</dt>
                <dd className="font-mono text-xs tabular-nums">{formatDuration(stats.challengeActiveSec)}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      {/* Tab D: Learning Progress */}
      {activeTab === 'progress' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-px border border-slate-200 bg-slate-200 sm:grid-cols-4">
            {[
              { label: 'Tiến độ tổng thể', value: formatPercent(stats.computedCompletionPct, 1) },
              {
                label: 'Bài đã hoàn thành',
                value:
                  stats.eligibleTotal !== null
                    ? `${stats.completedLessons.length} / ${stats.eligibleTotal}`
                    : String(stats.completedLessons.length),
              },
              { label: 'Đang học dở', value: String(stats.inProgressLessons.length) },
              {
                label: 'Chưa truy cập',
                value: stats.notAccessedCount !== null ? String(stats.notAccessedCount) : 'Chưa rõ tổng',
              },
            ].map((item) => (
              <div key={item.label} className="bg-white p-5">
                <div className="text-xs text-slate-500">{item.label}</div>
                <div className="mt-1.5 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                  {item.value}
                </div>
              </div>
            ))}
          </div>

          <section className="border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">Tiến độ theo chương</h2>
            {stats.chapters.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  title="Chưa có dữ liệu tiến độ bài học"
                  description="Chưa ghi nhận bản ghi nào trong bộ sưu tập progress cho người học này."
                />
              </div>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {stats.chapters.map((ch) => {
                  const pct = ch.total > 0 ? Math.round((ch.completed / ch.total) * 100) : 0;
                  return (
                    <div key={ch.chapterTitle} className="py-3">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-900">{ch.chapterTitle}</span>
                        <span className="font-mono text-xs text-slate-600 tabular-nums">
                          {ch.completed}/{ch.total} bài ({pct}%)
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full bg-slate-100">
                        <div
                          className="h-full bg-teal-700"
                          style={{ width: `${Math.min(pct, 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab E: Learning Behavior */}
      {activeTab === 'behavior' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-px border border-slate-200 bg-slate-200 sm:grid-cols-3">
            <div className="bg-white p-5">
              <div className="text-xs text-slate-500">Thời lượng phiên trung bình</div>
              <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
                {formatDuration(stats.avgSessionSec)}
              </div>
            </div>
            <div className="bg-white p-5">
              <div className="text-xs text-slate-500">Chuỗi ngày học hiện tại (streak)</div>
              <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
                {stats.streakDays} ngày
              </div>
            </div>
            <div className="bg-white p-5">
              <div className="text-xs text-slate-500">Lưu ý diễn giải</div>
              <div className="mt-1.5 text-xs text-slate-600">
                Hoạt động trang không phản ánh trực tiếp mức độ tập trung hay hiểu bài.
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">Tần suất học theo giờ</h2>
              <div className="mt-4 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.hourlyActivity}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#64748b' }} interval={2} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Số hoạt động" fill="#0f766e" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">Thời gian active theo thứ</h2>
              <div className="mt-4 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.weekdayDuration}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip />
                    <Bar dataKey="minutes" name="Phút active" fill="#0f172a" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          <section className="border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">Bài học được truy cập lại nhiều nhất</h2>
            {stats.mostVisitedLessons.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">Chưa có dữ liệu lượt xem lại bài học.</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 text-sm">
                {stats.mostVisitedLessons.map((item) => (
                  <li key={item.title} className="flex items-center justify-between py-2.5">
                    <span className="text-slate-800">{item.title}</span>
                    <span className="font-mono text-xs text-slate-600 tabular-nums">
                      {item.visits} lượt xem
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* Tab F: Performance */}
      {activeTab === 'performance' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-px border border-slate-200 bg-slate-200 sm:grid-cols-4">
            <div className="bg-white p-5">
              <div className="text-xs text-slate-500">Guided Practice (độ chính xác TB)</div>
              <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
                {formatPercent(stats.guidedAvgAccuracy, 1)}
              </div>
              <div className="mt-1 text-xs text-slate-500">{stats.guidedCount} lần làm</div>
            </div>
            <div className="bg-white p-5">
              <div className="text-xs text-slate-500">Independent Practice (độ chính xác TB)</div>
              <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
                {formatPercent(stats.independentAvgAccuracy, 1)}
              </div>
              <div className="mt-1 text-xs text-slate-500">{stats.independentCount} lần làm</div>
            </div>
            <div className="bg-white p-5">
              <div className="text-xs text-slate-500">Observation Game (độ chính xác TB)</div>
              <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
                {formatPercent(stats.observationAccuracy, 1)}
              </div>
              <div className="mt-1 text-xs text-slate-500">{stats.observationSessions.length} phiên</div>
            </div>
            <div className="bg-white p-5">
              <div className="text-xs text-slate-500">Duel Arena (Thắng / Thua / Hòa)</div>
              <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
                {stats.duelWins} / {stats.duelLosses} / {stats.duelDraws}
              </div>
              <div className="mt-1 text-xs text-slate-500">{bundle.duelMatches.length} trận</div>
            </div>
          </div>

          <section className="border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">Lịch sử làm bài Practice</h2>
            </div>
            {bundle.practiceAttempts.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="Chưa có bài làm Practice"
                  description="Chưa ghi nhận lượt làm bài nào trong bộ sưu tập practiceAttempts."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                      <th className="px-4 py-3">Bài tập</th>
                      <th className="px-4 py-3">Chế độ</th>
                      <th className="px-4 py-3">Trạng thái</th>
                      <th className="px-4 py-3 text-right">Điểm</th>
                      <th className="px-4 py-3 text-right">Độ chính xác</th>
                      <th className="px-4 py-3">Thời gian nộp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bundle.practiceAttempts.map((a) => (
                      <tr key={a.id}>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{a.exerciseTitle}</td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">
                          {a.mode === 'guided'
                            ? 'Guided'
                            : a.mode === 'independent'
                              ? 'Independent'
                              : 'Chưa xác định'}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-700">
                          {getAttemptStatusLabel(a.status)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                          {a.score !== null
                            ? a.maxScore !== null
                              ? `${a.score}/${a.maxScore}`
                              : formatNumber(a.score)
                            : 'Chưa chấm'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                          {formatPercent(a.accuracyPct, 1)}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-600">
                          {formatDate(a.submittedAt ?? a.startedAt, true)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {stats.errorCategories.length > 0 && (
            <section className="border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">Nhóm lỗi thường gặp</h2>
              <ul className="mt-3 divide-y divide-slate-100 text-sm">
                {stats.errorCategories.map((err) => (
                  <li key={err.category} className="flex items-center justify-between py-2">
                    <span className="text-slate-700">{err.category}</span>
                    <span className="font-mono text-xs text-slate-900 tabular-nums">
                      {err.count} lần
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <EditLearnerModal
        learner={editing ? profile : null}
        onClose={() => setEditing(false)}
        onSave={handleSaveMetadata}
      />
    </div>
  );
}
