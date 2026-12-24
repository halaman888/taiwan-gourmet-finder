import React from 'react';
import {
  Award,
  Bookmark,
  ChevronRight,
  ExternalLink,
  Loader2,
  MapPin,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import type { MergedRestaurant } from '../types';
import { SOURCE_META } from '../data/taiwanRegions';

interface RestaurantCardProps {
  item: MergedRestaurant;
  isBookmarked: boolean;
  isEnriching: boolean;
  onToggleBookmark: (item: MergedRestaurant) => void;
  onOpenDetail: (item: MergedRestaurant) => void;
  onQuickEnrich: (item: MergedRestaurant) => void;
}

export function RestaurantCard({
  item,
  isBookmarked,
  isEnriching,
  onToggleBookmark,
  onOpenDetail,
  onQuickEnrich,
}: RestaurantCardProps) {
  const effectivePriceTier = item.liveGoogle?.priceTier || item.priceTier;
  const priceSymbol = '$'.repeat(effectivePriceTier);
  const priceDisplay = item.liveGoogle?.priceRangeText || item.estimatedPriceRange;
  const hasMultipleSources = item.sources.length >= 2;

  return (
    <article className={`restaurant-card ${hasMultipleSources ? 'card-multi-endorsed' : ''}`}>
      <div className="card-header">
        <div className="card-title-group">
          <div className="card-location-line">
            <span className="loc-chip">
              <MapPin size={13} />
              {item.city}
              {item.district ? ` · ${item.district}` : ''}
            </span>
            <span className="cuisine-chip">{item.cuisine}</span>
            <span className="price-chip" title={`預估消費：${priceDisplay}`}>
              <strong>{priceSymbol}</strong>
              <span className="price-range-sub">{priceDisplay}</span>
            </span>
            {item.mapsVerifiedStatus === 'OPERATIONAL' && (
              <span
                className="verified-open-pill"
                title={`已於 ${item.mapsVerifiedAt || '近期'} 透過 Google 地圖確認正常營業（非永久歇業）`}
              >
                <ShieldCheck size={12} /> 營業中已驗證
              </span>
            )}
            {item.mapsVerifiedStatus === 'CLOSED_TEMPORARILY' && (
              <span
                className="open-pill closed"
                title={`Google 地圖於 ${item.mapsVerifiedAt || '近期'} 標示為暫停營業（非永久歇業），前往前建議確認`}
              >
                Google 標示暫停營業
              </span>
            )}
          </div>

          <h3 className="card-title">
            <button
              type="button"
              className="card-title-btn"
              onClick={() => onOpenDetail(item)}
            >
              {item.name}
            </button>
          </h3>
        </div>

        <button
          type="button"
          className={`bookmark-btn ${isBookmarked ? 'active' : ''}`}
          aria-label={isBookmarked ? '從口袋名單移除' : '加入口袋名單'}
          title={isBookmarked ? '已收藏於口袋名單' : '加入口袋名單'}
          onClick={() => onToggleBookmark(item)}
        >
          <Bookmark size={18} fill={isBookmarked ? 'currentColor' : 'none'} />
        </button>
      </div>

      {/* Live Google Rating & Review Count Row */}
      <div className="card-google-bar">
        {item.liveGoogle?.rating !== undefined ? (
          <div className="google-metrics">
            <span className="google-rating-pill">
              <Star size={14} fill="#C58B2A" stroke="#C58B2A" />
              <strong>{item.liveGoogle.rating.toFixed(1)}</strong>
            </span>
            <span className="google-reviews-count">
              <MessageSquareText size={13} />
              {(item.liveGoogle.userRatingCount ?? 0).toLocaleString()} 則 Google 評論
            </span>
            {typeof item.liveGoogle.openNow === 'boolean' && (
              <span className={`open-pill ${item.liveGoogle.openNow ? 'open' : 'closed'}`}>
                {item.liveGoogle.openNow ? '營業中' : '目前休息'}
              </span>
            )}
          </div>
        ) : (
          <div className="google-metrics-empty">
            <span className="google-unfetched-hint">尚未載入即時 Google 星等</span>
            <button
              type="button"
              className="quick-enrich-btn"
              disabled={isEnriching}
              onClick={() => onQuickEnrich(item)}
            >
              {isEnriching ? (
                <>
                  <Loader2 size={13} className="spin" /> 查詢中…
                </>
              ) : (
                <>
                  <Sparkles size={13} /> 即時查詢 Google 星等
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Signature Dish */}
      {item.signatureDish && (
        <p className="card-signature">
          <span className="sig-label">代表特色</span>
          {item.signatureDish}
        </p>
      )}

      {/* Authoritative Proof Sources */}
      <div className="proof-section">
        {hasMultipleSources && (
          <div className="multi-source-banner">
            <Award size={14} /> 多重公信力來源共同推薦（{item.sources.length} 項背書）
          </div>
        )}

        {item.sources.length > 0 ? (
          <ul className="proof-list">
            {item.sources.map((src, idx) => {
              const meta = SOURCE_META[src.sourceType] || SOURCE_META.community;
              return (
                <li key={`${src.sourceType}-${idx}`} className="proof-item">
                  <div className="proof-item-top">
                    <span className={`source-badge ${meta.colorClass}`}>{src.badge}</span>
                    {src.year && <span className="source-year-chip">{src.year}</span>}
                    <span className="proof-recommender">推薦出處：{src.recommender}</span>
                  </div>
                  <p className="proof-reason">{src.reason}</p>
                  {src.proofUrl && (
                    <a
                      href={src.proofUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="proof-link"
                    >
                      點選查看原始出處證明
                      <ExternalLink size={13} />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="live-discovery-note">
            <span>來源：Google 地圖即時高評分探索（尚未收錄於編輯部權威榜單）</span>
            {item.liveGoogle?.googleMapsUri && (
              <a
                href={item.liveGoogle.googleMapsUri}
                target="_blank"
                rel="noopener noreferrer"
                className="proof-link"
              >
                在 Google 地圖查證
                <ExternalLink size={13} />
              </a>
            )}
          </div>
        )}
      </div>

      {/* Card Footer */}
      <div className="card-footer">
        {item.liveGoogle?.googleMapsUri ? (
          <a
            href={item.liveGoogle.googleMapsUri}
            target="_blank"
            rel="noopener noreferrer"
            className="footer-maps-link"
          >
            Google 地圖 <ExternalLink size={13} />
          </a>
        ) : (
          <span className="footer-hint">點擊右側展開即時評論與詳細資訊</span>
        )}
        <button
          type="button"
          className="detail-open-btn"
          onClick={() => onOpenDetail(item)}
        >
          查看 Google 評論與詳情
          <ChevronRight size={15} />
        </button>
      </div>
    </article>
  );
}
