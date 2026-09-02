-- Separate gameweeks by competition and keep the API round number explicitly.

ALTER TABLE public.gameweeks
  ADD COLUMN IF NOT EXISTS league text NOT NULL DEFAULT 'epl',
  ADD COLUMN IF NOT EXISTS round integer,
  ADD COLUMN IF NOT EXISTS is_finished boolean NOT NULL DEFAULT false;

UPDATE public.gameweeks
SET round = id
WHERE round IS NULL;

CREATE INDEX IF NOT EXISTS gameweeks_league_round_idx
  ON public.gameweeks (league, round);

CREATE UNIQUE INDEX IF NOT EXISTS gameweeks_league_round_key
  ON public.gameweeks (league, round);
