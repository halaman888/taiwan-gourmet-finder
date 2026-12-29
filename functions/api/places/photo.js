import { PHOTO_NAME_RE, jsonResponse } from '../../_lib/places.js';

export async function onRequestGet({ request, env }) {
  const apiKey = env?.GOOGLE_MAPS_API_KEY || '';
  if (!apiKey) {
    return jsonResponse({ error: '伺服器尚未設定 Google Places API 金鑰。' }, 503);
  }

  const url = new URL(request.url);
  const rawName = (url.searchParams.get('name') || '').trim();
  if (!PHOTO_NAME_RE.test(rawName)) {
    return jsonResponse({ error: '無效的 Google Photo 參考路徑。' }, 400);
  }

  const requestedW = Number(url.searchParams.get('w') || 800);
  const maxWidthPx = Number.isFinite(requestedW)
    ? Math.max(320, Math.min(1000, Math.round(requestedW)))
    : 800;

  const mediaUrl = `https://places.googleapis.com/v1/${rawName}/media?maxWidthPx=${maxWidthPx}`;

  try {
    const resp = await fetch(mediaUrl, {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': apiKey,
      },
      redirect: 'follow',
    });

    if (!resp.ok) {
      return jsonResponse({ error: '目前無法載入該張 Google 實拍照片。' }, resp.status);
    }

    const contentType = resp.headers.get('content-type') || 'image/jpeg';
    return new Response(resp.body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch {
    return jsonResponse({ error: '連線 Google 照片服務失敗。' }, 502);
  }
}
