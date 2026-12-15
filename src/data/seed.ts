import { addDays, parse, startOfWeek, ymd, toMin } from '../lib/time';
import type { Loc } from '../lib/geo';

export type Role = 'manager' | 'full' | 'part' | 'admin'; // admin = 시스템 관리자 (직원 아님)
export type Status = 'pending' | 'active' | 'retired' | 'system'; // system = 시스템 관리자 (근무·급여에서 빠짐)
export interface Staff { id: string; name: string; phone: string; role: Role; wage: number; color: string; status: Status; joinedAt: string; appliedAt?: string; healthCert?: string; contract?: string; probationEnd?: string; retiredAt?: string; tempPw?: string; consentLoc: boolean }
export interface ShiftType { id: string; name: string; start: string; end: string; brk: number }
export interface Shift { id: string; staffId: string; date: string; start: number; end: number; brk: number; position: string }
export interface Punch { t: number; loc: Loc }
export interface Edit { by: string; at: string; reason: string; before: { in?: number; out?: number } }
export interface Att { staffId: string; date: string; in?: Punch; out?: Punch; edits: Edit[]; reminded?: string[] }
export interface Req { id: string; staffId: string; type: '휴무' | '개인일정'; date: string; memo: string; status: '대기' | '승인' | '반려'; createdAt: string }
export interface Fix { id: string; staffId: string; date: string; in?: number; out?: number; memo: string; status: '대기' | '승인' | '반려'; createdAt: string } // 직원이 보낸 출퇴근 기록 수정 요청
export interface Discount { id: string; grp: string; target: string; places: string; benefit: string; cond: string } // 할인·결제 규정
export interface CheckItem { id: string; text: string; photo: boolean }
export interface CheckTpl { id: string; name: string; when: string; items: CheckItem[] }
export interface CheckDone { by: string; at: string; photo?: boolean }
export interface Note { id: string; by: string; at: string; text: string; readBy: string[] }
export interface Notice { id: string; by: string; date: string; title: string; body: string; important: boolean; readBy: string[] }
export interface Recipe { id: string; name: string; category: string; yield: string; ingredients: Array<[string, string]>; steps: string[]; tip?: string; tone: string }
export interface Guide { id: string; title: string; steps: string[] }
export interface Vendor { id: string; name: string; phone: string; items: string; orderDays: string }
export interface Stage { id: string; group: string; name: string }
export interface Idea { id: string; by: string; at: string; kind: '메뉴' | '운영'; title: string; body: string; likes: string[]; adopted: boolean }
export interface News { id: string; source: string; date: string; title: string; summary: string }
export interface Settings {
  storeName: string; address: string; lat: number; lng: number; radius: number; locCheck: boolean;
  remindIn: number[]; remindOut: number[]; escalate: boolean; // 근무 시작·끝 기준 분 (음수 = 전)
  showHours: boolean; showPay: boolean; aiIdeas: boolean; laborTarget: number;
  minStaff: number[]; // 월~일
  closedDays: number[]; // 매장 쉬는 요일 (0=월 … 6=일)
  reqDeadline: number; // 다음 달 휴무 요청 마감일 (매월 N일, 0 = 없음)
  demoLoc: 'real' | 'store' | 'outside';
  joinCode: string;
}

export const COLORS = ['#1f3d2e', '#d0843a', '#3f6fd1', '#8e59b8', '#c24b4b', '#2b8c95', '#a7792b', '#5b6b3a'];

export const SHIFT_TYPES: ShiftType[] = [
  { id: 'open', name: '오픈', start: '08:00', end: '15:00', brk: 30 },
  { id: 'close', name: '마감', start: '14:00', end: '21:00', brk: 30 },
];

export const STAFF: Staff[] = [
  { id: 's1', name: '김지연', phone: '010-2041-0000', role: 'manager', wage: 3100000, color: COLORS[0], status: 'active', joinedAt: '2026-10-20', healthCert: '2027-03-02', contract: '2027-10-19', consentLoc: true },
  { id: 's2', name: '박서연', phone: '010-7730-0000', role: 'full', wage: 2450000, color: COLORS[1], status: 'active', joinedAt: '2026-11-01', healthCert: '2026-12-29', contract: '2027-10-31', probationEnd: '2027-01-31', consentLoc: true },
  { id: 's3', name: '이도윤', phone: '010-1188-0000', role: 'part', wage: 10320, color: COLORS[2], status: 'active', joinedAt: '2026-11-05', healthCert: '2027-06-18', contract: '2026-12-20', consentLoc: true },
  { id: 's4', name: '최하늘', phone: '010-5529-0000', role: 'part', wage: 10320, color: COLORS[3], status: 'active', joinedAt: '2026-11-05', healthCert: '2027-05-11', contract: '2027-02-28', consentLoc: true },
  { id: 's5', name: '정우진', phone: '010-3306-0000', role: 'part', wage: 10500, color: COLORS[4], status: 'active', joinedAt: '2026-11-12', healthCert: '2027-08-09', contract: '2027-04-30', consentLoc: true },
  { id: 's6', name: '한소율', phone: '010-9012-0000', role: 'part', wage: 10320, color: COLORS[5], status: 'active', joinedAt: '2026-11-20', contract: '2027-03-31', consentLoc: true },
  { id: 's7', name: '오민재', phone: '010-4417-0000', role: 'part', wage: 10320, color: COLORS[6], status: 'pending', joinedAt: '', appliedAt: '2026-12-14 21:12', consentLoc: true },
  { id: 's8', name: '서가은', phone: '010-6680-0000', role: 'part', wage: 10320, color: COLORS[7], status: 'pending', joinedAt: '', appliedAt: '2026-12-15 08:47', consentLoc: true },
];

// 월~일 근무 패턴: [시작, 끝, 휴게, 자리] (null = 휴무)
const P: Record<string, Array<[string, string, number, string] | null>> = {
  s1: [['08:00', '17:00', 60, '주방'], ['08:00', '17:00', 60, '주방'], null, ['08:00', '17:00', 60, '주방'], ['08:00', '17:00', 60, '주방'], ['09:00', '18:00', 60, '주방'], ['09:00', '18:00', 60, '주방']],
  s2: [['10:00', '19:00', 60, '바리스타'], ['10:00', '19:00', 60, '바리스타'], ['10:00', '19:00', 60, '바리스타'], null, ['10:00', '19:00', 60, '바리스타'], ['10:00', '19:00', 60, '바리스타'], null],
  s3: [null, ['11:00', '20:00', 60, '바리스타'], ['11:00', '20:00', 60, '홀'], ['11:00', '20:00', 60, '홀'], null, ['10:00', '19:00', 60, '홀'], ['11:00', '20:00', 60, '홀']],
  s4: [['08:00', '15:00', 30, '홀'], ['08:00', '15:00', 30, '홀'], ['08:00', '15:00', 30, '홀'], ['08:00', '15:00', 30, '홀'], null, ['08:00', '15:00', 30, '바리스타'], null],
  s5: [null, null, ['14:00', '21:00', 30, '주방'], null, ['14:00', '21:00', 30, '주방'], ['08:00', '16:00', 30, '주방'], ['08:00', '16:00', 30, '주방']],
  s6: [['14:00', '21:00', 30, '홀'], ['14:00', '21:00', 30, '홀'], null, ['14:00', '21:00', 30, '바리스타'], ['14:00', '21:00', 30, '홀'], ['12:00', '21:00', 60, '홀'], ['12:00', '21:00', 60, '홀']],
};

const TODAY = '2026-12-15';
export function seedShifts(): Shift[] {
  const out: Shift[] = [];
  const start = addDays(startOfWeek(parse(TODAY)), -21);
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i), date = ymd(d), idx = (d.getDay() + 6) % 7;
    for (const [sid, pat] of Object.entries(P)) {
      const p = pat[idx]; if (!p) continue;
      out.push({ id: `${sid}-${date}`, staffId: sid, date, start: toMin(p[0]), end: toMin(p[1]), brk: p[2], position: p[3] });
    }
  }
  return out;
}

let r = 20261215;
const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
export function seedAttendance(shifts: Shift[]): Att[] {
  const out: Att[] = [];
  for (const s of shifts) {
    if (s.date > TODAY) continue;
    if (s.date === TODAY) continue;
    const x = rnd();
    const inT = x < 0.08 ? s.start + 6 + Math.round(rnd() * 14) : s.start - 3 - Math.round(rnd() * 10);
    const outT = s.end + Math.round(rnd() * 12);
    const a: Att = { staffId: s.staffId, date: s.date, in: { t: inT, loc: { kind: 'store', dist: 10 + Math.round(rnd() * 30) } }, out: { t: outT, loc: { kind: 'store', dist: 12 + Math.round(rnd() * 30) } }, edits: [] };
    if (x > 0.96) a.out = undefined;
    out.push(a);
  }
  // 특별한 기록
  const f = (sid: string, date: string) => out.find((a) => a.staffId === sid && a.date === date);
  const a1 = f('s2', '2026-12-12'); if (a1 && a1.out) a1.out.loc = { kind: 'outside', dist: 420 };
  const a2 = f('s6', '2026-12-14'); if (a2) { a2.out = undefined; }
  const a3 = f('s5', '2026-12-13'); if (a3 && a3.in) { a3.in = { t: toMin('08:14'), loc: { kind: 'unknown' } }; }
  // 오늘 (10:20 기준)
  out.push({ staffId: 's1', date: TODAY, in: { t: toMin('07:54'), loc: { kind: 'store', dist: 14 } }, edits: [] });
  out.push({ staffId: 's4', date: TODAY, in: { t: toMin('08:02'), loc: { kind: 'store', dist: 22 } }, edits: [] });
  out.push({ staffId: 's2', date: TODAY, edits: [], reminded: ['09:55 출근 알림 (5분 전)', '10:00 출근 알림 (정각)', '10:05 출근 알림 (5분 후)', '10:05 점장에게 미출근 알림'] });
  return out;
}

export const REQUESTS: Req[] = [
  { id: 'r1', staffId: 's3', type: '휴무', date: '2026-12-24', memo: '가족 모임이 있어요', status: '대기', createdAt: '2026-12-14' },
  { id: 'r2', staffId: 's6', type: '개인일정', date: '2026-12-18', memo: '오후 4시까지만 가능해요 (병원)', status: '대기', createdAt: '2026-12-15' },
  { id: 'r3', staffId: 's4', type: '휴무', date: '2026-12-31', memo: '', status: '승인', createdAt: '2026-12-10' },
];

export const CHECK_TPL: CheckTpl[] = [
  { id: 'open', name: '오픈', when: '문 열기 전', items: [
    { id: 'o1', text: '커피 머신 예열하고 첫 샷 버리기', photo: false },
    { id: 'o2', text: '냉장고 온도 확인 (0~5℃)', photo: true },
    { id: 'o3', text: '오늘 쓸 빵·소스 해동 상태 확인', photo: false },
    { id: 'o4', text: '테이블·의자 닦기, 메뉴판 정리', photo: false },
    { id: 'o5', text: '포스 켜고 시재 확인', photo: false },
    { id: 'o6', text: '간판·음악 켜기', photo: false },
  ] },
  { id: 'close', name: '마감', when: '문 닫은 뒤', items: [
    { id: 'c1', text: '커피 머신 청소 (그룹헤드·스팀봉)', photo: true },
    { id: 'c2', text: '남은 재료 라벨 붙여 보관', photo: false },
    { id: 'c3', text: '바닥 청소와 쓰레기 배출', photo: false },
    { id: 'c4', text: '가스 밸브 잠금', photo: true },
    { id: 'c5', text: '내일 해동할 재료 냉장실로 옮기기', photo: false },
    { id: 'c6', text: '전등·간판 끄고 문 잠금', photo: false },
  ] },
];

export const NOTES: Note[] = [
  { id: 'n1', by: 's6', at: '2026-12-14 21:08', text: '5번 테이블 의자 다리가 흔들려서 창고에 빼 뒀어요. 제빙기 물받이도 내일 한 번 비워 주세요.', readBy: ['s1'] },
  { id: 'n2', by: 's1', at: '2026-12-15 09:40', text: '오늘 2시 청년부 8명 단체 예약 있어요. 창가 쪽 테이블 붙여 주세요.', readBy: ['s4'] },
];
export const NOTICES: Notice[] = [
  { id: 'a1', by: 's1', date: '2026-12-15', title: '연말 근무표 확정', body: '12월 24일·31일은 마감을 1시간 늦춥니다 (오후 10시). 해당 근무자는 근무표를 확인해 주세요.', important: true, readBy: ['s1', 's4'] },
  { id: 'a2', by: 's1', date: '2026-12-11', title: '딸기 라테 출시', body: '이번 주부터 딸기 라테를 팝니다. 레시피 카드를 꼭 읽어 주세요.', important: false, readBy: ['s1', 's2', 's3', 's4', 's5'] },
];

export const RECIPES: Recipe[] = [
  { id: 'rc1', name: '딸기 라테', category: '음료', yield: '1잔 (Hot·Ice)', tone: '#e88a9a', ingredients: [['딸기청', '60g'], ['우유', '180ml'], ['얼음 (Ice)', '한 컵'], ['생딸기 토핑', '2조각']], steps: ['컵에 딸기청을 넣는다', '얼음을 채우고 우유를 천천히 붓는다', '생딸기를 올리고 빨대를 꽂아 낸다'], tip: '우유를 빨리 부으면 층이 섞여요. 숟가락 뒤로 흘려 부어 주세요.' },
  { id: 'rc2', name: '리코타 샐러드', category: '브런치', yield: '1인분', tone: '#9cbf6b', ingredients: [['샐러드 채소', '70g'], ['리코타 치즈', '60g (스쿱 2번)'], ['방울토마토', '5개'], ['견과류', '1스푼'], ['발사믹 드레싱', '20ml']], steps: ['채소를 볼에 넓게 깐다', '리코타를 가운데 두 덩이로 올린다', '토마토를 반 갈라 둘레에 놓는다', '견과류를 뿌리고 드레싱을 지그재그로 뿌린다'] },
  { id: 'rc3', name: '베이컨 크림 파스타', category: '브런치', yield: '1인분', tone: '#e3c08a', ingredients: [['파스타 면 (삶은 것)', '180g'], ['베이컨', '40g'], ['생크림', '150ml'], ['파마산', '10g'], ['후추', '약간']], steps: ['베이컨을 바삭하게 볶는다', '생크림을 넣고 약불로 1분 끓인다', '면을 넣고 소스가 걸쭉해질 때까지 섞는다', '접시에 담고 파마산·후추를 뿌린다'], tip: '소스가 너무 되직하면 면수를 한 국자 넣어요.' },
  { id: 'rc4', name: '아메리카노', category: '음료', yield: '1잔', tone: '#8a6a52', ingredients: [['에스프레소', '2샷 (36g)'], ['물 (Hot 300ml / Ice 200ml)', ''], ['얼음 (Ice)', '한 컵']], steps: ['샷을 추출한다 (25~30초)', '물(또는 얼음물) 위에 샷을 붓는다'] },
];
export const GUIDES: Guide[] = [
  { id: 'g1', title: '커피 머신 물이 안 나올 때', steps: ['전원을 끄고 10초 뒤 다시 켠다', '정수 필터 밸브가 열려 있는지 확인한다', '그래도 안 되면 점장에게 연락하고 A/S 번호로 전화한다'] },
  { id: 'g2', title: '포스가 멈췄을 때', steps: ['포스 전원 버튼을 길게 눌러 다시 켠다', '카드 단말기는 따로 결제할 수 있다', '토스 고객센터에 연락한다'] },
  { id: 'g3', title: '손님이 다쳤을 때', steps: ['손님 상태를 먼저 살피고 구급상자를 꺼낸다', '심하면 119에 연락한다', '점장에게 바로 알리고 인수인계 메모에 남긴다'] },
];
export const VENDORS: Vendor[] = [
  { id: 'v1', name: '푸른유업', phone: '031-000-1100', items: '우유·생크림·치즈', orderDays: '월·목' },
  { id: 'v2', name: '한빛식자재', phone: '031-000-2200', items: '채소·베이컨·면', orderDays: '화·금' },
  { id: 'v3', name: '로스터리 온', phone: '010-0000-3300', items: '원두', orderDays: '수' },
];
export const STAGES: Stage[] = [
  { id: 't1', group: '음료', name: '에스프레소 추출' }, { id: 't2', group: '음료', name: '라테 아트 기본' }, { id: 't3', group: '음료', name: '음료 메뉴 전체 단독 제조' },
  { id: 't4', group: '주방', name: '샐러드·토스트 단독 조리' }, { id: 't5', group: '주방', name: '파스타 단독 조리' },
  { id: 't6', group: '운영', name: '포스 결제·환불' }, { id: 't7', group: '운영', name: '오픈 단독' }, { id: 't8', group: '운영', name: '마감 단독' },
];
export const TRAINING: Record<string, Record<string, { at: string; by: string }>> = {
  s1: Object.fromEntries(STAGES.map((s) => [s.id, { at: '2026-10-20', by: 's1' }])),
  s2: Object.fromEntries(['t1', 't2', 't3', 't6', 't7', 't8'].map((id) => [id, { at: '2026-11-10', by: 's1' }])),
  s3: Object.fromEntries(['t1', 't2', 't6', 't8'].map((id) => [id, { at: '2026-11-20', by: 's1' }])),
  s4: Object.fromEntries(['t1', 't6', 't7'].map((id) => [id, { at: '2026-11-22', by: 's1' }])),
  s5: Object.fromEntries(['t4', 't5', 't6'].map((id) => [id, { at: '2026-11-28', by: 's1' }])),
  s6: Object.fromEntries(['t6'].map((id) => [id, { at: '2026-12-02', by: 's1' }])),
};
export const IDEAS: Idea[] = [
  { id: 'd1', by: 's3', at: '2026-12-12', kind: '메뉴', title: '유자 크림 라테', body: '겨울 한정으로 유자청 + 크림 폼 올린 라테 어떨까요? 딸기 라테처럼 색이 예뻐서 사진이 잘 나올 것 같아요.', likes: ['s2', 's4', 's6'], adopted: false },
  { id: 'd2', by: 's6', at: '2026-12-09', kind: '운영', title: '단체 예약 테이블 표시판', body: '예약석에 작은 아크릴 표시판을 두면 손님이 앉았다가 옮기는 일이 줄 것 같아요.', likes: ['s1'], adopted: true },
];
export const NEWS: News[] = [
  { id: 'w1', source: '견본 기사', date: '2026-12-15', title: '구운 사과 시나몬 토스트, 오븐 하나로 끝내는 법', summary: '사과를 얇게 썰어 버터·시나몬과 함께 굽고 브리오슈에 올리는 겨울 브런치 레시피. 준비 10분, 굽기 12분.' },
  { id: 'w2', source: '견본 기사', date: '2026-12-14', title: '과일청 라테 맛을 일정하게 내는 비율', summary: '청과 우유 비율을 1:3으로 고정하고 컵 높이로 계량하면 누가 만들어도 맛이 같아진다는 카페 사례.' },
  { id: 'w3', source: '견본 기사', date: '2026-12-12', title: '남은 크루아상으로 만드는 브레드 푸딩', summary: '하루 지난 크루아상을 달걀물에 적셔 구우면 폐기를 줄이면서 디저트 메뉴 하나가 생긴다는 내용.' },
];
export const SEASONAL: Record<number, Array<{ name: string; idea: string }>> = {
  12: [{ name: '딸기', idea: '딸기 라테, 딸기 리코타 토스트' }, { name: '귤', idea: '귤 에이드, 귤 마멀레이드 스콘' }, { name: '유자', idea: '유자 크림 라테, 유자 드레싱 샐러드' }, { name: '시금치', idea: '시금치 에그 베네딕트' }, { name: '무·배추', idea: '수프·키쉬의 겨울 채소' }],
  1: [{ name: '딸기', idea: '딸기 크림 크로플' }, { name: '한라봉', idea: '한라봉 에이드' }, { name: '브로콜리', idea: '브로콜리 크림 수프' }, { name: '대파', idea: '대파 크림치즈 베이글' }],
};
export const AI_IDEA = { date: '2026-12-15', title: '구운 귤 리코타 토스트', body: '귤을 반으로 잘라 설탕을 살짝 뿌려 구운 뒤, 리코타 샐러드에 쓰는 리코타를 바른 토스트에 올립니다. 지금 있는 재료(리코타·식빵)를 그대로 써서 원가 부담이 적고, 겨울 제철 과일이라 사진이 따뜻하게 나옵니다.', uses: ['리코타 치즈', '식빵', '귤'] };

// 체험판용 가짜 할인 규정 (실제 규정은 서버에만 있음)
export const DISCOUNTS: Discount[] = [
  { id: 'd1', grp: '직원', target: '매장 직원', places: '', benefit: '음료 1잔 무료 / 일\n브런치 정상가의 20% 할인', cond: '본인 한정' },
  { id: 'd2', grp: '제휴업체 할인', target: '제휴 사업장 이용 고객', places: '예시빌딩 · 예시식당, 예시미용실', benefit: '당일 영수증 지참 시 1,000원 할인', cond: '영수증 확인\n영수증에 확인되는 인원까지 적용' },
];
