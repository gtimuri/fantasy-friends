-- Fantasy & Friends: add difficult EPL predictions for gameweeks 17 and 18.
-- Safe to re-run: existing questions with the same text in the same gameweek are skipped.
-- Correct answers remain NULL until the matches are completed and reviewed.

WITH new_questions(gameweek, question_text) AS (
  VALUES
    (17, 'Эвертон – Сандерленд: обе команды забьют, а в матче будет минимум 3 гола?'),
    (17, 'Фулхэм – Брайтон: Брайтон не проиграет, причём обе команды забьют?'),
    (17, 'Ипсвич – Брентфорд: Брентфорд победит, забив минимум 2 гола?'),
    (17, 'Ковентри – Челси: Ковентри не проиграет, а в матче будет не больше 3 голов?'),
    (17, 'Манчестер Юнайтед – Ноттингем Форест: обе команды забьют, а Форест забьёт минимум 2 гола?'),
    (18, 'Халл Сити – Лидс: обе команды забьют, а Лидс не проиграет?'),
    (18, 'Тоттенхэм – Брайтон: Брайтон не проиграет, а в матче будет минимум 3 гола?'),
    (18, 'Кристал Пэлас – Борнмут: Борнмут забьёт минимум 2 гола и не проиграет?'),
    (18, 'Ковентри – Брентфорд: обе команды забьют, а в матче будет минимум 3 гола?'),
    (18, 'Ипсвич – Челси: Челси победит, но Ипсвич тоже забьёт?')
),
source_competition AS (
  SELECT competition_id
  FROM public.prediction_questions
  WHERE league = 'epl' AND competition_id IS NOT NULL
  ORDER BY created_at DESC
  LIMIT 1
)
INSERT INTO public.prediction_questions
  (league, gameweek, question_text, correct_answer, deadline, competition_id)
SELECT
  'epl',
  nq.gameweek,
  nq.question_text,
  NULL,
  gw.deadline_time,
  sc.competition_id
FROM new_questions nq
JOIN public.gameweeks gw
  ON gw.league = 'epl' AND gw.round = nq.gameweek
CROSS JOIN source_competition sc
WHERE NOT EXISTS (
  SELECT 1
  FROM public.prediction_questions existing
  WHERE existing.league = 'epl'
    AND existing.gameweek = nq.gameweek
    AND existing.question_text = nq.question_text
);

-- Verification: expect 5 questions per gameweek after successful insertion.
SELECT gameweek, question_text, correct_answer, deadline
FROM public.prediction_questions
WHERE league = 'epl' AND gameweek IN (17, 18)
ORDER BY gameweek, created_at, question_text;
