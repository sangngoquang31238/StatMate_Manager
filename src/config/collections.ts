/**
 * Centralized Firestore collection registry for StatMate Manager.
 *
 * NOTE: The original `StatMate` learner repository was not present in this
 * workspace during initial build. Default collection names follow the
 * specification's documented candidates and can be overridden via
 * VITE_COLLECTION_* environment variables once the original schema is confirmed.
 *
 * Private learner collections (such as `notes` or saved private content) are
 * intentionally excluded and MUST remain inaccessible to Manager.
 */

export const COLLECTIONS = {
  adminRoles: import.meta.env.VITE_COLLECTION_ADMIN_ROLES || 'admin_roles',
  users: import.meta.env.VITE_COLLECTION_USERS || 'users',
  progress: import.meta.env.VITE_COLLECTION_PROGRESS || 'progress',
  learningSessions: import.meta.env.VITE_COLLECTION_LEARNING_SESSIONS || 'learningSessions',
  learningEvents: import.meta.env.VITE_COLLECTION_LEARNING_EVENTS || 'learningEvents',
  practiceAttempts: import.meta.env.VITE_COLLECTION_PRACTICE_ATTEMPTS || 'practiceAttempts',
  challengeSessions: import.meta.env.VITE_COLLECTION_CHALLENGE_SESSIONS || 'challengeSessions',
  duelMatches: import.meta.env.VITE_COLLECTION_DUEL_MATCHES || 'duelMatches',
  badges: import.meta.env.VITE_COLLECTION_BADGES || 'badges',
  lessons: import.meta.env.VITE_COLLECTION_LESSONS || 'lessons',
} as const;

export const ALLOWED_MANAGER_USER_UPDATE_FIELDS = [
  'className',
  'semester',
  'enrollmentStatus',
  'updatedAt',
] as const;

export const EXCLUDED_PRIVATE_COLLECTIONS = [
  'notes',
  'privateNotes',
  'notebook',
  'savedPrivate',
] as const;

export interface SchemaAuditEntry {
  key: keyof typeof COLLECTIONS;
  collection: string;
  purpose: string;
  access: string;
  status: 'proposed_default' | 'confirmed_env';
}

export function getSchemaAuditEntries(): SchemaAuditEntry[] {
  const envMap: Record<keyof typeof COLLECTIONS, string | undefined> = {
    adminRoles: import.meta.env.VITE_COLLECTION_ADMIN_ROLES,
    users: import.meta.env.VITE_COLLECTION_USERS,
    progress: import.meta.env.VITE_COLLECTION_PROGRESS,
    learningSessions: import.meta.env.VITE_COLLECTION_LEARNING_SESSIONS,
    learningEvents: import.meta.env.VITE_COLLECTION_LEARNING_EVENTS,
    practiceAttempts: import.meta.env.VITE_COLLECTION_PRACTICE_ATTEMPTS,
    challengeSessions: import.meta.env.VITE_COLLECTION_CHALLENGE_SESSIONS,
    duelMatches: import.meta.env.VITE_COLLECTION_DUEL_MATCHES,
    badges: import.meta.env.VITE_COLLECTION_BADGES,
    lessons: import.meta.env.VITE_COLLECTION_LESSONS,
  };

  const descriptions: Record<keyof typeof COLLECTIONS, { purpose: string; access: string }> = {
    adminRoles: {
      purpose: 'Danh bạ quyền quản trị bảo vệ (vai trò quản lý đang kích hoạt)',
      access: 'Chỉ đọc tài liệu của chính tài khoản đang đăng nhập',
    },
    users: {
      purpose: 'Hồ sơ người học (họ tên, thư điện tử, lớp, học kỳ, trạng thái ghi danh)',
      access: 'Đọc toàn bộ; chỉ cập nhật lớp học, học kỳ, trạng thái ghi danh và thời gian sửa',
    },
    progress: {
      purpose: 'Tiến độ hoàn thành bài học và chương theo từng người học',
      access: 'Chỉ đọc',
    },
    learningSessions: {
      purpose: 'Phiên đăng nhập và phiên học tập (thời lượng tích cực và tổng thời gian)',
      access: 'Chỉ đọc',
    },
    learningEvents: {
      purpose: 'Sự kiện truy cập Học tập, Luyện tập, Thử thách và từng bài học',
      access: 'Chỉ đọc',
    },
    practiceAttempts: {
      purpose: 'Lịch sử làm bài Luyện tập (có hướng dẫn, độc lập, điểm số, nhóm lỗi)',
      access: 'Chỉ đọc',
    },
    challengeSessions: {
      purpose: 'Hoạt động Thử thách (Tư duy chiến lược, Trò chơi quan sát, Thi thử)',
      access: 'Chỉ đọc',
    },
    duelMatches: {
      purpose: 'Trận đấu Đấu trường (thắng, thua, hòa, thời lượng)',
      access: 'Chỉ đọc',
    },
    badges: {
      purpose: 'Huy hiệu thành tích đã được hệ thống cấp',
      access: 'Chỉ đọc',
    },
    lessons: {
      purpose: 'Danh mục bài học đủ điều kiện để tính tổng số bài chính xác',
      access: 'Chỉ đọc',
    },
  };

  return (Object.keys(COLLECTIONS) as Array<keyof typeof COLLECTIONS>).map((key) => ({
    key,
    collection: COLLECTIONS[key],
    purpose: descriptions[key].purpose,
    access: descriptions[key].access,
    status: envMap[key] ? 'confirmed_env' : 'proposed_default',
  }));
}
