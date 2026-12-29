export type SourceType =
  | 'michelin_star'
  | 'michelin_bib'
  | 'michelin_selected'
  | 'curator_map'
  | '500_bowls'
  | '500_dishes'
  | 'community';

export interface RecommendationSource {
  sourceType: SourceType;
  recommender: string;
  badge: string;
  year?: string;
  proofUrl: string;
  reason: string;
}

export interface CuratedRestaurant {
  id: string;
  name: string;
  city: string;
  district: string;
  cuisine: string;
  priceTier: 1 | 2 | 3 | 4;
  estimatedPriceRange: string;
  signatureDish?: string;
  googlePlaceId?: string;
  mapsVerifiedStatus?: string;
  mapsVerifiedAt?: string;
  osmLat?: number;
  osmLng?: number;
  imageUrl?: string;
  address?: string;
  sources: RecommendationSource[];
  sourceTypes: SourceType[];
  isSeeded: boolean;
  ownerId: string;
  contributorName?: string;
  createdAt: string;
}

export interface GoogleReview {
  authorName: string;
  authorUri?: string;
  rating: number;
  relativePublishTimeDescription: string;
  text: string;
  publishTime?: string;
}

export interface GooglePlacePhoto {
  name: string;
  widthPx?: number;
  heightPx?: number;
  authorName?: string;
  authorUri?: string;
}

export interface LiveGooglePlaceData {
  placeId: string;
  displayName: string;
  formattedAddress: string;
  location?: { lat: number; lng: number };
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  priceTier?: 1 | 2 | 3 | 4;
  priceRangeText?: string;
  googleMapsUri?: string;
  websiteUri?: string;
  nationalPhoneNumber?: string;
  primaryTypeDisplayName?: string;
  businessStatus?: string;
  openNow?: boolean;
  weekdayDescriptions?: string[];
  editorialSummary?: string;
  reviews?: GoogleReview[];
  photos?: GooglePlacePhoto[];
  loadedDetails?: boolean;
}

export interface MergedRestaurant {
  key: string;
  curatedId?: string;
  name: string;
  city: string;
  district: string;
  cuisine: string;
  priceTier: 1 | 2 | 3 | 4;
  estimatedPriceRange: string;
  signatureDish?: string;
  googlePlaceId?: string;
  mapsVerifiedStatus?: string;
  mapsVerifiedAt?: string;
  osmLat?: number;
  osmLng?: number;
  imageUrl?: string;
  address?: string;
  sources: RecommendationSource[];
  sourceTypes: SourceType[];
  isCommunitySubmission?: boolean;
  contributorName?: string;
  ownerId?: string;
  liveGoogle?: LiveGooglePlaceData;
  isLiveDiscoveryOnly?: boolean;
}

export interface UserBookmark {
  id: string;
  ownerId: string;
  restaurantKey: string;
  restaurantName: string;
  city: string;
  district: string;
  priceTier: 1 | 2 | 3 | 4;
  primarySourceBadge?: string;
  primaryProofUrl?: string;
  googlePlaceId?: string;
  createdAt: string;
}

export interface UserRestaurantReview {
  id: string;
  restaurantKey: string;
  restaurantName: string;
  ownerId: string;
  authorName: string;
  authorPhotoUrl?: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export type SortOption = 'rating_desc' | 'reviews_desc' | 'authority_desc' | 'price_asc';
