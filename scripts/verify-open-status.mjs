import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

try {
  process.loadEnvFile?.(path.join(rootDir, '.env'));
} catch (err) {
  if (err?.code !== 'ENOENT') throw err;
}

const API_KEY = process.env.GOOGLE_MAPS_API_KEY;
if (!API_KEY) {
  console.error('Missing GOOGLE_MAPS_API_KEY environment variable.');
  process.exit(1);
}

const args = process.argv.slice(2);
const maxArg = args.find((a) => a.startsWith('--max='));
const maxSearchArg = args.find((a) => a.startsWith('--max-search='));
const maxDetailsArg = args.find((a) => a.startsWith('--max-details='));
const forceToday = args.includes('--force');
const defaultCap = maxArg ? Math.max(0, Number(maxArg.split('=')[1]) || 70) : 70;
const MAX_SEARCH = maxSearchArg ? Math.max(0, Number(maxSearchArg.split('=')[1]) || 0) : defaultCap;
const MAX_DETAILS = maxDetailsArg
  ? Math.max(0, Number(maxDetailsArg.split('=')[1]) || 0)
  : defaultCap;
const seedPath = path.join(rootDir, 'data', 'seedRestaurants.json');

const TAIWAN_CITIES = [
  { name: '台北市', districts: ['中正區','大同區','中山區','松山區','大安區','萬華區','信義區','士林區','北投區','內湖區','南港區','文山區'] },
  { name: '新北市', districts: ['板橋區','三重區','中和區','永和區','新莊區','新店區','樹林區','鶯歌區','三峽區','淡水區','汐止區','瑞芳區','土城區','蘆洲區','五股區','泰山區','林口區','深坑區','石碇區','坪林區','三芝區','石門區','八里區','平溪區','雙溪區','貢寮區','金山區','萬里區','烏來區'] },
  { name: '基隆市', districts: ['仁愛區','信義區','中正區','中山區','安樂區','暖暖區','七堵區'] },
  { name: '桃園市', districts: ['桃園區','中壢區','平鎮區','八德區','楊梅區','蘆竹區','大溪區','龍潭區','龜山區','大園區','觀音區','新屋區','復興區'] },
  { name: '新竹市', districts: ['東區','北區','香山區'] },
  { name: '新竹縣', districts: ['竹北市','竹東鎮','新埔鎮','關西鎮','湖口鄉','新豐鄉','芎林鄉','橫山鄉','北埔鄉','寶山鄉','峨眉鄉','尖石鄉','五峰鄉'] },
  { name: '苗栗縣', districts: ['苗栗市','頭份市','竹南鎮','後龍鎮','通霄鎮','苑裡鎮','卓蘭鎮','造橋鄉','西湖鄉','頭屋鄉','公館鄉','銅鑼鄉','三義鄉','大湖鄉','獅潭鄉','三灣鄉','南庄鄉','泰安鄉'] },
  { name: '台中市', districts: ['中區','東區','南區','西區','北區','北屯區','西屯區','南屯區','太平區','大里區','霧峰區','烏日區','豐原區','后里區','石岡區','東勢區','和平區','新社區','潭子區','大雅區','神岡區','大肚區','沙鹿區','龍井區','梧棲區','清水區','大甲區','外埔區','大安區'] },
  { name: '彰化縣', districts: ['彰化市','鹿港鎮','和美鎮','線西鄉','伸港鄉','福興鄉','秀水鄉','花壇鄉','芬園鄉','員林市','溪湖鎮','田中鎮','大村鄉','埔鹽鄉','埔心鄉','永靖鄉','社頭鄉','二水鄉','北斗鎮','二林鎮','田尾鄉','埤頭鄉','芳苑鄉','大城鄉','竹塘鄉','溪州鄉'] },
  { name: '南投縣', districts: ['南投市','埔里鎮','草屯鎮','竹山鎮','集集鎮','名間鄉','鹿谷鄉','中寮鄉','魚池鄉','國姓鄉','水里鄉','信義鄉','仁愛鄉'] },
  { name: '雲林縣', districts: ['斗六市','斗南鎮','虎尾鎮','西螺鎮','土庫鎮','北港鎮','古坑鄉','大埤鄉','莿桐鄉','林內鄉','二崙鄉','崙背鄉','麥寮鄉','東勢鄉','褒忠鄉','臺西鄉','元長鄉','四湖鄉','口湖鄉','水林鄉'] },
  { name: '嘉義市', districts: ['東區','西區'] },
  { name: '嘉義縣', districts: ['太保市','朴子市','布袋鎮','大林鎮','民雄鄉','溪口鄉','新港鄉','六腳鄉','東石鄉','義竹鄉','鹿草鄉','水上鄉','中埔鄉','竹崎鄉','梅山鄉','番路鄉','大埔鄉','阿里山鄉'] },
  { name: '台南市', districts: ['中西區','東區','南區','北區','安平區','安南區','永康區','歸仁區','新化區','左鎮區','玉井區','楠西區','南化區','仁德區','關廟區','龍崎區','官田區','麻豆區','佳里區','西港區','七股區','將軍區','學甲區','北門區','新營區','後壁區','白河區','東山區','六甲區','下營區','柳營區','鹽水區','善化區','大內區','山上區','新市區','安定區'] },
  { name: '高雄市', districts: ['楠梓區','左營區','鼓山區','三民區','鹽埕區','前金區','新興區','苓雅區','前鎮區','旗津區','小港區','鳳山區','林園區','大寮區','大樹區','大社區','仁武區','鳥松區','岡山區','橋頭區','燕巢區','田寮區','阿蓮區','路竹區','湖內區','茄萣區','永安區','彌陀區','梓官區','旗山區','美濃區','六龜區','甲仙區','杉林區','內門區','茂林區','桃源區','那瑪夏區'] },
  { name: '屏東縣', districts: ['屏東市','潮州鎮','東港鎮','恆春鎮','萬丹鄉','長治鄉','麟洛鄉','九如鄉','里港鄉','鹽埔鄉','高樹鄉','萬巒鄉','內埔鄉','竹田鄉','新埤鄉','枋寮鄉','新園鄉','崁頂鄉','林邊鄉','南州鄉','佳冬鄉','琉球鄉','車城鄉','滿州鄉','枋山鄉','三地門鄉','霧臺鄉','瑪家鄉','泰武鄉','來義鄉','春日鄉','獅子鄉','牡丹鄉'] },
  { name: '宜蘭縣', districts: ['宜蘭市','羅東鎮','蘇澳鎮','頭城鎮','礁溪鄉','壯圍鄉','員山鄉','冬山鄉','五結鄉','三星鄉','大同鄉','南澳鄉'] },
  { name: '花蓮縣', districts: ['花蓮市','鳳林鎮','玉里鎮','新城鄉','吉安鄉','壽豐鄉','光復鄉','豐濱鄉','瑞穗鄉','富里鄉','秀林鄉','萬榮鄉','卓溪鄉'] },
  { name: '台東縣', districts: ['臺東市','成功鎮','關山鎮','卑南鄉','鹿野鄉','池上鄉','東河鄉','長濱鄉','太麻里鄉','大武鄉','綠島鄉','海端鄉','延平鄉','金峰鄉','達仁鄉','蘭嶼鄉'] },
  { name: '澎湖縣', districts: ['馬公市','湖西鄉','白沙鄉','西嶼鄉','望安鄉','七美鄉'] },
  { name: '金門縣', districts: ['金城鎮','金湖鎮','金沙鎮','金寧鄉','烈嶼鄉','烏坵鄉'] },
  { name: '連江縣', districts: ['南竿鄉','北竿鄉','莒光鄉','東引鄉'] },
];

function parseCityDistrict(address, fallbackCity, fallbackDistrict) {
  const norm = (address || '').replace(/臺/g, '台');
  for (const c of TAIWAN_CITIES) {
    if (norm.includes(c.name)) {
      const dist = c.districts.find((d) => norm.includes(d.replace(/臺/g, '台')));
      return { city: c.name, district: dist || fallbackDistrict };
    }
  }
  return { city: fallbackCity, district: fallbackDistrict };
}

async function verifyByPlaceId(item) {
  const u = new URL(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(item.googlePlaceId)}`
  );
  u.searchParams.set('languageCode', 'zh-TW');
  u.searchParams.set('regionCode', 'TW');
  const resp = await fetch(u.toString(), {
    method: 'GET',
    headers: {
      'X-Goog-Api-Key': API_KEY,
      'X-Goog-FieldMask': 'id,businessStatus,formattedAddress',
      'X-Goog-Maps-Solution-ID': 'gmp_git_agentskills_v1',
    },
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = new Error(data?.error?.message || `HTTP ${resp.status}`);
    err.status = resp.status;
    throw err;
  }
  return data?.id ? data : null;
}

async function verifyByTextSearch(item) {
  const query = `${item.name} ${item.city}${item.district || ''} 台灣`.trim();
  const resp = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': API_KEY,
      'X-Goog-FieldMask': 'places.id,places.businessStatus,places.formattedAddress',
      'X-Goog-Maps-Solution-ID': 'gmp_git_agentskills_v1',
    },
    body: JSON.stringify({
      textQuery: query,
      languageCode: 'zh-TW',
      regionCode: 'TW',
      pageSize: 1,
    }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = new Error(data?.error?.message || `HTTP ${resp.status}`);
    err.status = resp.status;
    throw err;
  }
  return data?.places?.[0] || null;
}

const catalog = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
const today = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);

const removedIds = new Set();
let searchChecked = 0;
let detailsChecked = 0;
let operational = 0;
let tempClosed = 0;
let permClosed = 0;
let placeIdsAdded = 0;

function applyMatch(item, match) {
  if (!match) {
    item.mapsVerifiedAt = today;
    return;
  }
  const status = match.businessStatus || 'UNKNOWN';
  if (status === 'CLOSED_PERMANENTLY') {
    removedIds.add(item.id);
    permClosed++;
    console.log(`[REMOVED CLOSED_PERMANENTLY] ${item.name} (${item.city})`);
    return;
  }
  const parsed = parseCityDistrict(match.formattedAddress, item.city, item.district);
  item.city = parsed.city;
  item.district = parsed.district || item.district;
  if (!item.googlePlaceId && match.id) placeIdsAdded++;
  item.googlePlaceId = match.id;
  item.mapsVerifiedStatus = status;
  item.mapsVerifiedAt = today;
  if (status === 'OPERATIONAL') operational++;
  else if (status === 'CLOSED_TEMPORARILY') tempClosed++;
}

// Phase 1: Fill missing googlePlaceId & missing district via SearchTextRequest (independent 100/day bucket)
if (MAX_SEARCH > 0) {
  const missingPlaceIdIndices = catalog
    .map((item, idx) => ({
      idx,
      hasId: Boolean(item.googlePlaceId),
      missingDist: !item.district || item.city === '台灣' ? 0 : 1,
      priority:
        item.sourceTypes?.includes('michelin_bib') || item.sourceTypes?.includes('michelin_selected')
          ? 0
          : 1,
      verifiedAt: item.mapsVerifiedAt || '',
    }))
    .filter((x) => !x.hasId && (forceToday || x.verifiedAt !== today))
    .sort(
      (a, b) =>
        a.missingDist - b.missingDist ||
        a.priority - b.priority ||
        a.verifiedAt.localeCompare(b.verifiedAt)
    )
    .slice(0, MAX_SEARCH)
    .map((x) => x.idx);

  for (const idx of missingPlaceIdIndices) {
    const item = catalog[idx];
    try {
      const match = await verifyByTextSearch(item);
      searchChecked++;
      applyMatch(item, match);
    } catch (err) {
      console.error(`[SEARCH HALT ${err.status || 'NET'}] ${item.name}: ${err.message}`);
      if (err.status === 429 || err.status === 403 || err.status === 400) break;
    }
  }
}

// Phase 2: Re-verify oldest entries that already have googlePlaceId via GetPlaceRequest (independent 100/day bucket)
if (MAX_DETAILS > 0) {
  const existingPlaceIdIndices = catalog
    .map((item, idx) => ({ idx, hasId: Boolean(item.googlePlaceId), verifiedAt: item.mapsVerifiedAt || '' }))
    .filter((x) => x.hasId && (forceToday || x.verifiedAt !== today))
    .sort((a, b) => a.verifiedAt.localeCompare(b.verifiedAt))
    .slice(0, MAX_DETAILS)
    .map((x) => x.idx);

  for (const idx of existingPlaceIdIndices) {
    const item = catalog[idx];
    try {
      const match = await verifyByPlaceId(item);
      detailsChecked++;
      applyMatch(item, match);
    } catch (err) {
      console.error(`[DETAILS HALT ${err.status || 'NET'}] ${item.name}: ${err.message}`);
      if (err.status === 429 || err.status === 403 || err.status === 400) break;
    }
  }
}

function mergeDuplicatePair(winner, loser) {
  const combined = [...(winner.sources || []), ...(loser.sources || [])];
  const mergedSources = [];
  for (const s of combined) {
    if (!s || !s.sourceType) continue;
    const hit = mergedSources.find(
      (d) =>
        d.sourceType === s.sourceType &&
        (d.proofUrl === s.proofUrl || (d.badge === s.badge && d.recommender === s.recommender))
    );
    if (!hit) {
      mergedSources.push({ ...s });
    } else if (s.year && (!hit.year || !String(hit.year).includes(String(s.year)))) {
      const yrs = [...new Set(`${hit.year || ''}、${s.year}`.match(/202\d/g) || [])].sort();
      if (yrs.length > 0) hit.year = yrs.join('、');
    }
  }
  return {
    ...winner,
    city: winner.city !== '台灣' ? winner.city : loser.city,
    district: winner.district || loser.district || '',
    signatureDish:
      (winner.signatureDish || '').length >= (loser.signatureDish || '').length
        ? winner.signatureDish || ''
        : loser.signatureDish || '',
    sources: mergedSources,
    sourceTypes: [...new Set(mergedSources.map((s) => s.sourceType).filter(Boolean))],
  };
}

const activeItems = catalog.filter((item) => !removedIds.has(item.id));
const byPlaceId = new Map();
const updated = [];
let mergedByPlaceId = 0;

for (const item of activeItems) {
  if (item.googlePlaceId && byPlaceId.has(item.googlePlaceId)) {
    const existingIdx = byPlaceId.get(item.googlePlaceId);
    updated[existingIdx] = mergeDuplicatePair(updated[existingIdx], item);
    mergedByPlaceId++;
    console.log(`[MERGED SAME PLACE_ID] ${item.name} -> ${updated[existingIdx].name}`);
    continue;
  }
  if (item.googlePlaceId) {
    byPlaceId.set(item.googlePlaceId, updated.length);
  }
  updated.push(item);
}

fs.writeFileSync(seedPath, JSON.stringify(updated, null, 2) + '\n');
const totalWithPlaceId = updated.filter((item) => Boolean(item.googlePlaceId)).length;
console.log(
  `Daily verification finished: searchChecked=${searchChecked}, detailsChecked=${detailsChecked}, placeIdsAdded=${placeIdsAdded}, operational=${operational}, tempClosed=${tempClosed}, removedPermanentlyClosed=${permClosed}, mergedByPlaceId=${mergedByPlaceId}, totalWithPlaceId=${totalWithPlaceId}/${updated.length}`
);
