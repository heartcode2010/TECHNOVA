import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import HomePage from './pages/technova/HomePage';
import OnboardingPage from './pages/technova/OnboardingPage';
import AccountPage from './pages/technova/AccountPage';
import NotificationsPage from './pages/technova/NotificationsPage';
import SettingsPage from './pages/technova/SettingsPage';
import ScannerPage from './pages/ScannerPage';
import AcademyLanding from './pages/academy/AcademyLanding';
import CyberversePage from './pages/technova/CyberversePage';
import ScamShieldPage from './pages/technova/ScamShieldPage';
import FixItPage from './pages/technova/FixItPage';
import OpportunitiesPage from './pages/technova/OpportunitiesPage';
import LaunchpadPage from './pages/technova/LaunchpadPage';
import PortfolioPage from './pages/technova/PortfolioPage';
import StudioPage from './pages/technova/StudioPage';
import WorkPage from './pages/technova/WorkPage';
import EduversePage from './pages/technova/EduversePage';
import GuardianPage from './pages/technova/GuardianPage';
import PulsePage from './pages/technova/PulsePage';
import CreatorStudioPage from './pages/technova/CreatorStudioPage';
import DevForgePage from './pages/technova/DevForgePage';
import BillingWalletPage from './pages/technova/BillingWalletPage';
import MarketplacePage from './pages/technova/MarketplacePage';
import AffiliatesPage from './pages/technova/AffiliatesPage';
import EducationPage from './pages/technova/EducationPage';
import OrganizationsPage from './pages/technova/OrganizationsPage';
import AdminPage from './pages/technova/AdminPage';
import VerifyCertificatePage from './pages/technova/VerifyCertificatePage';
import ToolGuidesPage from './pages/technova/ToolGuidesPage';
import PublicProfilePage from './pages/technova/PublicProfilePage';
import StatusPage from './pages/technova/StatusPage';
import CommunityQaPage from './pages/technova/CommunityQaPage';
import WebsiteHomePage from './pages/website/WebsiteHomePage';
import WebsiteAboutPage from './pages/website/WebsiteAboutPage';
import WebsiteEcosystemPage from './pages/website/WebsiteEcosystemPage';
import WebsiteFeaturesPage from './pages/website/WebsiteFeaturesPage';
import WebsitePricingPage from './pages/website/WebsitePricingPage';
import WebsiteDownloadPage from './pages/website/WebsiteDownloadPage';
import WebsiteSupportPage from './pages/website/WebsiteSupportPage';
import WebsiteLegalPage from './pages/website/WebsiteLegalPage';
import MobileBottomNav from './components/MobileBottomNav';
import OfflineIndicator from './components/OfflineIndicator';
import { useAuthStore } from './store/authStore';

export function App() {
  useEffect(() => {
    useAuthStore.getState().initAuthListener();
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        {/* Mobile-First TECHNOVA App Routes */}
        <Route path="/" element={<HomePage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/scanner" element={<ScannerPage />} />
        <Route path="/academy/*" element={<AcademyLanding />} />
        <Route path="/cyberverse" element={<CyberversePage />} />
        <Route path="/scamshield" element={<ScamShieldPage />} />
        <Route path="/fixit" element={<FixItPage />} />
        <Route path="/opportunities" element={<OpportunitiesPage />} />
        <Route path="/launchpad" element={<LaunchpadPage />} />
        <Route path="/portfolio" element={<PortfolioPage />} />

        {/* Live Ecosystem Multi-Tool Suites */}
        <Route path="/studio" element={<StudioPage />} />
        <Route path="/techlabs" element={<StudioPage initialTab="techlabs" />} />
        <Route path="/arena" element={<StudioPage initialTab="arena" />} />
        <Route path="/work" element={<WorkPage />} />
        <Route path="/eduverse" element={<EduversePage />} />
        <Route path="/campus" element={<EduversePage initialTab="campus" />} />
        <Route path="/guardian" element={<GuardianPage />} />
        <Route path="/sos" element={<GuardianPage initialTab="sos" />} />
        <Route path="/pulse" element={<PulsePage />} />
        <Route path="/creator-studio" element={<CreatorStudioPage />} />
        <Route path="/nexora" element={<CreatorStudioPage initialTab="nexora" />} />
        <Route path="/dev-forge" element={<DevForgePage />} />
        <Route path="/vault" element={<DevForgePage initialTab="vault" />} />
        <Route path="/web3" element={<DevForgePage initialTab="web3" />} />
        <Route path="/blueprint" element={<Navigate to="/" replace />} />

        {/* Monetization, Wallet, Marketplace, Affiliates, Education, Organizations & Admin */}
        <Route path="/billing" element={<BillingWalletPage />} />
        <Route path="/wallet" element={<BillingWalletPage />} />
        <Route path="/marketplace" element={<MarketplacePage />} />
        <Route path="/affiliates" element={<AffiliatesPage />} />
        <Route path="/education" element={<EducationPage />} />
        <Route path="/organizations" element={<OrganizationsPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/verify" element={<VerifyCertificatePage />} />
        <Route path="/verify/:code" element={<VerifyCertificatePage />} />
        <Route path="/guides" element={<ToolGuidesPage />} />
        <Route path="/u/:handle" element={<PublicProfilePage />} />
        <Route path="/status/:slug" element={<StatusPage />} />
        <Route path="/qa" element={<CommunityQaPage />} />

        {/* Official Public Website (/site/*) */}
        <Route path="/site" element={<WebsiteHomePage />} />
        <Route path="/site/about" element={<WebsiteAboutPage />} />
        <Route path="/site/ecosystem" element={<WebsiteEcosystemPage />} />
        <Route path="/site/features" element={<WebsiteFeaturesPage />} />
        <Route path="/site/pricing" element={<WebsitePricingPage />} />
        <Route path="/site/download" element={<WebsiteDownloadPage />} />
        <Route path="/site/support" element={<WebsiteSupportPage />} />
        <Route path="/site/legal" element={<WebsiteLegalPage />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <OfflineIndicator />
      <MobileBottomNav />
    </BrowserRouter>
  );
}

export default App;
