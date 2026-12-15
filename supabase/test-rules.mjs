import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'node:fs';
const db = new PGlite({ extensions: { pgcrypto } });
const results = []; const ok = (name, cond, detail = '') => { results.push(cond); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  —  ' + detail : ''}`); };
await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text, raw_user_meta_data jsonb, banned_until timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
  create schema extensions;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
  alter default privileges in schema public grant usage, select on sequences to anon, authenticated;
`);
await db.exec(fs.readFileSync(process.argv[2], 'utf8'));
ok('스키마 적용', true);

const signup = async (meta) => { try { const r = await db.query(`insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`, [`${meta.phone}@crew.local`, meta]); return { id: r.rows[0].id }; } catch (e) { return { err: e.message }; } };
const as = async (uid, sql, params) => {
  await db.exec(`set role authenticated`); await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid ?? '']);
  try { const r = await db.query(sql, params); return { rows: r.rows }; } catch (e) { return { err: e.message }; }
  finally { await db.exec(`reset role`); await db.query(`select set_config('request.jwt.claim.sub', '', false)`); }
};
const code = (await db.query('select join_code from settings')).rows[0].join_code;

// 가입
const admin = await signup({ name: '사용자님', phone: '010-1000-0001', consent_privacy: true, consent_location: true });
const ap = (await db.query('select status, role, is_admin from profiles where id=$1', [admin.id])).rows[0];
ok('맨 처음 가입자는 관리자로 바로 활성화', ap.status === 'active' && ap.is_admin && ap.role === 'manager', JSON.stringify(ap));
const noCode = await signup({ name: '김아무', phone: '010-2000-0002', consent_privacy: true, consent_location: true });
ok('가입 링크 없이 가입 시도 → 거절', /invalid_join_code/.test(noCode.err ?? ''));
const noConsent = await signup({ name: '김아무', phone: '010-2000-0002', join_code: code, consent_privacy: true, consent_location: false });
ok('필수 동의 없이 가입 → 거절', /consent_required/.test(noConsent.err ?? ''));
const mgr = await signup({ name: '김지연', phone: '010-2041-0000', join_code: code.toLowerCase(), consent_privacy: true, consent_location: true });
const stA = await signup({ name: '이도윤', phone: '010-1188-0000', join_code: code, consent_privacy: true, consent_location: true });
const stB = await signup({ name: '최하늘', phone: '010-5529-0000', join_code: code, consent_privacy: true, consent_location: true });
const stC = await signup({ name: '오민재', phone: '010-4417-0000', join_code: code, consent_privacy: true, consent_location: true });
ok('링크로 가입하면 승인 대기', (await db.query("select count(*)::int n from profiles where status='pending'")).rows[0].n === 4);
const ji = await (async () => { await db.exec('set role anon'); try { return (await db.query('select public.join_info($1) s', [code])).rows[0].s; } finally { await db.exec('reset role'); } })();
ok('로그인 전에는 매장 이름만 확인 가능', ji === '레이어스', ji);

// 승인 대기 상태
ok('승인 전에는 설정·근무표를 못 봄', (await as(stA.id, 'select * from settings')).rows.length === 0 && (await as(stA.id, 'select * from shifts')).rows.length === 0);
ok('승인 전에는 출근 불가', /not_active/.test((await as(stA.id, `select * from punch('in')`)).err ?? ''));

// 승인
ok('관리자가 점장을 승인', !(await as(admin.id, `select approve_staff($1, 'manager', 3100000)`, [mgr.id])).err);
ok('점장은 다른 점장을 만들 수 없음', /only_admin/.test((await as(mgr.id, `select approve_staff($1, 'manager', 1)`, [stC.id])).err ?? ''));
ok('점장이 아르바이트 승인', !(await as(mgr.id, `select approve_staff($1, 'part', 10320)`, [stA.id])).err && !(await as(mgr.id, `select approve_staff($1, 'part', 10500)`, [stB.id])).err);
ok('직원은 승인할 수 없음', /forbidden/.test((await as(stA.id, `select approve_staff($1, 'part', 99999)`, [stC.id])).err ?? ''));

// 개인정보·급여
const meRows = await as(stA.id, 'select id, phone from profiles');
ok('직원은 자기 정보만 봄 (동료 전화번호 안 보임)', meRows.rows.length === 1 && meRows.rows[0].id === stA.id);
const crew = await as(stA.id, 'select name from crew order by name');
ok('동료 이름·색은 crew 로 보임 (승인 대기자는 안 보임)', crew.rows.length === 4 && !crew.rows.some((r) => r.name === '오민재'), crew.rows.map((r) => r.name).join(','));
ok('급여는 기본으로 직원에게 안 보임', (await as(stA.id, 'select * from staff_pay')).rows.length === 0);
await as(mgr.id, 'update settings set show_pay = true');
const pay = await as(stA.id, 'select staff_id, wage from staff_pay');
ok('급여 공개를 켜면 자기 급여만 보임', pay.rows.length === 1 && pay.rows[0].staff_id === stA.id && pay.rows[0].wage === 10320);
await as(mgr.id, 'update settings set show_pay = false');
ok('직원은 설정을 못 바꿈', (await as(stA.id, `update settings set show_pay = true returning id`)).rows?.length === 0);
ok('직원은 매출을 못 봄', (await as(stA.id, 'select * from sales_daily')).rows.length === 0 && !!(await as(stA.id, `insert into sales_daily (date, amount) values ('2026-12-01', 1)`)).err);

// 근무표
const today = (await db.query(`select (local_now())::date::text d, extract(hour from local_now())*60+extract(minute from local_now()) m`)).rows[0];
const hhmm = (m) => `${String(Math.floor(((m % 1440) + 1440) % 1440 / 60)).padStart(2, '0')}:${String((((m % 1440) + 1440) % 1440) % 60).padStart(2, '0')}`;
ok('점장이 근무표 입력', !(await as(mgr.id, `insert into shifts (staff_id, date, start_time, end_time, position) values ($1, $2, '00:01', '23:58', '홀'), ($3, $2, $4, '23:59', '주방')`, [stA.id, today.d, stB.id, hhmm(today.m - 5)])).err);
ok('직원은 근무표를 보지만 고칠 수 없음', (await as(stA.id, 'select * from shifts')).rows.length === 2 && !!(await as(stA.id, `insert into shifts (staff_id, date, start_time, end_time) values ($1, '2026-12-30', '09:00', '10:00')`, [stA.id])).err);

// 출퇴근
await as(mgr.id, `update settings set lat = 37.5000, lng = 127.0000, radius = 100`);
const pin = await as(stA.id, `select * from punch('in', 37.50020, 127.00010, 15)`);
ok('매장 25m 안에서 출근 → "매장"', pin.rows?.[0]?.loc === 'store', JSON.stringify(pin.rows?.[0] ?? pin.err));
ok('두 번 출근 불가', /already_in/.test((await as(stA.id, `select * from punch('in', 37.5, 127.0, 10)`)).err ?? ''));
const pout = await as(stA.id, `select * from punch('out', 37.5100, 127.0000, 20)`);
ok('1.1km 떨어진 곳에서 퇴근 → "매장 밖" 과 거리', pout.rows?.[0]?.loc === 'outside' && pout.rows[0].dist > 1000, JSON.stringify(pout.rows?.[0]));
ok('위치 없이 누르면 "확인 안 됨"', (await as(stB.id, `select * from punch('in')`)).rows?.[0]?.loc === 'unknown');
const cols = (await db.query(`select column_name from information_schema.columns where table_name='attendance'`)).rows.map((r) => r.column_name);
ok('좌표는 저장하지 않음 (거리·구분만)', !cols.some((c) => /lat|lng/.test(c)), cols.join(','));
ok('직원은 남의 출퇴근 기록을 못 봄', (await as(stA.id, 'select * from attendance')).rows.length === 1);
ok('점장은 모두 봄', (await as(mgr.id, 'select * from attendance')).rows.length === 2);
ok('직원은 기록을 직접 고칠 수 없음', (await as(stA.id, `update attendance set in_at = now() - interval '3 hours' returning id`)).rows?.length === 0);
ok('직원은 기록 수정 함수를 못 씀', /forbidden/.test((await as(stA.id, `select edit_attendance($1, $2::date, now(), null, '깜빡함')`, [stA.id, today.d])).err ?? ''));
ok('점장 수정은 사유가 필요', /reason_required/.test((await as(mgr.id, `select edit_attendance($1, $2::date, now(), null, ' ')`, [stA.id, today.d])).err ?? ''));
await as(mgr.id, `select edit_attendance($1, $2::date, now() - interval '2 hours', now() - interval '1 hour', '퇴근 버튼을 깜빡함')`, [stA.id, today.d]);
const ed = await as(stA.id, 'select reason, before_in is not null b from attendance_edits');
ok('수정하면 원래 값과 사유가 남고, 본인도 볼 수 있음', ed.rows.length === 1 && ed.rows[0].b === true, JSON.stringify(ed.rows));

// 알림
const due1 = (await db.query('select * from due_reminders()')).rows;
const due2 = (await db.query('select * from due_reminders()')).rows;
ok('출근 안 누른 직원(최하늘)은 이미 출근을 눌러 알림 없음', !due1.some((r) => r.kind === 'in'), JSON.stringify(due1.map((r) => [r.kind, r.offset_min])));
await as(mgr.id, `insert into shifts (staff_id, date, start_time, end_time) values ($1, $2, $3, '23:59')`, [stC.id, today.d, hhmm(today.m - 5)]);
await as(mgr.id, `select approve_staff($1, 'part', 10320)`, [stC.id]);
const due3 = (await db.query('select * from due_reminders()')).rows; const due4 = (await db.query('select * from due_reminders()')).rows;
ok('근무 시작 5분 지나도 출근 안 누름 → 정각·5분 후 알림 + 점장 알림', due3.some((r) => r.kind === 'in' && r.offset_min === 5) && due3.some((r) => r.kind === 'manager_in'), JSON.stringify(due3.map((r) => `${r.kind}/${r.offset_min}: ${r.message}`)));
ok('같은 알림은 두 번 보내지 않음', due4.length === 0);
ok('출근한 직원에게는 출근 알림 안 감', !due1.concat(due3).some((r) => r.staff_id === stA.id && r.kind === 'in'));
ok('직원·로그인 사용자는 알림 함수를 부를 수 없음', !!(await as(mgr.id, 'select * from due_reminders()')).err);

// 요청
ok('지난 날짜 휴무 요청 불가', !!(await as(stB.id, `insert into requests (type, date) values ('휴무', '2020-01-01')`)).err);
await as(mgr.id, `insert into shifts (staff_id, date, start_time, end_time) values ($1, ($2::date + 9), '09:00', '15:00')`, [stB.id, today.d]);
const rq = await as(stB.id, `insert into requests (type, date, memo) values ('휴무', ($1::date + 9), '가족 행사') returning id`, [today.d]);
ok('직원이 휴무 요청', !!rq.rows?.[0]?.id);
ok('다른 직원은 남의 요청을 못 봄', (await as(stA.id, 'select * from requests')).rows.length === 0);
await as(mgr.id, `select decide_request($1, '승인')`, [rq.rows[0].id]);
ok('휴무 승인 → 그날 근무가 비워짐', (await as(mgr.id, `select * from shifts where staff_id = $1 and date = ($2::date + 9)`, [stB.id, today.d])).rows.length === 0);

// 체크리스트·메모·아이디어
await db.exec(`insert into checklist_templates (id, name) values ('close', '마감'); insert into checklist_items (template_id, text, photo) values ('close', '가스 밸브 잠금', true);`);
const item = (await db.query('select id from checklist_items')).rows[0].id;
ok('직원이 오늘 체크리스트 완료', !(await as(stA.id, `insert into checklist_done (item_id, date) values ($1, (local_now())::date)`, [item])).err);
ok('지난 날짜는 체크 불가', !!(await as(stB.id, `insert into checklist_done (item_id, date) values ($1, '2020-01-01')`, [item])).err);
ok('동료도 완료 여부를 봄', (await as(stB.id, 'select * from checklist_done')).rows.length === 1);
ok('남의 이름으로 메모를 못 씀', !!(await as(stA.id, `insert into notes (author, body) values ($1, '가짜')`, [stB.id])).err);
const idea = await as(stA.id, `insert into ideas (kind, title) values ('메뉴', '유자 크림 라테') returning id`);
ok('직원이 아이디어 올림', !!idea.rows?.[0]?.id);
ok('직원은 스스로 채택 못 함', (await as(stA.id, `update ideas set adopted = true returning id`)).rows?.length === 0);
const l1 = await as(stB.id, 'select toggle_like($1) v', [idea.rows[0].id]); const l2 = await as(stB.id, 'select toggle_like($1) v', [idea.rows[0].id]);
ok('공감 누르기·취소', l1.rows?.[0]?.v === true && l2.rows?.[0]?.v === false);

// 계정 관리
const pw = await as(mgr.id, 'select reset_staff_password($1) p', [stA.id]);
ok('비밀번호 초기화 → 6자리 임시 번호', /^\d{6}$/.test(pw.rows?.[0]?.p ?? ''), pw.rows?.[0]?.p);
const chk = (await db.query(`select encrypted_password = crypt($1, encrypted_password) ok from auth.users where id = $2`, [pw.rows[0].p, stA.id])).rows[0].ok;
ok('임시 번호로 로그인 가능 (비밀번호 해시 일치)', chk === true);
ok('직원은 남의 비밀번호를 초기화 못 함', /forbidden/.test((await as(stB.id, 'select reset_staff_password($1)', [stA.id])).err ?? ''));
const stD = await signup({ name: '서가은', phone: '010-6680-0000', join_code: code, consent_privacy: true, consent_location: true });
await as(mgr.id, 'select reject_staff($1)', [stD.id]);
ok('가입 거절 → 계정 삭제', (await db.query('select count(*)::int n from auth.users where id=$1', [stD.id])).rows[0].n === 0);
await as(mgr.id, `insert into shifts (staff_id, date, start_time, end_time) values ($1, ($2::date + 3), '09:00', '15:00')`, [stB.id, today.d]);
await as(mgr.id, 'select retire_staff($1)', [stB.id]);
const rt = (await db.query('select p.status, u.banned_until from profiles p join auth.users u on u.id = p.id where p.id=$1', [stB.id])).rows[0];
ok('퇴사 → 로그인 막힘, 앞으로의 근무 삭제', rt.status === 'retired' && String(rt.banned_until) !== 'null' && (await db.query(`select count(*)::int n from shifts where staff_id=$1 and date > (local_now())::date`, [stB.id])).rows[0].n === 0);
ok('퇴사해도 근무 기록은 보관', (await db.query('select count(*)::int n from attendance where staff_id=$1', [stB.id])).rows[0].n === 1);
ok('퇴사자는 출근 불가', /not_active/.test((await as(stB.id, `select * from punch('out')`)).err ?? ''));
ok('점장은 자기 자신을 퇴사 처리 못 함', /cannot_retire_self/.test((await as(mgr.id, 'select retire_staff($1)', [mgr.id])).err ?? ''));
const n = await as(mgr.id, `select copy_week(($1::date - 7), $1::date) n`, [today.d]);
ok('지난주 근무표 복사', !n.err, JSON.stringify(n.rows ?? n.err));

console.log(`\n${results.filter(Boolean).length}/${results.length} 통과`);
