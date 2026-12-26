import React, { useEffect } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import { Header } from '../../components/Header';
import { Footer } from '../../components/Footer';
import { useAcademyStore, type AcademySection } from '../../store/academyStore';
import {
  TrainingCenter,
  AICyberTutor,
  PhishingLab,
  LearningLabs,
  ChallengesPlatform,
  CertificationCenter,
  ScamDetector,
  SafetyScorecard,
  ThreatEducationHub,
  KnowledgeCenter,
  IncidentResponse,
  SMEToolkit,
  CareerHub,
  CurriculumGenerator,
  CampaignBuilder,
  ThreatFeed,
  OrgDashboard,
} from '../../components/academy/AcademyModules';

interface ModuleCard {
  id: AcademySection;
  title: string;
  description: string;
  icon: string;
  color: string;
  route: string;
}

const MODULES: ModuleCard[] = [
  { id: 'training', title: 'Training Center', description: 'Security awareness learning paths with interactive lessons & quizzes', icon: '📚', color: '#00f5ff', route: 'training' },
  { id: 'tutor', title: 'AI Cyber Tutor', description: 'Live AI cybersecurity tutor with beginner to advanced modes', icon: '🤖', color: '#a855f7', route: 'tutor' },
  { id: 'phishing-lab', title: 'Phishing Lab', description: 'Interactive Nigerian & developer phishing detection forensics', icon: '🐟', color: '#f59e0b', route: 'phishing-lab' },
  { id: 'labs', title: 'Learning Labs', description: 'Live sandboxed labs for HTTP headers, WebCrypto SHA-256, XSS & URLs', icon: '🧪', color: '#10b981', route: 'labs' },
  { id: 'challenges', title: 'Cyber Challenges', description: 'Scored defensive scenarios, badges, and progression system', icon: '🏆', color: '#f97316', route: 'challenges' },
  { id: 'certifications', title: 'Certifications', description: 'Graded certification exam issuing verifiable /verify codes', icon: '📜', color: '#eab308', route: 'certifications' },
  { id: 'scam-detector', title: 'Scam Detector', description: 'Live inspection of suspicious SMS alerts, URLs, and messages', icon: '🛡️', color: '#ef4444', route: 'scam-detector' },
  { id: 'safety-scorecard', title: 'Safety Scorecard', description: 'Interactive 100-point personal & business security audit', icon: '📊', color: '#06b6d4', route: 'safety-scorecard' },
  { id: 'threat-hub', title: 'Threat Education Hub', description: 'Nigerian cyber threat dossiers, warning signs, and defenses', icon: '🌍', color: '#22c55e', route: 'threat-hub' },
  { id: 'knowledge', title: 'Knowledge Center', description: 'Searchable cybersecurity and fraud prevention encyclopedia', icon: '📖', color: '#8b5cf6', route: 'knowledge' },
  { id: 'incident-response', title: 'Incident Response', description: 'Guided containment checklists & downloadable evidence timelines', icon: '🚨', color: '#dc2626', route: 'incident-response' },
  { id: 'sme-toolkit', title: 'SME Toolkit', description: 'Generate custom SME security & payment SOPs for download', icon: '🏢', color: '#3b82f6', route: 'sme-toolkit' },
  { id: 'career-hub', title: 'Career Pathways', description: 'SOC, AppSec & GRC skill roadmaps linked to live labs & jobs', icon: '🚀', color: '#ec4899', route: 'career-hub' },
  { id: 'curriculum', title: 'Curriculum Generator', description: 'Live cybersecurity syllabus generator for schools & clubs', icon: '🎒', color: '#14b8a6', route: 'curriculum' },
  { id: 'campaign-builder', title: 'Campaign Builder', description: 'Generate community alerts in English, Pidgin, Ibibio, Yoruba & Hausa', icon: '📢', color: '#f43f5e', route: 'campaign-builder' },
  { id: 'threat-feed', title: 'Threat Feed', description: 'Live CIRCL CVE feed and emerging regional scam advisories', icon: '📡', color: '#6366f1', route: 'threat-feed' },
  { id: 'org-dashboard', title: 'Organization Dashboard', description: 'Live institutional seat usage, rosters, and CBT completion tracking', icon: '📈', color: '#0ea5e9', route: 'org-dashboard' },
];

const AcademyHub: React.FC = () => {
  const navigate = useNavigate();
  const { progress, loadFromLocalStorage } = useAcademyStore();

  useEffect(() => {
    loadFromLocalStorage();
  }, [loadFromLocalStorage]);

  const xpPercent = ((progress.totalXP % 500) / 500) * 100;

  return (
    <div className="academy-landing">
      <div className="academy-hero">
        <div className="academy-hero-content">
          <h1 className="academy-hero-title">
            <span className="academy-hero-icon">🎓</span>
            CYBER ACADEMY
          </h1>
          <p className="academy-hero-subtitle">
            AI-Powered Cybersecurity Education &amp; Awareness Platform
          </p>
        </div>

        <div className="academy-stats-bar">
          <div className="academy-stat">
            <span className="academy-stat-value">{progress.level}</span>
            <span className="academy-stat-label">Level</span>
          </div>
          <div className="academy-stat">
            <span className="academy-stat-value">{progress.totalXP}</span>
            <span className="academy-stat-label">XP</span>
          </div>
          <div className="academy-stat">
            <span className="academy-stat-value">
              {progress.modulesCompleted}/{progress.totalModules}
            </span>
            <span className="academy-stat-label">Modules</span>
          </div>
          <div className="academy-stat">
            <span className="academy-stat-value">{progress.badgesEarned.length}</span>
            <span className="academy-stat-label">Badges</span>
          </div>
          <div className="academy-stat">
            <span className="academy-stat-value">{progress.certificatesEarned.length}</span>
            <span className="academy-stat-label">Certs</span>
          </div>
          <div className="academy-stat academy-stat-xp-bar">
            <div className="academy-xp-bar">
              <div className="academy-xp-fill" style={{ width: `${xpPercent}%` }} />
            </div>
            <span className="academy-stat-label">Next Level</span>
          </div>
        </div>
      </div>

      <div className="academy-grid">
        {MODULES.map((mod, i) => {
          const isCompleted = progress.completedIds.includes(mod.id);
          return (
            <button
              key={mod.id}
              className="academy-card"
              onClick={() => navigate(`/academy/${mod.route}`)}
              style={{ '--card-accent': mod.color, animationDelay: `${i * 50}ms` } as React.CSSProperties}
            >
              <div className="academy-card-icon">{mod.icon}</div>
              <div className="academy-card-body">
                <h3 className="academy-card-title flex items-center gap-2">
                  <span>{mod.title}</span>
                  {isCompleted && (
                    <span className="text-[10px] font-mono text-emerald-400">✓ DONE</span>
                  )}
                </h3>
                <p className="academy-card-desc">{mod.description}</p>
              </div>
              <div className="academy-card-arrow">→</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

const AcademyLanding: React.FC = () => {
  return (
    <div className="flex flex-col min-h-screen" style={{ display: 'flex', flexDirection: 'column' }}>
      <Header variant="protected" />
      <main className="academy-main" style={{ flex: '1 1 0%', overflow: 'auto' }}>
        <Routes>
          <Route index element={<AcademyHub />} />
          <Route path="training" element={<TrainingCenter />} />
          <Route path="tutor" element={<AICyberTutor />} />
          <Route path="phishing-lab" element={<PhishingLab />} />
          <Route path="labs" element={<LearningLabs />} />
          <Route path="challenges" element={<ChallengesPlatform />} />
          <Route path="certifications" element={<CertificationCenter />} />
          <Route path="scam-detector" element={<ScamDetector />} />
          <Route path="safety-scorecard" element={<SafetyScorecard />} />
          <Route path="threat-hub" element={<ThreatEducationHub />} />
          <Route path="knowledge" element={<KnowledgeCenter />} />
          <Route path="incident-response" element={<IncidentResponse />} />
          <Route path="sme-toolkit" element={<SMEToolkit />} />
          <Route path="career-hub" element={<CareerHub />} />
          <Route path="curriculum" element={<CurriculumGenerator />} />
          <Route path="campaign-builder" element={<CampaignBuilder />} />
          <Route path="threat-feed" element={<ThreatFeed />} />
          <Route path="org-dashboard" element={<OrgDashboard />} />
        </Routes>
      </main>
      <Footer variant="protected" />
    </div>
  );
};

export default AcademyLanding;
