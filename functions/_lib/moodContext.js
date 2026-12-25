const CITY_COORDS = {
  台北市: { lat: 25.033, lon: 121.565 },
  新北市: { lat: 25.012, lon: 121.465 },
  基隆市: { lat: 25.128, lon: 121.742 },
  桃園市: { lat: 24.993, lon: 121.301 },
  新竹市: { lat: 24.804, lon: 120.971 },
  新竹縣: { lat: 24.839, lon: 121.018 },
  苗栗縣: { lat: 24.56, lon: 120.821 },
  台中市: { lat: 24.147, lon: 120.674 },
  彰化縣: { lat: 24.081, lon: 120.538 },
  南投縣: { lat: 23.916, lon: 120.687 },
  雲林縣: { lat: 23.709, lon: 120.543 },
  嘉義市: { lat: 23.48, lon: 120.449 },
  嘉義縣: { lat: 23.459, lon: 120.293 },
  台南市: { lat: 22.999, lon: 120.227 },
  高雄市: { lat: 22.627, lon: 120.301 },
  屏東縣: { lat: 22.676, lon: 120.493 },
  宜蘭縣: { lat: 24.757, lon: 121.753 },
  花蓮縣: { lat: 23.977, lon: 121.604 },
  台東縣: { lat: 22.758, lon: 121.144 },
  澎湖縣: { lat: 23.571, lon: 119.579 },
  金門縣: { lat: 24.437, lon: 118.318 },
  連江縣: { lat: 26.151, lon: 119.951 },
};

const weatherCache = new Map(); // city -> { expiresAt, data }
let marketCache = null; // { expiresAt, data }

const WEATHER_TTL_MS = 15 * 60 * 1000;
const MARKET_TTL_MS = 10 * 60 * 1000;

function normalizeCity(raw) {
  const c = String(raw || '').replace(/臺/g, '台').trim();
  return CITY_COORDS[c] ? c : '台北市';
}

function classifyMetSymbol(symbolCode, tempC) {
  const s = String(symbolCode || '').toLowerCase();
  if (/rain|sleet|thunder|drizzle|shower/.test(s)) {
    return { condition: 'rainy', label: s.includes('light') ? '微雨' : '下雨天' };
  }
  if (/clearsky|fair/.test(s)) {
    if (tempC !== null && tempC >= 28) return { condition: 'warm', label: '晴朗微熱' };
    if (tempC !== null && tempC <= 18) return { condition: 'cool', label: '晴朗微涼' };
    return { condition: 'sunny', label: '晴朗好天氣' };
  }
  if (/partlycloudy/.test(s)) {
    if (tempC !== null && tempC <= 18) return { condition: 'cool', label: '多雲微涼' };
    return { condition: 'sunny', label: '微晴舒適' };
  }
  if (tempC !== null && tempC <= 17) return { condition: 'cool', label: '陰涼舒適' };
  return { condition: 'cloudy', label: '柔和陰天' };
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchCityWeather(city) {
  const hit = weatherCache.get(city);
  if (hit && Date.now() < hit.expiresAt) return hit.data;

  const coord = CITY_COORDS[city] || CITY_COORDS['台北市'];
  try {
    const url = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${coord.lat}&lon=${coord.lon}`;
    const resp = await fetchWithTimeout(
      url,
      {
        headers: {
          'User-Agent': 'TaiwanGourmetFinder/1.0 (https://taiwan-gourmet-finder.wesley-wisc.workers.dev)',
          Accept: 'application/json',
        },
      },
      4500
    );
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const json = await resp.json();
    const first = json?.properties?.timeseries?.[0];
    const details = first?.data?.instant?.details || {};
    const symbolCode =
      first?.data?.next_1_hours?.summary?.symbol_code ||
      first?.data?.next_6_hours?.summary?.symbol_code ||
      '';
    const tempC = typeof details.air_temperature === 'number' ? Math.round(details.air_temperature) : null;
    const { condition, label } = classifyMetSymbol(symbolCode, tempC);
    const data = { city, tempC, condition, label, symbolCode, source: 'MET Norway' };
    weatherCache.set(city, { expiresAt: Date.now() + WEATHER_TTL_MS, data });
    return data;
  } catch {
    return null;
  }
}

function classifyMarketMood(changePct) {
  if (changePct >= 1.0) return 'surge';
  if (changePct >= 0.15) return 'up';
  if (changePct <= -1.0) return 'drop';
  if (changePct <= -0.15) return 'down';
  return 'flat';
}

async function fetchTwseMarket() {
  if (marketCache && Date.now() < marketCache.expiresAt) return marketCache.data;

  // Primary: TWSE MIS real-time TAIEX
  try {
    const resp = await fetchWithTimeout(
      'https://mis.twse.com.tw/stock/api/getStockInfo.jsp?ex_ch=tse_t00.tw&json=1',
      { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' } },
      4000
    );
    if (resp.ok) {
      const json = await resp.json();
      const row = json?.msgArray?.[0];
      const price = Number(row?.z);
      const prevClose = Number(row?.y);
      if (Number.isFinite(price) && price > 0 && Number.isFinite(prevClose) && prevClose > 0) {
        const change = Number((price - prevClose).toFixed(2));
        const changePct = Number(((change / prevClose) * 100).toFixed(2));
        const data = {
          name: '台股加權',
          index: Number(price.toFixed(2)),
          change,
          changePct,
          tradeDate: String(row?.d || ''),
          mood: classifyMarketMood(changePct),
          source: 'TWSE',
        };
        marketCache = { expiresAt: Date.now() + MARKET_TTL_MS, data };
        return data;
      }
    }
  } catch {
    // Fall through to TWSE OpenAPI
  }

  // Fallback: TWSE OpenAPI daily market summary (FMTQIK)
  try {
    const resp = await fetchWithTimeout(
      'https://openapi.twse.com.tw/v1/exchangeReport/FMTQIK',
      { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' } },
      4500
    );
    if (resp.ok) {
      const rows = await resp.json();
      const last = Array.isArray(rows) && rows.length > 0 ? rows[rows.length - 1] : null;
      const price = Number(String(last?.TAIEX || '').replace(/,/g, ''));
      const change = Number(String(last?.Change || '').replace(/,/g, ''));
      if (Number.isFinite(price) && price > 0 && Number.isFinite(change)) {
        const prevClose = price - change;
        const changePct = prevClose > 0 ? Number(((change / prevClose) * 100).toFixed(2)) : 0;
        const data = {
          name: '台股加權',
          index: Number(price.toFixed(2)),
          change: Number(change.toFixed(2)),
          changePct,
          tradeDate: String(last?.Date || ''),
          mood: classifyMarketMood(changePct),
          source: 'TWSE OpenAPI',
        };
        marketCache = { expiresAt: Date.now() + MARKET_TTL_MS, data };
        return data;
      }
    }
  } catch {
    // Graceful null
  }

  return null;
}

function getTaiwanTimeContext() {
  const taipeiNow = new Date(Date.now() + 8 * 3600 * 1000);
  const month = taipeiNow.getUTCMonth() + 1;
  const day = taipeiNow.getUTCDate();
  const hour = taipeiNow.getUTCHours();
  const weekday = taipeiNow.getUTCDay(); // 0=Sun..6=Sat
  const weekdayLabels = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

  let mealSlot = '晚餐';
  if (hour >= 5 && hour < 11) mealSlot = '早午餐';
  else if (hour >= 11 && hour < 14) mealSlot = '午餐';
  else if (hour >= 14 && hour < 17) mealSlot = '下午茶';
  else if (hour >= 17 && hour < 21) mealSlot = '晚餐';
  else mealSlot = '宵夜';

  const md = `${month}-${day}`;
  const holidays = {
    '1-1': '元旦新年',
    '2-14': '西洋情人節',
    '5-20': '520 告白日',
    '8-8': '父親節',
    '10-10': '雙十連假',
    '12-24': '平安夜',
    '12-25': '聖誕節',
    '12-31': '跨年夜',
  };

  return {
    month,
    day,
    hour,
    weekday,
    weekdayLabel: weekdayLabels[weekday],
    isWeekend: weekday === 0 || weekday === 6,
    isFridayEvening: weekday === 5 && hour >= 16,
    mealSlot,
    holiday: holidays[md] || '',
  };
}

export async function buildMoodContext(rawCity) {
  const city = normalizeCity(rawCity);
  const [weather, market] = await Promise.all([fetchCityWeather(city), fetchTwseMarket()]);
  return {
    ok: true,
    city,
    weather,
    market,
    time: getTaiwanTimeContext(),
  };
}
