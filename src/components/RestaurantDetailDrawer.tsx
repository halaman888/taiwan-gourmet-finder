import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  Bookmark,
  Check,
  ChevronDown,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Info,
  Loader2,
  MapPin,
  MessageCircle,
  MessageSquareQuote,
  Phone,
  RefreshCw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type {
  LiveGooglePlaceData,
  MergedRestaurant,
  UserRestaurantReview,
} from '../types';
import { SOURCE_META } from '../data/taiwanRegions';
import { enrichRestaurantPlace } from '../services/placesClient';
import { CompactUserReviews } from './CompactUserReviews';
import { RestaurantThumbnail } from './RestaurantThumbnail';

interface RestaurantDetailDrawerProps {
  restaurant: MergedRestaurant | null;
  isBookmarked: boolean;
  canDelete: boolean;
  userReviews: UserRestaurantReview[];
  currentUserUid?: string;
  onClose: () => void;
  onToggleBookmark: (item: MergedRestaurant) => void;
  onDeleteSubmission: (curatedId: string) => void;
  onEnriched: (key: string, liveData: LiveGooglePlaceData) => void;
  onRequestSignIn: () => Promise<boolean>;
  onAddReview: (payload: {
    restaurantKey: string;
    restaurantName: string;
    rating: number;
    comment: string;
  }) => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
}

export function RestaurantDetailDrawer({
  restaurant,
  isBookmarked,
  canDelete,
  userReviews,
  currentUserUid,
  onClose,
  onToggleBookmark,
  onDeleteSubmission,
  onEnriched,
  onRequestSignIn,
  onAddReview,
  onDeleteReview,
}: RestaurantDetailDrawerProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showHours, setShowHours] = useState(false);
  const [showUserReviews, setShowUserReviews] = useState(false);
  const [fetchedTimeLabel, setFetchedTimeLabel] = useState<string | null>(null);
  const [copiedName, setCopiedName] = useState(false);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [failedPhotoNames, setFailedPhotoNames] = useState<Record<string, boolean>>({});
  const [staticHeroFailed, setStaticHeroFailed] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    src: string;
    caption: string;
    authorName?: string;
    authorUri?: string;
  } | null>(null);

  useEffect(() => {
    if (!restaurant) return;
    setError(null);
    setLoading(false);
    setShowHours(false);
    setShowUserReviews(false);
    setFetchedTimeLabel(null);
    setCopiedName(false);
    setCopiedAddress(false);
    setFailedPhotoNames({});
    setStaticHeroFailed(false);
    setLightboxPhoto(null);
  }, [restaurant?.key]);

  if (!restaurant) return null;

  const live = restaurant.liveGoogle;
  const effectiveTier = live?.priceTier || restaurant.priceTier;
  const priceDisplay = live?.priceRangeText || restaurant.estimatedPriceRange;
  const effectiveAddress = live?.formattedAddress || restaurant.address || '';

  const copyToClipboard = async (text: string, onSuccess: () => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onSuccess();
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        onSuccess();
      } finally {
        document.body.removeChild(ta);
      }
    }
  };

  const handleCopyName = () => {
    void copyToClipboard(restaurant.name, () => {
      setCopiedName(true);
      window.setTimeout(() => setCopiedName(false), 1800);
    });
  };

  const handleCopyAddress = () => {
    if (!effectiveAddress) return;
    void copyToClipboard(effectiveAddress, () => {
      setCopiedAddress(true);
      window.setTimeout(() => setCopiedAddress(false), 2000);
    });
  };

  const handleFetchLiveDetails = async (forceRetry = false) => {
    setError(null);
    setLoading(true);
    try {
      const fresh = await enrichRestaurantPlace({
        placeId: live?.placeId || restaurant.googlePlaceId,
        name: restaurant.name,
        city: restaurant.city,
        district: restaurant.district,
        forceRetry,
      });
      onEnriched(restaurant.key, fresh);
      const now = new Date();
      setFetchedTimeLabel(
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : '暫時無法查詢 Google 即時資訊。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="drawer-backdrop" onClick={onClose} role="presentation">
      <aside
        className="detail-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-restaurant-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <div className="drawer-header-with-thumb">
            <RestaurantThumbnail item={restaurant} size="drawer" />
            <div>
              <div className="drawer-eyebrow">
                {restaurant.city}
                {restaurant.district ? ` · ${restaurant.district}` : ''} · {restaurant.cuisine}
              </div>
              <div className="drawer-title-row">
                <h2 id="drawer-restaurant-title" className="drawer-title">
                  {restaurant.name}
                </h2>
                <button
                  type="button"
                  className={`drawer-copy-btn ${copiedName ? 'copied' : ''}`}
                  onClick={handleCopyName}
                  title="一鍵複製餐廳名稱"
                  aria-label="複製餐廳名稱"
                >
                  {copiedName ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedName ? '已複製' : '複製'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="drawer-header-actions">
            <button
              type="button"
              className={`bookmark-btn ${isBookmarked ? 'active' : ''}`}
              onClick={() => onToggleBookmark(restaurant)}
              aria-label={isBookmarked ? '移除收藏' : '加入收藏'}
            >
              <Bookmark size={18} fill={isBookmarked ? 'currentColor' : 'none'} />
            </button>
            <button type="button" className="icon-close-btn" onClick={onClose} aria-label="關閉詳情">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="drawer-body">
          {/* Live Google Real Photos Gallery (on-demand, never stored) OR Verified Static Public Cover Photo */}
          {(() => {
            const livePhotos = (live?.photos || []).filter((ph) => !failedPhotoNames[ph.name]);
            if (livePhotos.length > 0) {
              return (
                <section className="drawer-photo-gallery" aria-label="Google 實拍照片">
                  <div className="drawer-photo-header">
                    <span className="drawer-photo-title">Google 即時環境與料理實拍</span>
                    <span className="drawer-photo-count">{livePhotos.length} 張實拍</span>
                  </div>
                  <div className="drawer-photo-strip">
                    {livePhotos.map((ph, idx) => {
                      const src = `/api/places/photo?name=${encodeURIComponent(ph.name)}&w=800`;
                      return (
                        <figure key={ph.name} className="drawer-photo-card">
                          <button
                            type="button"
                            className="drawer-photo-btn"
                            onClick={() =>
                              setLightboxPhoto({
                                src,
                                caption: `${restaurant.name}（Google 實拍 #${idx + 1}）`,
                                authorName: ph.authorName,
                                authorUri: ph.authorUri,
                              })
                            }
                            aria-label={`放大查看 ${restaurant.name} 第 ${idx + 1} 張照片`}
                          >
                            <img
                              src={src}
                              alt={`${restaurant.name} 實拍照片 ${idx + 1}`}
                              loading="lazy"
                              decoding="async"
                              onError={() =>
                                setFailedPhotoNames((prev) => ({ ...prev, [ph.name]: true }))
                              }
                            />
                          </button>
                          {ph.authorName && (
                            <figcaption className="drawer-photo-credit">
                              {ph.authorUri ? (
                                <a
                                  href={ph.authorUri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  攝影：{ph.authorName}
                                </a>
                              ) : (
                                <span>攝影：{ph.authorName}</span>
                              )}
                            </figcaption>
                          )}
                        </figure>
                      );
                    })}
                  </div>
                </section>
              );
            }
            if (restaurant.imageUrl && !staticHeroFailed) {
              return (
                <section className="drawer-photo-gallery" aria-label="餐廳實景封面">
                  <div className="drawer-hero-photo">
                    <button
                      type="button"
                      className="drawer-photo-btn"
                      onClick={() =>
                        setLightboxPhoto({
                          src: restaurant.imageUrl!,
                          caption: `${restaurant.name}（官方／開放資料實景照）`,
                        })
                      }
                      aria-label={`放大查看 ${restaurant.name} 實景照`}
                    >
                      <img
                        src={restaurant.imageUrl}
                        alt={restaurant.name}
                        loading="lazy"
                        decoding="async"
                        onError={() => setStaticHeroFailed(true)}
                      />
                    </button>
                    <span className="drawer-hero-badge">官方／開放實景照</span>
                  </div>
                </section>
              );
            }
            return null;
          })()}

          {/* Soft Info / Error Banner */}
          {error && (
            <div className="inline-alert inline-alert-info" role="status">
              <Info size={16} />
              <div className="inline-alert-text">
                <span>{error}</span>
                <button
                  type="button"
                  className="retry-link-btn"
                  onClick={() => handleFetchLiveDetails(true)}
                >
                  <RefreshCw size={13} /> 重試查詢
                </button>
              </div>
              <button
                type="button"
                className="inline-alert-dismiss"
                onClick={() => setError(null)}
                aria-label="關閉提示"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {live?.businessStatus === 'CLOSED_PERMANENTLY' && (
            <div className="inline-alert" role="alert">
              <AlertCircle size={16} />
              <span>
                Google 地圖目前顯示此店家為「永久歇業」，系統將於下次凌晨 03:00 例行查核自動移出名錄。
              </span>
            </div>
          )}

          {live?.businessStatus === 'CLOSED_TEMPORARILY' && (
            <div className="inline-alert" role="alert">
              <AlertCircle size={16} />
              <span>Google 地圖目前顯示此店家為「暫停營業」，前往前建議先確認官方公告。</span>
            </div>
          )}

          {/* Google Summary Box */}
          <section className="drawer-section google-summary-box">
            <div className="section-label-row">
              <h3 className="drawer-section-title">Google 地圖即時評分與資訊</h3>
              {loading ? (
                <span className="loading-inline">
                  <Loader2 size={14} className="spin" /> 查詢即時資訊中…
                </span>
              ) : live?.loadedDetails ? (
                <button
                  type="button"
                  className="drawer-refresh-pill"
                  onClick={() => handleFetchLiveDetails(true)}
                  title="重新查詢最新 Google 即時星等與營業時間"
                >
                  <RefreshCw size={12} />
                  {fetchedTimeLabel ? `已於 ${fetchedTimeLabel} 更新` : '重新整理'}
                </button>
              ) : restaurant.mapsVerifiedStatus === 'OPERATIONAL' && restaurant.mapsVerifiedAt ? (
                <span className="drawer-verified-date">
                  已於 {restaurant.mapsVerifiedAt} 確認營業
                </span>
              ) : null}
            </div>

            <div className="drawer-metrics-grid">
              <div className="metric-card">
                <span className="metric-label">Google 星等</span>
                <div className="metric-value metric-stars">
                  <Star size={18} fill="#C58B2A" stroke="#C58B2A" />
                  {live?.rating !== undefined ? live.rating.toFixed(1) : '—'}
                </div>
              </div>
              <div className="metric-card">
                <span className="metric-label">Google 評論總數</span>
                <div className="metric-value">
                  {live?.userRatingCount !== undefined
                    ? `${live.userRatingCount.toLocaleString()} 則`
                    : '—'}
                </div>
              </div>
              <div className="metric-card">
                <span className="metric-label">價位標籤 / 均消</span>
                <div className="metric-value">
                  {!live?.priceTier &&
                  !live?.priceRangeText &&
                  restaurant.estimatedPriceRange === '均消依現場／Google 為準' ? (
                    <span className="metric-sub">{priceDisplay}</span>
                  ) : (
                    <>
                      {'$'.repeat(effectiveTier)}
                      <span className="metric-sub">{priceDisplay}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {live?.editorialSummary && (
              <p className="google-editorial">{live.editorialSummary}</p>
            )}

            <div className="drawer-info-list">
              {effectiveAddress ? (
                <div className="drawer-address-card">
                  <div className="drawer-address-head">
                    <span className="drawer-address-label">
                      <MapPin size={14} />
                      餐廳地址
                    </span>
                    <button
                      type="button"
                      className={`address-copy-pill ${copiedAddress ? 'copied' : ''}`}
                      onClick={handleCopyAddress}
                      title="複製餐廳地址"
                    >
                      {copiedAddress ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedAddress ? '已複製' : '複製地址'}</span>
                    </button>
                  </div>
                  <p className="drawer-address-text">{effectiveAddress}</p>
                </div>
              ) : null}
              {live?.nationalPhoneNumber && (
                <div className="info-row">
                  <Phone size={15} />
                  <span>{live.nationalPhoneNumber}</span>
                </div>
              )}
              {live?.weekdayDescriptions && live.weekdayDescriptions.length > 0 && (
                <div className="info-row info-hours">
                  <Clock size={15} />
                  <div className="hours-col">
                    <button
                      type="button"
                      className="hours-toggle-btn"
                      onClick={() => setShowHours((prev) => !prev)}
                    >
                      {typeof live.openNow === 'boolean' && (
                        <span className={`open-pill ${live.openNow ? 'open' : 'closed'}`}>
                          {live.openNow ? '目前營業中' : '目前休息'}
                        </span>
                      )}
                      <span>{showHours ? '收合營業時間 ▲' : '檢視一週營業時間 ▼'}</span>
                    </button>
                    {showHours && (
                      <ul className="hours-list">
                        {live.weekdayDescriptions.map((line, i) => (
                          <li key={i}>{line}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="drawer-external-actions">
              {!live?.loadedDetails && (
                <button
                  type="button"
                  className="btn-secondary-sm drawer-fetch-live-btn"
                  disabled={loading}
                  onClick={() => handleFetchLiveDetails(false)}
                >
                  {loading ? (
                    <>
                      <Loader2 size={14} className="spin" /> 查詢中…
                    </>
                  ) : (
                    <>
                      <RefreshCw size={14} /> 查詢即時星等・照片・營業時間
                    </>
                  )}
                </button>
              )}
              <a
                href={
                  live?.googleMapsUri ||
                  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    `${restaurant.name} ${restaurant.city}${restaurant.district}`
                  )}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary-sm"
              >
                在 Google 地圖開啟與導航 <ExternalLink size={14} />
              </a>
              {live?.websiteUri && (
                <a
                  href={live.websiteUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary-sm"
                >
                  <Globe size={14} /> 官方網站
                </a>
              )}
            </div>
          </section>

          {/* Authoritative Sources Section */}
          <section className="drawer-section">
            <h3 className="drawer-section-title">
              <Award size={16} /> 公信力推薦出處與證明
            </h3>
            {restaurant.signatureDish && (
              <p className="drawer-signature">
                <strong>必點／招牌特色：</strong>
                {restaurant.signatureDish}
              </p>
            )}
            {restaurant.sources.length > 0 ? (
              <div className="drawer-sources-list">
                {restaurant.sources.map((src, idx) => {
                  const meta = SOURCE_META[src.sourceType] || SOURCE_META.community;
                  return (
                    <div key={idx} className="drawer-source-card">
                      <div className="proof-item-top">
                        <span className={`source-badge ${meta.colorClass}`}>{src.badge}</span>
                        {src.year && <span className="source-year">{src.year}</span>}
                      </div>
                      <div className="drawer-source-who">推薦者／榜單：{src.recommender}</div>
                      <p className="drawer-source-reason">{src.reason}</p>
                      {src.proofUrl && (
                        <a
                          href={src.proofUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="proof-cta-link"
                        >
                          點擊查證原始出處頁面 <ExternalLink size={14} />
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="muted-copy">
                此餐廳由 Google 地圖即時探索取得。如果你有這間餐廳的媒體報導、米其林或美食家推薦出處連結，歡迎使用上方「投稿權威出處」將它納入驗證名錄！
              </p>
            )}
          </section>

          {/* Compact Collapsible In-App Community Reviews */}
          <section className="drawer-section drawer-user-reviews-section">
            <button
              type="button"
              className="drawer-reviews-collapse-header"
              aria-expanded={showUserReviews}
              onClick={() => setShowUserReviews((prev) => !prev)}
            >
              <span className="drawer-section-title" style={{ margin: 0 }}>
                <MessageCircle size={15} /> 站內食客評論
                {userReviews.length > 0 ? ` (${userReviews.length})` : ''}
              </span>
              <span className="drawer-collapse-hint">
                {showUserReviews ? '收合' : '展開 / 留言'}
                <ChevronDown
                  size={14}
                  className={showUserReviews ? 'chevron-rotated' : ''}
                />
              </span>
            </button>
            {showUserReviews && (
              <CompactUserReviews
                restaurantKey={restaurant.key}
                restaurantName={restaurant.name}
                reviews={userReviews}
                currentUserUid={currentUserUid}
                onRequestSignIn={onRequestSignIn}
                onAddReview={onAddReview}
                onDeleteReview={onDeleteReview}
              />
            )}
          </section>

          {/* Google Reviews Section */}
          <section className="drawer-section">
            <h3 className="drawer-section-title">
              <MessageSquareQuote size={16} /> Google 地圖精選顧客評論
            </h3>
            {loading && !live?.reviews ? (
              <div className="reviews-skeleton">正在載入 Google 真實顧客評論…</div>
            ) : live?.reviews && live.reviews.length > 0 ? (
              <div className="reviews-list">
                {live.reviews.map((rev, idx) => (
                  <div key={idx} className="review-card">
                    <div className="review-header">
                      <div className="review-author">
                        {rev.authorUri ? (
                          <a href={rev.authorUri} target="_blank" rel="noopener noreferrer">
                            {rev.authorName}
                          </a>
                        ) : (
                          <span>{rev.authorName}</span>
                        )}
                        <span className="review-time">{rev.relativePublishTimeDescription}</span>
                      </div>
                      <span className="review-stars">
                        <Star size={13} fill="#C58B2A" stroke="#C58B2A" />
                        {rev.rating.toFixed(1)}
                      </span>
                    </div>
                    <p className="review-text">{rev.text || '（此用戶僅留下星等評分）'}</p>
                  </div>
                ))}
                <p className="google-attribution-note">
                  評分與評論資料即時來源自 Google 地圖（Google Places）。
                </p>
              </div>
            ) : (
              <p className="muted-copy">
                目前暫無可顯示的精選評論摘要，可直接點擊上方「在 Google 地圖開啟」瀏覽完整評論。
              </p>
            )}
          </section>

          {canDelete && restaurant.curatedId && (
            <section className="drawer-section drawer-danger-zone">
              <button
                type="button"
                className="btn-danger-outline"
                onClick={() => onDeleteSubmission(restaurant.curatedId!)}
              >
                <Trash2 size={14} /> 刪除此筆我的投稿紀錄
              </button>
            </section>
          )}
        </div>
      </aside>

      {lightboxPhoto && (
        <div
          className="photo-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxPhoto.caption}
          onClick={(e) => {
            e.stopPropagation();
            setLightboxPhoto(null);
          }}
        >
          <div className="photo-lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="photo-lightbox-close"
              onClick={() => setLightboxPhoto(null)}
              aria-label="關閉照片預覽"
            >
              <X size={20} />
            </button>
            <img src={lightboxPhoto.src} alt={lightboxPhoto.caption} className="photo-lightbox-img" />
            <div className="photo-lightbox-caption">
              <span>{lightboxPhoto.caption}</span>
              {lightboxPhoto.authorName && (
                <span>
                  {lightboxPhoto.authorUri ? (
                    <a
                      href={lightboxPhoto.authorUri}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      攝影：{lightboxPhoto.authorName}
                    </a>
                  ) : (
                    `攝影：${lightboxPhoto.authorName}`
                  )}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
