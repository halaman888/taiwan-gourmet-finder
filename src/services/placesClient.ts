import type { LiveGooglePlaceData } from '../types';

// Latch failed 429/403/400 keys so identical requests are never automatically retried.
const latchedErrors = new Map<string, string>();
const clientCache = new Map<string, LiveGooglePlaceData>();
const discoverCache = new Map<string, LiveGooglePlaceData[]>();

export function formatQuotaFriendlyMessage(): string {
  const now = new Date();
  const nextReset = new Date(now);
  // Daily Google Places quota resets at 08:00 UTC (16:00 Taiwan time)
  nextReset.setUTCHours(8, 0, 0, 0);
  if (nextReset.getTime() <= now.getTime()) {
    nextReset.setUTCDate(nextReset.getUTCDate() + 1);
  }
  const diffMin = Math.max(1, Math.round((nextReset.getTime() - now.getTime()) / 60000));
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;

  let waitText = '';
  if (hours >= 1 && mins >= 10) {
    waitText = `大約再等 ${hours} 小時 ${mins} 分鐘`;
  } else if (hours >= 1) {
    waitText = `大約再等 ${hours} 小時`;
  } else {
    waitText = `大約再等 ${mins} 分鐘`;
  }

  return `因為這是免費小工具，今天的 Google 即時星等查詢次數剛好用完了～${waitText}（下午 4 點）就又可以用囉，現在也可以先點進 Google 地圖直接看最新星星和評論！`;
}

function normalizePlacesError(status: number, rawMessage?: string): string {
  if (status === 429 || (rawMessage && /quota exceeded|rate limit|額度已達上限|免費小工具/i.test(rawMessage))) {
    return formatQuotaFriendlyMessage();
  }
  return rawMessage || `暫時無法讀取 Google 即時資訊（狀態碼 ${status}），請稍後再試。`;
}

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
    const msg = normalizePlacesError(resp.status, data?.error);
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
    const msg = normalizePlacesError(resp.status, data?.error);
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
