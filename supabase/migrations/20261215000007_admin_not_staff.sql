-- 관리자는 직원이 아니다: 역할을 'admin'으로 따로 두고, 입사일·급여 같은 직원 정보를 갖지 않는다.
alter type public.staff_role add value if not exists 'admin';
