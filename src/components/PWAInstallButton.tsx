import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full';
}

export function PWAInstallButton({ variant = 'compact' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isMobile, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  // Show directly when native prompt is ready, or on phones/iOS (with guided instructions fallback)
  if (!isInstallable && !isIOS && !isMobile) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      {variant === 'full' ? (
        <button
          type="button"
          onClick={handleClick}
          className="flex w-full items-center justify-between gap-3 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-4 py-3 text-left hover:bg-emerald-500/25 transition"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0b111c] text-emerald-400">
              <Smartphone className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="font-display text-base font-extrabold uppercase tracking-wide text-emerald-200 leading-tight">
                Install App
              </div>
              <div className="text-xs text-slate-300 truncate">
                {isIOS ? 'Add PeakTorque to your iPhone home screen' : 'Install PeakTorque as a full-screen mobile app'}
              </div>
            </div>
          </div>
          <Download className="h-4 w-4 shrink-0 text-emerald-300" />
        </button>
      ) : (
        <button
          type="button"
          aria-label="Install app"
          onClick={handleClick}
          className="flex h-9 sm:h-10 items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-2.5 text-xs font-display font-extrabold uppercase tracking-wider text-emerald-200 hover:bg-emerald-500/30 active:scale-95 transition whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5 text-emerald-300" />
          <span>Install</span>
        </button>
      )}

      {showGuide && (
        <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="animate-modal-pop w-full max-w-sm max-h-full overflow-y-auto rounded-2xl border border-emerald-400/35 bg-[#0e1626] p-4 sm:p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-extrabold uppercase tracking-wider text-emerald-300">
                {isIOS ? 'Install on iPhone / iPad' : 'Install PeakTorque App'}
              </h3>
              <button
                type="button"
                aria-label="Close install guide"
                onClick={() => setShowGuide(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-3 space-y-2 text-xs text-slate-200">
                <li>1. Tap the <strong>Share</strong> button in Safari&apos;s toolbar.</li>
                <li>2. Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>3. Tap <strong>Add</strong> to launch PeakTorque full-screen.</li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2 text-xs text-slate-200">
                <li>1. Open your browser menu (<strong>⋮</strong> in Chrome or Edge).</li>
                <li>2. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                <li>3. Confirm to play PeakTorque like a native mobile app.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full rounded-xl border border-white/15 bg-white/10 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-white hover:bg-white/15 transition"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
