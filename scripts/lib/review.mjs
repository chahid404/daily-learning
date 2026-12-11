export const REVIEW_FILE = ".daily/review.json";
const MAX_DUE = 2;
const FIRST_GAP_DAYS = 3;
const SECOND_GAP_DAYS = 10;

const addDays = (isoDate, days) => new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

const bareQuestion = ({ reviewId, fromDay, track, ...question }) => question;

export function updateReview(review, { day, date, track, questions, results }) {
  const updated = new Map(review.map((item) => [item.id, item]));
  questions.forEach((question, index) => {
    const missed = results[index]?.missed === true;
    const old = question.reviewId && updated.get(question.reviewId);
    if (old) {
      if (missed) updated.set(old.id, { ...old, stage: 1, dueDate: addDays(date, FIRST_GAP_DAYS) });
      else if (old.stage === 1) updated.set(old.id, { ...old, stage: 2, dueDate: addDays(date, SECOND_GAP_DAYS) });
      else updated.delete(old.id);
    } else if (missed && !question.reviewId) {
      const id = `d${day}q${index + 1}`;
      updated.set(id, {
        id,
        fromDay: question.fromDay ?? day,
        track: question.track ?? track,
        question: bareQuestion(question),
        dueDate: addDays(date, FIRST_GAP_DAYS),
        stage: 1,
      });
    }
  });
  return [...updated.values()];
}

export function pickDue(review, today, openIds, max = MAX_DUE) {
  return review
    .filter((item) => item.dueDate <= today && !openIds.has(item.id))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, max);
}
