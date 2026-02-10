import { Clock, CheckCircle, XCircle, Loader2, Ban, FileText } from 'lucide-react';

const statusConfig = {
  draft: {
    label: 'Draft',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: FileText
  },
  submitted: {
    label: 'Submitted',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: Clock
  },
  approved: {
    label: 'Approved',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle
  },
  rejected: {
    label: 'Rejected',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: XCircle
  },
  paid: {
    label: 'Paid',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: CheckCircle
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: Ban
  }
};

export default function StatusBadge({ status }) {
  const config = statusConfig[status] || statusConfig.draft;
  const Icon = config.icon;
  
  return (
    <span
      data-testid={`status-badge-${status}`}
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium border ${config.className}`}
    >
      <Icon size={14} />
      {config.label}
    </span>
  );
}