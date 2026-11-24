import route from '../content/route.json' with { type: 'json' };
import characters from '../content/characters.json' with { type: 'json' };
import eventDeck from '../content/events.json' with { type: 'json' };
import forecastDeck from '../content/future-events.json' with { type: 'json' };
import reality from '../content/reality-cards.json' with { type: 'json' };
import opening from '../content/opening.json' with { type: 'json' };
import roomItems from '../content/room-items.json' with { type: 'json' };
import freeActions from '../content/actions.json' with { type: 'json' };

export { route, characters, eventDeck, forecastDeck, reality, opening, roomItems, freeActions };
export const storySlots = Object.freeze(['morning', 'evening']);
export const eventsById = Object.freeze(Object.fromEntries(eventDeck.map(event => [event.id, event])));

export function fillLine(template, profile) {
  const name = profile.name?.trim() || route.profile.name;
  const characters = Array.from(template.replaceAll('{name}', () => name));
  return characters.length <= 40 ? characters.join('') : `${characters.slice(0, 39).join('')}…`;
}

export function evaluateCondition(value, { field, op, value: target }) {
  const actual = field.split('.').reduce((current, key) => current?.[key], value);
  if (actual === null || actual === undefined || actual === '모름' || actual === '') return null;
  switch (op) {
    case 'eq': return actual === target;
    case 'gte': return actual >= target;
    case 'lte': return actual <= target;
    case 'lt': return actual < target;
    case 'between': return actual >= target[0] && actual <= target[1];
    case 'includes': return actual.includes(target);
    case 'excludes': return !actual.includes(target);
    default: throw new RangeError(`Unknown condition operator: ${op}`);
  }
}

export const matches = (value, conditions = []) => conditions.every(condition => evaluateCondition(value, condition) === true);
