import type { AttemptStatus, DateRangeFilter, EnrollmentStatus } from '../types/schema';

export function formatDate(date: Date | null | undefined, includeTime = false): string {
  if (!date || Number.isNaN(date.getTime())) {
    return 'Chưa ghi nhận';
  }
  const options: Intl.DateTimeFormatOptions = includeTime
    ? {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }
    : {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      };
  return new Intl.DateTimeFormat('vi-VN', options).format(date);
}

export function formatRelativeTime(date: Date | null | undefined): string {
  if (!date || Number.isNaN(date.getTime())) {
    return 'Chưa có hoạt động';
  }
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays} ngày trước`;
  return formatDate(date, false);
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) {
    return 'Chưa ghi nhận';
  }
  if (seconds <= 0) return '0 phút';
  const totalSec = Math.round(seconds);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return minutes > 0 ? `${hours}g ${minutes}p` : `${hours}g`;
  }
  if (minutes > 0) {
    return secs > 0 && minutes < 10 ? `${minutes}p ${secs}s` : `${minutes} phút`;
  }
  return `${secs} giây`;
}

export function formatNumber(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatPercent(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return `${formatNumber(value, digits)}%`;
}

export function getEnrollmentStatusLabel(status: EnrollmentStatus): string {
  switch (status) {
    case 'active':
      return 'Đang học';
    case 'paused':
      return 'Tạm dừng';
    case 'completed':
      return 'Hoàn thành';
  }
}

export function getEnrollmentStatusTextClass(status: EnrollmentStatus): string {
  switch (status) {
    case 'active':
      return 'text-teal-700';
    case 'paused':
      return 'text-amber-700';
    case 'completed':
      return 'text-blue-700';
  }
}

export function getAttemptStatusLabel(status: AttemptStatus): string {
  switch (status) {
    case 'not_attempted':
      return 'Chưa thực hiện';
    case 'in_progress':
      return 'Đang làm';
    case 'submitted':
      return 'Đã nộp';
    case 'completed':
      return 'Hoàn thành';
    case 'not_evaluated':
      return 'Chưa chấm điểm';
  }
}

export function getDefaultDateRange(preset: DateRangeFilter['preset']): DateRangeFilter {
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const start = new Date();
  if (preset === 'today') {
    start.setHours(0, 0, 0, 0);
  } else if (preset === '7d') {
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
  } else {
    start.setDate(start.getDate() - 29);
    start.setHours(0, 0, 0, 0);
  }
  return { preset, startDate: start, endDate: end };
}

export function toInputDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
