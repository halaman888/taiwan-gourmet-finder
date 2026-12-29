import {
  PLACE_ID_RE,
  callPlacesApi,
  jsonResponse,
  mapPlacePayload,
} from '../../_lib/places.js';

const DETAILS_FIELD_MASK = [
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
].join(',');

export async function onRequestPost({ request, env }) {
  let reqBody = {};
  try {
    reqBody = await request.json();
  } catch {
    return jsonResponse({ error: '無效的 JSON 請求格式。' }, 400);
  }

  const name = typeof reqBody?.name === 'string' ? reqBody.name.trim() : '';
  const city = typeof reqBody?.city === 'string' ? reqBody.city.trim() : '';
  const district = typeof reqBody?.district === 'string' ? reqBody.district.trim() : '';
  const placeId =
    typeof reqBody?.placeId === 'string'
      ? reqBody.placeId.replace(/^places\//, '').trim()
      : '';

  if (placeId && PLACE_ID_RE.test(placeId)) {
    const u = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`);
    u.searchParams.set('languageCode', 'zh-TW');
    u.searchParams.set('regionCode', 'TW');

    const result = await callPlacesApi({
      apiKey: env.GOOGLE_MAPS_API_KEY,
      url: u.toString(),
      fieldMask: DETAILS_FIELD_MASK,
    });

    if (result.error) return jsonResponse({ error: result.error }, result.status);
    return jsonResponse({ place: mapPlacePayload(result.data, true), cached: false }, 200);
  }

  if (!name || name.length > 120 || city.length > 30 || district.length > 30) {
    return jsonResponse({ error: '缺少有效的餐廳名稱或 Place ID。' }, 400);
  }

  const query = `${name} ${city}${district} 台灣`.trim();
  const result = await callPlacesApi({
    apiKey: env.GOOGLE_MAPS_API_KEY,
    url: 'https://places.googleapis.com/v1/places:searchText',
    fieldMask: [
      'places.id',
      'places.displayName',
      'places.formattedAddress',
      'places.location',
      'places.businessStatus',
      'places.rating',
      'places.userRatingCount',
      'places.priceLevel',
      'places.priceRange',
      'places.googleMapsUri',
      'places.websiteUri',
      'places.nationalPhoneNumber',
      'places.primaryTypeDisplayName',
      'places.currentOpeningHours.openNow',
      'places.regularOpeningHours.weekdayDescriptions',
      'places.editorialSummary',
      'places.reviews',
      'places.photos',
    ].join(','),
    body: {
      textQuery: query,
      languageCode: 'zh-TW',
      regionCode: 'TW',
      pageSize: 1,
    },
  });

  if (result.error) return jsonResponse({ error: result.error }, result.status);
  const first = result.data?.places?.[0];
  if (!first) {
    return jsonResponse({ error: `在 Google 地圖上找不到「${name}」的即時資訊。` }, 404);
  }

  return jsonResponse({ place: mapPlacePayload(first, true), cached: false }, 200);
}
