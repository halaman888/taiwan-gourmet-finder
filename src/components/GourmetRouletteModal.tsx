import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CloudRain,
  Compass,
  Loader2,
  MapPin,
  RefreshCw,
  Sparkles,
  Sun,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { TAIWAN_CITIES } from '../data/taiwanRegions';
import type { MergedRestaurant } from '../types';
import {
  getFallbackTimeContext,
  isUpscaleRestaurant,
  spinGourmetRoulette,
  type MoodContext,
  type RoulettePickResult,
} from '../utils/rouletteMood';

type BudgetMode = 'all' | 'casual' | 'fine';

interface GourmetRouletteModalProps {
  isOpen: boolean;
  allRestaurants: MergedRestaurant[];
  filteredRestaurants: MergedRestaurant[];
  activeCity: string;
  activeDistrict: string;
  onClose: () => void;
  onSelectRestaurant: (item: MergedRestaurant) => void;
}

const SLICE_COUNT = 8;
const SLICE_ANGLE = 360 / SLICE_COUNT;

function truncateWheelLabel(name: string): string {
  const clean = name.replace(/[\(（\[【].*?[\)）\]】]/g, '').trim() || name;
  return clean.length > 7 ? `${clean.slice(0, 6)}…` : clean;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeWedge(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

export function GourmetRouletteModal({
  isOpen,
  allRestaurants,
  filteredRestaurants,
  activeCity,
  activeDistrict,
  onClose,
  onSelectRestaurant,
}: GourmetRouletteModalProps) {
  const [modalCity, setModalCity] = useState(activeCity);
  const [modalDistrict, setModalDistrict] = useState(activeDistrict);
  const [budgetMode, setBudgetMode] = useState<BudgetMode>('all');
  const [useSearchFilters, setUseSearchFilters] = useState(true);
  const [moodContext, setMoodContext] = useState<MoodContext | null>(null);
  const [loadingMood, setLoadingMood] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [currentPick, setCurrentPick] = useState<RoulettePickResult | null>(null);
  const [revealed, setRevealed] = useState(false);

  const spinCountRef = useRef(0);
  const recentKeysRef = useRef<Set<string>>(new Set());
  const spinTimerRef = useRef<number | null>(null);

  // Sync modal city/district with the main page when opening
  useEffect(() => {
    if (isOpen) {
      setModalCity(activeCity);
      setModalDistrict(activeDistrict);
      setBudgetMode('all');
      setUseSearchFilters(true);
      setRevealed(false);
      setCurrentPick(null);
    }
  }, [isOpen, activeCity, activeDistrict]);

  const weatherCity = modalCity || '台北市';

  // Fetch live free weather (for selected modalCity) & TWSE market context
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoadingMood(true);

    fetch(`/api/mood-context?city=${encodeURIComponent(weatherCity)}`)
      .then((resp) => (resp.ok ? resp.json() : null))
      .then((data: MoodContext | null) => {
        if (cancelled) return;
        if (data && data.ok) {
          setMoodContext(data);
        } else {
          setMoodContext({
            city: weatherCity,
            weather: null,
            market: null,
            time: getFallbackTimeContext(),
          });
        }
      })
      .catch(() => {
        if (cancelled) return;
        setMoodContext({
          city: weatherCity,
          weather: null,
          market: null,
          time: getFallbackTimeContext(),
        });
      })
      .finally(() => {
        if (!cancelled) setLoadingMood(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, weatherCity]);

  // Clear timer on close/unmount
  useEffect(() => {
    if (!isOpen) {
      if (spinTimerRef.current) {
        window.clearTimeout(spinTimerRef.current);
        spinTimerRef.current = null;
      }
      setSpinning(false);
    }
    return () => {
      if (spinTimerRef.current) {
        window.clearTimeout(spinTimerRef.current);
        spinTimerRef.current = null;
      }
    };
  }, [isOpen]);

  const currentCityObj = useMemo(
    () => TAIWAN_CITIES.find((c) => c.name === modalCity) || null,
    [modalCity]
  );

  // Determine candidate pool by region + optional budget mood
  const candidates = useMemo(() => {
    const matchesMainRegion = modalCity === activeCity && modalDistrict === activeDistrict;
    const base =
      useSearchFilters && matchesMainRegion
        ? filteredRestaurants
        : allRestaurants.filter((item) => {
            if (item.isLiveDiscoveryOnly) return false;
            if (modalCity && item.city !== modalCity) return false;
            if (modalDistrict && item.district !== modalDistrict) return false;
            return true;
          });

    if (budgetMode === 'all') return base;
    if (budgetMode === 'fine') {
      return base.filter((item) => isUpscaleRestaurant(item));
    }
    return base.filter((item) => (item.liveGoogle?.priceTier || item.priceTier) <= 2);
  }, [
    allRestaurants,
    filteredRestaurants,
    modalCity,
    modalDistrict,
    activeCity,
    activeDistrict,
    useSearchFilters,
    budgetMode,
  ]);

  // Preview slices before spinning
  const displaySlices = useMemo(() => {
    if (currentPick) return currentPick.wheelItems;
    const sample = candidates.slice(0, SLICE_COUNT);
    if (sample.length === 0) return [];
    const filled: MergedRestaurant[] = [];
    for (let i = 0; i < SLICE_COUNT; i++) {
      filled.push(sample[i % sample.length]);
    }
    return filled;
  }, [currentPick, candidates]);

  if (!isOpen) return null;

  const effectiveCtx: MoodContext = moodContext || {
    city: weatherCity,
    weather: null,
    market: null,
    time: getFallbackTimeContext(),
  };

  const handleModalCityChange = (nextCity: string) => {
    setModalCity(nextCity);
    setModalDistrict('');
    setUseSearchFilters(false);
    setCurrentPick(null);
    setRevealed(false);
    recentKeysRef.current.clear();
  };

  const handleModalDistrictChange = (nextDistrict: string) => {
    setModalDistrict(nextDistrict);
    setUseSearchFilters(false);
    setCurrentPick(null);
    setRevealed(false);
    recentKeysRef.current.clear();
  };

  const handleBudgetChange = (nextMode: BudgetMode) => {
    setBudgetMode(nextMode);
    setCurrentPick(null);
    setRevealed(false);
    recentKeysRef.current.clear();
  };

  const handleSpin = () => {
    if (spinning || candidates.length === 0) return;
    const pick = spinGourmetRoulette(
      candidates,
      effectiveCtx,
      recentKeysRef.current,
      spinCountRef.current
    );
    if (!pick) return;

    spinCountRef.current += 1;
    if (recentKeysRef.current.size >= Math.min(12, Math.max(1, candidates.length - 1))) {
      recentKeysRef.current.clear();
    }
    recentKeysRef.current.add(pick.winner.key);

    setCurrentPick(pick);
    setRevealed(false);
    setSpinning(true);

    // Exact clockwise rotation so winnerIndex lands squarely under 12 o'clock Bordeaux pointer
    const sliceCenterAngle = pick.winnerIndex * SLICE_ANGLE + SLICE_ANGLE / 2;
    const targetMod = (360 - sliceCenterAngle) % 360;
    const currentMod = ((rotationDeg % 360) + 360) % 360;
    const deltaMod = (targetMod - currentMod + 360) % 360;
    const extraSpins = 5 * 360;
    const jitter = (Math.random() - 0.5) * 16;
    const nextRotation = rotationDeg + extraSpins + deltaMod + jitter;

    setRotationDeg(nextRotation);

    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    spinTimerRef.current = window.setTimeout(() => {
      setSpinning(false);
      setRevealed(true);
      spinTimerRef.current = null;
    }, 3400);
  };

  const scopeLabel = modalCity
    ? `${modalCity}${modalDistrict ? `・${modalDistrict}` : ''}`
    : '全台 22 縣市';

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal-panel roulette-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="roulette-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="roulette-header">
          <div>
            <div className="roulette-eyebrow">GOURMET MOOD ROULETTE</div>
            <h2 id="roulette-modal-title" className="roulette-title">
              尋味命運轉盤
            </h2>
            <p className="roulette-subtitle">
              從 <strong>{scopeLabel}</strong> 的 <strong>{candidates.length}</strong> 間餐廳裡，結合當地即時天氣、台股行情與時光氛圍，為你抽出一間最對味的餐桌。
            </p>
          </div>
          <button
            type="button"
            className="icon-close-btn roulette-close-btn"
            onClick={onClose}
            aria-label="關閉轉盤"
          >
            <X size={20} />
          </button>
        </div>

        <div className="roulette-body">
          {/* City & District Picker inside the Roulette */}
          <div className="roulette-region-bar">
            <label className="roulette-select-field">
              <span>抽選縣市</span>
              <select
                value={modalCity}
                disabled={spinning}
                onChange={(e) => handleModalCityChange(e.target.value)}
              >
                <option value="">全台 22 縣市</option>
                {TAIWAN_CITIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="roulette-select-field">
              <span>行政區（選填）</span>
              <select
                value={modalDistrict}
                disabled={!currentCityObj || spinning}
                onChange={(e) => handleModalDistrictChange(e.target.value)}
              >
                <option value="">{currentCityObj ? `全部${modalCity}` : '請先選縣市'}</option>
                {currentCityObj?.districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Budget Mood Quick Selector */}
          <div className="roulette-budget-bar" role="group" aria-label="預算心情">
            {[
              { id: 'all' as BudgetMode, label: '不限預算（自動依氣氛加權）' },
              { id: 'fine' as BudgetMode, label: '🥂 儀式犒賞 ($$$–$$$$)' },
              { id: 'casual' as BudgetMode, label: '🍜 平價療癒 ($–$$)' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={spinning}
                className={`roulette-budget-pill ${budgetMode === opt.id ? 'active' : ''}`}
                onClick={() => handleBudgetChange(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Live Mood Strip */}
          <div className="roulette-mood-strip">
            {loadingMood ? (
              <span className="mood-chip">
                <Loader2 size={12} className="spin" /> 感受{weatherCity}即時天氣與台股氣氛中…
              </span>
            ) : (
              <>
                {effectiveCtx.weather && (
                  <span className="mood-chip">
                    {effectiveCtx.weather.condition === 'rainy' ? (
                      <CloudRain size={13} />
                    ) : (
                      <Sun size={13} />
                    )}
                    {effectiveCtx.weather.city}{' '}
                    {effectiveCtx.weather.tempC !== null ? `${effectiveCtx.weather.tempC}°C ` : ''}
                    {effectiveCtx.weather.label}
                  </span>
                )}
                {effectiveCtx.market && (
                  <span
                    className={`mood-chip ${
                      effectiveCtx.market.change >= 0 ? 'mood-chip-up' : 'mood-chip-down'
                    }`}
                  >
                    {effectiveCtx.market.change >= 0 ? (
                      <TrendingUp size={13} />
                    ) : (
                      <TrendingDown size={13} />
                    )}
                    台股 {effectiveCtx.market.change >= 0 ? '+' : ''}
                    {Math.round(effectiveCtx.market.change).toLocaleString()} (
                    {effectiveCtx.market.change >= 0 ? '+' : ''}
                    {effectiveCtx.market.changePct.toFixed(2)}%)
                  </span>
                )}
                {effectiveCtx.time && (
                  <span className="mood-chip">
                    <Sparkles size={12} />
                    {effectiveCtx.time.holiday
                      ? `${effectiveCtx.time.holiday}・${effectiveCtx.time.mealSlot}`
                      : `${effectiveCtx.time.weekdayLabel}・${effectiveCtx.time.mealSlot}`}
                  </span>
                )}
              </>
            )}
          </div>

          {candidates.length === 0 ? (
            <div className="roulette-empty">
              {scopeLabel} 目前沒有符合條件的餐廳，試著改選「全部{modalCity || '縣市'}」或換一個縣市再來轉！
            </div>
          ) : (
            <div className="roulette-stage">
              {/* Brass Roulette Wheel */}
              <div className="wheel-wrap">
                <div className="wheel-pointer" aria-hidden="true">
                  <svg width="24" height="28" viewBox="0 0 24 28" fill="none">
                    <path
                      d="M12 26 L2.5 7.5 C1.5 4.2 4 1 7.5 1 H16.5 C20 1 22.5 4.2 21.5 7.5 Z"
                      fill="#7A1F2B"
                      stroke="#D7BC84"
                      strokeWidth="1.6"
                    />
                    <circle cx="12" cy="8.5" r="2.6" fill="#F5F1E8" />
                  </svg>
                </div>

                <div
                  className="wheel-spinner"
                  style={{
                    transform: `rotate(${rotationDeg}deg)`,
                    transition: spinning
                      ? 'transform 3.4s cubic-bezier(0.16, 0.88, 0.22, 1)'
                      : 'none',
                  }}
                >
                  <svg viewBox="0 0 300 300" className="wheel-svg" role="img" aria-label="美食轉盤">
                    <circle cx="150" cy="150" r="147" fill="#181513" stroke="#D7BC84" strokeWidth="2.5" />
                    <circle cx="150" cy="150" r="139" fill="none" stroke="#D7BC84" strokeOpacity="0.45" strokeWidth="1" />

                    {displaySlices.map((item, idx) => {
                      const startAngle = idx * SLICE_ANGLE;
                      const endAngle = startAngle + SLICE_ANGLE;
                      const midAngle = startAngle + SLICE_ANGLE / 2;
                      const isWinner = revealed && currentPick?.winnerIndex === idx;
                      const fill = isWinner
                        ? '#7A1F2B'
                        : idx % 2 === 0
                        ? '#FBF8F1'
                        : '#EFE7D9';
                      const textFill = isWinner ? '#FDF8EE' : '#241F1B';

                      return (
                        <g key={`${item.key}-${idx}`}>
                          <path
                            d={describeWedge(150, 150, 136, startAngle, endAngle)}
                            fill={fill}
                            stroke="#C8AD76"
                            strokeWidth="1.1"
                          />
                          <g transform={`rotate(${midAngle}, 150, 150)`}>
                            <text
                              x="150"
                              y="52"
                              textAnchor="middle"
                              fill={textFill}
                              fontSize="11.5"
                              fontWeight={isWinner ? '700' : '600'}
                              fontFamily="var(--font-serif)"
                              style={{ letterSpacing: '0.03em' }}
                            >
                              {truncateWheelLabel(item.name)}
                            </text>
                          </g>
                        </g>
                      );
                    })}

                    <circle cx="150" cy="150" r="28" fill="#181513" stroke="#D7BC84" strokeWidth="2" />
                    <circle cx="150" cy="150" r="23" fill="none" stroke="#D7BC84" strokeOpacity="0.45" strokeWidth="1" />
                    <text
                      x="150"
                      y="155"
                      textAnchor="middle"
                      fill="#E5CFA0"
                      fontSize="14"
                      fontWeight="700"
                      fontFamily="var(--font-serif)"
                    >
                      尋味
                    </text>
                  </svg>
                </div>

                <button
                  type="button"
                  className="roulette-spin-btn"
                  disabled={spinning}
                  onClick={handleSpin}
                >
                  {spinning ? (
                    <>
                      <Loader2 size={16} className="spin" /> 轉動命運中…
                    </>
                  ) : currentPick ? (
                    <>
                      <RefreshCw size={15} /> 再轉一次
                    </>
                  ) : (
                    <>
                      <Compass size={16} /> 開始轉盤・抽一間餐廳
                    </>
                  )}
                </button>
              </div>

              {/* Result Invitation Card */}
              {revealed && currentPick && (
                <div className="roulette-result-card" aria-live="polite">
                  <div className="roulette-result-badge-row">
                    <span className="roulette-mood-pill">{currentPick.moodTag}</span>
                    <span className="roulette-price-pill">
                      {!currentPick.winner.liveGoogle?.priceTier &&
                      !currentPick.winner.liveGoogle?.priceRangeText &&
                      currentPick.winner.estimatedPriceRange === '均消依現場／Google 為準'
                        ? currentPick.winner.estimatedPriceRange
                        : `${'$'.repeat(currentPick.winner.liveGoogle?.priceTier || currentPick.winner.priceTier)} ${currentPick.winner.liveGoogle?.priceRangeText || currentPick.winner.estimatedPriceRange}`}
                    </span>
                  </div>

                  <div className="roulette-result-meta">
                    <MapPin size={13} />
                    <span>
                      {currentPick.winner.city}
                      {currentPick.winner.district ? `・${currentPick.winner.district}` : ''}
                    </span>
                    <span className="roulette-cuisine-tag">{currentPick.winner.cuisine}</span>
                  </div>

                  <h3 className="roulette-winner-name">{currentPick.winner.name}</h3>

                  {currentPick.winner.sources.length > 0 && (
                    <div className="roulette-winner-sources">
                      {currentPick.winner.sources.slice(0, 3).map((s, idx) => (
                        <span key={idx} className="roulette-source-chip">
                          {s.badge}
                          {s.year ? `・${s.year}` : ''}
                        </span>
                      ))}
                    </div>
                  )}

                  <blockquote className="roulette-reason-box">
                    <div className="roulette-reason-headline">「{currentPick.headline}」</div>
                    <p className="roulette-reason-text">{currentPick.reason}</p>
                  </blockquote>

                  <div className="roulette-result-actions">
                    <button
                      type="button"
                      className="btn-primary-sm"
                      onClick={() => {
                        const chosen = currentPick.winner;
                        onClose();
                        onSelectRestaurant(chosen);
                      }}
                    >
                      查看這間餐廳詳情 <ArrowRight size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn-secondary-sm"
                      onClick={handleSpin}
                    >
                      <RefreshCw size={13} /> 換一間看看
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
