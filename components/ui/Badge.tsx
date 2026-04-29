import { STATUS } from '@/lib/constants';
import type { SelisihResult } from '@/lib/utils/comparison';

interface StatusBadgeProps { status: string; }

export function StatusBadge({ status }: StatusBadgeProps) {
  const cls =
    status === STATUS.COMPLETE ? 'badge-complete' :
    status === STATUS.OVERDUE  ? 'badge-overdue' :
    'badge-pending';

  const icon =
    status === STATUS.COMPLETE ? '✓' :
    status === STATUS.OVERDUE  ? '⏰' : '⏳';

  return <span className={`badge ${cls}`}>{icon} {status}</span>;
}

interface SelisihBadgeProps { result: SelisihResult; }

export function SelisihBadge({ result }: SelisihBadgeProps) {
  const cls =
    result.label === 'ok'   ? 'badge-ok' :
    result.label === 'warn' ? 'badge-warn' :
    'badge-danger';

  const icon = result.label === 'ok' ? '✅' : result.label === 'warn' ? '⚠️' : '🔴';

  return (
    <span className={`badge ${cls}`}>
      {icon} {result.labelText}
    </span>
  );
}
