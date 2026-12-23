import { Timestamp, type DocumentData } from 'firebase/firestore';
import type {
  AdminRoleRecord,
  AttemptStatus,
  BadgeRecord,
  ChallengeSessionRecord,
  DuelMatchRecord,
  EnrollmentStatus,
  LearnerProfile,
  LearningEventRecord,
  LearningSessionRecord,
  LessonDefinition,
  LessonProgressRecord,
  PracticeAttemptRecord,
} from '../types/schema';

export function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (value instanceof Timestamp) return value.toDate();
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: unknown }).toDate === 'function'
  ) {
    try {
      const converted = (value as { toDate: () => Date }).toDate();
      return Number.isNaN(converted.getTime()) ? null : converted;
    } catch {
      return null;
    }
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

export function toNullableNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return null;
}

export function toNullableString(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

function normalizeEnrollmentStatus(value: unknown): EnrollmentStatus {
  const raw = typeof value === 'string' ? value.toLowerCase().trim() : '';
  if (raw === 'paused' || raw === 'tạm dừng' || raw === 'inactive') return 'paused';
  if (raw === 'completed' || raw === 'hoàn thành' || raw === 'graduated') return 'completed';
  return 'active';
}

function normalizeAttemptStatus(value: unknown): AttemptStatus {
  const raw = typeof value === 'string' ? value.toLowerCase().trim() : '';
  if (raw === 'completed' || raw === 'graded' || raw === 'done') return 'completed';
  if (raw === 'submitted' || raw === 'pending_review') return 'submitted';
  if (raw === 'in_progress' || raw === 'started' || raw === 'active') return 'in_progress';
  if (raw === 'not_evaluated' || raw === 'ungraded') return 'not_evaluated';
  return 'not_attempted';
}

export function normalizeAdminRole(uid: string, data: DocumentData): AdminRoleRecord {
  return {
    uid: toNullableString(data.uid) ?? uid,
    role: data.role === 'manager' ? 'manager' : 'learner',
    enabled: data.enabled === true,
    createdAt: toDate(data.createdAt),
  };
}

export function normalizeLearnerProfile(uid: string, data: DocumentData): LearnerProfile {
  const fullName =
    toNullableString(data.fullName) ??
    toNullableString(data.displayName) ??
    toNullableString(data.name) ??
    toNullableString(data.email) ??
    uid;

  return {
    uid,
    fullName,
    email: toNullableString(data.email) ?? '',
    className: toNullableString(data.className) ?? toNullableString(data.class) ?? null,
    semester: toNullableString(data.semester) ?? toNullableString(data.academicSemester) ?? null,
    enrollmentStatus: normalizeEnrollmentStatus(data.enrollmentStatus ?? data.status),
    registrationDate:
      toDate(data.createdAt) ?? toDate(data.registrationDate) ?? toDate(data.registeredAt),
    lastLoginAt: toDate(data.lastLoginAt) ?? toDate(data.lastLogin),
    lastActivityAt:
      toDate(data.lastActivityAt) ?? toDate(data.lastMeaningfulActivityAt) ?? toDate(data.lastActiveAt),
    updatedAt: toDate(data.updatedAt),
    role: data.role === 'manager' ? 'manager' : 'learner',
    completedLessonsCount: toNullableNumber(data.completedLessonsCount),
    totalEligibleLessons: toNullableNumber(data.totalEligibleLessons),
    overallCompletionPct: toNullableNumber(data.overallCompletionPct ?? data.completionPct),
    totalActiveDurationSec: toNullableNumber(
      data.totalActiveDurationSec ?? data.activeDurationSec ?? data.totalActiveSeconds,
    ),
  };
}

export function normalizeLessonDefinition(id: string, data: DocumentData): LessonDefinition {
  return {
    id,
    title: toNullableString(data.title) ?? toNullableString(data.name) ?? id,
    chapterId: toNullableString(data.chapterId) ?? 'uncategorized',
    chapterTitle: toNullableString(data.chapterTitle) ?? toNullableString(data.chapter) ?? 'Khác',
    order: toNullableNumber(data.order) ?? 0,
    eligible: data.eligible !== false,
    published: data.published !== false && data.status !== 'draft',
  };
}

export function normalizeLessonProgress(id: string, uid: string, data: DocumentData): LessonProgressRecord {
  const rawStatus = typeof data.status === 'string' ? data.status.toLowerCase().trim() : '';
  const completedAt = toDate(data.completedAt);
  const status: LessonProgressRecord['status'] =
    rawStatus === 'completed' || data.completed === true || completedAt !== null
      ? 'completed'
      : rawStatus === 'in_progress' || (toNullableNumber(data.completionPct) ?? 0) > 0
        ? 'in_progress'
        : 'not_started';

  return {
    id,
    uid: toNullableString(data.uid) ?? toNullableString(data.userId) ?? uid,
    lessonId: toNullableString(data.lessonId) ?? id,
    lessonTitle: toNullableString(data.lessonTitle) ?? toNullableString(data.title) ?? id,
    chapterId: toNullableString(data.chapterId) ?? 'uncategorized',
    chapterTitle: toNullableString(data.chapterTitle) ?? 'Chưa phân chương',
    status,
    completionPct:
      toNullableNumber(data.completionPct ?? data.progressPct) ?? (status === 'completed' ? 100 : null),
    visitCount: toNullableNumber(data.visitCount ?? data.visits),
    activeDurationSec: toNullableNumber(data.activeDurationSec ?? data.activeSeconds),
    firstAccessedAt: toDate(data.firstAccessedAt ?? data.startedAt ?? data.createdAt),
    lastAccessedAt: toDate(data.lastAccessedAt ?? data.updatedAt),
    completedAt,
  };
}

export function normalizeLearningSession(id: string, uid: string, data: DocumentData): LearningSessionRecord {
  const rawType = typeof data.sessionType === 'string' ? data.sessionType.toLowerCase().trim() : '';
  let sessionType: LearningSessionRecord['sessionType'] = 'other';
  if (rawType === 'login' || rawType === 'auth_login') sessionType = 'login';
  else if (rawType === 'platform' || rawType === 'app') sessionType = 'platform';
  else if (rawType === 'learn') sessionType = 'learn';
  else if (rawType === 'practice') sessionType = 'practice';
  else if (rawType === 'challenge') sessionType = 'challenge';

  return {
    id,
    uid: toNullableString(data.uid) ?? toNullableString(data.userId) ?? uid,
    sessionType,
    startedAt: toDate(data.startedAt ?? data.createdAt),
    lastActiveAt: toDate(data.lastActiveAt ?? data.updatedAt),
    endedAt: toDate(data.endedAt),
    activeDurationSec: toNullableNumber(data.activeDurationSec ?? data.activeSeconds),
    elapsedDurationSec: toNullableNumber(data.elapsedDurationSec ?? data.elapsedSeconds),
    isRefreshRestored: data.isRefreshRestored === true || data.restored === true,
  };
}

export function normalizeLearningEvent(id: string, uid: string, data: DocumentData): LearningEventRecord {
  const rawMod = typeof data.module === 'string' ? data.module.toLowerCase().trim() : '';
  const module: LearningEventRecord['module'] =
    rawMod === 'platform' || rawMod === 'learn' || rawMod === 'practice' || rawMod === 'challenge'
      ? rawMod
      : 'other';

  return {
    id,
    uid: toNullableString(data.uid) ?? toNullableString(data.userId) ?? uid,
    eventType: toNullableString(data.eventType ?? data.type) ?? 'unknown',
    module,
    lessonId: toNullableString(data.lessonId),
    lessonTitle: toNullableString(data.lessonTitle),
    chapterId: toNullableString(data.chapterId),
    timestamp: toDate(data.timestamp ?? data.createdAt),
    activeDurationSec: toNullableNumber(data.activeDurationSec ?? data.activeSeconds),
    metadata: typeof data.metadata === 'object' && data.metadata !== null ? (data.metadata as Record<string, unknown>) : undefined,
  };
}

export function normalizePracticeAttempt(id: string, uid: string, data: DocumentData): PracticeAttemptRecord {
  const rawMode = typeof data.mode === 'string' ? data.mode.toLowerCase().trim() : '';
  const mode: PracticeAttemptRecord['mode'] =
    rawMode === 'guided' ? 'guided' : rawMode === 'independent' ? 'independent' : 'unknown';

  const errorCategories = Array.isArray(data.errorCategories)
    ? data.errorCategories.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];

  return {
    id,
    uid: toNullableString(data.uid) ?? toNullableString(data.userId) ?? uid,
    exerciseId: toNullableString(data.exerciseId) ?? id,
    exerciseTitle: toNullableString(data.exerciseTitle ?? data.title) ?? id,
    mode,
    status: normalizeAttemptStatus(data.status),
    score: toNullableNumber(data.score),
    maxScore: toNullableNumber(data.maxScore),
    accuracyPct: toNullableNumber(data.accuracyPct ?? data.accuracy),
    errorCategories,
    activeDurationSec: toNullableNumber(data.activeDurationSec ?? data.activeSeconds),
    startedAt: toDate(data.startedAt ?? data.createdAt),
    submittedAt: toDate(data.submittedAt ?? data.completedAt),
  };
}

export function normalizeChallengeSession(id: string, uid: string, data: DocumentData): ChallengeSessionRecord {
  const rawType = typeof data.activityType === 'string' ? data.activityType.toLowerCase().trim() : '';
  let activityType: ChallengeSessionRecord['activityType'] = 'unknown';
  if (rawType.includes('strategic')) activityType = 'strategic_thinking';
  else if (rawType.includes('observation')) activityType = 'observation_game';
  else if (rawType.includes('mock') || rawType.includes('exam')) activityType = 'mock_exam';

  return {
    id,
    uid: toNullableString(data.uid) ?? toNullableString(data.userId) ?? uid,
    activityType,
    title: toNullableString(data.title) ?? activityType,
    status: normalizeAttemptStatus(data.status),
    score: toNullableNumber(data.score),
    maxScore: toNullableNumber(data.maxScore),
    accuracyPct: toNullableNumber(data.accuracyPct ?? data.accuracy),
    activeDurationSec: toNullableNumber(data.activeDurationSec ?? data.activeSeconds),
    startedAt: toDate(data.startedAt ?? data.createdAt),
    completedAt: toDate(data.completedAt ?? data.submittedAt),
  };
}

export function normalizeDuelMatch(id: string, uid: string, data: DocumentData): DuelMatchRecord {
  const rawResult = typeof data.result === 'string' ? data.result.toLowerCase().trim() : '';
  let result: DuelMatchRecord['result'] = 'unknown';
  if (rawResult === 'win' || rawResult === 'won') result = 'win';
  else if (rawResult === 'loss' || rawResult === 'lost') result = 'loss';
  else if (rawResult === 'draw' || rawResult === 'tie') result = 'draw';
  else if (rawResult === 'pending' || rawResult === 'in_progress') result = 'pending';

  return {
    id,
    uid: toNullableString(data.uid) ?? toNullableString(data.userId) ?? uid,
    opponentUid: toNullableString(data.opponentUid ?? data.opponentId),
    result,
    playerScore: toNullableNumber(data.playerScore ?? data.score),
    opponentScore: toNullableNumber(data.opponentScore),
    activeDurationSec: toNullableNumber(data.activeDurationSec ?? data.activeSeconds),
    playedAt: toDate(data.playedAt ?? data.startedAt ?? data.createdAt),
  };
}

export function normalizeBadge(id: string, uid: string, data: DocumentData): BadgeRecord {
  return {
    id,
    uid: toNullableString(data.uid) ?? toNullableString(data.userId) ?? uid,
    title: toNullableString(data.title ?? data.name) ?? id,
    description: toNullableString(data.description) ?? '',
    awardedAt: toDate(data.awardedAt ?? data.earnedAt ?? data.createdAt),
  };
}
