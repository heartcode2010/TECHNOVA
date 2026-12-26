import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, UserPlus } from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

interface OrgMember {
  id: string;
  user_email: string;
  user_name: string;
  member_role: string;
  added_at: string;
}

interface Organization {
  id: string;
  name: string;
  org_type: string;
  plan_tier: string;
  seat_limit: number;
  billing_status: string;
  members: OrgMember[];
}

const ORG_TYPES = [
  { id: 'secondary_school', label: 'Secondary School' },
  { id: 'university', label: 'University / Polytechnic' },
  { id: 'tech_academy', label: 'Technology Academy' },
  { id: 'business', label: 'SME / Enterprise Business' },
  { id: 'nonprofit', label: 'Non-Profit / NGO' },
];

export const OrganizationsPage: React.FC = () => {
  const { user } = useAuthStore();
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [name, setName] = useState('');
  const [orgType, setOrgType] = useState('secondary_school');
  const [selectedOrgId, setSelectedOrgId] = useState<string>('');
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState('learner');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadOrgs = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get('/orgs');
      const list = (res.data?.organizations || []) as Organization[];
      setOrgs(list);
      if (list.length > 0 && !selectedOrgId) {
        setSelectedOrgId(list[0].id);
      }
    } catch {
      // ignore
    }
  }, [user, selectedOrgId]);

  useEffect(() => {
    void loadOrgs();
  }, [loadOrgs]);

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      const res = await api.post('/orgs', { name, orgType });
      setName('');
      setMsg(`Created workspace "${res.data.organization.name}" with 25 institutional seats.`);
      await loadOrgs();
    } catch (error: unknown) {
      setErr(
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Unable to create organization.'
      );
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrgId) return;
    setMsg('');
    setErr('');
    try {
      await api.post(`/orgs/${selectedOrgId}/members`, {
        name: memberName,
        email: memberEmail,
        memberRole,
      });
      setMemberName('');
      setMemberEmail('');
      setMsg('Member added / updated in organization roster.');
      await loadOrgs();
    } catch (error: unknown) {
      setErr(
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Unable to add member.'
      );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-bold">Institutional &amp; Enterprise Workspaces</h1>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Manage schools, universities, training academies, SMEs, and NGO cohorts with role-based seat access.
            </p>
          </div>
          {!user && (
            <Link
              to="/account"
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E]"
            >
              Sign In to Manage Organizations
            </Link>
          )}
        </div>

        {msg && (
          <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5] dark:bg-[#10B981]/10 p-3.5 text-xs text-[#059669] dark:text-[#10B981]">
            {msg}
          </div>
        )}
        {err && (
          <div className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-3.5 text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
            {err}
          </div>
        )}

        {user && (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Create Organization & Add Members */}
            <div className="lg:col-span-5 space-y-5">
              <form
                onSubmit={handleCreateOrg}
                className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3.5"
              >
                <div className="flex items-center gap-2 font-heading text-sm font-bold">
                  <Building2 size={16} className="text-[#059669] dark:text-[#10B981]" />
                  <span>Create Institution or Team</span>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-medium">Organization Name</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    placeholder="Uyo Model Secondary Academy"
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium">Organization Category</span>
                  <select
                    value={orgType}
                    onChange={(e) => setOrgType(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
                  >
                    {ORG_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[#059669] dark:bg-[#10B981] text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                >
                  Create Workspace (25 Seats)
                </button>
              </form>

              {orgs.length > 0 && (
                <form
                  onSubmit={handleAddMember}
                  className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3.5"
                >
                  <div className="flex items-center gap-2 font-heading text-sm font-bold">
                    <UserPlus size={16} className="text-[#059669] dark:text-[#10B981]" />
                    <span>Assign Student / Employee Seat</span>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium">Workspace</span>
                    <select
                      value={selectedOrgId}
                      onChange={(e) => setSelectedOrgId(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
                    >
                      {orgs.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name} ({o.members.length}/{o.seat_limit} seats)
                        </option>
                      ))}
                    </select>
                  </label>

                  <input
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    required
                    placeholder="Member Full Name"
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
                  />
                  <input
                    type="email"
                    value={memberEmail}
                    onChange={(e) => setMemberEmail(e.target.value)}
                    required
                    placeholder="Member Email"
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
                  />
                  <select
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
                  >
                    <option value="learner">Student / Learner (CBT &amp; Academy)</option>
                    <option value="employee">Employee (Security &amp; Launchpad)</option>
                    <option value="instructor">Instructor / Facilitator</option>
                    <option value="org_admin">Organization Admin</option>
                  </select>

                  <button
                    type="submit"
                    className="w-full min-h-[42px] rounded-xl border border-[#059669] dark:border-[#10B981] text-xs font-semibold text-[#059669] dark:text-[#10B981] cursor-pointer"
                  >
                    Add Member to Roster
                  </button>
                </form>
              )}
            </div>

            {/* Active Organizations & Rosters */}
            <div className="lg:col-span-7 space-y-4">
              {orgs.length === 0 ? (
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 text-xs text-[#64748B]">
                  No institutional workspaces created yet. Create a school, academy, or business workspace on the left to manage CBT learners and security teams.
                </div>
              ) : (
                orgs.map((o) => (
                  <div
                    key={o.id}
                    className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden"
                  >
                    <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#1E252E] flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-heading text-base font-bold">{o.name}</div>
                        <div className="text-xs text-[#64748B]">
                          {o.org_type.replace('_', ' ')} · Package: {o.plan_tier} · {o.billing_status}
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#059669] dark:text-[#10B981]">
                        {o.members.length} / {o.seat_limit} Seats
                      </span>
                    </div>

                    <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                      {o.members.map((m) => (
                        <div key={m.id} className="px-5 py-2.5 flex items-center justify-between text-xs">
                          <div>
                            <span className="font-medium">{m.user_name}</span>{' '}
                            <span className="text-[#64748B]">({m.user_email})</span>
                          </div>
                          <span className="font-mono text-[11px] uppercase text-[#475569] dark:text-[#94A3B8]">
                            {m.member_role}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default OrganizationsPage;
