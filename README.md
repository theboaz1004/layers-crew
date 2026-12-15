# 레이어스 크루

레이어스 매장 직원 관리 앱입니다. 출퇴근(매장 위치 확인), 근무표, 휴무 요청, 오픈·마감 체크리스트, 인수인계, 공지, 레시피·매뉴얼, 메뉴개발, 급여 자료를 다룹니다.

- 화면: React + Vite (`src/`)
- 서버: Supabase (`supabase/migrations/`) — 모든 표에 행 단위 권한이 걸려 있어, 로그인하고 점장 승인을 받은 사람만 자기에게 허락된 것만 봅니다.
- 이 저장소에는 실제 직원·손님 정보가 없습니다. 견본 데이터(`src/data/seed.ts`)는 모두 가짜입니다.
- 올리기: `main`에 올라가면 GitHub Actions가 GitHub Pages로 올립니다. 서버 주소와 공개 키는 저장소 Secrets(`VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY`)에 둡니다.
