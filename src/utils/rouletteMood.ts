import type { MergedRestaurant } from '../types';

export interface MoodWeather {
  city: string;
  tempC: number | null;
  condition: 'sunny' | 'cloudy' | 'rainy' | 'cool' | 'warm';
  label: string;
  symbolCode?: string;
  source?: string;
}

export interface MoodMarket {
  name: string;
  index: number;
  change: number;
  changePct: number;
  tradeDate?: string;
  mood: 'surge' | 'up' | 'flat' | 'down' | 'drop';
  source?: string;
}

export interface MoodTime {
  month: number;
  day: number;
  hour: number;
  weekday: number;
  weekdayLabel: string;
  isWeekend: boolean;
  isFridayEvening: boolean;
  mealSlot: string;
  holiday: string;
}

export interface MoodContext {
  ok?: boolean;
  city: string;
  weather: MoodWeather | null;
  market: MoodMarket | null;
  time: MoodTime | null;
}

export interface RoulettePickResult {
  winner: MergedRestaurant;
  wheelItems: MergedRestaurant[];
  winnerIndex: number;
  headline: string;
  reason: string;
  moodTag: string;
}

const WARM_COMFORT_RE =
  /火鍋|麻辣|鍋|牛肉麵|牛肉湯|羊肉|拉麵|湯|粥|燉|麻油|薑母|麵線|烏龍|小籠|包子|台菜|熱炒|燒肉|居酒屋|滷肉|肉燥|關東煮|小吃/;
const CELEBRATION_RE =
  /法式|法國|無菜單|壽司|割烹|懷石|牛排|鐵板燒|餐酒|義式|粵菜|燒肉|精緻|時尚|米其林/;
const STROLL_RE =
  /咖啡|早午餐|甜點|冰|豆花|烘焙|麵包|茶|小吃|涼麵|輕食|義大利麵|漢堡|拉麵/;

export function getFallbackTimeContext(): MoodTime {
  const taipeiNow = new Date(Date.now() + 8 * 3600 * 1000);
  const month = taipeiNow.getUTCMonth() + 1;
  const day = taipeiNow.getUTCDate();
  const hour = taipeiNow.getUTCHours();
  const weekday = taipeiNow.getUTCDay();
  const weekdayLabels = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
  let mealSlot = '晚餐';
  if (hour >= 5 && hour < 11) mealSlot = '早午餐';
  else if (hour >= 11 && hour < 14) mealSlot = '午餐';
  else if (hour >= 14 && hour < 17) mealSlot = '下午茶';
  else if (hour >= 17 && hour < 21) mealSlot = '晚餐';
  else mealSlot = '宵夜';
  const md = `${month}-${day}`;
  const holidays: Record<string, string> = {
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

function pickOne<T>(arr: T[], seedOffset = 0): T {
  const idx = Math.floor(Math.random() * arr.length + seedOffset) % arr.length;
  return arr[idx];
}

function scoreForMood(item: MergedRestaurant, ctx: MoodContext): number {
  let weight = 1.0;
  const text = `${item.name} ${item.cuisine} ${item.signatureDish || ''}`;
  const weather = ctx.weather;
  const market = ctx.market;
  const time = ctx.time || getFallbackTimeContext();

  if (weather?.condition === 'rainy' || weather?.condition === 'cool' || (weather?.tempC !== null && weather !== null && weather.tempC <= 18)) {
    if (WARM_COMFORT_RE.test(text)) weight += 1.4;
  }
  if (weather?.condition === 'sunny' || weather?.condition === 'warm') {
    if (STROLL_RE.test(text)) weight += 1.1;
  }
  if (
    market?.mood === 'surge' ||
    Boolean(time.holiday) ||
    time.isFridayEvening
  ) {
    if (
      item.sourceTypes.includes('michelin_star') ||
      item.sourceTypes.includes('500_dishes') ||
      item.priceTier >= 3 ||
      CELEBRATION_RE.test(text)
    ) {
      weight += 1.3;
    }
  }
  if (market?.mood === 'drop' || market?.mood === 'down' || time.weekday === 1) {
    if (WARM_COMFORT_RE.test(text) || item.sourceTypes.includes('michelin_bib') || item.sourceTypes.includes('500_bowls')) {
      weight += 1.3;
    }
  }
  if (item.sources.length >= 2) weight += 0.35;
  return weight;
}

function weightedPick(pool: MergedRestaurant[], ctx: MoodContext): MergedRestaurant {
  const weights = pool.map((item) => scoreForMood(item, ctx));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

function buildRestaurantHighlight(item: MergedRestaurant): string {
  const placeText = item.district ? `${item.city}${item.district}` : item.city;
  const primaryBadge = item.sources[0]?.badge;
  const dish = item.signatureDish?.trim();

  if (dish && primaryBadge) {
    return `位在${placeText}、獲得「${primaryBadge}」肯定的「${item.name}」，招牌「${dish}」正適合此刻慢慢細品。`;
  }
  if (primaryBadge) {
    return `位在${placeText}、名列「${primaryBadge}」的「${item.name}」，把今天這一餐交給它，一定會成為舒服又難忘的回憶。`;
  }
  if (dish) {
    return `位在${placeText}的「${item.name}」，點上一份招牌「${dish}」，讓香氣替你把這一刻溫柔收進記憶裡。`;
  }
  return `位在${placeText}的「${item.name}」（${item.cuisine}），不需要太多理由，今天就是遇見這份好味道剛剛好的時候。`;
}

export function buildRomanticReason(
  item: MergedRestaurant,
  ctx: MoodContext,
  spinCount: number
): { headline: string; reason: string; moodTag: string } {
  const weather = ctx.weather;
  const market = ctx.market;
  const time = ctx.time || getFallbackTimeContext();
  const tempText = weather?.tempC !== null && weather?.tempC !== undefined ? `${weather.tempC}°C` : '';
  const cityLabel = weather?.city || (item.city !== '台灣' ? item.city : '台北');

  // Build candidate context themes so repeated spins showcase weather, market, and day/holiday gracefully
  type ThemeOption = { moodTag: string; headline: string; opener: string };
  const themes: ThemeOption[] = [];

  if (time.holiday) {
    themes.push({
      moodTag: `✨ ${time.holiday}限定`,
      headline: `${time.holiday}的儀式感，就從這張餐桌開始`,
      opener: `今天是${time.holiday}，空氣裡本來就該多一點微醺與期待——把時間留給喜歡的人，也留給努力了一整年的自己。`,
    });
  }

  if (weather) {
    if (weather.condition === 'rainy') {
      themes.push({
        moodTag: `🌧️ ${cityLabel} ${tempText} ${weather.label}`.trim(),
        headline: '下雨天的浪漫，是躲進一間燈火溫暖的好店',
        opener: pickOne([
          `${cityLabel}現在飄著細雨${tempText ? `、氣溫 ${tempText}` : ''}，最適合收起雨傘，讓一桌熱騰騰的香氣把濕冷輕輕擋在門外。`,
          `雨聲是最溫柔的背景音樂，${tempText ? `${tempText} 的微涼雨天裡，` : ''}去吃一頓踏實的好料理，心情也會跟著亮起來。`,
        ], spinCount),
      });
    } else if (weather.condition === 'cool') {
      themes.push({
        moodTag: `🧣 ${cityLabel} ${tempText} ${weather.label}`.trim(),
        headline: '微涼的天氣，最需要一份剛剛好的溫度',
        opener: pickOne([
          `${cityLabel}今天${tempText ? `約 ${tempText}` : '微涼舒適'}，微風吹起來剛剛好，最適合坐下來慢慢享受一頓暖心又暖胃的${time.mealSlot}。`,
          `氣溫微涼的時候，一頓用心款待自己的好料理，就是生活裡最溫柔的擁抱。`,
        ], spinCount),
      });
    } else if (weather.condition === 'sunny' || weather.condition === 'warm') {
      themes.push({
        moodTag: `☀️ ${cityLabel} ${tempText} ${weather.label}`.trim(),
        headline: '這麼好的天氣，值得走出去遇見一份驚喜',
        opener: pickOne([
          `${cityLabel}今天是舒服的${weather.label}${tempText ? `（${tempText}）` : ''}，陽光這麼溫柔，別把好心情關在室內，出發去為今天加點美味吧！`,
          `難得遇上這麼清朗的好天氣，散步去吃一間名單上的好店，就是對平凡日子最浪漫的致敬。`,
        ], spinCount),
      });
    } else {
      themes.push({
        moodTag: `⛅ ${cityLabel} ${tempText} ${weather.label}`.trim(),
        headline: '不刺眼的柔和天色，剛剛好適合慢慢吃一頓飯',
        opener: `${cityLabel}今天天色柔和${tempText ? `、氣溫 ${tempText}` : ''}，沒有趕路的壓力，正是讓味蕾好好放鬆享受的節奏。`,
      });
    }
  }

  if (market) {
    const sign = market.change >= 0 ? '+' : '';
    const pctText = `${sign}${market.changePct.toFixed(2)}%`;
    const ptsText = `${sign}${Math.round(market.change).toLocaleString()} 點`;
    if (market.mood === 'surge') {
      themes.push({
        moodTag: `📈 台股大漲 ${ptsText} (${pctText})`,
        headline: '大盤紅通通的慶功日，今天就該大方犒賞自己！',
        opener: pickOne([
          `台股加權大漲 ${ptsText}（${pctText}），好運正往你這邊靠攏！這麼亮眼的日子，完全有理由用一頓精緻好料替自己舉杯慶祝。`,
          `紅盤大漲 ${ptsText} 的喜氣不能浪費——賺到的好心情，就該拿來換一頓讓嘴角上揚的難忘饗宴！`,
        ], spinCount),
      });
    } else if (market.mood === 'up') {
      themes.push({
        moodTag: `📈 台股紅盤 ${ptsText}`,
        headline: '穩穩向上的好日子，用美味放大這份小確幸',
        opener: `台股收紅 ${ptsText}，就像生活裡穩穩累積的好消息——今天值得替自己點上一道平常捨不得點的好菜！`,
      });
    } else if (market.mood === 'drop' || market.mood === 'down') {
      themes.push({
        moodTag: `🌿 盤勢回檔・療癒充電`,
        headline: '盤勢起起伏伏，但這頓飯是今天穩賺不賠的投資',
        opener: pickOne([
          `雖然台股短線回檔整理（${pctText}），但真正不會虧本的，是好好照顧此刻的自己——先吃頓療癒美食充飽電，好運很快就會回流！`,
          `市場偶爾需要深呼吸，你也是。把螢幕先關掉一小時，讓一頓溫柔的好味道替你把元氣補回來，明天一定會更順！`,
        ], spinCount),
      });
    } else {
      themes.push({
        moodTag: `✨ 台股平穩・日常靜好`,
        headline: '風平浪靜的日子，最適合為自己製造一點小浪漫',
        opener: `今天台股走勢平穩安靜，沒有大起大落的日子，就用一頓藏在口袋名單裡的好料理，替平凡的一天添上一抹亮光。`,
      });
    }
  }

  // Always include a timeless day/meal theme so we always have rich variety
  if (time.isFridayEvening) {
    themes.push({
      moodTag: '🥂 週五小週末',
      headline: '辛苦撐過這一週了，今晚把煩惱全部留在門外',
      opener: '終於來到週五夜晚！這一週的每一步你都走得很棒，今晚不需要理由，就用一頓好料迎接屬於自己的週末自由時光。',
    });
  } else if (time.isWeekend) {
    themes.push({
      moodTag: `🌿 ${time.weekdayLabel}${time.mealSlot}`,
      headline: '週末最棒的行程，就是不趕時間地吃一頓好飯',
      opener: `${time.weekdayLabel}的${time.mealSlot}時光就該慢下來，挑一間有故事的餐桌，把整個假日的幸福感都裝滿。`,
    });
  } else if (time.weekday === 1) {
    themes.push({
      moodTag: '💛 週一暖心打氣',
      headline: '用一頓好料理，溫柔開啟嶄新的一週',
      opener: '週一總是特別需要一點溫柔的儀式感——先用一餐讓人眼睛一亮的好味道替自己加油，這週一定會順順利利！',
    });
  } else {
    themes.push({
      moodTag: `✨ ${time.weekdayLabel}${time.mealSlot}靈感`,
      headline: '平凡日常裡，也值得替自己留一場小慶典',
      opener: `${time.weekdayLabel}的${time.mealSlot}不用再糾結要吃什麼了，命運已經替你選好一個溫柔的理由，出發去遇見好味道吧！`,
    });
  }

  // Rotate through themes naturally across consecutive spins (prioritizing holiday > weather/market on spin 1)
  const chosenTheme = themes[spinCount % themes.length];
  const highlight = buildRestaurantHighlight(item);

  return {
    moodTag: chosenTheme.moodTag,
    headline: chosenTheme.headline,
    reason: `${chosenTheme.opener}${highlight}`,
  };
}

export function spinGourmetRoulette(
  candidates: MergedRestaurant[],
  ctx: MoodContext,
  excludeKeys: Set<string>,
  spinCount: number
): RoulettePickResult | null {
  if (candidates.length === 0) return null;

  const freshPool = candidates.filter((c) => !excludeKeys.has(c.key));
  const activePool = freshPool.length > 0 ? freshPool : candidates;
  const winner = weightedPick(activePool, ctx);

  // Build 8 distinct slices for the brass wheel (repeat gracefully only if < 8 candidates)
  const sliceCount = 8;
  const others = candidates.filter((c) => c.key !== winner.key);
  const shuffledOthers = [...others].sort(() => Math.random() - 0.5);
  const wheelItems: MergedRestaurant[] = [];
  const winnerIndex = Math.floor(Math.random() * sliceCount);

  let otherPtr = 0;
  for (let i = 0; i < sliceCount; i++) {
    if (i === winnerIndex) {
      wheelItems.push(winner);
    } else if (shuffledOthers.length > 0) {
      wheelItems.push(shuffledOthers[otherPtr % shuffledOthers.length]);
      otherPtr++;
    } else {
      wheelItems.push(winner);
    }
  }

  const { headline, reason, moodTag } = buildRomanticReason(winner, ctx, spinCount);

  return {
    winner,
    wheelItems,
    winnerIndex,
    headline,
    reason,
    moodTag,
  };
}
