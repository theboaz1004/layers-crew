-- 1분마다 푸시 서버 함수를 부른다. 호출 비밀번호는 Vault(암호화 저장소)의 push_cron_secret 에 있다 (코드에는 없음).
select cron.schedule('push-every-minute', '* * * * *', $$
  select net.http_post(
    url := 'https://omrnqgjzdrehgcddfqzq.supabase.co/functions/v1/push',
    headers := jsonb_build_object('content-type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 20000)
$$);
