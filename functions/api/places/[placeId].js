import {
  PLACE_ID_RE,
  callPlacesApi,
  jsonResponse,
  mapPlacePayload,
} from '../../_lib/places.js';

export async function onRequestGet({ params, env }) {
  const placeId = String(params?.placeId || '').replace(/^places\//, '').trim();
  if (!PLACE_ID_RE.test(placeId)) {
    return jsonResponse({ error: '無效的 Google Place ID。' }, 400);
  }

  const u = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`);
  u.searchParams.set('languageCode', 'zh-TW');
  u.searchParams.set('regionCode', 'TW');

  const result = await callPlacesApi({
    apiKey: env.GOOGLE_MAPS_API_KEY,
    url: u.toString(),
    fieldMask: [
      'id',
      'displayName',
      'formattedAddress',
      'location',
      'businessStatus',
      'rating',
      'userRatingCount',
      'priceLevel',
      'priceRange',
      'googleMapsUri',
      'websiteUri',
      'nationalPhoneNumber',
      'primaryTypeDisplayName',
      'currentOpeningHours.openNow',
      'regularOpeningHours.weekdayDescriptions',
      'editorialSummary',
      'reviews',
      'photos',
    ].join(','),
  });

  if (result.error) return jsonResponse({ error: result.error }, result.status);
  return jsonResponse({ place: mapPlacePayload(result.data, true), cached: false }, 200, 300);
}
