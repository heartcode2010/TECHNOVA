import React, { useEffect, useState } from 'react';
import { UserCheck, Award, Plus, ExternalLink } from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import { useAcademyStore } from '../../store/academyStore';
import { useAppStore } from '../../store/appStore';
import avatarDefault from '../../assets/images/profile_avatar_default_1796769602545.jpg';

interface ProjectEvidence {
  id: string;
  title: string;
  link: string;
  summary: string;
}

export const PortfolioPage: React.FC = () => {
  const { progress, loadFromLocalStorage } = useAcademyStore();
  const { account, updateAccount, triggerHaptic } = useAppStore();

  const [name, setName] = useState(
    () => localStorage.getItem('technova_profile_name') || account.fullName || 'Nigerian Builder'
  );
  const [role, setRole] = useState(
    () => localStorage.getItem('technova_profile_role') || account.role || 'Security & Web Developer'
  );
  const [avatarFailed, setAvatarFailed] = useState(false);

  const [projects, setProjects] = useState<ProjectEvidence[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('technova_portfolio_projects') || '[]');
    } catch {
      return [];
    }
  });
  const [title, setTitle] = useState('');
  const [link, setLink] = useState('');
  const [summary, setSummary] = useState('');

  useEffect(() => {
    loadFromLocalStorage();
  }, [loadFromLocalStorage]);

  const handleSaveProfile = () => {
    try {
      localStorage.setItem('technova_profile_name', name);
      localStorage.setItem('technova_profile_role', role);
    } catch {
      // ignore
    }
    updateAccount({ fullName: name, role });
  };

  const handleAddProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    triggerHaptic();
    const next = [{ id: String(Date.now()), title: title.trim(), link: link.trim(), summary: summary.trim() }, ...projects];
    setProjects(next);
    try {
      localStorage.setItem('technova_portfolio_projects', JSON.stringify(next));
    } catch {
      // ignore
    }
    setTitle('');
    setLink('');
    setSummary('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 space-y-6">
        <section className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
            <UserCheck size={15} />
            Proof-of-Work Portfolio
          </div>
          <h1 className="font-heading text-2xl font-bold">Skill &amp; Evidence Profile</h1>
        </section>

        {/* Identity Card */}
        <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border border-[#E2E8F0] dark:border-[#1E252E] bg-[#ECFDF5] dark:bg-[#10B981]/15 flex items-center justify-center">
              {!avatarFailed ? (
                <img
                  src={avatarDefault}
                  alt={name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-heading text-lg font-bold text-[#059669] dark:text-[#10B981]">
                  {(name || 'N').charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div>
              <div className="font-heading text-base font-bold">{name}</div>
              <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                {role} · {account.state}
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Display Name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={handleSaveProfile}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Headline / Focus</span>
              <input
                value={role}
                onChange={(e) => setRole(e.target.value)}
                onBlur={handleSaveProfile}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
              />
            </label>
          </div>
        </section>

        {/* Academy Evidence */}
        <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
          <div className="flex items-center gap-2 font-heading text-sm font-bold text-[#059669] dark:text-[#10B981]">
            <Award size={16} /> Protected Cyber Academy Evidence
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Level', val: progress.level },
              { label: 'Total XP', val: progress.totalXP },
              { label: 'Modules Done', val: progress.modulesCompleted },
              { label: 'Certificates', val: progress.certificatesEarned.length },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3.5"
              >
                <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">{m.label}</div>
                <div className="mt-0.5 font-mono text-xl font-bold tabular-nums">{m.val}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Add Project Evidence */}
        <form
          onSubmit={handleAddProject}
          className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
        >
          <div className="font-heading text-sm font-bold">Add Project Evidence</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Project title"
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
            />
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="Repository or live URL (optional)"
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
            />
          </div>
          <textarea
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            rows={2}
            placeholder="Problem solved, architecture, and outcome evidence..."
            className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3.5 text-sm outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
          />
          <button
            type="submit"
            disabled={!title.trim()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-sm font-semibold text-white dark:text-[#06150E] disabled:opacity-50 cursor-pointer"
          >
            <Plus size={15} /> Add Evidence
          </button>
        </form>

        {/* Project List */}
        {projects.length > 0 && (
          <section className="grid gap-3 md:grid-cols-2">
            {projects.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 space-y-1.5"
              >
                <div className="font-heading text-sm font-bold">{p.title}</div>
                {p.summary && <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">{p.summary}</p>}
                {p.link && (
                  <a
                    href={p.link.startsWith('http') ? p.link : `https://${p.link}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-xs text-[#059669] dark:text-[#10B981] hover:underline"
                  >
                    <span>{p.link}</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>
            ))}
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default PortfolioPage;
