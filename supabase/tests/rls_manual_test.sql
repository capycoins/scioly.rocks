-- Manual 2-user RLS verification script (run in Supabase SQL Editor inside a rolled-back transaction).
-- Replace UUIDs below with two existing test user IDs from auth.users (or create two test accounts first).
-- Status: NOT RUN in sandbox (no live Supabase access).

begin;

do $$
declare
  user_a uuid := '00000000-0000-0000-0000-000000000001';
  user_b uuid := '00000000-0000-0000-0000-000000000002';
  cnt integer;
begin
  -- Simulate authenticated User A
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated')::text, true);

  -- User A can insert and read own attempt
  insert into public.scioly_id_attempts (user_id, client_attempt_id, subject, specimen_id, photo_index, difficulty, correct, outcome, response_ms, hints_used)
  values (user_a, 'rls-test-a-1', 'minerals', 'Quartz', 0, 'medium', true, 'correct', 2500, 0);

  select count(*) into cnt from public.scioly_id_attempts where client_attempt_id = 'rls-test-a-1';
  if cnt <> 1 then raise exception 'FAIL: User A could not read own attempt'; end if;

  -- User A MUST fail to write to scioly_reward_config
  begin
    update public.scioly_reward_config set rewards_enabled = true where activity_key = 'mineral_id_correct';
    raise exception 'FAIL: User A should not be able to update scioly_reward_config';
  exception when insufficient_privilege then
    raise notice 'PASS: User A blocked from updating scioly_reward_config';
  end;

  -- User A MUST fail to write to scioly_reward_events
  begin
    insert into public.scioly_reward_events (user_id, activity_key, amount_cents, request_id, status)
    values (user_a, 'mineral_id_correct', 9999, 'fake-req-123456', 'paid');
    raise exception 'FAIL: User A should not be able to insert into scioly_reward_events';
  exception when insufficient_privilege then
    raise notice 'PASS: User A blocked from inserting into scioly_reward_events';
  end;

  -- Switch to authenticated User B
  perform set_config('request.jwt.claims', json_build_object('sub', user_b, 'role', 'authenticated')::text, true);

  -- User B MUST see 0 rows of User A's attempts
  select count(*) into cnt from public.scioly_id_attempts where client_attempt_id = 'rls-test-a-1';
  if cnt <> 0 then raise exception 'FAIL: User B saw User A attempt!'; end if;
  raise notice 'PASS: User B cannot read User A attempts';

  -- User B MUST fail to insert row pretending to be User A
  begin
    insert into public.scioly_id_attempts (user_id, client_attempt_id, subject, specimen_id, photo_index, difficulty, correct, outcome, response_ms, hints_used)
    values (user_a, 'rls-test-spoof', 'minerals', 'Talc', 0, 'easy', true, 'correct', 2000, 0);
    raise exception 'FAIL: User B inserted a row with user_id = User A!';
  exception when insufficient_privilege or check_violation then
    raise notice 'PASS: User B blocked from spoofing User A user_id';
  end;
end $$;

rollback;
