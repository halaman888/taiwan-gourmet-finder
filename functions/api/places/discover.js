import {
  ALLOWED_PRICE_LEVELS,
  callPlacesApi,
  jsonResponse,
  mapPlacePayload,
} from '../../_lib/places.js';

export async function onRequestPost({ request, env }) {
  let reqBody = {};
  try {
    reqBody = await request.json();
  } catch {
    return jsonResponse({ error: '無效的 JSON 請求格式。' }, 400);
  }

  const city = typeof reqBody?.city === 'string' ? reqBody.city.trim() : '';
  const district = typeof reqBody?.district === 'string' ? reqBody.district.trim() : '';
  const keyword = typeof reqBody?.keyword === 'string' ? reqBody.keyword.trim() : '';
  const priceLevels = Array.isArray(reqBody?.priceLevels)
    ? reqBody.priceLevels.filter((p) => typeof p === 'string' && ALLOWED_PRICE_LEVELS.has(p))
    : [];

  if (!city || city.length > 30 || district.length > 30 || keyword.length > 80) {
    return jsonResponse({ error: '請先選擇有效的台灣縣市（可搭配行政區與關鍵字）。' }, 400);
  }

  const locationPhrase = district ? `${city}${district}` : city;
  const textQuery = keyword
    ? `${locationPhrase} ${keyword} 美食 餐廳`
    : `${locationPhrase} 必吃 美食 餐廳`;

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
      'places.primaryTypeDisplayName',
      'places.currentOpeningHours.openNow',
    ].join(','),
    body: {
      textQuery,
      languageCode: 'zh-TW',
      regionCode: 'TW',
      pageSize: 20,
      ...(priceLevels.length > 0 ? { priceLevels } : {}),
    },
  });

  if (result.error) {
    return jsonResponse({ error: result.error }, result.status);
  }

  const places = (result.data?.places || [])
    .filter((p) => p?.businessStatus !== 'CLOSED_PERMANENTLY')
    .map((p) => mapPlacePayload(p, false))
    .filter(Boolean);

  return jsonResponse({ places, cached: false }, 200);
}
