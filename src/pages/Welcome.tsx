import { useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useStore } from '../store';

export default function Welcome() {
  const nav = useNavigate(); const login = useStore((s) => s.login); const code = useStore((s) => s.settings.joinCode);
  const go = (role: 'staff' | 'manager' | 'owner', staffId: string, to: string) => { login({ role, staffId }); nav(to); };
  const items = [
    { t: '직원으로 보기', d: '이도윤 · 아르바이트. 출근하기, 내 일정, 체크리스트', on: () => go('staff', 's3', '/s') },
    { t: '점장으로 보기', d: '김지연. 근무표, 출퇴근 기록, 가입 승인, 체크리스트', on: () => go('manager', 's1', '/m') },
    { t: '가입 링크 열어 보기', d: '새 직원이 카톡으로 받은 링크를 눌렀을 때', on: () => nav(`/join?c=${code}`) },
    { t: '대표님 요약 보기', d: '앱 없이 받는 한 장짜리 월간 요약', on: () => go('owner', '', '/o') },
  ];
  return (
    <div className="mx-auto min-h-screen max-w-[480px] px-6" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 56px)', paddingBottom: 40 }}>
      <div className="text-[13px] font-bold tracking-[.3em] text-sub">LAYERS CREW</div>
      <h1 className="mt-3 text-[32px] font-bold leading-[1.2] tracking-[-0.035em]">레이어스 직원 앱<br /><span className="text-sub">체험판</span></h1>
      <p className="mt-3 text-[15px] leading-relaxed text-sub">견본 데이터로 움직입니다. 보고 싶은 화면을 골라 주세요.</p>
      <div className="mt-10 space-y-2.5">
        {items.map((i, k) => (
          <button key={i.t} onClick={i.on} className={`flex w-full items-center gap-3 rounded-3xl px-5 py-4 text-left transition active:scale-[.99] ${k === 0 ? 'bg-brand text-brand-ink' : 'bg-surface'}`}>
            <span className="flex-1"><b className="block text-[16px]">{i.t}</b><span className={`mt-0.5 block text-[13px] ${k === 0 ? 'opacity-75' : 'text-sub'}`}>{i.d}</span></span>
            <ChevronRight size={20} className="opacity-60" />
          </button>
        ))}
      </div>
    </div>
  );
}
