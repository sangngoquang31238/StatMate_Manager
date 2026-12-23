import { getDefaultDateRange, toInputDateString } from '../lib/formatters';
import type { DateRangeFilter } from '../types/schema';

interface DateRangeBarProps {
  value: DateRangeFilter;
  onChange: (next: DateRangeFilter) => void;
}

const PRESETS: Array<{ id: DateRangeFilter['preset']; label: string }> = [
  { id: 'today', label: 'Hôm nay' },
  { id: '7d', label: '7 ngày qua' },
  { id: '30d', label: '30 ngày qua' },
  { id: 'custom', label: 'Tùy chỉnh' },
];

export function DateRangeBar({ value, onChange }: DateRangeBarProps) {
  const handlePresetClick = (preset: DateRangeFilter['preset']) => {
    if (preset === 'custom') {
      onChange({ ...value, preset: 'custom' });
      return;
    }
    onChange(getDefaultDateRange(preset));
  };

  const handleStartChange = (raw: string) => {
    if (!raw) return;
    const nextStart = new Date(`${raw}T00:00:00`);
    if (Number.isNaN(nextStart.getTime())) return;
    onChange({
      preset: 'custom',
      startDate: nextStart,
      endDate: value.endDate < nextStart ? new Date(`${raw}T23:59:59.999`) : value.endDate,
    });
  };

  const handleEndChange = (raw: string) => {
    if (!raw) return;
    const nextEnd = new Date(`${raw}T23:59:59.999`);
    if (Number.isNaN(nextEnd.getTime())) return;
    onChange({
      preset: 'custom',
      startDate: value.startDate > nextEnd ? new Date(`${raw}T00:00:00`) : value.startDate,
      endDate: nextEnd,
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-1 border border-slate-200 bg-slate-100 p-1">
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => handlePresetClick(preset.id)}
            className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              value.preset === preset.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {value.preset === 'custom' && (
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <input
            type="date"
            aria-label="Từ ngày"
            value={toInputDateString(value.startDate)}
            onChange={(e) => handleStartChange(e.target.value)}
            className="border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
          />
          <span aria-hidden="true">–</span>
          <input
            type="date"
            aria-label="Đến ngày"
            value={toInputDateString(value.endDate)}
            onChange={(e) => handleEndChange(e.target.value)}
            className="border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </div>
      )}
    </div>
  );
}
