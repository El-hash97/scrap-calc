import { CheckCircle, Clock, AlertTriangle, XCircle, Loader } from 'lucide-react';
import { STATUS } from '@/lib/constants';
import type { SelisihResult } from '@/lib/utils/comparison';

interface StatusBadgeProps { status: string; }

export function StatusBadge({ status }: StatusBadgeProps) {
  const cls =
    status === STATUS.COMPLETE ? 'badge-complete' :
    status === STATUS.OVERDUE  ? 'badge-overdue' :
    'badge-pending';

  const Icon =
    status === STATUS.COMPLETE ? CheckCircle :
    status === STATUS.OVERDUE  ? Clock : Loader;

  return (
    <span className={`badge ${cls}`}>
      <Icon size={11} aria-hidden="true" />
      {status}
    </span>
  );
}

interface SelisihBadgeProps { result: SelisihResult; }

export function SelisihBadge({ result }: SelisihBadgeProps) {
  const cls =
    result.label === 'ok'   ? 'badge-ok' :
    result.label === 'warn' ? 'badge-warn' :
    'badge-danger';

  const Icon =
    result.label === 'ok'   ? CheckCircle :
    result.label === 'warn' ? AlertTriangle : XCircle;

  return (
    <span className={`badge ${cls}`}>
      <Icon size={11} aria-hidden="true" />
      {result.labelText}
    </span>
  );
}
