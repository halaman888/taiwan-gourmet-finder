import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { initializeApp, applicationDefault, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
try {
  process.loadEnvFile?.(path.join(__dirname, '.env'));
} catch (err) {
  if (err?.code !== 'ENOENT') throw err;
}

async function ensureSeededFirestore() {
  try {
    const cfgPath = path.join(__dirname, 'firebase-applet-config.json');
    const seedPath = path.join(__dirname, 'data', 'seedRestaurants.json');
    if (!fs.existsSync(cfgPath) || !fs.existsSync(seedPath)) return;

    const firebaseConfig = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    const adminApp = getApps().length
      ? getApps()[0]
      : initializeApp({
          credential: applicationDefault(),
          projectId: firebaseConfig.projectId,
        });

    const db = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);
    const colRef = db.collection('curated_restaurants');
    const seedData = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
    const seedIds = new Set(seedData.map((item) => item.id));

    // Check existing seeded docs to upsert new/updated ones and remove permanently closed seeded IDs
    const existingSeededSnap = await colRef.where('isSeeded', '==', true).get();
    const existingMap = new Map();
    for (const d of existingSeededSnap.docs) {
      existingMap.set(d.id, d.data());
    }

    const now = new Date().toISOString();
    const ops = [];

    for (const item of seedData) {
      const prev = existingMap.get(item.id);
      const needsWrite =
        !prev ||
        prev.mapsVerifiedAt !== item.mapsVerifiedAt ||
        prev.googlePlaceId !== (item.googlePlaceId || '') ||
        prev.city !== item.city ||
        prev.district !== item.district ||
        prev.priceTier !== item.priceTier ||
        prev.estimatedPriceRange !== item.estimatedPriceRange ||
        JSON.stringify(prev.sources || []) !== JSON.stringify(item.sources || []);

      if (needsWrite) {
        ops.push({
          type: 'set',
          ref: colRef.doc(item.id),
          data: {
            name: item.name,
            city: item.city,
            district: item.district,
            cuisine: item.cuisine,
            priceTier: item.priceTier,
            estimatedPriceRange: item.estimatedPriceRange,
            signatureDish: item.signatureDish || '',
            googlePlaceId: item.googlePlaceId || '',
            mapsVerifiedStatus: item.mapsVerifiedStatus || '',
            mapsVerifiedAt: item.mapsVerifiedAt || '',
            sources: item.sources,
            sourceTypes: item.sourceTypes,
            isSeeded: true,
            ownerId: 'editorial_curator',
            contributorName: '尋味台灣編輯部',
            createdAt: prev?.createdAt || now,
          },
        });
      }
    }

    for (const [docId] of existingMap) {
      if (!seedIds.has(docId)) {
        ops.push({ type: 'delete', ref: colRef.doc(docId) });
      }
    }

    if (ops.length === 0) {
      console.log(`Firestore curated_restaurants up to date (${seedData.length} seeded records).`);
      return { ok: true, totalSeeded: seedData.length, updated: 0 };
    }

    for (let i = 0; i < ops.length; i += 400) {
      const batch = db.batch();
      for (const op of ops.slice(i, i + 400)) {
        if (op.type === 'set') batch.set(op.ref, op.data, { merge: true });
        else batch.delete(op.ref);
      }
      await batch.commit();
    }
    console.log(`Synced ${ops.length} Firestore catalog updates (${seedData.length} verified open entries).`);
    return { ok: true, totalSeeded: seedData.length, updated: ops.length };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn('Firestore auto-seed skipped:', message);
    return { ok: false, error: message };
  }
}

let seedSyncPromise = null;
function getSeedSyncPromise() {
  if (!seedSyncPromise) {
    seedSyncPromise = ensureSeededFirestore().then((res) => {
      if (!res?.ok) seedSyncPromise = null;
      return res;
    });
  }
  return seedSyncPromise;
}

const app = express();
app.use(express.json({ limit: '16kb' }));

const PLACE_ID_RE = /^[A-Za-z0-9_-]{1,256}$/;
const ALLOWED_PRICE_LEVELS = new Set([
  'PRICE_LEVEL_INEXPENSIVE',
  'PRICE_LEVEL_MODERATE',
  'PRICE_LEVEL_EXPENSIVE',
  'PRICE_LEVEL_VERY_EXPENSIVE',
]);

const PRICE_LEVEL_TO_TIER = {
  PRICE_LEVEL_FREE: 1,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

// Short-lived in-memory request deduplication cache (10 min TTL; never persisted to DB).
const CACHE_TTL_MS = 10 * 60 * 1000;
const responseCache = new Map();

function getCached(key) {
  const hit = responseCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return hit.data;
}

function setCached(key, data) {
  if (responseCache.size > 300) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

function inferTierFromPriceRange(priceRange) {
  if (!priceRange) return undefined;
  const currency = priceRange.startPrice?.currencyCode || priceRange.endPrice?.currencyCode || 'TWD';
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

function formatPriceRange(priceRange) {
  if (!priceRange) return undefined;
  const start = priceRange.startPrice?.units;
  const end = priceRange.endPrice?.units;
  const currency = priceRange.startPrice?.currencyCode || priceRange.endPrice?.currencyCode || 'TWD';
  const prefix = currency === 'TWD' ? 'NT$' : `${currency} `;
  if (start && end) return `${prefix}${start}–${end}`;
  if (start) return `${prefix}${start}+`;
  if (end) return `${prefix}${end} 以下`;
  return undefined;
}

function mapPlacePayload(p, includeDetails = false) {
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
          .filter(
            (ph) =>
              typeof ph?.name === 'string' &&
              /^places\/[A-Za-z0-9_-]{1,256}\/photos\/[A-Za-z0-9_-]{1,512}$/.test(ph.name)
          )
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

async function callPlacesApi({ url, fieldMask, body }) {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return {
      status: 500,
      error: '伺服器尚未設定 GOOGLE_MAPS_API_KEY，暫時無法連線至 Google Places 即時評分服務。',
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

app.get('/api/health', async (req, res) => {
  const payload = {
    ok: true,
    hasPlacesServerKey: Boolean(process.env.GOOGLE_MAPS_API_KEY),
  };
  if (req.query.sync === '1') {
    payload.seedSync = await getSeedSyncPromise();
  }
  res.json(payload);
});

app.get('/api/mood-context', async (req, res) => {
  try {
    const { buildMoodContext } = await import('./functions/_lib/moodContext.js');
    const city = typeof req.query.city === 'string' ? req.query.city : '台北市';
    const payload = await buildMoodContext(city);
    res.set('Cache-Control', 'public, max-age=300');
    res.json(payload);
  } catch {
    res.status(200).json({ ok: true, city: '台北市', weather: null, market: null, time: null });
  }
});

// Discover live top restaurants in a Taiwan city + district (+ optional price levels & keyword)
app.post('/api/places/discover', async (req, res) => {
  const city = typeof req.body?.city === 'string' ? req.body.city.trim() : '';
  const district = typeof req.body?.district === 'string' ? req.body.district.trim() : '';
  const keyword = typeof req.body?.keyword === 'string' ? req.body.keyword.trim() : '';
  const priceLevels = Array.isArray(req.body?.priceLevels)
    ? req.body.priceLevels.filter((p) => typeof p === 'string' && ALLOWED_PRICE_LEVELS.has(p))
    : [];

  if (!city || city.length > 30 || district.length > 30 || keyword.length > 80) {
    return res.status(400).json({ error: '請先選擇有效的台灣縣市（可搭配行政區與關鍵字）。' });
  }

  const locationPhrase = district ? `${city}${district}` : city;
  const textQuery = keyword
    ? `${locationPhrase} ${keyword} 美食 餐廳`
    : `${locationPhrase} 必吃 美食 餐廳`;

  const cacheKey = `discover:${textQuery}:${priceLevels.join(',')}`;
  const cached = getCached(cacheKey);
  if (cached) return res.status(200).json({ places: cached, cached: true });

  const body = {
    textQuery,
    languageCode: 'zh-TW',
    regionCode: 'TW',
    pageSize: 20,
    ...(priceLevels.length > 0 ? { priceLevels } : {}),
  };

  const result = await callPlacesApi({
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
    body,
  });

  if (result.error) {
    return res.status(result.status).json({ error: result.error });
  }

  const places = (result.data?.places || [])
    .filter((p) => p?.businessStatus !== 'CLOSED_PERMANENTLY')
    .map((p) => mapPlacePayload(p, false))
    .filter(Boolean);

  setCached(cacheKey, places);
  return res.status(200).json({ places, cached: false });
});

// Enrich a specific curated restaurant with live Google rating, review count, hours, and reviews
app.post('/api/places/enrich', async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const city = typeof req.body?.city === 'string' ? req.body.city.trim() : '';
  const district = typeof req.body?.district === 'string' ? req.body.district.trim() : '';
  const placeId =
    typeof req.body?.placeId === 'string'
      ? req.body.placeId.replace(/^places\//, '').trim()
      : '';

  if (placeId && PLACE_ID_RE.test(placeId)) {
    const cacheKey = `details:${placeId}`;
    const cached = getCached(cacheKey);
    if (cached) return res.status(200).json({ place: cached, cached: true });

    const u = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`);
    u.searchParams.set('languageCode', 'zh-TW');
    u.searchParams.set('regionCode', 'TW');

    const result = await callPlacesApi({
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

    if (result.error) return res.status(result.status).json({ error: result.error });
    const mapped = mapPlacePayload(result.data, true);
    if (mapped) setCached(cacheKey, mapped);
    return res.status(200).json({ place: mapped, cached: false });
  }

  if (!name || name.length > 120 || city.length > 30 || district.length > 30) {
    return res.status(400).json({ error: '缺少有效的餐廳名稱或 Place ID。' });
  }

  const query = `${name} ${city}${district} 台灣`.trim();
  const cacheKey = `enrich:${query}`;
  const cached = getCached(cacheKey);
  if (cached) return res.status(200).json({ place: cached, cached: true });

  const result = await callPlacesApi({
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

  if (result.error) return res.status(result.status).json({ error: result.error });
  const first = result.data?.places?.[0];
  if (!first) {
    return res.status(404).json({ error: `在 Google 地圖上找不到「${name}」的即時資訊。` });
  }

  const mapped = mapPlacePayload(first, true);
  if (mapped) {
    setCached(cacheKey, mapped);
    setCached(`details:${mapped.placeId}`, mapped);
  }
  return res.status(200).json({ place: mapped, cached: false });
});

app.get('/api/places/photo', async (req, res) => {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: '伺服器尚未設定 Google Places API 金鑰。' });
  }
  const rawName = typeof req.query?.name === 'string' ? req.query.name.trim() : '';
  if (!/^places\/[A-Za-z0-9_-]{1,256}\/photos\/[A-Za-z0-9_-]{1,512}$/.test(rawName)) {
    return res.status(400).json({ error: '無效的 Google Photo 參考路徑。' });
  }
  const requestedW = Number(req.query?.w || 800);
  const maxWidthPx = Number.isFinite(requestedW)
    ? Math.max(320, Math.min(1000, Math.round(requestedW)))
    : 800;

  try {
    const resp = await fetch(
      `https://places.googleapis.com/v1/${rawName}/media?maxWidthPx=${maxWidthPx}`,
      {
        method: 'GET',
        headers: { 'X-Goog-Api-Key': apiKey },
        redirect: 'follow',
      }
    );
    if (!resp.ok) {
      return res.status(resp.status).json({ error: '目前無法載入該張 Google 實拍照片。' });
    }
    const contentType = resp.headers.get('content-type') || 'image/jpeg';
    const buf = Buffer.from(await resp.arrayBuffer());
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(buf);
  } catch {
    return res.status(502).json({ error: '連線 Google 照片服務失敗。' });
  }
});

app.get('/api/places/:placeId', async (req, res) => {
  const placeId = String(req.params.placeId || '').replace(/^places\//, '').trim();
  if (!PLACE_ID_RE.test(placeId)) {
    return res.status(400).json({ error: '無效的 Google Place ID。' });
  }

  const cacheKey = `details:${placeId}`;
  const cached = getCached(cacheKey);
  if (cached) return res.status(200).json({ place: cached, cached: true });

  const u = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`);
  u.searchParams.set('languageCode', 'zh-TW');
  u.searchParams.set('regionCode', 'TW');

  const result = await callPlacesApi({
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

  if (result.error) return res.status(result.status).json({ error: result.error });
  const mapped = mapPlacePayload(result.data, true);
  if (mapped) setCached(cacheKey, mapped);
  return res.status(200).json({ place: mapped, cached: false });
});

const distDir = path.join(__dirname, 'dist');
app.use(express.static(distDir));
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
  return res.sendFile(path.join(distDir, 'index.html'), (err) => err && next());
});

const portArg = process.argv.find((a) => a.startsWith('--port='))?.split('=')[1];
const port = Number(process.env.PORT || portArg) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
app.listen(port, host, () => {
  console.log(`Taiwan Gourmet Finder listening on http://localhost:${port}`);
  getSeedSyncPromise();
});
