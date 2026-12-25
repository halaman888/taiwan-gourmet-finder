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
  /法式|法國|無菜單|壽司|割烹|懷石|牛排|鐵板燒|餐酒|義式|粵菜|燒肉|精緻|時尚|米其林|私廚|酒館|歐陸|天婦羅|海鮮/;
const STROLL_RE =
  /咖啡|早午餐|甜點|冰|豆花|烘焙|麵包|茶|小吃|涼麵|輕食|義大利麵|漢堡|拉麵/;

export function isUpscaleRestaurant(item: MergedRestaurant): boolean {
  const tier = item.liveGoogle?.priceTier || item.priceTier;
  if (tier >= 3) return true;
  if (item.sourceTypes.includes('michelin_star')) return true;
  return CELEBRATION_RE.test(item.cuisine || '') && tier >= 2;
}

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
  const upscale = isUpscaleRestaurant(item);
  const tier = item.liveGoogle?.priceTier || item.priceTier;

  const isBigCelebration = Boolean(time.holiday) || market?.mood === 'surge';
  const isMildCelebration = time.isFridayEvening || market?.mood === 'up';

  // Celebration days (Christmas / Valentine / NYE / TAIEX surge >= +1%) strongly elevate Fine Dining & $$$-$$$$ spots
  if (isBigCelebration) {
    if (item.sourceTypes.includes('michelin_star')) weight *= 7.5;
    else if (tier >= 4) weight *= 6.5;
    else if (tier === 3 || (upscale && item.sourceTypes.includes('500_dishes'))) weight *= 5.0;
    else if (upscale) weight *= 3.5;
    else if (tier === 1) weight *= 0.35;
  } else if (isMildCelebration) {
    if (item.sourceTypes.includes('michelin_star') || tier >= 3) weight *= 2.6;
    else if (upscale) weight *= 1.8;
  }

  // Weather signals (gentle multiplier so rain doesn't override Christmas + stock surge!)
  if (
    weather?.condition === 'rainy' ||
    weather?.condition === 'cool' ||
    (weather?.tempC !== null && weather !== null && weather.tempC <= 18)
  ) {
    if (WARM_COMFORT_RE.test(text)) {
      weight *= isBigCelebration ? 1.25 : 2.1;
    }
  }
  if (weather?.condition === 'sunny' || weather?.condition === 'warm') {
    if (STROLL_RE.test(text)) weight *= 1.5;
  }

  // Market dip or Monday blues: elevate warm comfort / Bib Gourmand / 500 Bowls
  if (!isBigCelebration && (market?.mood === 'drop' || market?.mood === 'down' || time.weekday === 1)) {
    if (
      WARM_COMFORT_RE.test(text) ||
      item.sourceTypes.includes('michelin_bib') ||
      item.sourceTypes.includes('500_bowls')
    ) {
      weight *= 2.0;
    }
  }

  if (item.sources.length >= 2) weight *= 1.25;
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

function buildRestaurantHighlight(item: MergedRestaurant, upscale: boolean): string {
  const placeText = item.district ? `${item.city}${item.district}` : item.city;
  const primaryBadge = item.sources[0]?.badge;
  const dish = item.signatureDish?.trim();

  if (dish && primaryBadge) {
    return upscale
      ? `位在${placeText}、榮獲「${primaryBadge}」肯定的「${item.name}」，招牌「${dish}」正適合此刻舉杯細細品味。`
      : `位在${placeText}、名列「${primaryBadge}」的「${item.name}」，點上一份招牌「${dish}」，就是最讓人滿足的踏實好味道。`;
  }
  if (primaryBadge) {
    return upscale
      ? `位在${placeText}、名列「${primaryBadge}」的「${item.name}」，把今晚這張餐桌交給它，一定會成為值得珍藏的漂亮回憶。`
      : `位在${placeText}、獲得「${primaryBadge}」肯定的「${item.name}」，沒有多餘距離感，吃完心裡會暖暖的很舒服。`;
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
  const upscale = isUpscaleRestaurant(item);
  const tempText = weather?.tempC !== null && weather?.tempC !== undefined ? `${weather.tempC}°C` : '';
  const cityLabel = weather?.city || (item.city !== '台灣' ? item.city : '台北');

  type ThemeOption = { moodTag: string; headline: string; opener: string };
  const themes: ThemeOption[] = [];

  // 1. Holiday theme (tailored to upscale vs casual!)
  if (time.holiday) {
    if (upscale) {
      themes.push({
        moodTag: `✨ ${time.holiday}饗宴`,
        headline: `${time.holiday}的微醺與儀式感，就從這張餐桌開始`,
        opener: `今天是${time.holiday}，空氣裡本來就該多一點燈火、香氣與期待——大方預約一頓講究的饗宴，好好犒賞努力了一整年的自己。`,
      });
    } else {
      themes.push({
        moodTag: `✨ ${time.holiday}暖心版`,
        headline: `誰說${time.holiday}不能吃得輕鬆又踏實？`,
        opener: `今天是${time.holiday}${tempText ? `、外頭 ${tempText}` : ''}，比起拘謹排場，有時候和喜歡的人一起坐進懂味的巷弄名店、大口吃上熱騰騰的好料，反而才是最不浮誇、最放鬆的過節幸福！`,
      });
    }
  }

  // 2. Market theme (tailored to upscale vs casual!)
  if (market) {
    const sign = market.change >= 0 ? '+' : '';
    const pctText = `${sign}${market.changePct.toFixed(2)}%`;
    const ptsText = `${sign}${Math.round(market.change).toLocaleString()} 點`;

    if (market.mood === 'surge') {
      if (upscale) {
        themes.push({
          moodTag: `📈 台股大漲 ${ptsText} (${pctText})`,
          headline: '大盤紅通通的慶功日，今天就該大方升級犒賞自己！',
          opener: pickOne([
            `台股加權大漲 ${ptsText}（${pctText}），好運正往你這邊靠攏！這麼亮眼的日子，完全有理由訂下一席精緻餐桌，替自己的好眼光舉杯慶祝。`,
            `紅盤大漲 ${ptsText} 的喜氣不能浪費——賺到的好心情，就該拿來換一場讓味蕾驚艷的難忘饗宴！`,
          ], spinCount),
        });
      } else {
        themes.push({
          moodTag: `📈 台股大漲 ${ptsText}・內行加菜`,
          headline: '大盤大漲固然開心，懂吃的人連慶祝都很有品味',
          opener: `台股大漲 ${ptsText}（${pctText}），但真正懂生活的人才知道——不必張揚排場，走進一間讓老饕念念不忘的實力派名店、想點的小菜全部豪邁加點一輪，才是最過癮的慶祝！`,
        });
      }
    } else if (market.mood === 'up') {
      themes.push({
        moodTag: `📈 台股紅盤 ${ptsText}`,
        headline: '穩穩向上的好日子，用美味放大這份小確幸',
        opener: upscale
          ? `台股收紅 ${ptsText}，就像生活裡穩穩累積的好消息——今天值得替自己挑一間更有儀式感的好餐廳！`
          : `台股收紅 ${ptsText}，把這份穩穩的好心情帶去吃一頓平實又講究的好料理，替今天畫上舒服的句點。`,
      });
    } else if (market.mood === 'drop' || market.mood === 'down') {
      themes.push({
        moodTag: `🌿 盤勢回檔・療癒充電`,
        headline: '盤勢起起伏伏，但這頓飯是今天穩賺不賠的投資',
        opener: upscale
          ? `雖然台股短線回檔整理（${pctText}），但越是這種時候越要對自己溫柔——把螢幕關掉，好好享受一頓精緻好料理，心穩了，好運自然很快回流！`
          : `雖然台股短線回檔（${pctText}），但真正不會虧本的，是好好照顧此刻的自己——先吃頓熱呼呼的療癒美食充飽電，明天一定會更順！`,
      });
    } else {
      themes.push({
        moodTag: `✨ 台股平穩・日常靜好`,
        headline: '風平浪靜的日子，最適合為自己製造一點小浪漫',
        opener: `今天台股走勢平穩安靜，沒有大起大落的日子，就用一頓藏在名單裡的好料理，替平凡的一天添上一抹亮光。`,
      });
    }
  }

  // 3. Weather theme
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
        opener: `${cityLabel}今天${tempText ? `約 ${tempText}` : '微涼舒適'}，微風吹起來剛剛好，最適合坐下來慢慢享受一頓暖心又暖胃的${time.mealSlot}。`,
      });
    } else if (weather.condition === 'sunny' || weather.condition === 'warm') {
      themes.push({
        moodTag: `☀️ ${cityLabel} ${tempText} ${weather.label}`.trim(),
        headline: '這麼好的天氣，值得走出去遇見一份驚喜',
        opener: `${cityLabel}今天是舒服的${weather.label}${tempText ? `（${tempText}）` : ''}，陽光這麼溫柔，別把好心情關在室內，出發去為今天加點美味吧！`,
      });
    } else {
      themes.push({
        moodTag: `⛅ ${cityLabel} ${tempText} ${weather.label}`.trim(),
        headline: '不刺眼的柔和天色，剛剛好適合慢慢吃一頓飯',
        opener: `${cityLabel}今天天色柔和${tempText ? `、氣溫 ${tempText}` : ''}，沒有趕路的壓力，正是讓味蕾好好放鬆享受的節奏。`,
      });
    }
  }

  // 4. Timeless day/meal theme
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

  const chosenTheme = themes[spinCount % themes.length];
  const highlight = buildRestaurantHighlight(item, upscale);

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

  // Sample 7 other wheel slices using mood weights too so the wheel visually reflects today's vibe!
  const sliceCount = 8;
  const remaining = candidates.filter((c) => c.key !== winner.key);
  const pickedOthers: MergedRestaurant[] = [];
  const tempPool = [...remaining];
  while (pickedOthers.length < sliceCount - 1 && tempPool.length > 0) {
    const next = weightedPick(tempPool, ctx);
    pickedOthers.push(next);
    const rmIdx = tempPool.findIndex((x) => x.key === next.key);
    if (rmIdx >= 0) tempPool.splice(rmIdx, 1);
  }

  const wheelItems: MergedRestaurant[] = [];
  const winnerIndex = Math.floor(Math.random() * sliceCount);
  let ptr = 0;
  for (let i = 0; i < sliceCount; i++) {
    if (i === winnerIndex) {
      wheelItems.push(winner);
    } else if (pickedOthers.length > 0) {
      wheelItems.push(pickedOthers[ptr % pickedOthers.length]);
      ptr++;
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
