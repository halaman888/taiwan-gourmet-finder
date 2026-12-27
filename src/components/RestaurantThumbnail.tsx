import React, { useState } from 'react';
import type { MergedRestaurant } from '../types';

interface RestaurantThumbnailProps {
  item: Pick<MergedRestaurant, 'name' | 'cuisine' | 'imageUrl' | 'sourceTypes' | 'priceTier'>;
  size?: 'card' | 'drawer';
  onClick?: () => void;
}

type ThemeKey =
  | 'japanese'
  | 'french'
  | 'italian'
  | 'asian_spice'
  | 'steak_bbq'
  | 'hotpot'
  | 'seafood'
  | 'chinese_cantonese'
  | 'taiwanese'
  | 'street_noodle'
  | 'vegetarian'
  | 'cafe_dessert'
  | 'fine_dining';

interface ThemeConfig {
  label: string;
  bgFrom: string;
  bgTo: string;
  accent: string;
  stroke: string;
  motif: ThemeKey;
}

const THEMES: Record<ThemeKey, ThemeConfig> = {
  japanese: {
    label: '日料',
    bgFrom: '#1C2634',
    bgTo: '#2E3D52',
    accent: '#D7BC84',
    stroke: '#F3E7CC',
    motif: 'japanese',
  },
  french: {
    label: '法式',
    bgFrom: '#4A1822',
    bgTo: '#7A1F2B',
    accent: '#E2C68D',
    stroke: '#FDF6E7',
    motif: 'french',
  },
  italian: {
    label: '義歐',
    bgFrom: '#3B2820',
    bgTo: '#6B4230',
    accent: '#E2C088',
    stroke: '#FAF0E1',
    motif: 'italian',
  },
  asian_spice: {
    label: '南洋',
    bgFrom: '#4B2819',
    bgTo: '#7D4226',
    accent: '#E9C88B',
    stroke: '#FDF3E3',
    motif: 'asian_spice',
  },
  steak_bbq: {
    label: '炙烤',
    bgFrom: '#2B1B18',
    bgTo: '#592B20',
    accent: '#DFB36B',
    stroke: '#FBEBD4',
    motif: 'steak_bbq',
  },
  hotpot: {
    label: '鍋物',
    bgFrom: '#54211D',
    bgTo: '#8C382B',
    accent: '#F0CFA0',
    stroke: '#FFF3E4',
    motif: 'hotpot',
  },
  seafood: {
    label: '海鮮',
    bgFrom: '#163542',
    bgTo: '#28596B',
    accent: '#D9C398',
    stroke: '#EAF5F8',
    motif: 'seafood',
  },
  chinese_cantonese: {
    label: '中菜',
    bgFrom: '#1B3A31',
    bgTo: '#2E5B4D',
    accent: '#DFC289',
    stroke: '#F4EFE4',
    motif: 'chinese_cantonese',
  },
  taiwanese: {
    label: '台菜',
    bgFrom: '#3B2F23',
    bgTo: '#6B5239',
    accent: '#E5C68B',
    stroke: '#FBF3E4',
    motif: 'taiwanese',
  },
  street_noodle: {
    label: '小吃',
    bgFrom: '#5C3924',
    bgTo: '#8F5A38',
    accent: '#F3D8A8',
    stroke: '#FFF5E6',
    motif: 'street_noodle',
  },
  vegetarian: {
    label: '蔬食',
    bgFrom: '#26422C',
    bgTo: '#426B4A',
    accent: '#DFCC99',
    stroke: '#F0F7EC',
    motif: 'vegetarian',
  },
  cafe_dessert: {
    label: '甜點',
    bgFrom: '#4A3128',
    bgTo: '#7A5243',
    accent: '#EED2A5',
    stroke: '#FDF3E7',
    motif: 'cafe_dessert',
  },
  fine_dining: {
    label: '精選',
    bgFrom: '#231E1B',
    bgTo: '#45372D',
    accent: '#D7BC84',
    stroke: '#F7EEDB',
    motif: 'fine_dining',
  },
};

function detectTheme(
  item: Pick<MergedRestaurant, 'name' | 'cuisine' | 'sourceTypes' | 'priceTier'>
): ThemeConfig {
  const text = `${item.cuisine || ''} ${item.name || ''}`;
  if (/壽司|鮨|割烹|懷石|天婦羅|日本|日式|拉麵|燒鳥|居酒屋|鰻魚|丼|烏龍|蕎麥/i.test(text)) {
    return THEMES.japanese;
  }
  if (/法式|法國|French|Bistro|餐酒|歐陸|當代料理/i.test(text)) {
    return THEMES.french;
  }
  if (/義式|義大利|披薩|Pizza|Pasta|地中海|西班牙|土耳其|葡萄牙|美式|西式|漢堡/i.test(text)) {
    return THEMES.italian;
  }
  if (/泰式|泰國|Thai|SUKHOTHAI|蘇可泰|越南|印尼|馬來|新加坡|肉骨茶|南洋|印度|韓式|韓國|韓食堂|咖哩/i.test(text)) {
    return THEMES.asian_spice;
  }
  if (/牛排|Steak|燒肉|和牛|炭烤|鐵板燒|煙燻|烤肉|Grill/i.test(text)) {
    return THEMES.steak_bbq;
  }
  if (/火鍋|麻辣|涮涮鍋|羊肉爐|薑母|鍋物|湯鍋|酸菜白肉/i.test(text)) {
    return THEMES.hotpot;
  }
  if (/海鮮|海產|蟳|蟹|漁|魚丸|虱目魚|蚵|生魚片/i.test(text)) {
    return THEMES.seafood;
  }
  if (/粵菜|潮粵|港式|港點|茶餐廳|川菜|湘菜|江浙|京菜|中菜|中式|點心|小籠包|私廚|北京烤鴨|烤鴨|陝西|上海/i.test(text)) {
    return THEMES.chinese_cantonese;
  }
  if (/蔬食|素食|素/i.test(text)) {
    return THEMES.vegetarian;
  }
  if (/甜點|甜品|咖啡|Café|Cafe|Coffee|烘焙|麵包|冰|豆花|芋圓|麻糬|茶館|茶樓|蛋糕|派/i.test(text)) {
    return THEMES.cafe_dessert;
  }
  if (/台菜|客家|酒家菜|熱炒|家常菜|台灣料理/i.test(text)) {
    return THEMES.taiwanese;
  }
  // Only classify as street food when it matches real street/noodle terms (never matching "飯店" or upscale T3/T4 venues)
  const textWithoutHotel = text.replace(/(大飯店|飯店|酒店)/g, '');
  if (
    item.priceTier <= 2 &&
    /小吃|牛肉麵|陽春麵|意麵|切仔麵|乾麵|拉麵|麵線|麵店|麵攤|滷肉飯|肉燥飯|魯肉飯|鴨肉飯|雞肉飯|控肉飯|焢肉飯|排骨飯|燒肉飯|油飯|炒飯|便當|清粥|鹹粥|肉圓|牛肉湯|米粉湯|魚湯|湯圓|刈包|黑輪|鵝肉|鴨肉|豬腳|豬心|潤餅|臭豆腐|水煎包|香腸|雞排|鹽酥雞|紅燒肉|米糕|碗粿|水餃|鍋貼|包子|饅頭|蛋餅|蔥油餅|涼麵/i.test(
      textWithoutHotel
    )
  ) {
    return THEMES.street_noodle;
  }
  if (
    item.sourceTypes.includes('michelin_star') ||
    item.priceTier >= 3 ||
    /大飯店|酒店|精緻料理|特色餐館|精選餐廳/.test(text)
  ) {
    return THEMES.fine_dining;
  }
  return THEMES.taiwanese;
}

function renderMotif(motif: ThemeKey, stroke: string, accent: string) {
  switch (motif) {
    case 'japanese':
      // Elegant nigiri + wooden geta + chopsticks
      return (
        <g stroke={stroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 44h28M22 48h20" stroke={accent} />
          <path d="M22 39c0-5 4.5-8.5 10-8.5s10 3.5 10 8.5c0 2.2-1.5 3.5-4 3.5H26c-2.5 0-4-1.3-4-3.5Z" />
          <path d="M26 32c2 1.8 4 3.8 5 6.5M32 31c2 1.8 3.8 4 4.5 6.5" stroke={accent} strokeWidth="1.2" />
          <line x1="17" y1="21" x2="47" y2="17" />
          <line x1="18" y1="25" x2="47" y2="23" stroke={accent} />
        </g>
      );
    case 'french':
    case 'fine_dining':
      // Fine dining cloche dome
      return (
        <g stroke={stroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="32" cy="19" r="2.5" stroke={accent} />
          <path d="M16 40c0-9.5 7.2-17 16-17s16 7.5 16 17" />
          <path d="M21 35c1.5-4.5 5-7.5 9.5-8.5" stroke={accent} strokeWidth="1.2" opacity="0.85" />
          <line x1="12" y1="41" x2="52" y2="41" />
          <path d="M18 45h28" stroke={accent} />
        </g>
      );
    case 'italian':
      // Wine glass + olive/fork accent
      return (
        <g stroke={stroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 16h16l-1.2 10.5c-.5 4.2-3.3 7-6.8 7s-6.3-2.8-6.8-7L24 16Z" />
          <path d="M25.5 24.5h13" stroke={accent} />
          <line x1="32" y1="33.5" x2="32" y2="46" />
          <line x1="25" y1="46" x2="39" y2="46" stroke={accent} />
        </g>
      );
    case 'asian_spice':
      // Southeast Asian lotus / aromatic spice bowl
      return (
        <g stroke={stroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M32 16c-3 4-4 8 0 12 4-4 3-8 0-12Z" stroke={accent} />
          <path d="M24 21c-1 4 1.5 7 6 8M40 21c1 4-1.5 7-6 8" stroke={accent} strokeWidth="1.2" />
          <path d="M16 32h32c0 7.5-6.5 13-16 13s-16-5.5-16-13Z" />
          <line x1="23" y1="47.5" x2="41" y2="47.5" stroke={accent} />
        </g>
      );
    case 'steak_bbq':
      // Subtle flame + grill marks
      return (
        <g stroke={stroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M32 15c3.5 4.5 8 8.5 8 14.5a8 8 0 0 1-16 0c0-3.2 1.8-6.2 4-8.5.4 2.2 1.6 3.5 3 3.5-.8-3.2-.4-6.2 1-9.5Z" />
          <path d="M32 28c1.8 2 3 3.8 3 6a3 3 0 0 1-6 0c0-1.6 1-3.4 3-6Z" stroke={accent} />
          <path d="M17 44h30M21 48h22" stroke={accent} />
        </g>
      );
    case 'hotpot':
      // Simmering earthenware pot + steam
      return (
        <g stroke={stroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M25 17c-1 2 1 3.5 0 5.5M32 15c-1 2 1 3.5 0 5.5M39 17c-1 2 1 3.5 0 5.5" stroke={accent} />
          <path d="M16 28h32v5c0 7-6.5 12-16 12s-16-5-16-12v-5Z" />
          <path d="M13 30h3M48 30h3" stroke={accent} />
          <line x1="22" y1="48" x2="42" y2="48" stroke={accent} />
        </g>
      );
    case 'seafood':
      // Stylized sea waves + scallop shell
      return (
        <g stroke={stroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 35c0-8.5 6.3-15 14-15s14 6.5 14 15c0 2.5-2.5 4.5-6 4.5H24c-3.5 0-6-2-6-4.5Z" />
          <path d="M32 20v19M25 22l5 17M39 22l-5 17" stroke={accent} strokeWidth="1.2" />
          <path d="M16 45c2.5-1.8 5.5-1.8 8 0s5.5 1.8 8 0 5.5-1.8 8 0 5.5 1.8 8 0" stroke={accent} />
        </g>
      );
    case 'chinese_cantonese':
      // Bamboo steamer + delicate steam
      return (
        <g stroke={stroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M26 16c-1 2 1 3 0 5M32 14c-1 2 1 3 0 5M38 16c-1 2 1 3 0 5" stroke={accent} />
          <rect x="17" y="25" width="30" height="8" rx="3" />
          <rect x="17" y="34" width="30" height="9" rx="3" />
          <line x1="22" y1="29" x2="42" y2="29" stroke={accent} />
          <line x1="22" y1="38.5" x2="42" y2="38.5" stroke={accent} />
        </g>
      );
    case 'vegetarian':
      // Botanical leaf
      return (
        <g stroke={stroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 45c1-16 11-26 26-27-1 15-10 25-26 27Z" />
          <path d="M18 46c6-7 14-15 24-23" stroke={accent} />
          <path d="M28 36v-6M34 30h-6" stroke={accent} strokeWidth="1.2" />
        </g>
      );
    case 'cafe_dessert':
      // Artisan teacup / espresso cup
      return (
        <g stroke={stroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M27 16c-1 1.8 1 3.2 0 5M34 15c-1 1.8 1 3.2 0 5" stroke={accent} />
          <path d="M18 25h22v10c0 5-4.5 8.5-11 8.5S18 40 18 35V25Z" />
          <path d="M40 27.5h3.5a3.5 3.5 0 0 1 0 7H40" stroke={accent} />
          <line x1="15" y1="47" x2="45" y2="47" stroke={accent} />
        </g>
      );
    case 'taiwanese':
    case 'street_noodle':
    default:
      // Warm ceramic bowl + chopsticks + steam
      return (
        <g stroke={stroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <line x1="22" y1="22" x2="46" y2="16" stroke={accent} />
          <line x1="23" y1="26" x2="46" y2="22" />
          <path d="M16 30h32c0 8.5-6.5 14-16 14S16 38.5 16 30Z" />
          <path d="M24 46.5h16" stroke={accent} />
        </g>
      );
  }
}

export function RestaurantThumbnail({ item, size = 'card', onClick }: RestaurantThumbnailProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const theme = detectTheme(item);
  const isStar = item.sourceTypes.includes('michelin_star');
  const hasPhoto = Boolean(item.imageUrl) && !imgFailed;

  const content = hasPhoto ? (
    <>
      <img
        src={item.imageUrl}
        alt={item.name}
        loading="lazy"
        decoding="async"
        className="rest-thumb-img"
        onError={() => setImgFailed(true)}
      />
      <span className="rest-thumb-photo-tag">實景</span>
    </>
  ) : (
    <div
      className="rest-thumb-art"
      style={{
        background: `linear-gradient(145deg, ${theme.bgFrom} 0%, ${theme.bgTo} 100%)`,
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className="rest-thumb-svg">
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="8"
          fill="none"
          stroke={theme.accent}
          strokeOpacity="0.28"
          strokeWidth="0.9"
        />
        {renderMotif(theme.motif, theme.stroke, theme.accent)}
      </svg>
      <span className="rest-thumb-label" style={{ color: theme.accent }}>
        {isStar ? '★ ' : ''}
        {theme.label}
      </span>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={`rest-thumb rest-thumb-${size} rest-thumb-clickable`}
        onClick={onClick}
        aria-label={`查看 ${item.name} 詳情`}
        title={hasPhoto ? `${item.name}（政府觀光開放實景照）` : `${item.name}（${item.cuisine}）`}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      className={`rest-thumb rest-thumb-${size}`}
      title={hasPhoto ? `${item.name}（政府觀光開放實景照）` : `${item.name}（${item.cuisine}）`}
    >
      {content}
    </div>
  );
}
