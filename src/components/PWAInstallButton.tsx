import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ className?: string; label?: string }> = ({
  className = '',
  label = 'Install TECHNOVA App',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] hover:opacity-95 cursor-pointer ${className}`}
      >
        <Download size={15} />
        <span>{label}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold cursor-pointer ${className}`}
        >
          <Smartphone size={15} />
          <span>Install on iPhone / iPad</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
            <div className="w-full max-w-sm rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-base font-bold">Install on iOS Safari</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close guide"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                1. Tap the <strong>Share</strong> icon in Safari.<br />
                2. Scroll down and select <strong>Add to Home Screen</strong>.<br />
                3. Launch <strong>TECHNOVA</strong> cleanly from your home screen.
              </p>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export default PWAInstallButton;
