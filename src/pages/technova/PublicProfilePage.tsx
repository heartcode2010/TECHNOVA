import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  MapPin,
  Globe,
  Printer,
  Copy,
  Check,
  Award,
  Trophy,
  BookOpen,
  ArrowLeft,
} from 'lucide-react';
import api from '../../services/api';
import BrandLogo from '../../components/BrandLogo';

interface PublicProfileData {
  handle: string;
  fullName: string;
  headline: string;
  bio: string;
  location: string;
  skills: string[];
  projects: Array<{ title: string; summary: string; url?: string }>;
  websiteUrl: string;
  memberSince: string;
  certificates: Array<{ verification_code: string; offering_title: string; score: number; issued_at: string }>;
  arenaScores: Array<{ challenge_title: string; track: string; score: number; max_score: number; duration_sec: number }>;
  quizAttempts: number;
  quizAvgPct: number | null;
}

export const PublicProfilePage: React.FC = () => {
  const { handle } = useParams<{ handle: string }>();
  const [profile, setProfile] = useState<PublicProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/eco/profiles/public/${encodeURIComponent(handle || '')}`)
      .then((r) => setProfile(r.data.profile || null))
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [handle]);

  const shareUrl = `${window.location.origin}/u/${handle || ''}`;

  return (
    <div className="min-h-screen bg-[#F6F8F7] dark:bg-[#080B0E] text-[#0F172A] dark:text-[#F8FAFC] px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between gap-3 print:hidden">
          <Link to="/" className="inline-flex items-center gap-2 text-xs font-semibold text-[#64748B] hover:text-[#059669]">
            <ArrowLeft size={14} /> <BrandLogo variant="wordmark" size="sm" />
          </Link>

          {profile && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(shareUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3.5 text-xs font-semibold cursor-pointer"
              >
                {copied ? <Check size={14} className="text-[#059669]" /> : <Copy size={14} />}
                <span>{copied ? 'Link Copied' : 'Share Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
              >
                <Printer size={14} />
                <span>Print CV PDF</span>
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-12 text-center text-sm text-[#64748B]">
            Loading verified profile...
          </div>
        ) : !profile ? (
          <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-12 text-center space-y-3">
            <h1 className="font-heading text-xl font-bold">Profile not found</h1>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              This profile URL may not exist yet or is set to private.
            </p>
            <Link to="/account" className="inline-flex min-h-[42px] items-center rounded-xl bg-[#059669] px-5 text-xs font-semibold text-white">
              Create your own profile
            </Link>
          </div>
        ) : (
          <article className="rounded-3xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] shadow-sm overflow-hidden">
            {/* Header Card */}
            <div className="bg-gradient-to-br from-[#0A1D17] via-[#0F2A22] to-[#0B1218] p-7 sm:p-9 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-2.5 max-w-xl">
                <div className="flex items-center gap-3">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#10B981]/20 border border-[#10B981]/40 font-heading text-2xl font-bold text-[#6EE7B7]">
                    {profile.fullName.charAt(0).toUpperCase()}
                  </span>
                  <div>
                    <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">{profile.fullName}</h1>
                    <p className="text-xs sm:text-sm text-[#6EE7B7] font-medium">{profile.headline}</p>
                  </div>
                </div>
                {profile.bio && <p className="text-xs sm:text-sm text-white/80 leading-relaxed pt-1">{profile.bio}</p>}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/75 pt-1">
                  {profile.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={13} /> {profile.location}
                    </span>
                  )}
                  <span className="font-mono">/u/{profile.handle}</span>
                  {profile.websiteUrl && (
                    <a
                      href={profile.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#6EE7B7] hover:underline"
                    >
                      <Globe size={13} /> Website
                    </a>
                  )}
                </div>
              </div>

              <div className="shrink-0 flex flex-col items-center gap-1.5 rounded-2xl bg-white p-3 shadow-md w-fit">
                <QRCodeSVG value={shareUrl} size={92} level="M" />
                <span className="font-mono text-[10px] font-semibold text-[#0F172A]">Scan to verify</span>
              </div>
            </div>

            <div className="p-6 sm:p-9 space-y-7">
              {/* Skills */}
              {profile.skills.length > 0 && (
                <section className="space-y-2.5">
                  <h2 className="font-heading text-sm font-bold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#94A3B8]">
                    Skills &amp; Focus Areas
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {profile.skills.map((s) => (
                      <span
                        key={s}
                        className="rounded-lg bg-[#ECFDF5] dark:bg-[#10B981]/12 px-3 py-1.5 text-xs font-semibold text-[#059669] dark:text-[#34D399]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </section>
              )}

              {/* Verified Stats */}
              <section className="grid grid-cols-3 gap-3 border-y border-[#E2E8F0] dark:border-[#1E252E] py-4 text-center">
                <div>
                  <div className="font-mono text-2xl font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                    {profile.certificates.length}
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Certificates</div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                    {profile.arenaScores.length}
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Arena Ranks</div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                    {profile.quizAvgPct !== null ? `${profile.quizAvgPct}%` : profile.quizAttempts}
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    {profile.quizAvgPct !== null ? 'CBT Avg Score' : 'CBT Attempts'}
                  </div>
                </div>
              </section>

              <div className="grid gap-6 md:grid-cols-2">
                {/* Verified Certificates */}
                <section className="space-y-3">
                  <div className="flex items-center gap-2 font-heading text-sm font-bold">
                    <Award size={16} className="text-[#059669] dark:text-[#10B981]" />
                    <span>Verified Certificates</span>
                  </div>
                  {profile.certificates.length === 0 ? (
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">No certificates published yet.</p>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                      {profile.certificates.map((c) => (
                        <Link
                          key={c.verification_code}
                          to={`/verify/${c.verification_code}`}
                          className="block py-2.5 text-xs hover:text-[#059669]"
                        >
                          <div className="font-semibold">{c.offering_title}</div>
                          <div className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                            Score {c.score}% · Code {c.verification_code}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </section>

                {/* Arena Scores */}
                <section className="space-y-3">
                  <div className="flex items-center gap-2 font-heading text-sm font-bold">
                    <Trophy size={16} className="text-[#059669] dark:text-[#10B981]" />
                    <span>Verified Arena Challenges</span>
                  </div>
                  {profile.arenaScores.length === 0 ? (
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">No Arena runs recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                      {profile.arenaScores.map((a, idx) => (
                        <div key={idx} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-semibold truncate">{a.challenge_title}</div>
                            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{a.track}</div>
                          </div>
                          <span className="font-mono font-bold text-[#059669] dark:text-[#10B981] shrink-0">
                            {a.score}/{a.max_score}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              <footer className="pt-4 border-t border-[#E2E8F0] dark:border-[#1E252E] flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen size={12} /> Verified on TECHNOVA
                </span>
                <span className="font-mono">Member since {new Date(profile.memberSince).getFullYear()}</span>
              </footer>
            </div>
          </article>
        )}
      </div>
    </div>
  );
};

export default PublicProfilePage;
