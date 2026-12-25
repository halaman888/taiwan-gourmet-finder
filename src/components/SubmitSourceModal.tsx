import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, ShieldCheck, X } from 'lucide-react';
import { TAIWAN_CITIES, PRICE_TIERS } from '../data/taiwanRegions';
import type { SourceType } from '../types';

export interface ExistingRestaurantSummary {
  key: string;
  name: string;
  city: string;
  district: string;
}

interface SubmitSourceModalProps {
  isOpen: boolean;
  defaultCity?: string;
  defaultDistrict?: string;
  isSignedIn: boolean;
  existingRestaurants: ExistingRestaurantSummary[];
  onOpenExisting?: (key: string) => void;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    city: string;
    district: string;
    cuisine: string;
    priceTier: 1 | 2 | 3 | 4;
    estimatedPriceRange: string;
    signatureDish: string;
    sourceType: SourceType;
    recommender: string;
    badge: string;
    proofUrl: string;
    reason: string;
  }) => Promise<void>;
}

function normalizeSubmitName(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/臺/g, '台')
    .replace(/[\(（\[【].*?[\)）\]】]/g, '')
    .replace(/[\s\-_・·。.,'"’‘`|｜\/\\&＆!！?？~～]/g, '')
    .trim();
}

function normalizeSubmitZh(raw: string): string {
  return normalizeSubmitName(raw).replace(/[^\u4e00-\u9fff]/g, '');
}

const SOURCE_OPTIONS: Array<{ value: SourceType; label: string; defaultBadge: string }> = [
  { value: 'michelin_star', label: '米其林星級餐廳', defaultBadge: '米其林星級' },
  { value: 'michelin_bib', label: '米其林必比登推介', defaultBadge: '必比登推介' },
  { value: 'michelin_selected', label: '米其林入選餐廳', defaultBadge: '米其林入選' },
  { value: 'curator_map', label: '美食家／主廚公開地圖清單', defaultBadge: '美食家清單' },
  { value: '500_dishes', label: '500盤得獎餐廳', defaultBadge: '500盤' },
  { value: '500_bowls', label: '500碗小吃評鑑', defaultBadge: '500碗' },
  { value: 'community', label: '媒體專訪／其他公信力評鑑', defaultBadge: '公開報導認證' },
];

export function SubmitSourceModal({
  isOpen,
  defaultCity,
  defaultDistrict,
  isSignedIn,
  existingRestaurants,
  onOpenExisting,
  onClose,
  onSubmit,
}: SubmitSourceModalProps) {
  const initialCity = defaultCity || '台北市';
  const initialCityObj = TAIWAN_CITIES.find((c) => c.name === initialCity) || TAIWAN_CITIES[0];

  const [name, setName] = useState('');
  const [city, setCity] = useState(initialCityObj.name);
  const [district, setDistrict] = useState(
    defaultDistrict && initialCityObj.districts.includes(defaultDistrict)
      ? defaultDistrict
      : initialCityObj.districts[0]
  );
  const [cuisine, setCuisine] = useState('台灣小吃');
  const [priceTier, setPriceTier] = useState<1 | 2 | 3 | 4>(2);
  const [signatureDish, setSignatureDish] = useState('');
  const [sourceType, setSourceType] = useState<SourceType>('curator_map');
  const [recommender, setRecommender] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [reason, setReason] = useState('');
  const [confirmNotDuplicate, setConfirmNotDuplicate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const similarExisting = useMemo(() => {
    const qFull = normalizeSubmitName(name);
    const qZh = normalizeSubmitZh(name);
    if (qFull.length < 2) return [];
    const matches: ExistingRestaurantSummary[] = [];
    for (const r of existingRestaurants) {
      if (r.city !== city && r.city !== '台灣') continue;
      const rFull = normalizeSubmitName(r.name);
      const rZh = normalizeSubmitZh(r.name);
      const isMatch =
        (qFull.length >= 2 && rFull === qFull) ||
        (qZh.length >= 2 && rZh === qZh) ||
        (qZh.length >= 3 && rZh.length >= 3 && (rZh.includes(qZh) || qZh.includes(rZh)));
      if (isMatch) {
        matches.push(r);
        if (matches.length >= 3) break;
      }
    }
    return matches;
  }, [name, city, existingRestaurants]);

  if (!isOpen) return null;

  const selectedCityObj = TAIWAN_CITIES.find((c) => c.name === city) || TAIWAN_CITIES[0];

  const handleCityChange = (nextCity: string) => {
    setCity(nextCity);
    setConfirmNotDuplicate(false);
    const found = TAIWAN_CITIES.find((c) => c.name === nextCity);
    setDistrict(found?.districts[0] || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedRecommender = recommender.trim();
    const trimmedUrl = proofUrl.trim();
    const trimmedReason = reason.trim();

    if (!trimmedName || trimmedName.length > 120) {
      setError('請輸入餐廳名稱（最多 120 字）。');
      return;
    }
    if (similarExisting.length > 0 && !confirmNotDuplicate) {
      setError('站內似乎已收錄這間餐廳，請先確認下方相似名單，或勾選確認為不同分店後再送出。');
      return;
    }
    if (!trimmedRecommender || trimmedRecommender.length > 80) {
      setError('請填寫推薦者或公信力評鑑出處（例如：500碗 2026、某某美食家清單）。');
      return;
    }
    if (!/^https?:\/\/[^\s]+$/i.test(trimmedUrl) || trimmedUrl.length > 500) {
      setError('請提供可點擊查證的出處網址（須為 https:// 或 http:// 開頭）。');
      return;
    }
    if (!trimmedReason || trimmedReason.length > 260) {
      setError('請簡短說明推薦理由或入選亮點（最多 260 字）。');
      return;
    }

    const tierInfo = PRICE_TIERS.find((p) => p.tier === priceTier)!;
    const sourceMeta = SOURCE_OPTIONS.find((s) => s.value === sourceType)!;

    setSubmitting(true);
    try {
      await onSubmit({
        name: trimmedName,
        city,
        district,
        cuisine: cuisine.trim() || '精選料理',
        priceTier,
        estimatedPriceRange: tierInfo.rangeText,
        signatureDish: signatureDish.trim(),
        sourceType,
        recommender: trimmedRecommender,
        badge: sourceMeta.defaultBadge,
        proofUrl: trimmedUrl,
        reason: trimmedReason,
      });
      setName('');
      setSignatureDish('');
      setRecommender('');
      setProofUrl('');
      setReason('');
      setConfirmNotDuplicate(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '送出失敗，請稍後再試。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="submit-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 id="submit-modal-title" className="modal-title">
              投稿權威美食與出處證明
            </h2>
            <p className="modal-subtitle">
              所有投稿皆須附上可點擊查證的出處網址，讓美食推薦有憑有據。
            </p>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="關閉">
            <X size={20} />
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          {error && (
            <div className="inline-alert" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div className="form-grid-2">
            <label className="form-field">
              <span>餐廳名稱 *</span>
              <input
                type="text"
                required
                maxLength={120}
                placeholder="例如：阜杭豆漿、鼎泰豐信義店"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setConfirmNotDuplicate(false);
                }}
              />
            </label>
            <label className="form-field">
              <span>料理類型 *</span>
              <input
                type="text"
                required
                maxLength={40}
                placeholder="例如：台灣小吃、日本料理、台菜"
                value={cuisine}
                onChange={(e) => setCuisine(e.target.value)}
              />
            </label>
          </div>

          {similarExisting.length > 0 && (
            <div className="inline-alert inline-alert-info" role="status" style={{ marginBottom: 4 }}>
              <Info size={16} />
              <div className="inline-alert-text" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
                <span>站內已有相似名稱的餐廳，避免重複新增：</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {similarExisting.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      className="retry-link-btn"
                      onClick={() => {
                        onClose();
                        onOpenExisting?.(m.key);
                      }}
                    >
                      查看「{m.name}」（{m.city}
                      {m.district ? `・${m.district}` : ''}）
                    </button>
                  ))}
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={confirmNotDuplicate}
                    onChange={(e) => setConfirmNotDuplicate(e.target.checked)}
                  />
                  確認這是一間不同的分店或不同餐廳，仍要新增
                </label>
              </div>
            </div>
          )}

          <div className="form-grid-3">
            <label className="form-field">
              <span>台灣縣市 *</span>
              <select value={city} onChange={(e) => handleCityChange(e.target.value)}>
                {TAIWAN_CITIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>行政區 *</span>
              <select value={district} onChange={(e) => setDistrict(e.target.value)}>
                {selectedCityObj.districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>價位區間 *</span>
              <select
                value={priceTier}
                onChange={(e) => setPriceTier(Number(e.target.value) as 1 | 2 | 3 | 4)}
              >
                {PRICE_TIERS.map((p) => (
                  <option key={p.tier} value={p.tier}>
                    {p.symbol} {p.label}（{p.rangeText}）
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="form-field">
            <span>招牌必點菜色（選填）</span>
            <input
              type="text"
              maxLength={160}
              placeholder="例如：招牌滷肉飯、黃金雞燉湯"
              value={signatureDish}
              onChange={(e) => setSignatureDish(e.target.value)}
            />
          </label>

          <div className="form-divider">
            <ShieldCheck size={15} /> 公信力出處資訊（必填）
          </div>

          <div className="form-grid-2">
            <label className="form-field">
              <span>出處類型 *</span>
              <select
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as SourceType)}
              >
                {SOURCE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>推薦者／評鑑單位 *</span>
              <input
                type="text"
                required
                maxLength={80}
                placeholder="例如：葉穎儒美食清單、500碗 2026"
                value={recommender}
                onChange={(e) => setRecommender(e.target.value)}
              />
            </label>
          </div>

          <label className="form-field">
            <span>可驗證出處證明連結（URL）*</span>
            <input
              type="url"
              required
              maxLength={500}
              placeholder="https://guide.michelin.com/tw/zh_TW/... 或 Google 地圖清單／報導連結"
              value={proofUrl}
              onChange={(e) => setProofUrl(e.target.value)}
            />
          </label>

          <label className="form-field">
            <span>推薦理由／評語摘要 *</span>
            <textarea
              required
              rows={3}
              maxLength={260}
              placeholder="簡述為何這間店獲得推薦、特色菜色或獲獎年份…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>

          <div className="modal-footer">
            <span className="modal-auth-hint">
              {isSignedIn
                ? '已使用 Google 帳號登入，送出後將立即公開於名錄。'
                : '點擊送出時將請你使用 Google 帳號登入以建立可追溯的投稿紀錄。'}
            </span>
            <div className="modal-footer-btns">
              <button type="button" className="btn-secondary" onClick={onClose}>
                取消
              </button>
              <button type="submit" className="btn-primary" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 size={15} className="spin" /> 儲存中…
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={15} /> 確認並公開推薦
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
