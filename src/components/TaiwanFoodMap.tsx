import React, { useEffect, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
} from '@vis.gl/react-google-maps';
import { ExternalLink, Globe, MapPin, Star } from 'lucide-react';
import type { MergedRestaurant } from '../types';
import { getCityCenter } from '../data/taiwanRegions';
import { LeafletOverviewMap } from './LeafletOverviewMap';

type MapEngineMode = 'leaflet' | 'google';

interface TaiwanFoodMapProps {
  restaurants: MergedRestaurant[];
  selectedCity: string;
  selectedKey: string | null;
  onSelectRestaurant: (item: MergedRestaurant) => void;
}

function getPinPalette(item: MergedRestaurant) {
  if (item.sourceTypes.includes('michelin_star')) {
    return { bg: '#B8292F', border: '#7F1D1D', glyph: '#FFFFFF' };
  }
  if (item.sourceTypes.includes('michelin_bib') || item.sourceTypes.includes('michelin_selected')) {
    return { bg: '#C65B3A', border: '#8A3921', glyph: '#FFFFFF' };
  }
  if (item.sourceTypes.includes('curator_map')) {
    return { bg: '#235D4B', border: '#143D30', glyph: '#FFFFFF' };
  }
  if (item.sourceTypes.includes('500_dishes') || item.sourceTypes.includes('500_bowls')) {
    return { bg: '#C58B2A', border: '#8A5E14', glyph: '#FFFFFF' };
  }
  return { bg: '#3E4C59', border: '#1F2933', glyph: '#FFFFFF' };
}

function MapViewportSync({
  center,
  zoom,
  markers,
}: {
  center: { lat: number; lng: number };
  zoom: number;
  markers: Array<{ lat: number; lng: number }>;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    if (markers.length === 1) {
      map.panTo(markers[0]);
      map.setZoom(15);
      return;
    }
    if (markers.length > 1 && typeof google !== 'undefined' && google.maps?.LatLngBounds) {
      const bounds = new google.maps.LatLngBounds();
      for (const m of markers) bounds.extend(m);
      map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
      return;
    }
    map.panTo(center);
    map.setZoom(zoom);
  }, [map, center.lat, center.lng, zoom, markers.length]);

  return null;
}

export function TaiwanFoodMap({
  restaurants,
  selectedCity,
  selectedKey,
  onSelectRestaurant,
}: TaiwanFoodMapProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const mapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';
  const [engineMode, setEngineMode] = useState<MapEngineMode>('leaflet');
  const [authError, setAuthError] = useState<string | null>(null);
  const [activePin, setActivePin] = useState<MergedRestaurant | null>(null);

  useEffect(() => {
    const win = window as unknown as { gm_authFailure?: () => void };
    win.gm_authFailure = () => {
      setAuthError('Google 地圖授權驗證失敗（gm_authFailure），請檢查金鑰網域限制或稍後再試。');
    };
    return () => {
      win.gm_authFailure = undefined;
    };
  }, []);

  const osmMappedCount = restaurants.filter(
    (r) => !r.isLiveDiscoveryOnly && typeof r.osmLat === 'number' && typeof r.osmLng === 'number'
  ).length;
  const mappedItems = restaurants.filter((r) => Boolean(r.liveGoogle?.location));
  const defaultCenter = selectedCity
    ? getCityCenter(selectedCity)
    : { lat: 23.97565, lng: 120.9738819 };
  const defaultZoom = selectedCity ? 12 : 8;

  return (
    <div className="map-shell">
      <div className="map-engine-bar" role="tablist" aria-label="地圖模式切換">
        <button
          type="button"
          role="tab"
          aria-selected={engineMode === 'leaflet'}
          className={`map-engine-tab ${engineMode === 'leaflet' ? 'active' : ''}`}
          onClick={() => setEngineMode('leaflet')}
        >
          <Globe size={14} />
          <span>免費收錄總覽 (Leaflet)</span>
          <span className="map-engine-count">{osmMappedCount}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={engineMode === 'google'}
          className={`map-engine-tab ${engineMode === 'google' ? 'active' : ''}`}
          onClick={() => setEngineMode('google')}
        >
          <MapPin size={14} />
          <span>Google 即時地圖</span>
          <span className="map-engine-count">{mappedItems.length}</span>
        </button>
      </div>

      {engineMode === 'leaflet' ? (
        <LeafletOverviewMap
          restaurants={restaurants}
          selectedCity={selectedCity}
          selectedKey={selectedKey}
          onSelectRestaurant={onSelectRestaurant}
        />
      ) : !apiKey || authError ? (
        <div className="map-alert" role="alert">
          <strong>Google 地圖載入異常</strong>
          <p>{authError || '尚未設定 Google Maps 瀏覽器金鑰（VITE_GOOGLE_MAPS_API_KEY）。'}</p>
        </div>
      ) : (
        <>
          <div className="map-toolbar">
            <div className="map-legend">
              <span className="legend-dot legend-crimson" /> 米其林
              <span className="legend-dot legend-forest" /> 葉穎儒清單
              <span className="legend-dot legend-amber" /> 500盤／500碗
              <span className="legend-dot legend-slate" /> Google 探索
            </div>
            <span className="map-count">
              已定位 {mappedItems.length} 間餐廳
              {mappedItems.length === 0 ? '（點擊「即時查詢該區 Google 評分」或任一餐廳即可標記座標）' : ''}
            </span>
          </div>

          <APIProvider apiKey={apiKey} language="zh-TW" region="TW">
            <div className="map-canvas">
          <GoogleMap
            defaultCenter={defaultCenter}
            defaultZoom={defaultZoom}
            mapId={mapId}
            internalUsageAttributionIds={['gmp_git_agentskills_v1']}
            gestureHandling="greedy"
            style={{ width: '100%', height: '100%' }}
          >
            <MapViewportSync
              center={defaultCenter}
              zoom={defaultZoom}
              markers={mappedItems.map((m) => m.liveGoogle!.location!)}
            />
            {mappedItems.map((item) => {
              const pos = item.liveGoogle!.location!;
              const palette = getPinPalette(item);
              const isSelected = selectedKey === item.key;
              return (
                <AdvancedMarker
                  key={item.key}
                  position={pos}
                  title={item.name}
                  zIndex={isSelected ? 50 : item.sources.length > 0 ? 20 : 10}
                  onClick={() => setActivePin(item)}
                >
                  <Pin
                    background={palette.bg}
                    borderColor={palette.border}
                    glyphColor={palette.glyph}
                    scale={isSelected ? 1.25 : 1}
                  />
                </AdvancedMarker>
              );
            })}

            {activePin?.liveGoogle?.location && (
              <InfoWindow
                position={activePin.liveGoogle.location}
                onCloseClick={() => setActivePin(null)}
              >
                <div className="map-infowindow">
                  <div className="map-iw-title">{activePin.name}</div>
                  <div className="map-iw-meta">
                    {activePin.liveGoogle.rating && (
                      <span className="map-iw-rating">
                        <Star size={12} fill="#C58B2A" stroke="#C58B2A" />
                        {activePin.liveGoogle.rating.toFixed(1)}
                        {activePin.liveGoogle.userRatingCount
                          ? ` (${activePin.liveGoogle.userRatingCount.toLocaleString()})`
                          : ''}
                      </span>
                    )}
                    <span>{'$'.repeat(activePin.liveGoogle.priceTier || activePin.priceTier)}</span>
                  </div>
                  {activePin.sources[0] && (
                    <div className="map-iw-source">
                      出處：{activePin.sources[0].recommender} · {activePin.sources[0].badge}
                    </div>
                  )}
                  <div className="map-iw-actions">
                    <button
                      type="button"
                      className="map-iw-btn"
                      onClick={() => onSelectRestaurant(activePin)}
                    >
                      查看評論與出處
                    </button>
                    {activePin.liveGoogle.googleMapsUri && (
                      <a
                        href={activePin.liveGoogle.googleMapsUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="map-iw-link"
                      >
                        Google 地圖 <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        </div>
      </APIProvider>
        </>
      )}
    </div>
  );
}
