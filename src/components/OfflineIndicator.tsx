import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] dark:bg-[#1F1A10] px-3 py-2 text-xs font-medium text-[#92400E] dark:text-[#FCD34D] shadow-lg"
    >
      <WifiOff size={14} />
      <span>Offline mode — cached screens remain available.</span>
    </div>
  );
};

export default OfflineIndicator;
