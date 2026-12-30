import { useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/common/Header.jsx';
import Sidebar from './components/common/Sidebar.jsx';
import CallLogs from './pages/CallLogs.jsx';
import CallRecordings from './pages/CallRecordings.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Settings from './pages/Settings.jsx';

const titles = {
  '/': 'Dashboard',
  '/call-logs': 'Call Logs',
  '/call-recordings': 'Call Recordings',
  '/settings': 'Settings',
};

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  return (
    <div className="layout">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="layout__main">
        <Header
          title={titles[pathname.replace(/(.)\/$/, '$1')] ?? ''}
          menuOpen={menuOpen}
          onMenuClick={() => setMenuOpen((open) => !open)}
        />
        <main className="content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/call-logs" element={<CallLogs />} />
            <Route path="/call-recordings" element={<CallRecordings />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
