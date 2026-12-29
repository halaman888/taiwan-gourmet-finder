export const PLACE_ID_RE = /^[A-Za-z0-9_-]{1,256}$/;
export const PHOTO_NAME_RE = /^places\/[A-Za-z0-9_-]{1,256}\/photos\/[A-Za-z0-9_-]{1,512}$/;

export const ALLOWED_PRICE_LEVELS = new Set([
  'PRICE_LEVEL_INEXPENSIVE',
  'PRICE_LEVEL_MODERATE',
  'PRICE_LEVEL_EXPENSIVE',
  'PRICE_LEVEL_VERY_EXPENSIVE',
]);

export const PRICE_LEVEL_TO_TIER = {
  PRICE_LEVEL_FREE: 1,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

export function jsonResponse(payload, status = 200, cacheSeconds = 0) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
  };
  if (cacheSeconds > 0 && status === 200) {
    headers['Cache-Control'] = `public, max-age=${cacheSeconds}`;
  } else {
    headers['Cache-Control'] = 'no-store';
  }
  return new Response(JSON.stringify(payload), { status, headers });
}

export function inferTierFromPriceRange(priceRange) {
  if (!priceRange) return undefined;
  const currency =
    priceRange.startPrice?.currencyCode || priceRange.endPrice?.currencyCode || 'TWD';
  if (currency !== 'TWD') return undefined;
  const start = Number(priceRange.startPrice?.units || 0);
  const end = Number(priceRange.endPrice?.units || 0);
  const mid = start && end ? (start + end) / 2 : start || end;
  if (!mid || Number.isNaN(mid)) return undefined;
  if (mid <= 300) return 1;
  if (mid <= 800) return 2;
  if (mid <= 2000) return 3;
  return 4;
}

export function formatPriceRange(priceRange) {
  if (!priceRange) return undefined;
  const start = priceRange.startPrice?.units;
  const end = priceRange.endPrice?.units;
  const currency =
    priceRange.startPrice?.currencyCode || priceRange.endPrice?.currencyCode || 'TWD';
  const prefix = currency === 'TWD' ? 'NT$' : `${currency} `;
  if (start && end) return `${prefix}${start}–${end}`;
  if (start) return `${prefix}${start}+`;
  if (end) return `${prefix}${end} 以下`;
  return undefined;
}

export function mapPlacePayload(p, includeDetails = false) {
  if (!p || !p.id) return null;
  const reviews = Array.isArray(p.reviews)
    ? p.reviews.slice(0, 5).map((r) => ({
        authorName: r.authorAttribution?.displayName || 'Google 用戶',
        authorUri: r.authorAttribution?.uri || undefined,
        rating: typeof r.rating === 'number' ? r.rating : 0,
        relativePublishTimeDescription: r.relativePublishTimeDescription || '',
        text: r.text?.text || r.originalText?.text || '',
        publishTime: r.publishTime || undefined,
      }))
    : undefined;

  return {
    placeId: p.id,
    displayName: p.displayName?.text || '未命名餐廳',
    formattedAddress: p.formattedAddress || '',
    location:
      p.location &&
      typeof p.location.latitude === 'number' &&
      typeof p.location.longitude === 'number'
        ? { lat: p.location.latitude, lng: p.location.longitude }
        : undefined,
    rating: typeof p.rating === 'number' ? p.rating : undefined,
    userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : undefined,
    priceLevel: p.priceLevel || undefined,
    priceTier:
      (p.priceLevel ? PRICE_LEVEL_TO_TIER[p.priceLevel] : undefined) ||
      inferTierFromPriceRange(p.priceRange),
    priceRangeText: formatPriceRange(p.priceRange),
    googleMapsUri: p.googleMapsUri || undefined,
    websiteUri: p.websiteUri || undefined,
    nationalPhoneNumber: p.nationalPhoneNumber || undefined,
    primaryTypeDisplayName: p.primaryTypeDisplayName?.text || undefined,
    businessStatus: p.businessStatus || undefined,
    openNow:
      typeof p.currentOpeningHours?.openNow === 'boolean'
        ? p.currentOpeningHours.openNow
        : undefined,
    weekdayDescriptions: Array.isArray(p.regularOpeningHours?.weekdayDescriptions)
      ? p.regularOpeningHours.weekdayDescriptions
      : undefined,
    editorialSummary: p.editorialSummary?.text || undefined,
    reviews,
    photos: Array.isArray(p.photos)
      ? p.photos
          .filter((ph) => typeof ph?.name === 'string' && PHOTO_NAME_RE.test(ph.name))
          .slice(0, 4)
          .map((ph) => ({
            name: ph.name,
            widthPx: typeof ph.widthPx === 'number' ? ph.widthPx : undefined,
            heightPx: typeof ph.heightPx === 'number' ? ph.heightPx : undefined,
            authorName: ph.authorAttributions?.[0]?.displayName || undefined,
            authorUri: ph.authorAttributions?.[0]?.uri || undefined,
          }))
      : undefined,
    loadedDetails: includeDetails,
  };
}

export async function callPlacesApi({ apiKey, url, fieldMask, body }) {
  if (!apiKey) {
    return {
      status: 500,
      error:
        'Cloudflare Workers 尚未設定執行期密鑰 GOOGLE_MAPS_API_KEY，暫時無法連線至 Google Places 即時評分服務。',
    };
  }
  try {
    const resp = await fetch(url, {
      method: body ? 'POST' : 'GET',
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': fieldMask,
        'X-Goog-Maps-Solution-ID': 'gmp_git_agentskills_v1',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const rawMsg = data?.error?.message || '';
      if (resp.status === 429 || /quota exceeded|rate limit/i.test(rawMsg)) {
        return {
          status: 429,
          error:
            '因為這是免費小工具，今天的 Google 即時星等查詢次數剛好用完了～每天下午 4 點就會自動恢復，現在也可以先點進 Google 地圖直接看最新星星和評論喔！',
        };
      }
      const msg = rawMsg || `Google Places API 錯誤 (${resp.status})`;
      return { status: resp.status, error: msg };
    }
    return { status: 200, data };
  } catch {
    return { status: 502, error: '無法連線至 Google Places API，請稍後再試。' };
  }
}
