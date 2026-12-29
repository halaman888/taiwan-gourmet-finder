import { onRequestGet as handleHealth } from './functions/api/health.js';
import { onRequestGet as handleMoodContext } from './functions/api/mood-context.js';
import { onRequestPost as handleDiscover } from './functions/api/places/discover.js';
import { onRequestPost as handleEnrich } from './functions/api/places/enrich.js';
import { onRequestGet as handlePlacePhoto } from './functions/api/places/photo.js';
import { onRequestGet as handlePlaceDetails } from './functions/api/places/[placeId].js';
import { jsonResponse } from './functions/_lib/places.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/api/health' && request.method === 'GET') {
      return handleHealth({ request, env });
    }
    if (pathname === '/api/mood-context' && request.method === 'GET') {
      return handleMoodContext({ request, env });
    }
    if (pathname === '/api/places/discover' && request.method === 'POST') {
      return handleDiscover({ request, env });
    }
    if (pathname === '/api/places/enrich' && request.method === 'POST') {
      return handleEnrich({ request, env });
    }
    if (pathname === '/api/places/photo' && request.method === 'GET') {
      return handlePlacePhoto({ request, env });
    }
    if (pathname.startsWith('/api/places/') && request.method === 'GET') {
      const placeId = decodeURIComponent(pathname.slice('/api/places/'.length));
      if (placeId && !placeId.includes('/')) {
        return handlePlaceDetails({ request, env, params: { placeId } });
      }
    }
    if (pathname.startsWith('/api/')) {
      return jsonResponse({ error: 'Not Found' }, 404);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Static assets binding missing.', { status: 500 });
  },
};
