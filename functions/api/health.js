import { jsonResponse } from '../_lib/places.js';

export async function onRequestGet({ env }) {
  return jsonResponse({
    ok: true,
    platform: 'cloudflare-pages',
    hasPlacesServerKey: Boolean(env.GOOGLE_MAPS_API_KEY),
  });
}
