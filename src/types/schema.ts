export type AppRole = 'learner' | 'manager';

export type EnrollmentStatus = 'active' | 'paused' | 'completed';

export type AttemptStatus =
  | 'not_attempted'
  | 'in_progress'
  | 'submitted'
  | 'completed'
  | 'not_evaluated';

export interface AdminRoleRecord {
  uid: string;
  role: AppRole;
  enabled: boolean;
  createdAt: Date | null;
}

export interface LearnerProfile {
  uid: string;
  fullName: string;
  email: string;
  className: string | null;
  semester: string | null;
  enrollmentStatus: EnrollmentStatus;
  registrationDate: Date | null;
  lastLoginAt: Date | null;
  lastActivityAt: Date | null;
  updatedAt: Date | null;
  role: AppRole;
  completedLessonsCount: number | null;
  totalEligibleLessons: number | null;
  overallCompletionPct: number | null;
  totalActiveDurationSec: number | null;
}

export interface LessonDefinition {
  id: string;
  title: string;
  chapterId: string;
  chapterTitle: string;
  order: number;
  eligible: boolean;
  published: boolean;
}

export interface LessonProgressRecord {
  id: string;
  uid: string;
  lessonId: string;
  lessonTitle: string;
  chapterId: string;
  chapterTitle: string;
  status: 'completed' | 'in_progress' | 'not_started';
  completionPct: number | null;
  visitCount: number | null;
  activeDurationSec: number | null;
  firstAccessedAt: Date | null;
  lastAccessedAt: Date | null;
  completedAt: Date | null;
}

export interface LearningSessionRecord {
  id: string;
  uid: string;
  sessionType: 'login' | 'platform' | 'learn' | 'practice' | 'challenge' | 'other';
  startedAt: Date | null;
  lastActiveAt: Date | null;
  endedAt: Date | null;
  activeDurationSec: number | null;
  elapsedDurationSec: number | null;
  isRefreshRestored: boolean;
}

export interface LearningEventRecord {
  id: string;
  uid: string;
  eventType: string;
  module: 'platform' | 'learn' | 'practice' | 'challenge' | 'other';
  lessonId: string | null;
  lessonTitle: string | null;
  chapterId: string | null;
  timestamp: Date | null;
  activeDurationSec: number | null;
  metadata?: Record<string, unknown>;
}

export interface PracticeAttemptRecord {
  id: string;
  uid: string;
  exerciseId: string;
  exerciseTitle: string;
  mode: 'guided' | 'independent' | 'unknown';
  status: AttemptStatus;
  score: number | null;
  maxScore: number | null;
  accuracyPct: number | null;
  errorCategories: string[];
  activeDurationSec: number | null;
  startedAt: Date | null;
  submittedAt: Date | null;
}

export interface ChallengeSessionRecord {
  id: string;
  uid: string;
  activityType: 'strategic_thinking' | 'observation_game' | 'mock_exam' | 'unknown';
  title: string;
  status: AttemptStatus;
  score: number | null;
  maxScore: number | null;
  accuracyPct: number | null;
  activeDurationSec: number | null;
  startedAt: Date | null;
  completedAt: Date | null;
}

export interface DuelMatchRecord {
  id: string;
  uid: string;
  opponentUid: string | null;
  result: 'win' | 'loss' | 'draw' | 'pending' | 'unknown';
  playerScore: number | null;
  opponentScore: number | null;
  activeDurationSec: number | null;
  playedAt: Date | null;
}

export interface BadgeRecord {
  id: string;
  uid: string;
  title: string;
  description: string;
  awardedAt: Date | null;
}

export interface LearnerAdminUpdate {
  className: string;
  semester: string;
  enrollmentStatus: EnrollmentStatus;
}

export interface DateRangeFilter {
  preset: 'today' | '7d' | '30d' | 'custom';
  startDate: Date;
  endDate: Date;
}

export interface OverviewMetrics {
  totalRegisteredLearners: number;
  activeLearnersInPeriod: number | null;
  newlyRegisteredInPeriod: number;
  totalMeaningfulSessions: number | null;
  totalActiveDurationSec: number | null;
  averageProgressPct: number | null;
  totalLessonCompletions: number | null;
  practiceParticipationCount: number | null;
  challengeParticipationCount: number | null;
  sessionsSampledLimitReached: boolean;
  eventsSampledLimitReached: boolean;
}

export interface LearnerDetailedBundle {
  profile: LearnerProfile;
  progress: LessonProgressRecord[];
  sessions: LearningSessionRecord[];
  events: LearningEventRecord[];
  practiceAttempts: PracticeAttemptRecord[];
  challengeSessions: ChallengeSessionRecord[];
  duelMatches: DuelMatchRecord[];
  badges: BadgeRecord[];
  eligibleLessons: LessonDefinition[];
  availability: {
    progress: boolean;
    sessions: boolean;
    events: boolean;
    practiceAttempts: boolean;
    challengeSessions: boolean;
    duelMatches: boolean;
    badges: boolean;
    eligibleLessons: boolean;
  };
  errors: string[];
}
