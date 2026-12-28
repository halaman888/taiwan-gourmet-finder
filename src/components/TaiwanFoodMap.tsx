import React from 'react';
import type { MergedRestaurant } from '../types';
import { LeafletOverviewMap } from './LeafletOverviewMap';

interface TaiwanFoodMapProps {
  restaurants: MergedRestaurant[];
  selectedCity: string;
  selectedKey: string | null;
  onSelectRestaurant: (item: MergedRestaurant) => void;
}

export function TaiwanFoodMap({
  restaurants,
  selectedCity,
  selectedKey,
  onSelectRestaurant,
}: TaiwanFoodMapProps) {
  return (
    <div className="map-shell">
      <LeafletOverviewMap
        restaurants={restaurants}
        selectedCity={selectedCity}
        selectedKey={selectedKey}
        onSelectRestaurant={onSelectRestaurant}
      />
    </div>
  );
}
