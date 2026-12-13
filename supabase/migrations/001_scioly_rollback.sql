-- Clean rollback for CapyCoins SciOly schema (removes ONLY scioly_* objects)
begin;

drop function if exists public.scioly_get_specimen_aggregates(text);
drop table if exists public.scioly_reward_events;
drop table if exists public.scioly_challenges;
drop table if exists public.scioly_reward_config;
drop table if exists public.scioly_user_settings;
drop table if exists public.scioly_card_states;
drop table if exists public.scioly_flashcard_reviews;
drop table if exists public.scioly_id_attempts;

commit;
