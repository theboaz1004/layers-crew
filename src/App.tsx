import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { type ReactNode, useEffect } from 'react';
import { useStore } from './store';
import Welcome from './pages/Welcome';
import { Join, JoinWait } from './pages/Join';
import StaffHome from './pages/staff/Home';
import StaffSchedule from './pages/staff/Schedule';
import Me from './pages/staff/Me';
import Manual from './pages/shared/Manual';
import Ideas from './pages/shared/Ideas';
import Checklist from './pages/shared/Checklist';
import ManagerHome from './pages/manager/Home';
import ManagerSchedule from './pages/manager/Schedule';
import { StaffList, StaffDetail } from './pages/manager/Staff';
import { More, ChecklistAdmin, Notices } from './pages/manager/More';
import { Payroll, Labor } from './pages/manager/Money';
import { Settings, JoinLink, Setup } from './pages/manager/Settings';
import Owner from './pages/Owner';
import { LiveRoot } from './pages/Login';
import { useLive } from './live';
import { Loader2 } from 'lucide-react';
import { LIVE } from './lib/time';

function Need({ role, children }: { role: 'staff' | 'manager'; children: ReactNode }) {
  const who = useStore((s) => s.who); const ready = useLive((s) => s.ready); const me = useLive((s) => s.me);
  // 로그인은 됐지만 아직 정보를 읽는 중이면 기다린다 (화면끼리 서로 넘기다 멈추는 것 방지)
  if (LIVE && (!ready || (me?.status === 'active' && who.role === 'guest'))) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="animate-spin text-faint" size={28} /></div>;
  return who.role === role ? <>{children}</> : <Navigate to="/" replace />;
}
function ScrollTop() { const { pathname } = useLocation(); useEffect(() => { window.scrollTo(0, 0); }, [pathname]); return null; }

export default function App() {
  return (
    <HashRouter>
      <ScrollTop />
      <Routes>
        <Route path="/" element={LIVE ? <LiveRoot /> : <Welcome />} />
        <Route path="/join" element={<Join />} />
        <Route path="/join/wait" element={<JoinWait />} />
        {!LIVE && <Route path="/o" element={<Owner />} />}
        <Route path="/s" element={<Need role="staff"><StaffHome /></Need>} />
        <Route path="/s/schedule" element={<Need role="staff"><StaffSchedule /></Need>} />
        <Route path="/s/manual" element={<Need role="staff"><Manual /></Need>} />
        <Route path="/s/ideas" element={<Need role="staff"><Ideas /></Need>} />
        <Route path="/s/me" element={<Need role="staff"><Me /></Need>} />
        <Route path="/s/check/:id" element={<Need role="staff"><Checklist /></Need>} />
        <Route path="/m" element={<Need role="manager"><ManagerHome /></Need>} />
        <Route path="/m/schedule" element={<Need role="manager"><ManagerSchedule /></Need>} />
        <Route path="/m/staff" element={<Need role="manager"><StaffList /></Need>} />
        <Route path="/m/staff/:id" element={<Need role="manager"><StaffDetail /></Need>} />
        <Route path="/m/more" element={<Need role="manager"><More /></Need>} />
        <Route path="/m/more/checklists" element={<Need role="manager"><ChecklistAdmin /></Need>} />
        <Route path="/m/more/notices" element={<Need role="manager"><Notices /></Need>} />
        <Route path="/m/more/payroll" element={<Need role="manager"><Payroll /></Need>} />
        <Route path="/m/more/labor" element={<Need role="manager"><Labor /></Need>} />
        <Route path="/m/more/settings" element={<Need role="manager"><Settings /></Need>} />
        <Route path="/m/more/join" element={<Need role="manager"><JoinLink /></Need>} />
        <Route path="/m/setup" element={<Need role="manager"><Setup /></Need>} />
        <Route path="/m/manual" element={<Need role="manager"><Manual /></Need>} />
        <Route path="/m/ideas" element={<Need role="manager"><Ideas /></Need>} />
        <Route path="/m/check/:id" element={<Need role="manager"><Checklist /></Need>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
