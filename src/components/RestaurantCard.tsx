import React, { useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  Loader2,
  MapPin,
  MessageCircle,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import type {
  MergedRestaurant,
  RecommendationSource,
  UserRestaurantReview,
} from '../types';
import { SOURCE_META } from '../data/taiwanRegions';
import { CompactUserReviews } from './CompactUserReviews';
import { RestaurantThumbnail } from './RestaurantThumbnail';

interface RestaurantCardProps {
  item: MergedRestaurant;
  isBookmarked: boolean;
  isEnriching: boolean;
  userReviews: UserRestaurantReview[];
  currentUserUid?: string;
  onToggleBookmark: (item: MergedRestaurant) => void;
  onOpenDetail: (item: MergedRestaurant) => void;
  onQuickEnrich: (item: MergedRestaurant) => void;
  onRequestSignIn: () => Promise<boolean>;
  onAddReview: (payload: {
    restaurantKey: string;
    restaurantName: string;
    rating: number;
    comment: string;
  }) => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
}

function formatCompactTagLabel(src: RecommendationSource): string {
  const base = src.badge || src.recommender;
  if (src.year && !base.includes(src.year)) {
    return `${base} · ${src.year}`;
  }
  return base;
}

export function RestaurantCard({
  item,
  isBookmarked,
  isEnriching,
  userReviews,
  currentUserUid,
  onToggleBookmark,
  onOpenDetail,
  onQuickEnrich,
  onRequestSignIn,
  onAddReview,
  onDeleteReview,
}: RestaurantCardProps) {
  const [showComments, setShowComments] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState(false);
  const effectivePriceTier = item.liveGoogle?.priceTier || item.priceTier;
  const isUnverifiedPrice =
    !item.liveGoogle?.priceTier &&
    !item.liveGoogle?.priceRangeText &&
    item.estimatedPriceRange === '均消依現場／Google 為準';
  const priceSymbol = '$'.repeat(effectivePriceTier);
  const priceDisplay = item.liveGoogle?.priceRangeText || item.estimatedPriceRange;
  const effectiveAddress = item.liveGoogle?.formattedAddress || item.address || '';

  const handleCopyCardAddress = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!effectiveAddress) return;
    try {
      await navigator.clipboard.writeText(effectiveAddress);
      setCopiedAddr(true);
      window.setTimeout(() => setCopiedAddr(false), 1800);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = effectiveAddress;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopiedAddr(true);
        window.setTimeout(() => setCopiedAddr(false), 1800);
      } finally {
        document.body.removeChild(ta);
      }
    }
  };

  return (
    <article className="restaurant-card card-compact">
      <div className="card-header card-header-with-thumb">
        <RestaurantThumbnail
          item={item}
          size="card"
          onClick={() => onOpenDetail(item)}
        />
        <div className="card-title-group">
          <div className="card-location-line">
            <span className="loc-chip">
              <MapPin size={13} />
              {item.city}
              {item.district ? ` · ${item.district}` : ''}
            </span>
            <span className="cuisine-chip">{item.cuisine}</span>
            <span
              className="price-chip"
              title={
                isUnverifiedPrice
                  ? '尚未標定均消，點選「查 Google 星等」可同步 Google 即時價位'
                  : `預估消費：${priceDisplay}`
              }
            >
              {isUnverifiedPrice ? (
                <span className="price-range-sub">均消依現場</span>
              ) : (
                <>
                  <strong>{priceSymbol}</strong>
                  <span className="price-range-sub">{priceDisplay}</span>
                </>
              )}
            </span>
            {item.mapsVerifiedStatus === 'OPERATIONAL' && (
              <span
                className="verified-open-pill"
                title={`已於 ${item.mapsVerifiedAt || '近期'} 透過 Google 地圖確認正常營業`}
              >
                <ShieldCheck size={12} /> 營業中
              </span>
            )}
            {item.mapsVerifiedStatus === 'CLOSED_TEMPORARILY' && (
              <span
                className="open-pill closed"
                title={`Google 地圖於 ${item.mapsVerifiedAt || '近期'} 標示暫停營業`}
              >
                暫停營業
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
          <Bookmark size={17} fill={isBookmarked ? 'currentColor' : 'none'} />
        </button>
      </div>

      {/* Compact Recommender Tag Pills */}
      <div className="recommender-tags-row" aria-label="推薦來源標籤">
        {item.sources.length > 0 ? (
          item.sources.map((src, idx) => {
            const meta = SOURCE_META[src.sourceType] || SOURCE_META.community;
            const label = formatCompactTagLabel(src);
            return src.proofUrl ? (
              <a
                key={`${src.sourceType}-${idx}`}
                href={src.proofUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`recommender-tag ${meta.colorClass}`}
                title={`${src.recommender}：${src.reason}（點擊查看原始出處）`}
              >
                <span>{label}</span>
                <ExternalLink size={11} />
              </a>
            ) : (
              <span
                key={`${src.sourceType}-${idx}`}
                className={`recommender-tag ${meta.colorClass}`}
                title={`${src.recommender}：${src.reason}`}
              >
                {label}
              </span>
            );
          })
        ) : (
          <span className="recommender-tag badge-slate">Google 地圖即時探索</span>
        )}
      </div>

      {/* Compact Signature Dish Line */}
      {item.signatureDish && (
        <p className="card-signature-compact" title={item.signatureDish}>
          {item.signatureDish}
        </p>
      )}

      {/* Compact One-Click Copyable Address Row */}
      {effectiveAddress && (
        <div className="card-address-row">
          <MapPin size={12} className="card-address-icon" />
          <span className="card-address-text" title={effectiveAddress}>
            {effectiveAddress}
          </span>
          <button
            type="button"
            className={`card-address-copy-btn ${copiedAddr ? 'copied' : ''}`}
            onClick={handleCopyCardAddress}
            title="複製地址"
            aria-label={`複製 ${item.name} 地址`}
          >
            {copiedAddr ? <Check size={11} /> : <Copy size={11} />}
            <span>{copiedAddr ? '已複製' : '複製地址'}</span>
          </button>
        </div>
      )}

      {/* Compact Footer: Live Google Rating + Collapsible User Comments + Detail Action */}
      <div className="card-compact-footer">
        <div className="compact-google-slot">
          {item.liveGoogle?.rating !== undefined ? (
            <div className="google-metrics">
              <span className="google-rating-pill">
                <Star size={14} fill="#C58B2A" stroke="#C58B2A" />
                <strong>{item.liveGoogle.rating.toFixed(1)}</strong>
              </span>
              <span className="google-reviews-count">
                <MessageSquareText size={13} />
                {(item.liveGoogle.userRatingCount ?? 0).toLocaleString()}
              </span>
              {typeof item.liveGoogle.openNow === 'boolean' && (
                <span className={`open-pill ${item.liveGoogle.openNow ? 'open' : 'closed'}`}>
                  {item.liveGoogle.openNow ? '營業中' : '休息中'}
                </span>
              )}
            </div>
          ) : (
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
                  <Sparkles size={13} /> 查 Google 星等
                </>
              )}
            </button>
          )}
        </div>

        <div className="card-footer-actions">
          <button
            type="button"
            className={`comment-toggle-btn ${showComments ? 'active' : ''}`}
            aria-expanded={showComments}
            onClick={() => setShowComments((prev) => !prev)}
          >
            <MessageCircle size={13} />
            <span>評論{userReviews.length > 0 ? ` (${userReviews.length})` : ''}</span>
            <ChevronDown size={12} className={showComments ? 'chevron-rotated' : ''} />
          </button>

          <button
            type="button"
            className="detail-open-btn"
            onClick={() => onOpenDetail(item)}
          >
            詳情
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      {/* Collapsible Indented User Reviews */}
      {showComments && (
        <CompactUserReviews
          restaurantKey={item.key}
          restaurantName={item.name}
          reviews={userReviews}
          currentUserUid={currentUserUid}
          onRequestSignIn={onRequestSignIn}
          onAddReview={onAddReview}
          onDeleteReview={onDeleteReview}
        />
      )}
    </article>
  );
}
