import { useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard.jsx';
import { AuthModal } from './components/AuthModal.jsx';
import { CandidateDashboard } from './components/CandidateDashboard.jsx';
import { EmployerDashboard } from './components/EmployerDashboard.jsx';
import { Footer } from './components/Footer.jsx';
import { JobsView } from './components/JobsView.jsx';
import { Navbar } from './components/Navbar.jsx';
import { ResumeMatcherView } from './components/ResumeMatcherView.jsx';
import { setAuthToken } from './lib/api.js';

export default function App() {
  const [activeTab, setActiveTab] = useState('jobs');
  const [user, setUser] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authDefaultRole, setAuthDefaultRole] = useState('candidate');
  const [refreshSignal, setRefreshSignal] = useState(0);

  const triggerRefresh = () => setRefreshSignal((n) => n + 1);

  const handleOpenAuth = (role = 'candidate') => {
    setAuthDefaultRole(role);
    setAuthModalOpen(true);
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setUser(null);
    setActiveTab('jobs');
  };

  const handleAuthenticated = (authedUser) => {
    setUser(authedUser);
    triggerRefresh();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F2] text-[#111C18]">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        user={user}
        onOpenAuth={() => handleOpenAuth('candidate')}
        onSignOut={handleSignOut}
      />

      <main className="flex-1">
        {activeTab === 'jobs' && (
          <JobsView
            user={user}
            onOpenAuth={() => handleOpenAuth('candidate')}
            onSelectTab={setActiveTab}
            refreshSignal={refreshSignal}
          />
        )}

        {activeTab === 'match' && (
          <ResumeMatcherView
            user={user}
            onOpenAuth={() => handleOpenAuth('candidate')}
            onResumeSaved={triggerRefresh}
          />
        )}

        {activeTab === 'candidate' && (
          <CandidateDashboard
            user={user}
            onUserUpdated={setUser}
            onOpenAuth={() => handleOpenAuth('candidate')}
            onSelectTab={setActiveTab}
            refreshSignal={refreshSignal}
          />
        )}

        {activeTab === 'employer' && (
          <EmployerDashboard
            user={user}
            onOpenAuth={handleOpenAuth}
            onDataChanged={triggerRefresh}
          />
        )}

        {activeTab === 'admin' && (
          <AdminDashboard
            user={user}
            onAuthenticated={handleAuthenticated}
            onDataChanged={triggerRefresh}
          />
        )}
      </main>

      <Footer onSelectTab={setActiveTab} />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
        defaultRole={authDefaultRole}
      />
    </div>
  );
}
