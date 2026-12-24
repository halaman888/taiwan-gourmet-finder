import type { LiveGooglePlaceData } from '../types';

// Latch failed 429/403/400 keys so identical requests are never automatically retried.
const latchedErrors = new Map<string, string>();
const clientCache = new Map<string, LiveGooglePlaceData>();
const discoverCache = new Map<string, LiveGooglePlaceData[]>();

export function clearLatchedError(key?: string) {
  if (key) latchedErrors.delete(key);
  else latchedErrors.clear();
}

export async function discoverDistrictPlaces(params: {
  city: string;
  district?: string;
  keyword?: string;
  priceLevels?: string[];
  forceRetry?: boolean;
}): Promise<LiveGooglePlaceData[]> {
  const reqKey = `discover:${params.city}|${params.district || ''}|${params.keyword || ''}|${(
    params.priceLevels || []
  ).join(',')}`;

  if (!params.forceRetry) {
    if (discoverCache.has(reqKey)) return discoverCache.get(reqKey)!;
    if (latchedErrors.has(reqKey)) throw new Error(latchedErrors.get(reqKey)!);
  } else {
    latchedErrors.delete(reqKey);
  }

  const resp = await fetch('/api/places/discover', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      city: params.city,
      district: params.district || '',
      keyword: params.keyword || '',
      priceLevels: params.priceLevels || [],
    }),
  });

  const data = await resp.json().catch(() => null);
  if (!resp.ok) {
    const msg = data?.error || `無法取得 Google 餐廳資料（狀態碼 ${resp.status}）`;
    if (resp.status === 429 || resp.status === 403 || resp.status === 400) {
      latchedErrors.set(reqKey, msg);
    }
    throw new Error(msg);
  }

  const places: LiveGooglePlaceData[] = Array.isArray(data?.places) ? data.places : [];
  discoverCache.set(reqKey, places);
  for (const p of places) {
    if (p.placeId && !clientCache.has(p.placeId)) {
      clientCache.set(p.placeId, p);
    }
  }
  return places;
}

export async function enrichRestaurantPlace(params: {
  placeId?: string;
  name: string;
  city: string;
  district: string;
  forceRetry?: boolean;
}): Promise<LiveGooglePlaceData> {
  const reqKey = params.placeId
    ? `details:${params.placeId}`
    : `enrich:${params.name}|${params.city}|${params.district}`;

  if (!params.forceRetry) {
    const cached = clientCache.get(reqKey);
    if (cached && cached.loadedDetails) return cached;
    if (latchedErrors.has(reqKey)) throw new Error(latchedErrors.get(reqKey)!);
  } else {
    latchedErrors.delete(reqKey);
  }

  const resp = await fetch('/api/places/enrich', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      placeId: params.placeId || '',
      name: params.name,
      city: params.city,
      district: params.district,
    }),
  });

  const data = await resp.json().catch(() => null);
  if (!resp.ok) {
    const msg = data?.error || `無法讀取 Google 星等與評論（狀態碼 ${resp.status}）`;
    if (resp.status === 429 || resp.status === 403 || resp.status === 400) {
      latchedErrors.set(reqKey, msg);
    }
    throw new Error(msg);
  }

  const place: LiveGooglePlaceData = data.place;
  clientCache.set(reqKey, place);
  if (place?.placeId) {
    clientCache.set(`details:${place.placeId}`, place);
  }
  return place;
}
