import { inject } from '@vercel/analytics';

const productionOrigin = 'https://teum-plum.vercel.app';

if (location.origin === productionOrigin) {
  inject({
    mode: 'production',
    beforeSend(event) {
      // The game has one public entry. Keep URL parameters and fragments out of analytics.
      return event.type === 'pageview' ? { type: 'pageview', url: `${productionOrigin}/` } : null;
    },
  });
}
