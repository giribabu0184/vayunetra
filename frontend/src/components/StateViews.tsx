import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';

export function LoadingState({ label = 'Loading environmental intelligence...' }: { label?: string }) {
  return (
    <div className="surface-card rounded-2xl p-10 flex flex-col items-center justify-center text-center gap-3">
      <Loader2 className="w-7 h-7 text-[#0F766E] animate-spin" />
      <p className="text-sm font-medium text-[#475569]">{label}</p>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
        <div>
          <h3 className="text-sm font-semibold text-[#B91C1C]">Unable to load data</h3>
          <p className="text-xs text-[#B91C1C]/90 mt-1">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#B91C1C] text-white text-xs font-semibold hover:bg-red-800 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="surface-card rounded-2xl p-8 text-center">
      <p className="text-sm font-semibold text-[#0F172A]">{title}</p>
      <p className="text-xs text-[#64748B] mt-1 max-w-md mx-auto">{description}</p>
    </div>
  );
}
