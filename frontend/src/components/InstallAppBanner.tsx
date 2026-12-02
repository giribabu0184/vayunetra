import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import type { InstallOutcome } from '../hooks/usePwaInstall';
import { VayuNetraLogo } from './VayuNetraLogo';

const INSTALL_DISMISSED_KEY = 'vayunetra_install_dismissed';

interface InstallAppBannerProps {
  canInstall: boolean;
  isStandalone: boolean;
  isIosSafari: boolean;
  onInstall: () => Promise<InstallOutcome>;
}

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(INSTALL_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function InstallAppBanner({
  canInstall,
  isStandalone,
  isIosSafari,
  onInstall,
}: InstallAppBannerProps) {
  const [dismissed, setDismissed] = useState<boolean>(readDismissed);
  const [installing, setInstalling] = useState(false);

  if (isStandalone || dismissed || (!canInstall && !isIosSafari)) {
    return null;
  }

  const handleInstallClick = async () => {
    setInstalling(true);
    try {
      await onInstall();
    } finally {
      setInstalling(false);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(INSTALL_DISMISSED_KEY, 'true');
    } catch {
      // Ignore storage failures
    }
  };

  return (
    <div className="rounded-2xl bg-slate-900/95 border border-cyan-500/30 p-3.5 sm:p-4 text-slate-100 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <VayuNetraLogo className="w-10 h-10 shrink-0 rounded-xl shadow" />
        <div className="min-w-0">
          <div className="text-sm font-semibold text-white flex items-center gap-1.5">
            <Smartphone className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="truncate">Install VayuNetra App</span>
          </div>
          {canInstall ? (
            <p className="text-xs text-slate-300 mt-0.5">
              Add VayuNetra to your home screen for full-screen standalone access.
            </p>
          ) : (
            <p className="text-xs text-slate-300 mt-0.5 flex items-center gap-1 flex-wrap">
              <span>On iOS Safari, tap</span>
              <Share className="w-3.5 h-3.5 text-cyan-400 inline" />
              <span>Share -&gt; &ldquo;Add to Home Screen&rdquo;.</span>
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
        {canInstall && (
          <button
            onClick={() => void handleInstallClick()}
            disabled={installing}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-xs font-bold hover:brightness-110 transition disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            {installing ? 'Prompting...' : 'Install VayuNetra App'}
          </button>
        )}
        <button
          onClick={handleDismiss}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          aria-label="Dismiss install banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
