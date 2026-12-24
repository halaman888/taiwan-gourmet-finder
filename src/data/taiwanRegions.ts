export interface TaiwanCity {
  name: string;
  regionGroup: '北部' | '中部' | '南部' | '東部' | '離島';
  center: { lat: number; lng: number };
  districts: string[];
}

export const TAIWAN_CITIES: TaiwanCity[] = [
  {
    name: '台北市',
    regionGroup: '北部',
    center: { lat: 25.033, lng: 121.5654 },
    districts: [
      '中正區', '大同區', '中山區', '松山區', '大安區', '萬華區',
      '信義區', '士林區', '北投區', '內湖區', '南港區', '文山區',
    ],
  },
  {
    name: '新北市',
    regionGroup: '北部',
    center: { lat: 25.012, lng: 121.4657 },
    districts: [
      '板橋區', '三重區', '中和區', '永和區', '新莊區', '新店區',
      '樹林區', '鶯歌區', '三峽區', '淡水區', '汐止區', '瑞芳區',
      '土城區', '蘆洲區', '五股區', '泰山區', '林口區', '深坑區',
      '石碇區', '坪林區', '三芝區', '石門區', '八里區', '平溪區',
      '雙溪區', '貢寮區', '金山區', '萬里區', '烏來區',
    ],
  },
  {
    name: '基隆市',
    regionGroup: '北部',
    center: { lat: 25.1276, lng: 121.7392 },
    districts: ['仁愛區', '信義區', '中正區', '中山區', '安樂區', '暖暖區', '七堵區'],
  },
  {
    name: '桃園市',
    regionGroup: '北部',
    center: { lat: 24.9936, lng: 121.301 },
    districts: [
      '桃園區', '中壢區', '平鎮區', '八德區', '楊梅區', '蘆竹區',
      '大溪區', '龍潭區', '龜山區', '大園區', '觀音區', '新屋區', '復興區',
    ],
  },
  {
    name: '新竹市',
    regionGroup: '北部',
    center: { lat: 24.8138, lng: 120.9675 },
    districts: ['東區', '北區', '香山區'],
  },
  {
    name: '新竹縣',
    regionGroup: '北部',
    center: { lat: 24.8387, lng: 121.0177 },
    districts: [
      '竹北市', '竹東鎮', '新埔鎮', '關西鎮', '湖口鄉', '新豐鄉',
      '芎林鄉', '橫山鄉', '北埔鄉', '寶山鄉', '峨眉鄉', '尖石鄉', '五峰鄉',
    ],
  },
  {
    name: '苗栗縣',
    regionGroup: '中部',
    center: { lat: 24.5602, lng: 120.8214 },
    districts: [
      '苗栗市', '頭份市', '竹南鎮', '後龍鎮', '通霄鎮', '苑裡鎮',
      '卓蘭鎮', '造橋鄉', '西湖鄉', '頭屋鄉', '公館鄉', '銅鑼鄉',
      '三義鄉', '大湖鄉', '獅潭鄉', '三灣鄉', '南庄鄉', '泰安鄉',
    ],
  },
  {
    name: '台中市',
    regionGroup: '中部',
    center: { lat: 24.1477, lng: 120.6736 },
    districts: [
      '中區', '東區', '南區', '西區', '北區', '北屯區', '西屯區', '南屯區',
      '太平區', '大里區', '霧峰區', '烏日區', '豐原區', '后里區', '石岡區',
      '東勢區', '和平區', '新社區', '潭子區', '大雅區', '神岡區', '大肚區',
      '沙鹿區', '龍井區', '梧棲區', '清水區', '大甲區', '外埔區', '大安區',
    ],
  },
  {
    name: '彰化縣',
    regionGroup: '中部',
    center: { lat: 24.0518, lng: 120.5161 },
    districts: [
      '彰化市', '鹿港鎮', '和美鎮', '線西鄉', '伸港鄉', '福興鄉', '秀水鄉',
      '花壇鄉', '芬園鄉', '員林市', '溪湖鎮', '田中鎮', '大村鄉', '埔鹽鄉',
      '埔心鄉', '永靖鄉', '社頭鄉', '二水鄉', '北斗鎮', '二林鎮', '田尾鄉',
      '埤頭鄉', '芳苑鄉', '大城鄉', '竹塘鄉', '溪州鄉',
    ],
  },
  {
    name: '南投縣',
    regionGroup: '中部',
    center: { lat: 23.9157, lng: 120.6639 },
    districts: [
      '南投市', '埔里鎮', '草屯鎮', '竹山鎮', '集集鎮', '名間鄉',
      '鹿谷鄉', '中寮鄉', '魚池鄉', '國姓鄉', '水里鄉', '信義鄉', '仁愛鄉',
    ],
  },
  {
    name: '雲林縣',
    regionGroup: '中部',
    center: { lat: 23.7092, lng: 120.4313 },
    districts: [
      '斗六市', '斗南鎮', '虎尾鎮', '西螺鎮', '土庫鎮', '北港鎮',
      '古坑鄉', '大埤鄉', '莿桐鄉', '林內鄉', '二崙鄉', '崙背鄉',
      '麥寮鄉', '東勢鄉', '褒忠鄉', '臺西鄉', '元長鄉', '四湖鄉', '口湖鄉', '水林鄉',
    ],
  },
  {
    name: '嘉義市',
    regionGroup: '南部',
    center: { lat: 23.4801, lng: 120.4491 },
    districts: ['東區', '西區'],
  },
  {
    name: '嘉義縣',
    regionGroup: '南部',
    center: { lat: 23.4518, lng: 120.2555 },
    districts: [
      '太保市', '朴子市', '布袋鎮', '大林鎮', '民雄鄉', '溪口鄉',
      '新港鄉', '六腳鄉', '東石鄉', '義竹鄉', '鹿草鄉', '水上鄉',
      '中埔鄉', '竹崎鄉', '梅山鄉', '番路鄉', '大埔鄉', '阿里山鄉',
    ],
  },
  {
    name: '台南市',
    regionGroup: '南部',
    center: { lat: 22.9999, lng: 120.2269 },
    districts: [
      '中西區', '東區', '南區', '北區', '安平區', '安南區', '永康區', '歸仁區',
      '新化區', '左鎮區', '玉井區', '楠西區', '南化區', '仁德區', '關廟區',
      '龍崎區', '官田區', '麻豆區', '佳里區', '西港區', '七股區', '將軍區',
      '學甲區', '北門區', '新營區', '後壁區', '白河區', '東山區', '六甲區',
      '下營區', '柳營區', '鹽水區', '善化區', '大內區', '山上區', '新市區', '安定區',
    ],
  },
  {
    name: '高雄市',
    regionGroup: '南部',
    center: { lat: 22.6273, lng: 120.3014 },
    districts: [
      '楠梓區', '左營區', '鼓山區', '三民區', '鹽埕區', '前金區', '新興區', '苓雅區',
      '前鎮區', '旗津區', '小港區', '鳳山區', '林園區', '大寮區', '大樹區', '大社區',
      '仁武區', '鳥松區', '岡山區', '橋頭區', '燕巢區', '田寮區', '阿蓮區', '路竹區',
      '湖內區', '茄萣區', '永安區', '彌陀區', '梓官區', '旗山區', '美濃區', '六龜區',
      '甲仙區', '杉林區', '內門區', '茂林區', '桃源區', '那瑪夏區',
    ],
  },
  {
    name: '屏東縣',
    regionGroup: '南部',
    center: { lat: 22.6762, lng: 120.4929 },
    districts: [
      '屏東市', '潮州鎮', '東港鎮', '恆春鎮', '萬丹鄉', '長治鄉', '麟洛鄉', '九如鄉',
      '里港鄉', '鹽埔鄉', '高樹鄉', '萬巒鄉', '內埔鄉', '竹田鄉', '新埤鄉', '枋寮鄉',
      '新園鄉', '崁頂鄉', '林邊鄉', '南州鄉', '佳冬鄉', '琉球鄉', '車城鄉', '滿州鄉',
      '枋山鄉', '三地門鄉', '霧臺鄉', '瑪家鄉', '泰武鄉', '來義鄉', '春日鄉', '獅子鄉', '牡丹鄉',
    ],
  },
  {
    name: '宜蘭縣',
    regionGroup: '東部',
    center: { lat: 24.757, lng: 121.753 },
    districts: [
      '宜蘭市', '羅東鎮', '蘇澳鎮', '頭城鎮', '礁溪鄉', '壯圍鄉',
      '員山鄉', '冬山鄉', '五結鄉', '三星鄉', '大同鄉', '南澳鄉',
    ],
  },
  {
    name: '花蓮縣',
    regionGroup: '東部',
    center: { lat: 23.9872, lng: 121.6015 },
    districts: [
      '花蓮市', '鳳林鎮', '玉里鎮', '新城鄉', '吉安鄉', '壽豐鄉',
      '光復鄉', '豐濱鄉', '瑞穗鄉', '富里鄉', '秀林鄉', '萬榮鄉', '卓溪鄉',
    ],
  },
  {
    name: '台東縣',
    regionGroup: '東部',
    center: { lat: 22.7583, lng: 121.1444 },
    districts: [
      '臺東市', '成功鎮', '關山鎮', '卑南鄉', '鹿野鄉', '池上鄉', '東河鄉', '長濱鄉',
      '太麻里鄉', '大武鄉', '綠島鄉', '海端鄉', '延平鄉', '金峰鄉', '達仁鄉', '蘭嶼鄉',
    ],
  },
  {
    name: '澎湖縣',
    regionGroup: '離島',
    center: { lat: 23.5712, lng: 119.5793 },
    districts: ['馬公市', '湖西鄉', '白沙鄉', '西嶼鄉', '望安鄉', '七美鄉'],
  },
  {
    name: '金門縣',
    regionGroup: '離島',
    center: { lat: 24.4321, lng: 118.3171 },
    districts: ['金城鎮', '金湖鎮', '金沙鎮', '金寧鄉', '烈嶼鄉', '烏坵鄉'],
  },
  {
    name: '連江縣',
    regionGroup: '離島',
    center: { lat: 26.1505, lng: 119.9499 },
    districts: ['南竿鄉', '北竿鄉', '莒光鄉', '東引鄉'],
  },
];

export const PRICE_TIERS: Array<{
  tier: 1 | 2 | 3 | 4;
  symbol: string;
  label: string;
  rangeText: string;
  googleEnum: string;
}> = [
  { tier: 1, symbol: '$', label: '平價小吃', rangeText: '約 NT$300 以下', googleEnum: 'PRICE_LEVEL_INEXPENSIVE' },
  { tier: 2, symbol: '$$', label: '日常聚餐', rangeText: '約 NT$300–800', googleEnum: 'PRICE_LEVEL_MODERATE' },
  { tier: 3, symbol: '$$$', label: '精緻餐飲', rangeText: '約 NT$800–2,000', googleEnum: 'PRICE_LEVEL_EXPENSIVE' },
  { tier: 4, symbol: '$$$$', label: '頂級饗宴', rangeText: '約 NT$2,000 以上', googleEnum: 'PRICE_LEVEL_VERY_EXPENSIVE' },
];

export const SOURCE_META: Record<
  string,
  { label: string; shortLabel: string; colorClass: string; defaultUrl: string }
> = {
  michelin_star: {
    label: '米其林星級',
    shortLabel: '米其林星級',
    colorClass: 'badge-crimson',
    defaultUrl: 'https://guide.michelin.com/tw/zh_TW/article/michelin-guide-ceremony/taiwan-full-list',
  },
  michelin_bib: {
    label: '必比登推介',
    shortLabel: '必比登推介',
    colorClass: 'badge-terracotta',
    defaultUrl: 'https://guide.michelin.com/tw/zh_TW/article/michelin-guide-ceremony/taiwan-2026-bib-gourmand-list',
  },
  michelin_selected: {
    label: '米其林入選',
    shortLabel: '米其林入選',
    colorClass: 'badge-stone',
    defaultUrl: 'https://guide.michelin.com/tw/zh_TW/article/michelin-guide-ceremony/taiwan-full-list',
  },
  curator_map: {
    label: '葉穎儒美食清單',
    shortLabel: '葉穎儒清單',
    colorClass: 'badge-forest',
    defaultUrl:
      'https://www.google.com/maps/@/data=!3m1!4b1!4m2!11m1!2s1_7zpX4MdzAzI7ReB3TW64xIOXM_7Q!18m1!1e1',
  },
  '500_dishes': {
    label: '500盤得獎',
    shortLabel: '500盤',
    colorClass: 'badge-amber',
    defaultUrl: 'https://500times.udn.com/wtimes/story/122412/9754110',
  },
  '500_bowls': {
    label: '500碗小吃',
    shortLabel: '500碗',
    colorClass: 'badge-amber',
    defaultUrl: 'https://500times.udn.com/wtimes/story/123497/9547367',
  },
  community: {
    label: '社群驗證投稿',
    shortLabel: '社群驗證',
    colorClass: 'badge-slate',
    defaultUrl: '',
  },
};

export function getCityCenter(cityName: string): { lat: number; lng: number } {
  const found = TAIWAN_CITIES.find((c) => c.name === cityName);
  return found ? found.center : { lat: 23.97565, lng: 120.9738819 };
}

export function normalizeCityName(input: string): string {
  return input.replace(/^臺/, '台').trim();
}
