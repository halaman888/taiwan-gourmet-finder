import React, { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { MergedRestaurant } from '../types';
import { getCityCenter } from '../data/taiwanRegions';

interface LeafletOverviewMapProps {
  restaurants: MergedRestaurant[];
  selectedCity: string;
  selectedKey: string | null;
  onSelectRestaurant: (item: MergedRestaurant) => void;
}

function getPinStyle(item: MergedRestaurant) {
  if (item.sourceTypes.includes('michelin_star')) {
    return { bg: '#7A1F2B', ring: '#D7BC84', size: 15, zIndex: 400 };
  }
  if (item.sourceTypes.includes('michelin_bib') || item.sourceTypes.includes('michelin_selected')) {
    return { bg: '#C65B3A', ring: '#FFFFFF', size: 13, zIndex: 300 };
  }
  if (item.sourceTypes.includes('curator_map')) {
    return { bg: '#235D4B', ring: '#FFFFFF', size: 12, zIndex: 200 };
  }
  if (item.sourceTypes.includes('500_dishes') || item.sourceTypes.includes('500_bowls')) {
    return { bg: '#C58B2A', ring: '#FFFFFF', size: 12, zIndex: 150 };
  }
  return { bg: '#3E4C59', ring: '#FFFFFF', size: 11, zIndex: 100 };
}

function createPinIcon(item: MergedRestaurant, isSelected: boolean): L.DivIcon {
  const { bg, ring, size } = getPinStyle(item);
  const px = isSelected ? size + 6 : size;
  const html = `<span class="lf-pin-dot${isSelected ? ' selected' : ''}" style="width:${px}px;height:${px}px;background:${bg};border-color:${isSelected ? '#D7BC84' : ring};"></span>`;
  return L.divIcon({
    className: 'lf-pin-wrapper',
    html,
    iconSize: [px, px],
    iconAnchor: [px / 2, px / 2],
    popupAnchor: [0, -px / 2 - 4],
  });
}

function buildPopupElement(
  item: MergedRestaurant,
  onSelectRestaurant: (item: MergedRestaurant) => void
): HTMLElement {
  const root = document.createElement('div');
  root.className = 'map-infowindow lf-popup-card';

  const title = document.createElement('div');
  title.className = 'map-iw-title';
  title.textContent = item.name;
  root.appendChild(title);

  const meta = document.createElement('div');
  meta.className = 'map-iw-meta';

  const loc = document.createElement('span');
  loc.textContent = `${item.city}${item.district ? `・${item.district}` : ''} · ${item.cuisine}`;
  meta.appendChild(loc);
  root.appendChild(meta);

  const priceRow = document.createElement('div');
  priceRow.className = 'lf-popup-price';
  const isUnverified = item.estimatedPriceRange === '均消依現場／Google 為準';
  priceRow.textContent = isUnverified
    ? '均消依現場／Google 為準'
    : `${'$'.repeat(item.priceTier)} ${item.estimatedPriceRange}`;
  root.appendChild(priceRow);

  if (item.sources.length > 0) {
    const srcWrap = document.createElement('div');
    srcWrap.className = 'map-iw-source';
    const badges = item.sources
      .slice(0, 3)
      .map((s) => (s.year && !s.badge.includes(s.year) ? `${s.badge} ${s.year}` : s.badge))
      .join(' · ');
    srcWrap.textContent = `推薦：${badges}`;
    root.appendChild(srcWrap);
  }

  const actions = document.createElement('div');
  actions.className = 'map-iw-actions';

  const detailBtn = document.createElement('button');
  detailBtn.type = 'button';
  detailBtn.className = 'map-iw-btn';
  detailBtn.textContent = '詳情／查 Google 星等';
  detailBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    onSelectRestaurant(item);
  });
  actions.appendChild(detailBtn);

  const mapsLink = document.createElement('a');
  mapsLink.className = 'map-iw-link';
  const query = encodeURIComponent(`${item.name} ${item.city}${item.district || ''}`);
  mapsLink.href = `https://www.google.com/maps/search/?api=1&query=${query}`;
  mapsLink.target = '_blank';
  mapsLink.rel = 'noopener noreferrer';
  mapsLink.textContent = 'Google 地圖 ↗';
  actions.appendChild(mapsLink);

  root.appendChild(actions);
  return root;
}

export function LeafletOverviewMap({
  restaurants,
  selectedCity,
  selectedKey,
  onSelectRestaurant,
}: LeafletOverviewMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectRestaurant);
  onSelectRef.current = onSelectRestaurant;

  // Strictly use ONLY open-source OpenStreetMap coordinates (never Google Places API content)
  const osmItems = useMemo(
    () =>
      restaurants.filter(
        (r) =>
          !r.isLiveDiscoveryOnly &&
          typeof r.osmLat === 'number' &&
          typeof r.osmLng === 'number'
      ),
    [restaurants]
  );

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter = selectedCity
      ? getCityCenter(selectedCity)
      : { lat: 23.97565, lng: 120.97388 };

    const map = L.map(containerRef.current, {
      center: [initialCenter.lat, initialCenter.lng],
      zoom: selectedCity ? 12 : 8,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    // Taiwan NLSC Official Electronic Map (free, no API key, 100% Traditional Chinese MRT & street labels)
    const nlscLayer = L.tileLayer(
      'https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/{z}/{y}/{x}',
      {
        attribution:
          '圖資：<a href="https://maps.nlsc.gov.tw/" target="_blank" rel="noopener noreferrer">內政部國土測繪中心</a> · 點位：&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
        maxZoom: 19,
        minZoom: 6,
      }
    );

    let fallbackAttached = false;
    let errorCount = 0;
    nlscLayer.on('tileerror', () => {
      errorCount += 1;
      if (!fallbackAttached && errorCount >= 4) {
        fallbackAttached = true;
        map.removeLayer(nlscLayer);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
          maxZoom: 19,
        }).addTo(map);
      }
    });

    nlscLayer.addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    // Ensure proper layout after CSS grid/tab transitions
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Sync markers and map bounds when filtered list or selected city changes
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const latLngs: L.LatLngExpression[] = [];
    for (const item of osmItems) {
      const pos: L.LatLngExpression = [item.osmLat!, item.osmLng!];
      latLngs.push(pos);

      const isSelected = selectedKey === item.key;
      const { zIndex } = getPinStyle(item);
      const marker = L.marker(pos, {
        icon: createPinIcon(item, isSelected),
        title: item.name,
        zIndexOffset: isSelected ? 1000 : zIndex,
      });

      marker.bindPopup(() => buildPopupElement(item, (picked) => onSelectRef.current(picked)), {
        maxWidth: 270,
        className: 'lf-fine-popup',
      });

      marker.addTo(group);
      if (isSelected) {
        marker.openPopup();
      }
    }

    if (latLngs.length === 1) {
      map.setView(latLngs[0], 15, { animate: true });
    } else if (latLngs.length > 1) {
      const bounds = L.latLngBounds(latLngs);
      map.fitBounds(bounds, { padding: [38, 38], maxZoom: 15, animate: true });
    } else {
      const fallbackCenter = selectedCity
        ? getCityCenter(selectedCity)
        : { lat: 23.97565, lng: 120.97388 };
      map.setView([fallbackCenter.lat, fallbackCenter.lng], selectedCity ? 12 : 8, {
        animate: true,
      });
    }
  }, [osmItems, selectedCity, selectedKey]);

  const totalCurated = restaurants.filter((r) => !r.isLiveDiscoveryOnly).length;

  return (
    <div className="leaflet-map-wrapper">
      <div className="map-toolbar">
        <div className="map-legend">
          <span className="legend-item">
            <span className="legend-dot legend-crimson" />
            米其林星級
          </span>
          <span className="legend-item">
            <span className="legend-dot legend-terracotta" />
            必比登／入選
          </span>
          <span className="legend-item">
            <span className="legend-dot legend-forest" />
            葉穎儒清單
          </span>
          <span className="legend-item">
            <span className="legend-dot legend-amber" />
            500盤／500碗
          </span>
        </div>
        <span className="map-count">
          已標記 <strong>{osmItems.length.toLocaleString()}</strong> / {totalCurated.toLocaleString()} 間名店・點擊圖釘查看詳情與星等
        </span>
      </div>
      <div ref={containerRef} className="map-canvas leaflet-canvas" />
    </div>
  );
}
