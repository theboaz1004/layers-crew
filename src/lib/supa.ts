import { createClient } from '@supabase/supabase-js';
import { LIVE } from './time';

export const supa = LIVE ? createClient(import.meta.env.VITE_SUPABASE_URL!, import.meta.env.VITE_SUPABASE_KEY!, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'layers-crew-auth' },
}) : null;

/** 휴대폰 번호를 로그인용 아이디로 바꾼다 (메일은 보내지 않음) */
export const phoneEmail = (phone: string) => `${phone.replace(/\D/g, '')}@crew.layers-app.com`;

const MSG: Record<string, string> = {
  invalid_join_code: '가입 링크가 맞지 않아요. 점장님께 새 링크를 받아 주세요',
  consent_required: '필수 동의가 필요해요',
  'Invalid login credentials': '휴대폰 번호나 비밀번호가 맞지 않아요',
  'User already registered': '이미 가입된 번호예요',
  'User is banned': '이 계정은 사용할 수 없어요. 점장님께 문의해 주세요',
  already_in: '이미 출근했어요', already_out: '이미 퇴근했어요', not_in: '먼저 출근을 눌러 주세요', not_active: '아직 승인되지 않은 계정이에요',
  already_setup: '이미 처음 설정을 마쳤어요', admin_no_punch: '관리자 계정은 출퇴근을 기록하지 않아요', att_fix_one_pending: '그날은 이미 보낸 요청이 있어요', bad_week: '주 시작일이 맞지 않아요',
  forbidden: '권한이 없어요', not_pending: '이미 처리된 요청이에요', reason_required: '사유를 골라 주세요', out_before_in: '퇴근이 출근보다 빨라요',
  only_admin_can_make_manager: '점장 지정은 관리자만 할 수 있어요', cannot_retire_self: '자기 자신은 퇴사 처리할 수 없어요',
};
export function errText(e: unknown) {
  const m = e && typeof e === 'object' && 'message' in e ? String((e as { message: string }).message) : String(e);
  for (const [k, v] of Object.entries(MSG)) if (m.includes(k)) return v;
  if (/duplicate key/.test(m)) return '이미 있는 항목이에요';
  if (/row-level security|permission denied/.test(m)) return '권한이 없어요';
  if (/Failed to fetch|NetworkError/.test(m)) return '인터넷 연결을 확인해 주세요';
  return '문제가 생겼어요. 잠시 뒤 다시 해 주세요';
}
