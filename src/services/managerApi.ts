import {
  Timestamp,
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { COLLECTIONS } from '../config/collections';
import { getFirebaseServices } from '../lib/firebase';
import { OperationType, buildFirestoreErrorInfo, handleFirestoreError } from '../lib/firebaseErrors';
import type {
  AdminRoleRecord,
  DateRangeFilter,
  EnrollmentStatus,
  LearnerAdminUpdate,
  LearnerDetailedBundle,
  LearnerProfile,
  LearningEventRecord,
  LearningSessionRecord,
  LessonDefinition,
  OverviewMetrics,
  PracticeAttemptRecord,
  ChallengeSessionRecord,
} from '../types/schema';
import {
  normalizeAdminRole,
  normalizeBadge,
  normalizeChallengeSession,
  normalizeDuelMatch,
  normalizeLearnerProfile,
  normalizeLearningEvent,
  normalizeLearningSession,
  normalizeLessonDefinition,
  normalizeLessonProgress,
  normalizePracticeAttempt,
} from './normalizers';

const MAX_OVERVIEW_SESSIONS = 1000;
const MAX_OVERVIEW_EVENTS = 1500;
const MAX_LEARNER_DETAIL_DOCS = 250;

export class ManagerApiError extends Error {
  readonly code: string;
  readonly path: string;

  constructor(message: string, code: string, path: string) {
    super(message);
    this.name = 'ManagerApiError';
    this.code = code;
    this.path = path;
  }
}

function wrapError(
  err: unknown,
  path: string,
  operationType: OperationType,
  throwStructured = false,
): ManagerApiError {
  const errInfo = buildFirestoreErrorInfo(err, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));

  if (throwStructured) {
    handleFirestoreError(err, operationType, path);
  }

  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : 'unknown';
  const rawMessage = err instanceof Error ? err.message : 'Lỗi không xác định khi truy vấn Firestore.';

  if (code === 'permission-denied') {
    return new ManagerApiError(
      `Không có quyền truy cập đường dẫn "${path}". Vui lòng kiểm tra Firestore Security Rules và tài liệu admin_roles.`,
      code,
      path,
    );
  }
  if (code === 'failed-precondition') {
    return new ManagerApiError(
      `Thiếu composite index Firestore cho truy vấn tại "${path}". Kiểm tra firestore.indexes.json.`,
      code,
      path,
    );
  }
  return new ManagerApiError(rawMessage, code, path);
}

function requireDb() {
  const services = getFirebaseServices();
  if (!services) {
    throw new ManagerApiError(
      'Chưa cấu hình dự án Firebase.',
      'not-configured',
      'config',
    );
  }
  return services.db;
}

export async function fetchAdminRole(uid: string): Promise<AdminRoleRecord | null> {
  const db = requireDb();
  const path = `${COLLECTIONS.adminRoles}/${uid}`;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.adminRoles, uid));
    if (!snap.exists()) return null;
    return normalizeAdminRole(uid, snap.data());
  } catch (err) {
    throw wrapError(err, path, OperationType.GET);
  }
}

export async function bootstrapOwnerAdminRole(uid: string): Promise<AdminRoleRecord> {
  const db = requireDb();
  const path = `${COLLECTIONS.adminRoles}/${uid}`;
  try {
    await setDoc(doc(db, COLLECTIONS.adminRoles, uid), {
      uid,
      role: 'manager',
      enabled: true,
      createdAt: serverTimestamp(),
    });
    const snap = await getDoc(doc(db, COLLECTIONS.adminRoles, uid));
    if (!snap.exists()) {
      throw new ManagerApiError('Không thể xác nhận tài liệu quyền sau khi khởi tạo.', 'unknown', path);
    }
    return normalizeAdminRole(uid, snap.data());
  } catch (err) {
    throw wrapError(err, path, OperationType.CREATE);
  }
}

export interface LearnerPageOptions {
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  enrollmentStatus?: EnrollmentStatus | 'all';
  className?: string | 'all';
  semester?: string | 'all';
  sortBy?: 'registrationDate' | 'lastActivityAt' | 'overallCompletionPct';
  sortDirection?: 'asc' | 'desc';
}

export interface LearnerPageResult {
  learners: LearnerProfile[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function fetchLearnersPage(options: LearnerPageOptions = {}): Promise<LearnerPageResult> {
  const db = requireDb();
  const pageSize = Math.min(Math.max(options.pageSize ?? 20, 5), 50);
  const path = COLLECTIONS.users;

  const constraints: QueryConstraint[] = [];
  if (options.enrollmentStatus && options.enrollmentStatus !== 'all') {
    constraints.push(where('enrollmentStatus', '==', options.enrollmentStatus));
  }
  if (options.className && options.className !== 'all') {
    constraints.push(where('className', '==', options.className));
  }
  if (options.semester && options.semester !== 'all') {
    constraints.push(where('semester', '==', options.semester));
  }

  const fieldMap = {
    registrationDate: 'createdAt',
    lastActivityAt: 'lastActivityAt',
    overallCompletionPct: 'overallCompletionPct',
  } as const;
  const sortField = fieldMap[options.sortBy ?? 'registrationDate'];
  const direction = options.sortDirection ?? 'desc';

  constraints.push(orderBy(sortField, direction));
  if (options.cursor) {
    constraints.push(startAfter(options.cursor));
  }
  constraints.push(limit(pageSize + 1));

  try {
    const q = query(collection(db, COLLECTIONS.users), ...constraints);
    const snap = await getDocs(q);
    const docs = snap.docs;
    const hasMore = docs.length > pageSize;
    const slice = hasMore ? docs.slice(0, pageSize) : docs;

    return {
      learners: slice.map((d) => normalizeLearnerProfile(d.id, d.data())),
      lastDoc: slice.length > 0 ? slice[slice.length - 1] : null,
      hasMore,
    };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: unknown }).code)
        : '';
    if (code === 'failed-precondition') {
      try {
        const simpleConstraints: QueryConstraint[] = [limit(pageSize)];
        if (options.cursor) simpleConstraints.push(startAfter(options.cursor));
        const fallbackSnap = await getDocs(query(collection(db, COLLECTIONS.users), ...simpleConstraints));
        const learners = fallbackSnap.docs.map((d) => normalizeLearnerProfile(d.id, d.data()));
        return {
          learners,
          lastDoc:
            fallbackSnap.docs.length > 0 ? fallbackSnap.docs[fallbackSnap.docs.length - 1] : null,
          hasMore: fallbackSnap.docs.length === pageSize,
        };
      } catch (fallbackErr) {
        throw wrapError(fallbackErr, path, OperationType.LIST);
      }
    }
    throw wrapError(err, path, OperationType.LIST);
  }
}

export async function updateLearnerAdminMetadata(
  uid: string,
  payload: LearnerAdminUpdate,
): Promise<void> {
  const db = requireDb();
  const path = `${COLLECTIONS.users}/${uid}`;

  const className = payload.className.trim().slice(0, 80);
  const semester = payload.semester.trim().slice(0, 40);
  const enrollmentStatus: EnrollmentStatus = payload.enrollmentStatus;

  try {
    await updateDoc(doc(db, COLLECTIONS.users, uid), {
      className,
      semester,
      enrollmentStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    throw wrapError(err, path, OperationType.UPDATE);
  }
}

export async function fetchEligibleLessons(): Promise<LessonDefinition[]> {
  const db = requireDb();
  try {
    const snap = await getDocs(query(collection(db, COLLECTIONS.lessons), limit(500)));
    return snap.docs
      .map((d) => normalizeLessonDefinition(d.id, d.data()))
      .filter((l) => l.eligible && l.published)
      .sort((a, b) => a.order - b.order);
  } catch (err) {
    console.error(
      'Firestore Error: ',
      JSON.stringify(buildFirestoreErrorInfo(err, OperationType.LIST, COLLECTIONS.lessons)),
    );
    return [];
  }
}

export interface OverviewDataBundle {
  metrics: OverviewMetrics;
  sessions: LearningSessionRecord[];
  events: LearningEventRecord[];
  practiceAttempts: PracticeAttemptRecord[];
  challengeSessions: ChallengeSessionRecord[];
  warnings: string[];
}

export async function fetchOverviewData(range: DateRangeFilter): Promise<OverviewDataBundle> {
  const db = requireDb();
  const warnings: string[] = [];
  const startTs = Timestamp.fromDate(range.startDate);
  const endTs = Timestamp.fromDate(range.endDate);

  let totalRegisteredLearners = 0;
  let newlyRegisteredInPeriod = 0;
  try {
    const totalSnap = await getCountFromServer(collection(db, COLLECTIONS.users));
    totalRegisteredLearners = totalSnap.data().count;
  } catch (err) {
    warnings.push(wrapError(err, COLLECTIONS.users, OperationType.LIST).message);
  }

  try {
    const newSnap = await getCountFromServer(
      query(
        collection(db, COLLECTIONS.users),
        where('createdAt', '>=', startTs),
        where('createdAt', '<=', endTs),
      ),
    );
    newlyRegisteredInPeriod = newSnap.data().count;
  } catch (err) {
    console.error(
      'Firestore Error: ',
      JSON.stringify(buildFirestoreErrorInfo(err, OperationType.LIST, COLLECTIONS.users)),
    );
    newlyRegisteredInPeriod = 0;
    warnings.push('Không thể đếm học viên mới đăng ký theo khoảng thời gian (thiếu trường createdAt hoặc index).');
  }

  let averageProgressPct: number | null = null;
  let totalLessonCompletions: number | null = null;
  try {
    const usersSnap = await getDocs(query(collection(db, COLLECTIONS.users), limit(300)));
    const profiles = usersSnap.docs.map((d) => normalizeLearnerProfile(d.id, d.data()));
    const withProgress = profiles.filter((p) => p.overallCompletionPct !== null);
    if (withProgress.length > 0) {
      averageProgressPct =
        withProgress.reduce((sum, p) => sum + (p.overallCompletionPct ?? 0), 0) / withProgress.length;
    }
    const withCompletions = profiles.filter((p) => p.completedLessonsCount !== null);
    if (withCompletions.length > 0) {
      totalLessonCompletions = withCompletions.reduce(
        (sum, p) => sum + (p.completedLessonsCount ?? 0),
        0,
      );
    }
  } catch (err) {
    warnings.push(wrapError(err, COLLECTIONS.users, OperationType.LIST).message);
  }

  let sessions: LearningSessionRecord[] = [];
  let sessionsSampledLimitReached = false;
  try {
    const snap = await getDocs(
      query(
        collection(db, COLLECTIONS.learningSessions),
        where('startedAt', '>=', startTs),
        where('startedAt', '<=', endTs),
        orderBy('startedAt', 'desc'),
        limit(MAX_OVERVIEW_SESSIONS),
      ),
    );
    sessions = snap.docs.map((d) => normalizeLearningSession(d.id, d.data().uid ?? '', d.data()));
    sessionsSampledLimitReached = snap.docs.length === MAX_OVERVIEW_SESSIONS;
  } catch (err) {
    console.error(
      'Firestore Error: ',
      JSON.stringify(buildFirestoreErrorInfo(err, OperationType.LIST, COLLECTIONS.learningSessions)),
    );
    warnings.push(
      `Chưa đọc được dữ liệu phiên học từ "${COLLECTIONS.learningSessions}" (có thể chưa có dữ liệu hoặc chưa triển khai index/rules).`,
    );
  }

  let events: LearningEventRecord[] = [];
  let eventsSampledLimitReached = false;
  try {
    const snap = await getDocs(
      query(
        collection(db, COLLECTIONS.learningEvents),
        where('timestamp', '>=', startTs),
        where('timestamp', '<=', endTs),
        orderBy('timestamp', 'desc'),
        limit(MAX_OVERVIEW_EVENTS),
      ),
    );
    events = snap.docs.map((d) => normalizeLearningEvent(d.id, d.data().uid ?? '', d.data()));
    eventsSampledLimitReached = snap.docs.length === MAX_OVERVIEW_EVENTS;
  } catch (err) {
    console.error(
      'Firestore Error: ',
      JSON.stringify(buildFirestoreErrorInfo(err, OperationType.LIST, COLLECTIONS.learningEvents)),
    );
    warnings.push(
      `Chưa đọc được sự kiện học tập từ "${COLLECTIONS.learningEvents}" (có thể chưa có dữ liệu hoặc chưa triển khai index/rules).`,
    );
  }

  let practiceAttempts: PracticeAttemptRecord[] = [];
  try {
    const snap = await getDocs(
      query(
        collection(db, COLLECTIONS.practiceAttempts),
        where('startedAt', '>=', startTs),
        where('startedAt', '<=', endTs),
        orderBy('startedAt', 'desc'),
        limit(500),
      ),
    );
    practiceAttempts = snap.docs.map((d) =>
      normalizePracticeAttempt(d.id, d.data().uid ?? '', d.data()),
    );
  } catch (err) {
    console.error(
      'Firestore Error: ',
      JSON.stringify(buildFirestoreErrorInfo(err, OperationType.LIST, COLLECTIONS.practiceAttempts)),
    );
    warnings.push(`Chưa đọc được dữ liệu Practice từ "${COLLECTIONS.practiceAttempts}".`);
  }

  let challengeSessions: ChallengeSessionRecord[] = [];
  try {
    const snap = await getDocs(
      query(
        collection(db, COLLECTIONS.challengeSessions),
        where('startedAt', '>=', startTs),
        where('startedAt', '<=', endTs),
        orderBy('startedAt', 'desc'),
        limit(500),
      ),
    );
    challengeSessions = snap.docs.map((d) =>
      normalizeChallengeSession(d.id, d.data().uid ?? '', d.data()),
    );
  } catch (err) {
    console.error(
      'Firestore Error: ',
      JSON.stringify(buildFirestoreErrorInfo(err, OperationType.LIST, COLLECTIONS.challengeSessions)),
    );
    warnings.push(`Chưa đọc được dữ liệu Challenge từ "${COLLECTIONS.challengeSessions}".`);
  }

  const meaningfulSessions = sessions.filter((s) => !s.isRefreshRestored);
  const activeUids = new Set<string>();
  for (const s of meaningfulSessions) {
    if (s.uid) activeUids.add(s.uid);
  }
  for (const e of events) {
    if (e.uid) activeUids.add(e.uid);
  }

  const sessionsWithDuration = meaningfulSessions.filter(
    (s) => s.activeDurationSec !== null && s.sessionType === 'platform',
  );
  const fallbackSessionsWithDuration =
    sessionsWithDuration.length > 0
      ? sessionsWithDuration
      : meaningfulSessions.filter((s) => s.activeDurationSec !== null);

  const totalActiveDurationSec =
    fallbackSessionsWithDuration.length > 0
      ? fallbackSessionsWithDuration.reduce((sum, s) => sum + (s.activeDurationSec ?? 0), 0)
      : null;

  return {
    metrics: {
      totalRegisteredLearners,
      activeLearnersInPeriod:
        activeUids.size > 0
          ? activeUids.size
          : sessions.length > 0 || events.length > 0
            ? 0
            : null,
      newlyRegisteredInPeriod,
      totalMeaningfulSessions: sessions.length > 0 ? meaningfulSessions.length : null,
      totalActiveDurationSec,
      averageProgressPct,
      totalLessonCompletions,
      practiceParticipationCount: practiceAttempts.length > 0 ? practiceAttempts.length : null,
      challengeParticipationCount: challengeSessions.length > 0 ? challengeSessions.length : null,
      sessionsSampledLimitReached,
      eventsSampledLimitReached,
    },
    sessions,
    events,
    practiceAttempts,
    challengeSessions,
    warnings,
  };
}

export async function fetchLearnerDetailBundle(uid: string): Promise<LearnerDetailedBundle> {
  const db = requireDb();
  const errors: string[] = [];

  const profileSnap = await getDoc(doc(db, COLLECTIONS.users, uid)).catch((err) => {
    throw wrapError(err, `${COLLECTIONS.users}/${uid}`, OperationType.GET);
  });

  if (!profileSnap.exists()) {
    throw new ManagerApiError(
      `Không tìm thấy hồ sơ người học với UID "${uid}".`,
      'not-found',
      `${COLLECTIONS.users}/${uid}`,
    );
  }

  const profile = normalizeLearnerProfile(uid, profileSnap.data());

  const [
    progressRes,
    sessionsRes,
    eventsRes,
    practiceRes,
    challengeRes,
    duelRes,
    badgesRes,
    eligibleLessons,
  ] = await Promise.all([
    getDocs(
      query(
        collection(db, COLLECTIONS.progress),
        where('uid', '==', uid),
        limit(MAX_LEARNER_DETAIL_DOCS),
      ),
    ).catch((err) => {
      errors.push(`progress: ${wrapError(err, COLLECTIONS.progress, OperationType.LIST).message}`);
      return null;
    }),
    getDocs(
      query(
        collection(db, COLLECTIONS.learningSessions),
        where('uid', '==', uid),
        limit(MAX_LEARNER_DETAIL_DOCS),
      ),
    ).catch((err) => {
      errors.push(
        `learningSessions: ${wrapError(err, COLLECTIONS.learningSessions, OperationType.LIST).message}`,
      );
      return null;
    }),
    getDocs(
      query(
        collection(db, COLLECTIONS.learningEvents),
        where('uid', '==', uid),
        limit(MAX_LEARNER_DETAIL_DOCS),
      ),
    ).catch((err) => {
      errors.push(
        `learningEvents: ${wrapError(err, COLLECTIONS.learningEvents, OperationType.LIST).message}`,
      );
      return null;
    }),
    getDocs(
      query(
        collection(db, COLLECTIONS.practiceAttempts),
        where('uid', '==', uid),
        limit(MAX_LEARNER_DETAIL_DOCS),
      ),
    ).catch((err) => {
      errors.push(
        `practiceAttempts: ${wrapError(err, COLLECTIONS.practiceAttempts, OperationType.LIST).message}`,
      );
      return null;
    }),
    getDocs(
      query(
        collection(db, COLLECTIONS.challengeSessions),
        where('uid', '==', uid),
        limit(MAX_LEARNER_DETAIL_DOCS),
      ),
    ).catch((err) => {
      errors.push(
        `challengeSessions: ${wrapError(err, COLLECTIONS.challengeSessions, OperationType.LIST).message}`,
      );
      return null;
    }),
    getDocs(
      query(
        collection(db, COLLECTIONS.duelMatches),
        where('uid', '==', uid),
        limit(MAX_LEARNER_DETAIL_DOCS),
      ),
    ).catch((err) => {
      errors.push(
        `duelMatches: ${wrapError(err, COLLECTIONS.duelMatches, OperationType.LIST).message}`,
      );
      return null;
    }),
    getDocs(
      query(
        collection(db, COLLECTIONS.badges),
        where('uid', '==', uid),
        limit(100),
      ),
    ).catch((err) => {
      errors.push(`badges: ${wrapError(err, COLLECTIONS.badges, OperationType.LIST).message}`);
      return null;
    }),
    fetchEligibleLessons(),
  ]);

  return {
    profile,
    progress: progressRes ? progressRes.docs.map((d) => normalizeLessonProgress(d.id, uid, d.data())) : [],
    sessions: sessionsRes ? sessionsRes.docs.map((d) => normalizeLearningSession(d.id, uid, d.data())) : [],
    events: eventsRes ? eventsRes.docs.map((d) => normalizeLearningEvent(d.id, uid, d.data())) : [],
    practiceAttempts: practiceRes
      ? practiceRes.docs.map((d) => normalizePracticeAttempt(d.id, uid, d.data()))
      : [],
    challengeSessions: challengeRes
      ? challengeRes.docs.map((d) => normalizeChallengeSession(d.id, uid, d.data()))
      : [],
    duelMatches: duelRes ? duelRes.docs.map((d) => normalizeDuelMatch(d.id, uid, d.data())) : [],
    badges: badgesRes ? badgesRes.docs.map((d) => normalizeBadge(d.id, uid, d.data())) : [],
    eligibleLessons,
    availability: {
      progress: progressRes !== null,
      sessions: sessionsRes !== null,
      events: eventsRes !== null,
      practiceAttempts: practiceRes !== null,
      challengeSessions: challengeRes !== null,
      duelMatches: duelRes !== null,
      badges: badgesRes !== null,
      eligibleLessons: eligibleLessons.length > 0,
    },
    errors,
  };
}
