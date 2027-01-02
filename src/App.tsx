import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  AlertCircle,
  Bookmark,
  ChevronDown,
  Compass,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  LayoutGrid,
  Loader2,
  LogIn,
  Map as MapIcon,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  getStandaloneBrowserUrl,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  PRICE_TIERS,
  TAIWAN_CITIES,
  normalizeCityName,
} from './data/taiwanRegions';
import { discoverDistrictPlaces, enrichRestaurantPlace } from './services/placesClient';
import type {
  CuratedRestaurant,
  LiveGooglePlaceData,
  MergedRestaurant,
  SortOption,
  SourceType,
  UserBookmark,
  UserRestaurantReview,
} from './types';
import { RestaurantCard } from './components/RestaurantCard';
import { RestaurantDetailDrawer } from './components/RestaurantDetailDrawer';
import { TaiwanFoodMap } from './components/TaiwanFoodMap';
import { SubmitSourceModal } from './components/SubmitSourceModal';
import { GourmetRouletteModal } from './components/GourmetRouletteModal';
import { BrandLogo } from './components/BrandLogo';

function normalizeNameForMatch(str: string): string {
  return str
    .toLowerCase()
    .replace(/[\s\-_・·。.,()（）【】「」'"|]/g, '')
    .replace(/台北|臺北|台中|臺中|台南|臺南|高雄|新北|新竹/g, '');
}

function normalizeSearchText(str: string): string {
  return str
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/臺/g, '台')
    .replace(/担/g, '擔')
    .replace(/舖/g, '鋪')
    .replace(/峯/g, '峰')
    .replace(/[麺麪]/g, '麵')
    .replace(/鷄/g, '雞')
    .replace(/舘/g, '館')
    .replace(/魯/g, '滷')
    .replace(/裏/g, '裡');
}

function extractCityDistrictFromAddress(
  address: string,
  fallbackCity: string,
  fallbackDistrict: string
): { city: string; district: string } {
  const normalized = address.replace(/臺/g, '台');
  for (const c of TAIWAN_CITIES) {
    if (normalized.includes(c.name)) {
      const matchedDist = c.districts.find((d) => normalized.includes(d));
      return { city: c.name, district: matchedDist || fallbackDistrict };
    }
  }
  return { city: fallbackCity || '台灣', district: fallbackDistrict };
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authBanner, setAuthBanner] = useState<{
    message: string;
    standaloneUrl?: string;
  } | null>(null);
  const [copiedAuthUrl, setCopiedAuthUrl] = useState(false);

  // Firestore data
  const [curatedList, setCuratedList] = useState<CuratedRestaurant[]>([]);
  const [curatedLoading, setCuratedLoading] = useState(true);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<UserBookmark[]>([]);
  const [userReviews, setUserReviews] = useState<UserRestaurantReview[]>([]);

  // Search & filters
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('');
  const [includeUnspecifiedDistrict, setIncludeUnspecifiedDistrict] = useState(false);
  const [selectedPrices, setSelectedPrices] = useState<Array<1 | 2 | 3 | 4>>([]);
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [showLiveDiscovery, setShowLiveDiscovery] = useState(true);
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [keyword, setKeyword] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('rating_desc');
  const [viewMode, setViewMode] = useState<'grid' | 'split'>('grid');
  const [showBookmarksOnly, setShowBookmarksOnly] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [displayLimit, setDisplayLimit] = useState(36);

  // Live Google Places state (session-only in-memory enrichment + district discovery)
  const [liveByCuratedId, setLiveByCuratedId] = useState<Record<string, LiveGooglePlaceData>>({});
  const [liveDiscoveryPlaces, setLiveDiscoveryPlaces] = useState<LiveGooglePlaceData[]>([]);
  const [discoverMeta, setDiscoverMeta] = useState<{ city: string; district: string } | null>(null);
  const [discovering, setDiscovering] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [enrichingKeys, setEnrichingKeys] = useState<Record<string, boolean>>({});

  // Drawer & Modal
  const [selectedDetailKey, setSelectedDetailKey] = useState<string | null>(null);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isRouletteOpen, setIsRouletteOpen] = useState(false);

  // Load 2,701 curated restaurants from Cloudflare static CDN JSON (0 Firestore reads),
  // then merge live community submissions (isSeeded == false) and user reviews from Firestore.
  useEffect(() => {
    let cancelled = false;
    setCuratedLoading(true);

    const normalizeRecord = (
      id: string,
      data: Record<string, unknown>,
      defaultSeeded: boolean
    ): CuratedRestaurant => ({
      id,
      name: String(data.name || ''),
      city: normalizeCityName(String(data.city || '')),
      district: String(data.district || ''),
      cuisine: String(data.cuisine || '精選餐廳'),
      priceTier: (Number(data.priceTier) || 2) as 1 | 2 | 3 | 4,
      estimatedPriceRange: String(data.estimatedPriceRange || ''),
      signatureDish: data.signatureDish ? String(data.signatureDish) : '',
      googlePlaceId: data.googlePlaceId ? String(data.googlePlaceId) : '',
      mapsVerifiedStatus: data.mapsVerifiedStatus ? String(data.mapsVerifiedStatus) : '',
      mapsVerifiedAt: data.mapsVerifiedAt ? String(data.mapsVerifiedAt) : '',
      osmLat: typeof data.osmLat === 'number' ? data.osmLat : undefined,
      osmLng: typeof data.osmLng === 'number' ? data.osmLng : undefined,
      imageUrl: data.imageUrl ? String(data.imageUrl) : '',
      address: data.address ? String(data.address) : '',
      sources: Array.isArray(data.sources) ? (data.sources as CuratedRestaurant['sources']) : [],
      sourceTypes: Array.isArray(data.sourceTypes)
        ? (data.sourceTypes as CuratedRestaurant['sourceTypes'])
        : [],
      isSeeded: typeof data.isSeeded === 'boolean' ? data.isSeeded : defaultSeeded,
      ownerId: String(data.ownerId || ''),
      contributorName: data.contributorName ? String(data.contributorName) : '',
      createdAt: String(data.createdAt || ''),
    });

    const mergeById = (
      baseList: CuratedRestaurant[],
      overlayList: CuratedRestaurant[]
    ): CuratedRestaurant[] => {
      if (overlayList.length === 0) return baseList;
      const overlayIds = new Set(overlayList.map((item) => item.id));
      return [...overlayList, ...baseList.filter((item) => !overlayIds.has(item.id))];
    };

    const catalogUrl = `/data/restaurants.json?v=${encodeURIComponent(__CATALOG_VERSION__)}`;
    let staticLoaded = false;

    const loadStaticCatalog = fetch(catalogUrl)
      .then((resp) => {
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        return resp.json() as Promise<Array<Record<string, unknown>>>;
      })
      .then((rows) => {
        if (cancelled) return [];
        const normalized = Array.isArray(rows)
          ? rows
              .filter((r) => r && typeof r.id === 'string' && typeof r.name === 'string')
              .map((r) => normalizeRecord(String(r.id), r, true))
          : [];
        if (normalized.length > 0) {
          staticLoaded = true;
          setCuratedList((prev) => {
            const communityOnly = prev.filter((item) => !item.isSeeded);
            return mergeById(normalized, communityOnly);
          });
          setCuratedLoading(false);
          setFirestoreError(null);
        }
        return normalized;
      });

    // Only read community-submitted restaurants from Firestore (drastically reduces daily reads)
    const communityQuery = query(
      collection(db, 'curated_restaurants'),
      where('isSeeded', '==', false)
    );
    getDocs(communityQuery)
      .then((snap) => {
        if (cancelled) return;
        const communityDocs = snap.docs.map((d) =>
          normalizeRecord(d.id, d.data() as Record<string, unknown>, false)
        );
        if (communityDocs.length > 0) {
          setCuratedList((prev) => mergeById(prev, communityDocs));
        }
      })
      .catch((err) => {
        if (cancelled) return;
        try {
          handleFirestoreError(err, OperationType.LIST, 'curated_restaurants');
        } catch {
          // Static catalog remains fully usable even if Firestore community query fails
        }
      });

    // Fallback to Firestore only if the static CDN JSON fails to load
    loadStaticCatalog.catch(() => {
      if (cancelled || staticLoaded) return;
      getDocs(collection(db, 'curated_restaurants'))
        .then((snap) => {
          if (cancelled) return;
          const docs = snap.docs.map((d) =>
            normalizeRecord(d.id, d.data() as Record<string, unknown>, true)
          );
          setCuratedList(docs);
          setCuratedLoading(false);
          setFirestoreError(null);
        })
        .catch((err) => {
          if (cancelled) return;
          setCuratedLoading(false);
          setFirestoreError('讀取精選餐廳資料庫時發生權限或連線錯誤。');
          try {
            handleFirestoreError(err, OperationType.LIST, 'curated_restaurants');
          } catch {
            // Structured error logged in handleFirestoreError
          }
        });
    });

    getDocs(query(collection(db, 'restaurant_reviews'), limit(200)))
      .then((snap) => {
        if (cancelled) return;
        const list: UserRestaurantReview[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            restaurantKey: String(data.restaurantKey || ''),
            restaurantName: String(data.restaurantName || ''),
            ownerId: String(data.ownerId || ''),
            authorName: String(data.authorName || '食客'),
            authorPhotoUrl: data.authorPhotoUrl ? String(data.authorPhotoUrl) : undefined,
            rating: Number(data.rating) || 5,
            comment: String(data.comment || ''),
            createdAt: String(data.createdAt || ''),
          };
        });
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setUserReviews(list);
      })
      .catch((err) => {
        if (cancelled) return;
        try {
          handleFirestoreError(err, OperationType.LIST, 'restaurant_reviews');
        } catch {
          // Structured error logged
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Auth listener + private bookmarks subscription ONLY when signed in
  useEffect(() => {
    let unsubBookmarks: Unsubscribe | null = null;
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
      unsubBookmarks?.();
      unsubBookmarks = null;

      if (!u) {
        setBookmarks([]);
        return;
      }

      const bq = query(collection(db, 'bookmarks'), where('ownerId', '==', u.uid));
      unsubBookmarks = onSnapshot(
        bq,
        (snap) => {
          const list: UserBookmark[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId),
              restaurantKey: String(data.restaurantKey),
              restaurantName: String(data.restaurantName),
              city: String(data.city || ''),
              district: String(data.district || ''),
              priceTier: (Number(data.priceTier) || 2) as 1 | 2 | 3 | 4,
              primarySourceBadge: data.primarySourceBadge ? String(data.primarySourceBadge) : '',
              primaryProofUrl: data.primaryProofUrl ? String(data.primaryProofUrl) : '',
              googlePlaceId: data.googlePlaceId ? String(data.googlePlaceId) : '',
              createdAt: String(data.createdAt || ''),
            };
          });
          setBookmarks(list);
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'bookmarks');
          } catch {
            // Structured error logged
          }
        }
      );
    });

    return () => {
      unsubBookmarks?.();
      unsubAuth();
    };
  }, []);

  const currentCityObj = useMemo(
    () => TAIWAN_CITIES.find((c) => c.name === selectedCity) || null,
    [selectedCity]
  );

  const handleCityChange = (nextCity: string) => {
    setSelectedCity(nextCity);
    setSelectedDistrict('');
    setPlacesError(null);
    if (!nextCity) {
      setLiveDiscoveryPlaces([]);
      setDiscoverMeta(null);
    }
  };

  const togglePriceTier = (tier: 1 | 2 | 3 | 4) => {
    setSelectedPrices((prev) =>
      prev.includes(tier) ? prev.filter((t) => t !== tier) : [...prev, tier]
    );
  };

  const handleGoogleSignIn = async (): Promise<boolean> => {
    setAuthBanner(null);
    const result = await signInWithGoogle();
    if (!result.success && result.errorMessage) {
      setAuthBanner({
        message: result.errorMessage,
        standaloneUrl: result.needsExternalBrowser
          ? result.standaloneUrl || getStandaloneBrowserUrl()
          : undefined,
      });
    }
    return result.success;
  };

  const handleToggleBookmark = async (item: MergedRestaurant) => {
    let activeUser = auth.currentUser;
    if (!activeUser) {
      const ok = await handleGoogleSignIn();
      if (!ok) return;
      activeUser = auth.currentUser;
      if (!activeUser) return;
    }

    const existing = bookmarks.find((b) => b.restaurantKey === item.key);
    try {
      if (existing) {
        await deleteDoc(doc(db, 'bookmarks', existing.id));
      } else {
        await addDoc(collection(db, 'bookmarks'), {
          ownerId: activeUser.uid,
          restaurantKey: item.key,
          restaurantName: item.name,
          city: item.city,
          district: item.district,
          priceTier: item.liveGoogle?.priceTier || item.priceTier,
          primarySourceBadge: item.sources[0]?.badge || 'Google 即時探索',
          primaryProofUrl:
            item.sources[0]?.proofUrl || item.liveGoogle?.googleMapsUri || '',
          googlePlaceId: item.liveGoogle?.placeId || '',
          createdAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          existing ? OperationType.DELETE : OperationType.CREATE,
          'bookmarks'
        );
      } catch {
        setFirestoreError('更新口袋名單時發生錯誤，請確認登入狀態。');
      }
    }
  };

  const handleSubmitNewSource = async (payload: {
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
  }) => {
    let activeUser = auth.currentUser;
    if (!activeUser) {
      const ok = await handleGoogleSignIn();
      if (!ok) {
        throw new Error('請先完成 Google 登入再提交推薦出處。');
      }
      activeUser = auth.currentUser;
      if (!activeUser) throw new Error('尚未取得登入狀態。');
    }

    try {
      const createdAt = new Date().toISOString();
      const newDocPayload = {
        name: payload.name,
        city: payload.city,
        district: payload.district,
        cuisine: payload.cuisine,
        priceTier: payload.priceTier,
        estimatedPriceRange: payload.estimatedPriceRange,
        signatureDish: payload.signatureDish,
        googlePlaceId: '',
        sources: [
          {
            sourceType: payload.sourceType,
            recommender: payload.recommender,
            badge: payload.badge,
            year: String(new Date().getFullYear()),
            proofUrl: payload.proofUrl,
            reason: payload.reason,
          },
        ],
        sourceTypes: [payload.sourceType],
        isSeeded: false,
        ownerId: activeUser.uid,
        contributorName: activeUser.displayName || '美食貢獻者',
        createdAt,
      };
      const docRef = await addDoc(collection(db, 'curated_restaurants'), newDocPayload);
      setCuratedList((prev) => [
        {
          id: docRef.id,
          ...newDocPayload,
          city: normalizeCityName(payload.city),
        },
        ...prev,
      ]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'curated_restaurants');
    }
  };

  const handleDeleteSubmission = async (curatedId: string) => {
    try {
      await deleteDoc(doc(db, 'curated_restaurants', curatedId));
      setCuratedList((prev) => prev.filter((item) => item.id !== curatedId));
      setSelectedDetailKey(null);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `curated_restaurants/${curatedId}`);
      } catch {
        setFirestoreError('無法刪除此筆投稿紀錄。');
      }
    }
  };

  const handleAddReview = async (payload: {
    restaurantKey: string;
    restaurantName: string;
    rating: number;
    comment: string;
  }) => {
    let activeUser = auth.currentUser;
    if (!activeUser) {
      const ok = await handleGoogleSignIn();
      if (!ok) throw new Error('請先完成 Google 登入再發表評論。');
      activeUser = auth.currentUser;
      if (!activeUser) throw new Error('尚未取得登入狀態。');
    }

    const trimmedComment = payload.comment.trim().slice(0, 400);
    if (!trimmedComment) throw new Error('請輸入評論內容。');

    const createdAt = new Date().toISOString();
    const authorPhotoUrl =
      activeUser.photoURL && /^https?:\/\//.test(activeUser.photoURL)
        ? activeUser.photoURL.slice(0, 500)
        : '';

    const docPayload = {
      restaurantKey: payload.restaurantKey.slice(0, 256),
      restaurantName: payload.restaurantName.slice(0, 120),
      ownerId: activeUser.uid,
      authorName: (activeUser.displayName || 'Google 食客').trim().slice(0, 60) || 'Google 食客',
      authorPhotoUrl,
      rating: Math.min(5, Math.max(1, Math.round(payload.rating))),
      comment: trimmedComment,
      createdAt,
    };

    try {
      const ref = await addDoc(collection(db, 'restaurant_reviews'), docPayload);
      setUserReviews((prev) => [
        {
          id: ref.id,
          ...docPayload,
          authorPhotoUrl: authorPhotoUrl || undefined,
        },
        ...prev,
      ]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'restaurant_reviews');
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    try {
      await deleteDoc(doc(db, 'restaurant_reviews', reviewId));
      setUserReviews((prev) => prev.filter((r) => r.id !== reviewId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `restaurant_reviews/${reviewId}`);
    }
  };

  const reviewsByRestaurantKey = useMemo(() => {
    const map: Record<string, UserRestaurantReview[]> = {};
    for (const r of userReviews) {
      if (!map[r.restaurantKey]) map[r.restaurantKey] = [];
      map[r.restaurantKey].push(r);
    }
    return map;
  }, [userReviews]);

  // Discover live Google Places for selected city + district + price levels
  const handleDiscoverDistrict = async () => {
    const targetCity = selectedCity || '台北市';
    if (!selectedCity) setSelectedCity(targetCity);
    setPlacesError(null);
    setDiscovering(true);

    try {
      const priceLevels = selectedPrices
        .map((tier) => PRICE_TIERS.find((p) => p.tier === tier)?.googleEnum)
        .filter((v): v is string => Boolean(v));

      const places = await discoverDistrictPlaces({
        city: targetCity,
        district: selectedDistrict,
        keyword: keyword.trim(),
        priceLevels,
      });

      setLiveDiscoveryPlaces(places);
      setDiscoverMeta({ city: targetCity, district: selectedDistrict });
      setShowLiveDiscovery(true);
      setSelectedSources((prev) =>
        prev.length > 0 && !prev.includes('google_discovery')
          ? [...prev, 'google_discovery']
          : prev
      );

      // Cross-match live places onto existing curated restaurants by normalized name
      setLiveByCuratedId((prev) => {
        const next = { ...prev };
        for (const item of curatedList) {
          if (item.city !== targetCity) continue;
          const normCurated = normalizeNameForMatch(item.name);
          const matched = places.find((p) => {
            if (item.googlePlaceId && p.placeId === item.googlePlaceId) return true;
            const normPlace = normalizeNameForMatch(p.displayName);
            return (
              normCurated.length >= 2 &&
              (normPlace.includes(normCurated) || normCurated.includes(normPlace))
            );
          });
          if (matched && !next[item.id]?.loadedDetails) {
            next[item.id] = matched;
          }
        }
        return next;
      });
    } catch (err) {
      setPlacesError(err instanceof Error ? err.message : '查詢 Google 即時餐廳失敗。');
    } finally {
      setDiscovering(false);
    }
  };

  const handleQuickEnrich = async (item: MergedRestaurant) => {
    setPlacesError(null);
    setEnrichingKeys((prev) => ({ ...prev, [item.key]: true }));
    try {
      const live = await enrichRestaurantPlace({
        placeId: item.liveGoogle?.placeId || item.googlePlaceId,
        name: item.name,
        city: item.city,
        district: item.district,
      });
      handleEnrichedUpdate(item.key, live);
    } catch (err) {
      setPlacesError(err instanceof Error ? err.message : '查詢即時星等失敗。');
    } finally {
      setEnrichingKeys((prev) => ({ ...prev, [item.key]: false }));
    }
  };

  const handleEnrichedUpdate = (key: string, liveData: LiveGooglePlaceData) => {
    if (key.startsWith('curated:')) {
      const curatedId = key.slice('curated:'.length);
      setLiveByCuratedId((prev) => ({ ...prev, [curatedId]: liveData }));
    } else if (key.startsWith('live:')) {
      const pid = key.slice('live:'.length);
      setLiveDiscoveryPlaces((prev) =>
        prev.map((p) => (p.placeId === pid ? { ...p, ...liveData } : p))
      );
    }
  };

  // Merge static curated restaurants + Firestore community submissions + Live Google Discovery results
  // with display-layer deduplication by googlePlaceId or (city + normalized name)
  const mergedRestaurants = useMemo<MergedRestaurant[]>(() => {
    const matchedPlaceIds = new Set<string>();
    const results: MergedRestaurant[] = [];
    const indexByPlaceId = new Map<string, number>();
    const indexByCityName = new Map<string, number>();

    const normalizeKey = (raw: string) =>
      raw
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/臺/g, '台')
        .replace(/[\(（\[【].*?[\)）\]】]/g, '')
        .replace(/[\s\-_・·。.,'"’‘`|｜\/\\&＆!！?？~～]/g, '')
        .trim();

    // Process seeded curated restaurants first so community submissions merge cleanly onto them if duplicated
    const orderedCurated = [...curatedList].sort((a, b) => Number(b.isSeeded) - Number(a.isSeeded));

    for (const c of orderedCurated) {
      const live = liveByCuratedId[c.id];
      const pid = live?.placeId || c.googlePlaceId || '';
      if (pid) matchedPlaceIds.add(pid);

      const inferredLive =
        !c.district && live?.formattedAddress
          ? extractCityDistrictFromAddress(live.formattedAddress, c.city, '')
          : null;
      const effectiveCity = inferredLive?.city || c.city;
      const effectiveDistrict = c.district || inferredLive?.district || '';
      const nameKey = `${effectiveCity}|${normalizeKey(c.name)}`;

      const existingIdx =
        (pid && indexByPlaceId.has(pid) ? indexByPlaceId.get(pid) : undefined) ??
        (indexByCityName.has(nameKey) ? indexByCityName.get(nameKey) : undefined);

      if (existingIdx !== undefined) {
        const existing = results[existingIdx];
        const districtsConflict =
          Boolean(existing.district) &&
          Boolean(effectiveDistrict) &&
          existing.district !== effectiveDistrict;
        if (!districtsConflict) {
          const mergedSources = [...existing.sources];
          for (const s of c.sources) {
            const dup = mergedSources.some(
              (es) => es.sourceType === s.sourceType && es.proofUrl === s.proofUrl && es.badge === s.badge
            );
            if (!dup) mergedSources.push(s);
          }
          existing.sources = mergedSources;
          existing.sourceTypes = Array.from(
            new Set([...existing.sourceTypes, ...c.sourceTypes])
          );
          if (!existing.district && effectiveDistrict) existing.district = effectiveDistrict;
          if (!existing.googlePlaceId && pid) existing.googlePlaceId = pid;
          if (!existing.liveGoogle && live) existing.liveGoogle = live;
          continue;
        }
      }

      const idx = results.length;
      if (pid) indexByPlaceId.set(pid, idx);
      if (normalizeKey(c.name).length >= 2) indexByCityName.set(nameKey, idx);

      results.push({
        key: `curated:${c.id}`,
        curatedId: c.id,
        name: c.name,
        city: effectiveCity,
        district: effectiveDistrict,
        cuisine: c.cuisine,
        priceTier: c.priceTier,
        estimatedPriceRange: c.estimatedPriceRange,
        signatureDish: c.signatureDish,
        googlePlaceId: c.googlePlaceId,
        mapsVerifiedStatus: c.mapsVerifiedStatus,
        mapsVerifiedAt: c.mapsVerifiedAt,
        osmLat: c.osmLat,
        osmLng: c.osmLng,
        imageUrl: c.imageUrl,
        address: c.address,
        sources: [...c.sources],
        sourceTypes: [...c.sourceTypes],
        isCommunitySubmission: !c.isSeeded,
        contributorName: c.contributorName,
        ownerId: c.ownerId,
        liveGoogle: live,
      });
    }

    for (const p of liveDiscoveryPlaces) {
      if (matchedPlaceIds.has(p.placeId)) continue;
      const inferred = extractCityDistrictFromAddress(
        p.formattedAddress,
        discoverMeta?.city || selectedCity,
        discoverMeta?.district || selectedDistrict
      );
      const tier = p.priceTier || 2;
      const tierMeta = PRICE_TIERS.find((t) => t.tier === tier)!;
      results.push({
        key: `live:${p.placeId}`,
        name: p.displayName,
        city: inferred.city,
        district: inferred.district,
        cuisine: p.primaryTypeDisplayName || '精選餐廳',
        priceTier: tier,
        estimatedPriceRange: p.priceRangeText || tierMeta.rangeText,
        googlePlaceId: p.placeId,
        mapsVerifiedStatus: 'OPERATIONAL',
        sources: [],
        sourceTypes: [],
        liveGoogle: p,
        isLiveDiscoveryOnly: true,
      });
    }

    return results;
  }, [curatedList, liveByCuratedId, liveDiscoveryPlaces, discoverMeta, selectedCity, selectedDistrict]);

  const existingRestaurantSummaries = useMemo(
    () =>
      mergedRestaurants
        .filter((r) => !r.isLiveDiscoveryOnly)
        .map((r) => ({
          key: r.key,
          name: r.name,
          city: r.city,
          district: r.district,
        })),
    [mergedRestaurants]
  );

  const bookmarkedKeys = useMemo(
    () => new Set(bookmarks.map((b) => b.restaurantKey)),
    [bookmarks]
  );

  // Filter & sort merged restaurants
  const visibleRestaurants = useMemo(() => {
    const kw = normalizeSearchText(keyword.trim());

    const matchesSelectedYear = (item: MergedRestaurant, targetYear: string) => {
      if (targetYear === 'all') return true;
      const yNum = Number(targetYear);
      return item.sources.some((s) => {
        const text = `${s.year || ''} ${s.recommender || ''} ${s.badge || ''}`;
        if (text.includes(targetYear)) return true;
        const rangeMatch = text.match(/(202\d)[–\-~](202\d)/);
        if (rangeMatch) {
          return yNum >= Number(rangeMatch[1]) && yNum <= Number(rangeMatch[2]);
        }
        return false;
      });
    };

    const filtered = mergedRestaurants.filter((item) => {
      if (showBookmarksOnly && !bookmarkedKeys.has(item.key)) return false;
      if (selectedCity && item.city !== selectedCity) return false;
      if (selectedDistrict) {
        if (item.district) {
          if (item.district !== selectedDistrict) return false;
        } else if (!includeUnspecifiedDistrict) {
          return false;
        }
      }

      if (selectedPrices.length > 0) {
        const tier = item.liveGoogle?.priceTier || item.priceTier;
        if (!selectedPrices.includes(tier)) return false;
      }

      if (
        item.isLiveDiscoveryOnly &&
        !showLiveDiscovery &&
        !selectedSources.includes('google_discovery')
      ) {
        return false;
      }

      if (selectedSources.length > 0) {
        const wantsLiveGoogle = selectedSources.includes('live_google');
        const categoryTags = selectedSources.filter((s) => s !== 'live_google');

        if (wantsLiveGoogle && !item.liveGoogle) return false;

        if (categoryTags.length > 0) {
          const matchesAnyCategory = categoryTags.some((tag) => {
            if (tag === 'google_discovery') return Boolean(item.isLiveDiscoveryOnly);
            if (tag === '500_awards') {
              return (
                item.sourceTypes.includes('500_dishes') ||
                item.sourceTypes.includes('500_bowls')
              );
            }
            if (tag === 'community') {
              return Boolean(item.isCommunitySubmission) || item.sourceTypes.includes('community');
            }
            return item.sourceTypes.includes(tag as SourceType);
          });
          if (!matchesAnyCategory) return false;
        }
      }

      if (
        !(item.isLiveDiscoveryOnly && selectedSources.includes('google_discovery')) &&
        !matchesSelectedYear(item, selectedYear)
      ) {
        return false;
      }

      if (kw) {
        const haystack = normalizeSearchText(
          [
            item.name,
            item.city,
            item.district,
            item.address || '',
            item.cuisine,
            item.signatureDish || '',
            ...item.sources.map((s) => `${s.recommender} ${s.badge} ${s.year || ''} ${s.reason}`),
          ].join(' ')
        );
        if (!haystack.includes(kw)) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'rating_desc') {
        const ra = a.liveGoogle?.rating ?? -1;
        const rb = b.liveGoogle?.rating ?? -1;
        if (rb !== ra) return rb - ra;
        const ca = a.liveGoogle?.userRatingCount ?? -1;
        const cb = b.liveGoogle?.userRatingCount ?? -1;
        if (cb !== ca) return cb - ca;
        return b.sources.length - a.sources.length;
      }
      if (sortBy === 'reviews_desc') {
        const ca = a.liveGoogle?.userRatingCount ?? -1;
        const cb = b.liveGoogle?.userRatingCount ?? -1;
        if (cb !== ca) return cb - ca;
        const ra = a.liveGoogle?.rating ?? -1;
        const rb = b.liveGoogle?.rating ?? -1;
        if (rb !== ra) return rb - ra;
        return b.sources.length - a.sources.length;
      }
      if (sortBy === 'price_asc') {
        const pa = a.liveGoogle?.priceTier || a.priceTier;
        const pb = b.liveGoogle?.priceTier || b.priceTier;
        if (pa !== pb) return pa - pb;
        return (b.liveGoogle?.rating ?? 0) - (a.liveGoogle?.rating ?? 0);
      }
      // authority_desc
      const score = (x: MergedRestaurant) =>
        (x.sourceTypes.includes('michelin_star') ? 10 : 0) +
        (x.sourceTypes.includes('michelin_bib') ? 6 : 0) +
        (x.sourceTypes.includes('curator_map') ? 5 : 0) +
        (x.sourceTypes.includes('500_dishes') || x.sourceTypes.includes('500_bowls') ? 5 : 0) +
        x.sources.length * 3;
      const diff = score(b) - score(a);
      if (diff !== 0) return diff;
      return (b.liveGoogle?.rating ?? 0) - (a.liveGoogle?.rating ?? 0);
    });
  }, [
    mergedRestaurants,
    showBookmarksOnly,
    bookmarkedKeys,
    selectedCity,
    selectedDistrict,
    includeUnspecifiedDistrict,
    selectedPrices,
    selectedSources,
    showLiveDiscovery,
    selectedYear,
    keyword,
    sortBy,
  ]);

  useEffect(() => {
    setDisplayLimit(36);
  }, [
    selectedCity,
    selectedDistrict,
    includeUnspecifiedDistrict,
    selectedPrices,
    selectedSources,
    showLiveDiscovery,
    selectedYear,
    keyword,
    sortBy,
    showBookmarksOnly,
  ]);

  useEffect(() => {
    setIncludeUnspecifiedDistrict(false);
  }, [selectedCity, selectedDistrict]);

  const unspecifiedDistrictCount = useMemo(() => {
    if (!selectedCity || !selectedDistrict) return 0;
    return mergedRestaurants.filter(
      (item) => item.city === selectedCity && !item.district && !item.isLiveDiscoveryOnly
    ).length;
  }, [mergedRestaurants, selectedCity, selectedDistrict]);

  const selectedDetailRestaurant = useMemo(
    () => mergedRestaurants.find((r) => r.key === selectedDetailKey) || null,
    [mergedRestaurants, selectedDetailKey]
  );

  const liveDiscoveryCount = useMemo(
    () => mergedRestaurants.filter((r) => r.isLiveDiscoveryOnly).length,
    [mergedRestaurants]
  );

  const isLiveDiscoveryVisible =
    selectedSources.length > 0
      ? selectedSources.includes('google_discovery')
      : showLiveDiscovery;

  const toggleSourceFilter = (id: string) => {
    if (id === 'all') {
      setSelectedSources([]);
      setShowLiveDiscovery(true);
      return;
    }
    setSelectedSources((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (id === 'google_discovery') {
        setShowLiveDiscovery(true);
      }
      return [...prev, id];
    });
  };

  const handleToggleDiscoveryVisibility = () => {
    if (selectedSources.length > 0) {
      setSelectedSources((prev) => {
        if (prev.includes('google_discovery')) {
          setShowLiveDiscovery(false);
          return prev.filter((item) => item !== 'google_discovery');
        }
        setShowLiveDiscovery(true);
        return [...prev, 'google_discovery'];
      });
    } else {
      setShowLiveDiscovery((prev) => !prev);
    }
  };

  const activeAdvancedFilterCount =
    selectedSources.length + (selectedYear !== 'all' ? 1 : 0);

  const handleGoHome = () => {
    setSelectedCity('');
    setSelectedDistrict('');
    setIncludeUnspecifiedDistrict(false);
    setSelectedPrices([]);
    setSelectedSources([]);
    setShowLiveDiscovery(true);
    setSelectedYear('all');
    setKeyword('');
    setSortBy('rating_desc');
    setViewMode('grid');
    setShowBookmarksOnly(false);
    setShowAdvancedFilters(false);
    setDisplayLimit(36);
    setSelectedDetailKey(null);
    setIsSubmitModalOpen(false);
    setIsRouletteOpen(false);
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="app-root">
      <header className="site-header">
        <div className="header-inner">
          <button
            type="button"
            className="brand-block brand-home-btn"
            onClick={handleGoHome}
            aria-label="回到尋味台灣首頁"
            title="回到首頁（重置篩選）"
          >
            <div className="brand-mark">
              <BrandLogo />
            </div>
            <div className="brand-text">
              <div className="brand-title">尋味台灣</div>
              <div className="brand-sub">TAIWAN GASTRONOMY GUIDE</div>
            </div>
          </button>

          <div className="header-actions">
            <button
              type="button"
              id="btn-toggle-bookmarks"
              className={`header-btn ${showBookmarksOnly ? 'active' : ''}`}
              onClick={() => setShowBookmarksOnly((prev) => !prev)}
            >
              <Bookmark size={14} />
              <span className="btn-label-full">口袋名單</span>
              <span className="btn-label-short">口袋</span>
              {bookmarks.length > 0 && <span className="count-dot">{bookmarks.length}</span>}
            </button>

            <button
              type="button"
              id="btn-open-submit-modal"
              className="header-btn header-btn-primary"
              onClick={() => setIsSubmitModalOpen(true)}
            >
              <Plus size={14} />
              <span className="btn-label-full">投稿美食</span>
              <span className="btn-label-short">投稿</span>
            </button>

            {user ? (
              <div className="user-pill">
                {user.photoURL && (
                  <img src={user.photoURL} alt={user.displayName || 'User'} className="user-avatar" />
                )}
                <span className="user-name-text">{user.displayName || user.email}</span>
                <button type="button" className="user-signout-btn" onClick={signOutUser}>
                  登出
                </button>
              </div>
            ) : (
              <button
                type="button"
                id="btn-google-signin"
                className="header-btn"
                onClick={handleGoogleSignIn}
              >
                <LogIn size={14} />
                <span className="btn-label-full">Google 登入</span>
                <span className="btn-label-short">登入</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="main-container">
        {/* Auth / API / DB Alerts */}
        {authBanner && (
          <div className="inline-alert inline-alert-info" role="status">
            <Info size={16} />
            <div className="inline-alert-text">
              <span>{authBanner.message}</span>
              {authBanner.standaloneUrl && (
                <>
                  <a
                    href={authBanner.standaloneUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="external-signin-link"
                  >
                    在外部瀏覽器開啟 <ExternalLink size={13} />
                  </a>
                  <button
                    type="button"
                    className="retry-link-btn"
                    onClick={() => {
                      const cleanUrl = authBanner.standaloneUrl!.replace(
                        /([?&])openExternalBrowser=1(&?)/,
                        (_, p1, p2) => (p1 === '?' && p2 ? '?' : p2 ? p1 : '')
                      );
                      navigator.clipboard?.writeText(cleanUrl).then(() => {
                        setCopiedAuthUrl(true);
                        window.setTimeout(() => setCopiedAuthUrl(false), 2200);
                      });
                    }}
                  >
                    {copiedAuthUrl ? '已複製網址 ✓' : '複製網址'}
                  </button>
                </>
              )}
            </div>
            <button
              type="button"
              className="inline-alert-dismiss"
              onClick={() => setAuthBanner(null)}
              aria-label="關閉提示"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {firestoreError && (
          <div className="inline-alert" role="alert">
            <AlertCircle size={16} />
            <span className="inline-alert-text">{firestoreError}</span>
            <button
              type="button"
              className="inline-alert-dismiss"
              onClick={() => setFirestoreError(null)}
              aria-label="關閉提示"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {placesError && (
          <div className="inline-alert inline-alert-info" role="status">
            <Info size={16} />
            <span className="inline-alert-text">{placesError}</span>
            <button
              type="button"
              className="inline-alert-dismiss"
              onClick={() => setPlacesError(null)}
              aria-label="關閉提示"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* Search & Filter Panel */}
        <section className="search-panel" aria-label="美食搜尋與篩選條件">
          <div className="filter-primary-row">
            <div className="region-select-pair">
              <div className="control-group">
                <label htmlFor="select-city">縣市</label>
                <select
                  id="select-city"
                  className="control-select"
                  value={selectedCity}
                  onChange={(e) => handleCityChange(e.target.value)}
                >
                  <option value="">全台 22 縣市</option>
                  {TAIWAN_CITIES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="control-group">
                <label htmlFor="select-district">行政區</label>
                <select
                  id="select-district"
                  className="control-select"
                  value={selectedDistrict}
                  disabled={!currentCityObj}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                >
                  <option value="">
                    {currentCityObj ? `全部行政區` : '請先選縣市'}
                  </option>
                  {currentCityObj?.districts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="keyword-action-pair">
              <div className="control-group keyword-group">
                <label htmlFor="input-keyword">關鍵字</label>
                <input
                  id="input-keyword"
                  type="search"
                  className="control-input"
                  placeholder="搜尋店名、料理或標籤（例：牛肉湯、壽司、必比登）"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && selectedCity) handleDiscoverDistrict();
                  }}
                />
              </div>

              <button
                type="button"
                id="btn-discover-google"
                className="discover-cta-btn"
                disabled={discovering}
                onClick={handleDiscoverDistrict}
              >
                {discovering ? (
                  <>
                    <Loader2 size={15} className="spin" /> 探索中…
                  </>
                ) : (
                  <>
                    <Compass size={15} /> Google 探索該區
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="filter-secondary-row">
            <div className="filter-price-bar">
              <div className="filter-strip">
                <span className="strip-label">價位</span>
                <div className="chip-group">
                  <button
                    type="button"
                    className={`price-pill ${selectedPrices.length === 0 ? 'active' : ''}`}
                    onClick={() => setSelectedPrices([])}
                  >
                    <strong>不限</strong>
                  </button>
                  {PRICE_TIERS.map((p) => {
                    const active = selectedPrices.includes(p.tier);
                    return (
                      <button
                        key={p.tier}
                        type="button"
                        className={`price-pill ${active ? 'active' : ''}`}
                        onClick={() => togglePriceTier(p.tier)}
                        title={p.rangeText}
                      >
                        <strong>{p.symbol}</strong>
                        <span className="price-pill-range">{p.rangeText}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="filter-bar-actions">
                <button
                  type="button"
                  id="btn-open-roulette"
                  className="roulette-trigger-btn"
                  onClick={() => setIsRouletteOpen(true)}
                >
                  <Sparkles size={13} />
                  <span>尋味轉盤</span>
                </button>

                <button
                  type="button"
                  className={`advanced-filter-toggle ${showAdvancedFilters || activeAdvancedFilterCount > 0 ? 'active' : ''}`}
                  aria-expanded={showAdvancedFilters}
                  onClick={() => setShowAdvancedFilters((prev) => !prev)}
                >
                  <SlidersHorizontal size={13} />
                  <span>來源・年份</span>
                  {activeAdvancedFilterCount > 0 && (
                    <span className="count-dot">{activeAdvancedFilterCount}</span>
                  )}
                  <ChevronDown
                    size={14}
                    className={showAdvancedFilters ? 'chevron-rotated' : ''}
                  />
                </button>
              </div>
            </div>

            {showAdvancedFilters && (
              <div className="advanced-filters-panel">
                <div className="filter-strip">
                  <span className="strip-label">推薦標籤</span>
                  <div className="chip-group">
                    {[
                      { id: 'all', label: '全部' },
                      { id: 'michelin_star', label: '米其林星級' },
                      { id: 'michelin_bib', label: '必比登' },
                      { id: 'michelin_selected', label: '米其林入選' },
                      { id: '500_awards', label: '500盤 / 500碗' },
                      { id: 'curator_map', label: '葉穎儒清單' },
                      { id: 'community', label: '社群投稿' },
                      {
                        id: 'google_discovery',
                        label:
                          liveDiscoveryCount > 0
                            ? `Google 即時探索 (${liveDiscoveryCount})`
                            : 'Google 即時探索',
                      },
                      { id: 'live_google', label: '已查 Google 評分' },
                    ].map((opt) => {
                      const isActive =
                        opt.id === 'all'
                          ? selectedSources.length === 0
                          : selectedSources.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={isActive}
                          className={`source-filter-pill ${isActive ? 'active' : ''}`}
                          onClick={() => toggleSourceFilter(opt.id)}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="filter-strip">
                  <span className="strip-label">入選年份</span>
                  <div className="chip-group">
                    {[
                      { id: 'all', label: '全部年份' },
                      { id: '2026', label: '2026' },
                      { id: '2025', label: '2025' },
                      { id: '2024', label: '2024' },
                      { id: '2023', label: '2023' },
                      { id: '2022', label: '2022' },
                    ].map((yr) => (
                      <button
                        key={yr.id}
                        type="button"
                        className={`source-filter-pill ${selectedYear === yr.id ? 'active' : ''}`}
                        onClick={() => setSelectedYear(yr.id)}
                      >
                        {yr.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Results Toolbar */}
        <section className="results-toolbar">
          <div className="results-summary">
            <span className="results-count">
              {showBookmarksOnly ? '我的口袋名單：' : '共 '}
              <strong>{visibleRestaurants.length}</strong> 間餐廳
            </span>

            {selectedCity && selectedDistrict && unspecifiedDistrictCount > 0 && (
              <button
                type="button"
                className={`discovery-toggle-pill ${includeUnspecifiedDistrict ? '' : 'is-hidden'}`}
                onClick={() => setIncludeUnspecifiedDistrict((prev) => !prev)}
                title="部分原始榜單僅註明縣市、尚未細分行政區，可視需求展開一併瀏覽"
              >
                <span>
                  {includeUnspecifiedDistrict ? '✓ 已含' : '＋ 含'}
                  {selectedCity}尚未分區 ({unspecifiedDistrictCount})
                </span>
              </button>
            )}

            {liveDiscoveryCount > 0 && (
              <button
                type="button"
                className={`discovery-toggle-pill ${isLiveDiscoveryVisible ? '' : 'is-hidden'}`}
                onClick={handleToggleDiscoveryVisibility}
                title={
                  isLiveDiscoveryVisible
                    ? '點擊暫時隱藏 Google 即時探索結果'
                    : '點擊重新顯示 Google 即時探索結果'
                }
              >
                {isLiveDiscoveryVisible ? <Eye size={13} /> : <EyeOff size={13} />}
                <span>
                  Google 即時探索 ({liveDiscoveryCount})・
                  {isLiveDiscoveryVisible ? '顯示中' : '已隱藏'}
                </span>
              </button>
            )}
          </div>

          <div className="toolbar-right">
            <select
              id="select-sort"
              aria-label="排序方式"
              className="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
            >
              <option value="rating_desc">依 Google 星等（高 → 低）</option>
              <option value="reviews_desc">依 Google 評論數（多 → 少）</option>
              <option value="authority_desc">依推薦標籤優先</option>
              <option value="price_asc">依預估價位（低 → 高）</option>
            </select>

            <div className="view-toggle" role="group" aria-label="檢視模式">
              <button
                type="button"
                className={viewMode === 'grid' ? 'active' : ''}
                onClick={() => setViewMode('grid')}
              >
                <LayoutGrid size={14} /> 卡片
              </button>
              <button
                type="button"
                className={viewMode === 'split' ? 'active' : ''}
                onClick={() => setViewMode('split')}
              >
                <MapIcon size={14} /> 地圖
              </button>
            </div>
          </div>
        </section>

        {/* Main Content Grid / Split Map View */}
        {curatedLoading ? (
          <div className="empty-state">
            <Loader2 size={28} className="spin" />
            <p>正在載入台灣美食名錄…</p>
          </div>
        ) : (
          <div className={`content-layout view-${viewMode}`}>
            <div className="cards-column">
              {visibleRestaurants.length === 0 ? (
                <div className="empty-state">
                  <h3>目前篩選條件尚無已收錄餐廳</h3>
                  <p>
                    可直接點擊下方按鈕，透過 Google 地圖即時探索
                    {selectedCity ? `「${selectedCity}${selectedDistrict}」` : '該區域'}
                    的高評分餐廳。
                  </p>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={discovering}
                    onClick={handleDiscoverDistrict}
                  >
                    <Search size={15} /> 即時探索該區 Google 高評分美食
                  </button>
                </div>
              ) : (
                <>
                  <div className="cards-grid">
                    {visibleRestaurants.slice(0, displayLimit).map((item) => (
                      <RestaurantCard
                        key={item.key}
                        item={item}
                        isBookmarked={bookmarkedKeys.has(item.key)}
                        isEnriching={Boolean(enrichingKeys[item.key])}
                        userReviews={reviewsByRestaurantKey[item.key] || []}
                        currentUserUid={user?.uid}
                        onToggleBookmark={handleToggleBookmark}
                        onOpenDetail={(r) => setSelectedDetailKey(r.key)}
                        onQuickEnrich={handleQuickEnrich}
                        onRequestSignIn={handleGoogleSignIn}
                        onAddReview={handleAddReview}
                        onDeleteReview={handleDeleteReview}
                      />
                    ))}
                  </div>
                  {visibleRestaurants.length > displayLimit && (
                    <div className="load-more-wrap">
                      <button
                        type="button"
                        className="load-more-btn"
                        onClick={() => setDisplayLimit((prev) => prev + 36)}
                      >
                        顯示更多餐廳（已顯示 {Math.min(displayLimit, visibleRestaurants.length)} / 共{' '}
                        {visibleRestaurants.length} 間）
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            {viewMode === 'split' && (
              <div className="map-column">
                <TaiwanFoodMap
                  restaurants={visibleRestaurants}
                  selectedCity={selectedCity}
                  selectedKey={selectedDetailKey}
                  onSelectRestaurant={(r) => setSelectedDetailKey(r.key)}
                />
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="site-footer" id="sources-directory">
        <div className="footer-inner">
          <div className="footer-sources-header">
            <h2 className="footer-sources-title">資料來源與權威出處</h2>
            <p className="footer-sources-note">
              收錄 2022–2026 歷屆官方評鑑榜單與美食達人地圖清單，每天凌晨 03:00 自動比對 Google 地圖營業狀態，點開任一餐廳亦可即時查看最新 Google 星等、評論與原始出處連結。
            </p>
          </div>

          <div className="footer-sources-grid">
            <div className="footer-source-group">
              <h3>《臺灣米其林指南》2022–2026</h3>
              <ul>
                <li>
                  <a href="https://guide.michelin.com/tw/zh_TW" target="_blank" rel="noopener noreferrer">
                    臺灣米其林指南官網總覽 <ExternalLink size={11} />
                  </a>
                </li>
                <li>
                  <a href="https://guide.michelin.com/tw/zh_TW/article/michelin-guide-ceremony/taiwan-full-list" target="_blank" rel="noopener noreferrer">
                    2026 完整名單（星級／必比登／入選） <ExternalLink size={11} />
                  </a>
                </li>
                <li>
                  <a href="https://guide.michelin.com/tw/zh_TW/article/michelin-guide-ceremony/michelin-stars-taiwan-2026" target="_blank" rel="noopener noreferrer">
                    2026 星級餐廳名單 <ExternalLink size={11} />
                  </a>
                </li>
                <li>
                  <a href="https://guide.michelin.com/tw/zh_TW/article/michelin-guide-ceremony/taiwan-2026-bib-gourmand-list" target="_blank" rel="noopener noreferrer">
                    2026 必比登推介名單 <ExternalLink size={11} />
                  </a>
                </li>
                <li>
                  <a href="https://guide.michelin.com/tw/zh_TW/article/michelin-guide-ceremony/michelin-guide-taiwan-2025-bib-gourmand-selection" target="_blank" rel="noopener noreferrer">
                    2025 必比登推介名單 <ExternalLink size={11} />
                  </a>
                </li>
                <li>
                  <a href="https://guide.michelin.com/tw/zh_TW/article/michelin-guide-ceremony/michelin-guide-taiwan-starred-restaurant-2024" target="_blank" rel="noopener noreferrer">
                    2024 星級餐廳名單 <ExternalLink size={11} />
                  </a>
                </li>
                <li>
                  <a href="https://guide.michelin.com/tw/zh_TW/article/michelin-guide-ceremony/michelin-guide-taiwan-2024-bib-gourmand-selection" target="_blank" rel="noopener noreferrer">
                    2024 必比登推介名單 <ExternalLink size={11} />
                  </a>
                </li>
                <li>
                  <a href="https://guide.michelin.com/tw/zh_TW/article/michelin-guide-ceremony/michelin-guide-taiwan-starred-restaurant-2023" target="_blank" rel="noopener noreferrer">
                    2023 星級餐廳名單 <ExternalLink size={11} />
                  </a>
                </li>
                <li>
                  <a href="https://guide.michelin.com/tw/zh_TW/article/news-and-views/michelin-guide-taipei-taichung-tainan-kaohsiung-2022-bib-gourmand-selection" target="_blank" rel="noopener noreferrer">
                    2022 必比登推介名單 <ExternalLink size={11} />
                  </a>
                </li>
              </ul>
            </div>

            <div className="footer-source-group">
              <h3>《500碗》2023–2026 ＆《500盤》</h3>
              <ul>
                <li>
                  <a href="https://500times.udn.com/wtimes/story/123497/9547367" target="_blank" rel="noopener noreferrer">
                    《500碗 2026》第四屆完整得獎名單 <ExternalLink size={11} />
                  </a>
                </li>
                <li>
                  <a href="https://500times.udn.com/wtimes/story/123497/8882851" target="_blank" rel="noopener noreferrer">
                    《500碗 2025》第三屆得獎與三連霸名單 <ExternalLink size={11} />
                  </a>
                </li>
                <li>
                  <a href="https://500times.udn.com/wtimes/story/123497/8165823" target="_blank" rel="noopener noreferrer">
                    《500碗 2024》第二屆得獎名單 <ExternalLink size={11} />
                  </a>
                </li>
                <li>
                  <a href="https://500times.udn.com/wtimes/story/123497/7206408" target="_blank" rel="noopener noreferrer">
                    《500碗 2023》第一屆完整得獎名單 <ExternalLink size={11} />
                  </a>
                </li>
                <li>
                  <a href="https://500times.udn.com/wtimes/story/122412/9754110" target="_blank" rel="noopener noreferrer">
                    《500盤 2026》第六屆得獎名單 <ExternalLink size={11} />
                  </a>
                </li>
                <li>
                  <a href="https://500times.udn.com/search/tagging/8787/500%E7%9B%A4" target="_blank" rel="noopener noreferrer">
                    《500盤》歷屆專題總覽 <ExternalLink size={11} />
                  </a>
                </li>
              </ul>
            </div>

            <div className="footer-source-group">
              <h3>達人清單與即時評分來源</h3>
              <ul>
                <li>
                  <a
                    href="https://www.google.com/maps/@/data=!3m1!4b1!4m2!11m1!2s1_7zpX4MdzAzI7ReB3TW64xIOXM_7Q!18m1!1e1"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    葉穎儒 1,097 間 Google 地圖美食清單 <ExternalLink size={11} />
                  </a>
                </li>
                <li>
                  <a href="https://www.google.com/maps" target="_blank" rel="noopener noreferrer">
                    Google 地圖即時星等、評論數與營業狀態 <ExternalLink size={11} />
                  </a>
                </li>
                <li>
                  <span className="footer-source-static">
                    社群驗證投稿（需附公開出處連結）
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div className="footer-legal">
            本網站整合 Google 地圖與即時星等評論資訊，使用本服務即代表同意{' '}
            <a
              href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_git_agentskills_v1"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google 地圖／Google 地球額外服務條款
            </a>{' '}
            及{' '}
            <a
              href="https://policies.google.com/privacy?utm_campaign=gmp_git_agentskills_v1"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google 隱私權政策
            </a>
            。實際營業資訊與菜單價格以各店家與原始出處公告為準。
          </div>
        </div>
      </footer>

      <RestaurantDetailDrawer
        restaurant={selectedDetailRestaurant}
        isBookmarked={
          selectedDetailRestaurant ? bookmarkedKeys.has(selectedDetailRestaurant.key) : false
        }
        canDelete={Boolean(
          user &&
            selectedDetailRestaurant?.isCommunitySubmission &&
            selectedDetailRestaurant.ownerId === user.uid
        )}
        userReviews={
          selectedDetailRestaurant
            ? reviewsByRestaurantKey[selectedDetailRestaurant.key] || []
            : []
        }
        currentUserUid={user?.uid}
        onClose={() => setSelectedDetailKey(null)}
        onToggleBookmark={handleToggleBookmark}
        onDeleteSubmission={handleDeleteSubmission}
        onEnriched={handleEnrichedUpdate}
        onRequestSignIn={handleGoogleSignIn}
        onAddReview={handleAddReview}
        onDeleteReview={handleDeleteReview}
      />

      <SubmitSourceModal
        isOpen={isSubmitModalOpen}
        defaultCity={selectedCity || '台北市'}
        defaultDistrict={selectedDistrict}
        isSignedIn={Boolean(user)}
        existingRestaurants={existingRestaurantSummaries}
        onOpenExisting={(key) => setSelectedDetailKey(key)}
        onClose={() => setIsSubmitModalOpen(false)}
        onSubmit={handleSubmitNewSource}
      />

      <GourmetRouletteModal
        isOpen={isRouletteOpen}
        allRestaurants={mergedRestaurants}
        filteredRestaurants={visibleRestaurants}
        activeCity={selectedCity}
        activeDistrict={selectedDistrict}
        onClose={() => setIsRouletteOpen(false)}
        onSelectRestaurant={(item) => setSelectedDetailKey(item.key)}
      />
    </div>
  );
}
