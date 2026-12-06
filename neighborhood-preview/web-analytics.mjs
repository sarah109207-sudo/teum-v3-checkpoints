import { inject } from '@vercel/analytics';

const productionOrigin = 'https://teum-plum.vercel.app';

if (location.origin === productionOrigin) {
  const referrer = document.referrer && new URL(document.referrer);
  const hasDetailedExternalReferrer = referrer && referrer.origin !== productionOrigin
    && (referrer.href !== `${referrer.origin}/`);

  inject({
    mode: 'production',
    beforeSend(event) {
      // Vercel attaches the external referrer separately from the pageview URL.
      if (event.type !== 'pageview' || hasDetailedExternalReferrer) return null;
      // The game has one public entry. Keep URL parameters and fragments out of analytics.
      return { type: 'pageview', url: `${productionOrigin}/` };
    },
  });
}
