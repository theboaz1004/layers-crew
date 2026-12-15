import { useEffect, useState } from 'react';
import { BellRing, Share, PlusSquare } from 'lucide-react';
import { Btn, Card } from './ui';
import { pushState, enablePush, type PushState } from '../lib/push';
import { useToast } from '../store';
import { errText } from '../lib/supa';

/** 알림이 꺼져 있을 때만 보이는 안내 카드 */
export function PushCard({ who }: { who: 'staff' | 'manager' }) {
  const [st, setSt] = useState<PushState | null>(null); const [busy, setBusy] = useState(false);
  const show = useToast((x) => x.show);
  useEffect(() => { pushState().then(setSt, () => setSt('unsupported')); }, []);
  if (!st || st === 'on' || st === 'unsupported') return null;
  const why = who === 'staff' ? '출근·퇴근 시간을 깜빡하지 않게 알려 드려요.' : '가입 신청, 휴무 요청, 미출근을 바로 알려 드려요.';
  if (st === 'ios-install') return (
    <Card className="mb-4 bg-brand-soft">
      <b className="flex items-center gap-1.5 text-[15px]"><BellRing size={17} />아이폰은 홈 화면에 추가해야 알림이 와요</b>
      <p className="mt-1 text-[13.5px] leading-relaxed text-sub">{why}</p>
      <ol className="mt-2 space-y-1 text-[13.5px] leading-relaxed">
        <li className="flex items-center gap-1.5">1. 사파리 아래쪽 <Share size={15} className="inline" /> 공유 버튼</li>
        <li className="flex items-center gap-1.5">2. <PlusSquare size={15} className="inline" /> "홈 화면에 추가"</li>
        <li>3. 홈 화면의 "레이어스 크루" 아이콘으로 열어서 알림 켜기</li>
      </ol>
    </Card>
  );
  if (st === 'denied') return (
    <Card className="mb-4 bg-warn-soft">
      <b className="text-[15px] text-warn">알림이 막혀 있어요</b>
      <p className="mt-1 text-[13.5px] leading-relaxed text-sub">휴대폰 설정 → 알림에서 이 앱(또는 브라우저)의 알림을 허용해 주세요. {why}</p>
    </Card>
  );
  return (
    <Card className="mb-4 flex items-center gap-3 bg-brand-soft">
      <span className="flex-1"><b className="block text-[15px]">알림을 켜 주세요</b><span className="text-[13px] text-sub">{why}</span></span>
      <Btn kind="primary" size="sm" disabled={busy} onClick={async () => { setBusy(true); try { const r = await enablePush(); setSt(r); show(r === 'on' ? '알림을 켰어요' : r === 'denied' ? '알림이 막혀 있어요' : '알림을 켜지 않았어요'); } catch (e) { show(e instanceof Error && /[가-힣]/.test(errText(e)) ? errText(e) : '알림을 켜지 못했어요. 잠시 뒤 다시 눌러 주세요'); } finally { setBusy(false); } }}>켜기</Btn>
    </Card>
  );
}
