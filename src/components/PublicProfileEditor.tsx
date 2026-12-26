import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Globe, Copy, Check, ExternalLink, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../services/api';

export const PublicProfileEditor: React.FC<{ defaultName?: string; defaultState?: string }> = ({
  defaultName = '',
  defaultState = 'Lagos',
}) => {
  const [handle, setHandle] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState(defaultState);
  const [skillsText, setSkillsText] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [savedHandle, setSavedHandle] = useState('');
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    api
      .get('/eco/profiles/me')
      .then((r) => {
        const p = r.data?.profile;
        if (p) {
          setHandle(p.handle || '');
          setSavedHandle(p.handle || '');
          setHeadline(p.headline || '');
          setBio(p.bio || '');
          setLocation(p.location || defaultState);
          setSkillsText((p.skills || []).join(', '));
          setWebsiteUrl(p.websiteUrl || '');
          setIsPublic(Boolean(p.isPublic));
        } else if (defaultName) {
          setHandle(
            defaultName
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, '')
              .slice(0, 24)
          );
        }
      })
      .catch(() => {});
  }, [defaultName, defaultState]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await api.put('/eco/profiles/me', {
        handle,
        headline,
        bio,
        location,
        skills: skillsText,
        websiteUrl,
        isPublic,
      });
      setSavedHandle(res.data.profile.handle);
      setHandle(res.data.profile.handle);
      setMsg('Public builder & student profile updated.');
    } catch (e: any) {
      setErr(e?.response?.data?.message || 'Unable to save public profile.');
    }
  };

  const publicUrl = savedHandle ? `${window.location.origin}/u/${savedHandle}` : '';

  return (
    <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] dark:bg-[#10B981]/12 text-[#059669] dark:text-[#10B981]">
            <Globe size={18} />
          </span>
          <div>
            <h2 className="font-heading text-base font-bold">Public Profile &amp; Shareable CV</h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Showcase your certificates, Arena ranks, and skills with a clean link and QR code.
            </p>
          </div>
        </div>

        {savedHandle && isPublic && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(publicUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-[11px] font-semibold cursor-pointer"
            >
              {copied ? <Check size={12} className="text-[#059669]" /> : <Copy size={12} />}
              <span>{copied ? 'Copied' : 'Copy Link'}</span>
            </button>
            <Link
              to={`/u/${savedHandle}`}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#059669] dark:bg-[#10B981] px-3 text-[11px] font-semibold text-white dark:text-[#06150E]"
            >
              <span>View /u/{savedHandle}</span>
              <ExternalLink size={12} />
            </Link>
          </div>
        )}
      </div>

      {err && (
        <div className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-3 text-xs text-[#B91C1C] dark:text-[#FCA5A5] flex items-center gap-2">
          <AlertCircle size={14} /> <span>{err}</span>
        </div>
      )}
      {msg && (
        <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5] dark:bg-[#10B981]/10 p-3 text-xs text-[#059669] dark:text-[#34D399] flex items-center gap-2">
          <CheckCircle2 size={14} /> <span>{msg}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Public Handle</span>
          <div className="flex items-center rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3">
            <span className="font-mono text-xs text-[#94A3B8]">/u/</span>
            <input
              value={handle}
              onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
              placeholder="your-name"
              required
              className="flex-1 min-h-[42px] bg-transparent pl-1 font-mono text-xs outline-none"
            />
          </div>
        </label>

        <label className="space-y-1">
          <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Headline</span>
          <input
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="Frontend Developer · Cyber Defender"
            className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs outline-none"
          />
        </label>

        <label className="space-y-1 sm:col-span-2">
          <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Short Bio</span>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Share what you build, study, or help clients accomplish..."
            className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-xs outline-none"
          />
        </label>

        <label className="space-y-1">
          <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Skills (comma-separated)</span>
          <input
            value={skillsText}
            onChange={(e) => setSkillsText(e.target.value)}
            placeholder="React, Cybersecurity, UI Design, WAEC Tutor"
            className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs outline-none"
          />
        </label>

        <label className="space-y-1">
          <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Website / Portfolio Link (Optional)</span>
          <input
            value={websiteUrl}
            onChange={(e) => setWebsiteUrl(e.target.value)}
            placeholder="https://example.com"
            className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-xs outline-none"
          />
        </label>

        <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="accent-[#059669]" />
            <span>Make profile publicly discoverable at /u/{handle || 'handle'}</span>
          </label>
          <button
            type="submit"
            className="min-h-[42px] rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
          >
            Save Public Profile
          </button>
        </div>
      </form>
    </section>
  );
};

export default PublicProfileEditor;
