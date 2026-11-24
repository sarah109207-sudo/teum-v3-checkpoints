import { evaluateCondition, reality } from './content.mjs';

export const realityById = Object.freeze(Object.fromEntries(reality.cards.map(card => [card.id, card])));
const verdicts = {
  possible: '맞음', review: '확인 필요', unavailable: '지금은 아님',
};

export function checkRealityCard(id, profile) {
  if (!Object.hasOwn(realityById, id)) return null;
  const card = realityById[id];
  const checks = card.checks.map(condition => ({ field: condition.field, result: evaluateCondition(profile, condition) }));
  const sourceReview = card.verification ?? null;
  let fit = 'possible';
  if (checks.some(check => check.result === false)) fit = 'unavailable';
  else if (sourceReview || card.partial || card.discussion || !checks.length || checks.some(check => check.result === null)) fit = 'review';
  return { id, fit, label: verdicts[fit], sourceReview, status: card.status, checks };
}
