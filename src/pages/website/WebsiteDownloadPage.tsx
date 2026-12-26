import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Smartphone, Clock, ShieldCheck, CheckCircle2 } from 'lucide-react';
import WebsiteLayout from './WebsiteLayout';
import PWAInstallButton from '../../components/PWAInstallButton';
import api from '../../services/api';

interface DistributionInfo {
  versionName?: string;
  minimumAndroidSdk?: number;
  minimumIosVersion?: string;
  permissionsDisclosure?: string[];
  privacySummary?: string;
}

export const WebsiteDownloadPage: React.FC = () => {
  const [dist, setDist] = useState<DistributionInfo>({});
  const originUrl = typeof window !== 'undefined' ? `${window.location.origin}/` : 'https://technova.ng/';

  useEffect(() => {
    api
      .get('/public/catalog')
      .then((res) => setDist(res.data?.distribution || {}))
      .catch(() => setDist({}));
  }, []);

  return (
    <WebsiteLayout>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 space-y-10">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#059669] dark:text-[#10B981]">
            Download TECHNOVA Mobile
          </div>
          <h1 className="font-heading text-3xl font-extrabold">Install on Android, iOS &amp; Desktop</h1>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
            Install the standalone TECHNOVA web application immediately via Chrome/Edge or iOS Safari. Google Play Store and Apple App Store listings are shown honestly as pending until official store review completes.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-12">
          <div className="md:col-span-7 space-y-4">
            {/* Live Installable PWA */}
            <div className="rounded-2xl border border-[#059669]/40 dark:border-[#10B981]/40 bg-[#FFFFFF] dark:bg-[#11151B] p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-heading text-base font-bold">
                  <Smartphone size={18} className="text-[#059669] dark:text-[#10B981]" />
                  <span>Direct Mobile App Install (PWA v{dist.versionName || '1.0.0'})</span>
                </div>
                <span className="font-mono text-[11px] font-semibold text-[#059669] dark:text-[#10B981]">LIVE NOW</span>
              </div>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                Runs full-screen on Android and iPhone home screens with offline shell caching, Low-Data mode, and instant updates.
              </p>
              <div className="flex flex-wrap gap-3">
                <PWAInstallButton label="Install Standalone App" />
                <Link
                  to="/"
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold"
                >
                  Open in Browser Now
                </Link>
              </div>
            </div>

            {/* Honest Store Status Cards (NO fake links!) */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-heading text-sm font-bold">Google Play Store</span>
                  <Clock size={15} className="text-[#B45309] dark:text-[#F59E0B]" />
                </div>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Coming soon — Android package <code className="font-mono">ng.technova.one</code> is awaiting signed store submission and Play Console approval.
                </p>
              </div>

              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-heading text-sm font-bold">Apple App Store</span>
                  <Clock size={15} className="text-[#B45309] dark:text-[#F59E0B]" />
                </div>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Coming soon — iOS Safari Add to Home Screen works today while native App Store review is queued.
                </p>
              </div>
            </div>
          </div>

          {/* QR Code & Minimum Device Specs */}
          <div className="md:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 space-y-5">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="rounded-xl bg-white p-3 border border-[#E2E8F0]">
                <QRCodeSVG value={originUrl} size={148} />
              </div>
              <div className="text-xs text-[#475569] dark:text-[#94A3B8]">
                Scan QR code from your Android or iPhone camera to launch and install TECHNOVA.
              </div>
            </div>

            <div className="border-t border-[#E2E8F0] dark:border-[#1E252E] pt-4 space-y-2 text-xs">
              <div className="font-heading font-bold">Minimum Requirements</div>
              <div className="flex items-center gap-2 text-[#475569] dark:text-[#94A3B8]">
                <CheckCircle2 size={14} className="text-[#059669] dark:text-[#10B981]" />
                <span>Android 7.0+ (API {dist.minimumAndroidSdk || 24}) with Chrome / Edge</span>
              </div>
              <div className="flex items-center gap-2 text-[#475569] dark:text-[#94A3B8]">
                <CheckCircle2 size={14} className="text-[#059669] dark:text-[#10B981]" />
                <span>iOS {dist.minimumIosVersion || '15.0'}+ via Safari → Add to Home Screen</span>
              </div>
              <div className="flex items-center gap-2 text-[#475569] dark:text-[#94A3B8]">
                <ShieldCheck size={14} className="text-[#059669] dark:text-[#10B981]" />
                <span>Release: v{dist.versionName || '1.0.0'} · Initial Commercial Launch</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </WebsiteLayout>
  );
};

export default WebsiteDownloadPage;
