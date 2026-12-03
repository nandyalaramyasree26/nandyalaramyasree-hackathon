import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Globe,
  Heart,
  MapPin,
  Menu,
  Mic,
  QrCode,
  Search,
  ShoppingBag,
  Star,
  X,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal } from './components/AuthModal';
import { BuyerDashboard } from './components/BuyerDashboard';
import { CartDrawer } from './components/CartDrawer';
import { FarmerDashboard } from './components/FarmerDashboard';
import { FoodDonationView } from './components/FoodDonationView';
import { InvoiceModal } from './components/InvoiceModal';
import { MarketPricesView } from './components/MarketPricesView';
import { NearbyFarmersMap } from './components/NearbyFarmersMap';
import { QRTraceabilityModal } from './components/QRTraceabilityModal';
import { TrackOrderView } from './components/TrackOrderView';
import { VoiceAssistantModal, type VoiceActionResult } from './components/VoiceAssistantModal';
import { LANGUAGES, type LanguageCode, t } from './i18n/translations';
import { apiFetch, setAuthToken } from './lib/api';
import type {
  CartItem,
  Donation,
  FarmerSummary,
  GroupBuy,
  MarketPrice,
  NotificationItem,
  Order,
  Product,
  Review,
  User,
} from './types';

type ActiveSection = 'market' | 'track' | 'prices' | 'donations' | 'dashboard';

export default function App() {
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [activeSection, setActiveSection] = useState<ActiveSection>('market');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auth & User
  const [user, setUser] = useState<User | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialRole, setAuthInitialRole] = useState<'farmer' | 'buyer' | 'admin'>('buyer');

  // Core Data
  const [products, setProducts] = useState<Product[]>([]);
  const [farmers, setFarmers] = useState<FarmerSummary[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [marketPrices, setMarketPrices] = useState<MarketPrice[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [groupBuys, setGroupBuys] = useState<GroupBuy[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [locationFilter, setLocationFilter] = useState('');
  const [maxPriceFilter, setMaxPriceFilter] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [selectedFarmerFilter, setSelectedFarmerFilter] = useState<number | null>(null);
  const [showMap, setShowMap] = useState(false);

  // Modals & Drawers
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrCodeTarget, setQrCodeTarget] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [farmerProfileModal, setFarmerProfileModal] = useState<{
    farmer: FarmerSummary;
    reviews: Review[];
  } | null>(null);

  // Voice Assistant
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceMode, setVoiceMode] = useState<'auto' | 'product' | 'search'>('search');
  const [voiceCallback, setVoiceCallback] = useState<((res: VoiceActionResult) => void) | null>(null);

  // Toast
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? '' : prev)), 4000);
  };

  const refreshData = useCallback(async () => {
    try {
      const [prodRes, farmRes, priceRes, donRes, gbRes] = await Promise.all([
        apiFetch<{ products: Product[] }>('/api/products'),
        apiFetch<{ farmers: FarmerSummary[] }>('/api/farmers'),
        apiFetch<{ prices: MarketPrice[] }>('/api/market-prices'),
        apiFetch<{ donations: Donation[] }>('/api/donations'),
        apiFetch<{ groupBuys: GroupBuy[] }>('/api/group-buys'),
      ]);
      setProducts(prodRes.products);
      setFarmers(farmRes.farmers);
      setMarketPrices(priceRes.prices);
      setDonations(donRes.donations);
      setGroupBuys(gbRes.groupBuys);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshUserScoped = useCallback(async (currentUser: User | null) => {
    if (!currentUser) {
      setOrders([]);
      setNotifications([]);
      setWishlistIds(new Set());
      return;
    }
    const [ordRes, notifRes] = await Promise.all([
      apiFetch<{ orders: Order[] }>('/api/orders'),
      apiFetch<{ notifications: NotificationItem[] }>('/api/notifications'),
    ]);
    setOrders(ordRes.orders);
    setNotifications(notifRes.notifications);

    if (currentUser.role === 'buyer') {
      const saved = await apiFetch<{ wishlist: Product[] }>('/api/buyer/saved');
      setWishlistIds(new Set(saved.wishlist.map((w) => w.id)));
    }
  }, []);

  useEffect(() => {
    void refreshData();
    const params = new URLSearchParams(window.location.search);
    const qrParam = params.get('qr');
    if (qrParam) {
      setQrCodeTarget(qrParam);
      setQrModalOpen(true);
    }
  }, [refreshData]);

  useEffect(() => {
    void refreshUserScoped(user);
  }, [user, refreshUserScoped]);

  const handleRefreshAll = async () => {
    await Promise.all([refreshData(), refreshUserScoped(user)]);
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    if (activeSection === 'dashboard') setActiveSection('market');
  };

  const openFarmerDetails = async (farmerId: number) => {
    const res = await apiFetch<{ farmer: FarmerSummary; reviews: Review[] }>(`/api/farmers/${farmerId}`);
    setFarmerProfileModal({ farmer: res.farmer, reviews: res.reviews });
  };

  const handleAddToCart = (product: Product) => {
    if (product.quantity <= 0) return;
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(product.quantity, next[idx].quantity + 1),
        };
        return next;
      }
      return [...prev, { product, quantity: 1, orderType: 'standard', subscriptionCadence: 'none' }];
    });
    showToast(`Added ${product.name} to basket.`);
  };

  const handleToggleWishlist = async (productId: number) => {
    if (!user) {
      setAuthInitialRole('buyer');
      setAuthModalOpen(true);
      return;
    }
    const res = await apiFetch<{ saved: boolean }>('/api/wishlist/toggle', {
      method: 'POST',
      body: JSON.stringify({ productId }),
    });
    setWishlistIds((prev) => {
      const next = new Set(prev);
      if (res.saved) next.add(productId);
      else next.delete(productId);
      return next;
    });
  };

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (inStockOnly && p.quantity <= 0) return false;
      if (selectedFarmerFilter && p.farmer_id !== selectedFarmerFilter) return false;
      if (maxPriceFilter && Number(maxPriceFilter) > 0 && p.price > Number(maxPriceFilter)) return false;
      if (locationFilter.trim() && !(p.farmer_location || '').toLowerCase().includes(locationFilter.trim().toLowerCase())) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${p.name} ${p.description} ${p.category} ${p.farm_name || ''} ${p.farmer_name || ''} ${p.farmer_location || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, categoryFilter, inStockOnly, selectedFarmerFilter, maxPriceFilter, locationFilter, searchQuery]);

  const openVoiceSearch = () => {
    setVoiceMode('search');
    setVoiceCallback(() => (res: VoiceActionResult) => {
      setActiveSection('market');
      if (res.query) setSearchQuery(res.query);
      else if (res.name) setSearchQuery(res.name);
      if (res.category) setCategoryFilter(res.category);
      showToast(`Voice search applied: "${res.query || res.name}"`);
    });
    setVoiceOpen(true);
  };

  const openVoiceProductInput = (cb: (res: VoiceActionResult) => void) => {
    setVoiceMode('product');
    setVoiceCallback(() => cb);
    setVoiceOpen(true);
  };

  const cartCount = cart.reduce((s, c) => s + c.quantity, 0);

  return (
    <div className="min-h-screen bg-[#0B1510] text-[#E8F3EC]">
      {/* Top Bar — Strict 3-Zone Contract */}
      <header className="sticky top-0 z-40 border-b border-[#253D30] bg-[#0E1B14]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveSection('market')}
            className="font-display text-lg font-bold tracking-tight text-[#52C78E] whitespace-nowrap shrink-0"
          >
            {t(language, 'brandName')}
          </button>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden items-center gap-6 text-sm font-medium text-[#9BB5A5] md:flex">
            {(
              [
                ['market', t(language, 'navMarket')],
                ['track', t(language, 'navTrack')],
                ['prices', t(language, 'navPrices')],
                ['donations', t(language, 'navDonations')],
                ['dashboard', t(language, 'navDashboard')],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  if (key === 'dashboard' && !user) {
                    setAuthInitialRole('farmer');
                    setAuthModalOpen(true);
                    return;
                  }
                  setActiveSection(key);
                }}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#E8F3EC] ${
                  activeSection === key ? 'text-[#52C78E] underline decoration-2 underline-offset-8' : ''
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="rounded-lg border border-[#253D30] bg-[#17281F] px-3.5 py-2 text-xs font-medium text-[#E8F3EC] hover:bg-[#1E3529] whitespace-nowrap shrink-0"
              >
                {t(language, 'signOut')} ({user.name.split(' ')[0]})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthInitialRole('buyer');
                  setAuthModalOpen(true);
                }}
                className="rounded-lg bg-[#237853] px-4 py-2 text-xs font-medium text-white hover:bg-[#1C6143] whitespace-nowrap shrink-0"
              >
                {t(language, 'signIn')}
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded-lg p-2 text-[#9BB5A5] hover:bg-[#17281F] md:hidden"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[#253D30] bg-[#111E17] px-4 py-3 md:hidden">
            <div className="flex flex-col gap-2 text-sm font-medium">
              {(
                [
                  ['market', t(language, 'navMarket')],
                  ['track', t(language, 'navTrack')],
                  ['prices', t(language, 'navPrices')],
                  ['donations', t(language, 'navDonations')],
                  ['dashboard', t(language, 'navDashboard')],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    if (key === 'dashboard' && !user) {
                      setAuthInitialRole('farmer');
                      setAuthModalOpen(true);
                      return;
                    }
                    setActiveSection(key);
                  }}
                  className={`rounded-lg px-3 py-2 text-left ${
                    activeSection === key ? 'bg-[#17281F] text-[#52C78E]' : 'text-[#9BB5A5]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Workspace Utility Strip: Language Picker, Prominent Mic, QR Scan, Cart */}
      <div className="border-b border-[#253D30] bg-[#111E17]/80">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#52C78E]" />
            <label htmlFor="lang-select" className="sr-only">
              Select Language
            </label>
            <select
              id="lang-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-1.5 text-xs font-medium text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} className="bg-[#111E17] text-[#E8F3EC]">
                  {l.nativeLabel} ({l.englishName})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openVoiceSearch}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#237853] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1C6143] whitespace-nowrap"
            >
              <Mic className="h-3.5 w-3.5" />
              <span>{t(language, 'speakSearch')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setQrCodeTarget('KD-BATCH-TOM-2026-01');
                setQrModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-1.5 text-xs font-medium text-[#E8F3EC] hover:bg-[#1E3529] whitespace-nowrap"
            >
              <QrCode className="h-3.5 w-3.5 text-[#52C78E]" />
              <span>{t(language, 'scanQr')}</span>
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-1.5 text-xs font-medium text-[#E8F3EC] hover:bg-[#1E3529] whitespace-nowrap"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-[#52C78E]" />
              <span>
                {t(language, 'cart')} ({cartCount})
              </span>
            </button>
          </div>
        </div>
      </div>

      {toast && (
        <div className="mx-auto mt-4 max-w-7xl px-4 sm:px-6">
          <div className="rounded-lg border border-[#52C78E]/30 bg-[#17281F] px-4 py-2.5 text-xs font-medium text-[#52C78E] shadow-xs">
            {toast}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6">
        {activeSection === 'market' && (
          <div className="space-y-8">
            {/* Compact Hero Section with small crisp harvest image */}
            <section className="grid items-stretch gap-6 rounded-xl border border-[#253D30] bg-gradient-to-br from-[#111E17] via-[#14251C] to-[#1A3024] p-6 lg:grid-cols-[1.45fr_1fr] lg:p-8">
              <div className="flex flex-col justify-between gap-5">
                <div>
                  <p className="text-xs font-medium text-[#52C78E]">Direct Farm-to-Buyer · Zero Middlemen</p>
                  <h1 className="mt-2 max-w-xl font-display text-3xl font-bold leading-tight tracking-tight text-[#E8F3EC] [text-wrap:balance] sm:text-4xl">
                    {t(language, 'heroTitle')}
                  </h1>
                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#9BB5A5]">{t(language, 'heroSubtitle')}</p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      document.getElementById('harvest-catalog')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="rounded-lg bg-[#237853] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#1C6143]"
                  >
                    {t(language, 'browseHarvest')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (user?.role === 'farmer') {
                        setActiveSection('dashboard');
                      } else {
                        setAuthInitialRole('farmer');
                        setAuthModalOpen(true);
                      }
                    }}
                    className="rounded-lg border border-[#253D30] bg-[#17281F] px-4 py-2.5 text-xs font-medium text-[#E8F3EC] hover:bg-[#1E3529]"
                  >
                    {t(language, 'sellAsFarmer')}
                  </button>
                </div>
              </div>

              <div className="overflow-hidden rounded-lg border border-[#253D30] bg-[#0B1510]">
                <img
                  src="/src/assets/images/hero_farm_harvest_1796284563809.jpg"
                  alt="Fresh farm harvest crate with spinach, tomatoes, okra, and turmeric"
                  referrerPolicy="no-referrer"
                  className="h-48 w-full object-cover lg:h-full lg:max-h-60"
                />
              </div>
            </section>

            {/* Search, Filters & Interactive Map Toggle */}
            <section id="harvest-catalog" className="space-y-4">
              <div className="flex flex-col gap-3 rounded-xl border border-[#253D30] bg-[#111E17] p-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-1 items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9BB5A5]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t(language, 'searchPlaceholder')}
                      className="w-full rounded-lg border border-[#253D30] bg-[#17281F] py-2 pl-9 pr-10 text-sm text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:bg-[#0E1A14] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={openVoiceSearch}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#52C78E] hover:bg-[#1E3529]"
                      aria-label="Voice search"
                    >
                      <Mic className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={locationFilter}
                    onChange={(e) => setLocationFilter(e.target.value)}
                    placeholder="Location (e.g. Kolar)"
                    className="w-36 rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-2 text-xs text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:bg-[#0E1A14] focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    value={maxPriceFilter}
                    onChange={(e) => setMaxPriceFilter(e.target.value)}
                    placeholder="Max ₹"
                    className="w-24 rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-2 font-mono text-xs text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:bg-[#0E1A14] focus:outline-none"
                  />
                  <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-2 text-xs text-[#E8F3EC]">
                    <input
                      type="checkbox"
                      checked={inStockOnly}
                      onChange={(e) => setInStockOnly(e.target.checked)}
                      className="accent-[#52C78E]"
                    />
                    <span>{t(language, 'inStockOnly')}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowMap((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap ${
                      showMap ? 'border-[#237853] bg-[#237853] text-white' : 'border-[#253D30] bg-[#17281F] text-[#E8F3EC] hover:bg-[#1E3529]'
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{t(language, 'nearbyMap')}</span>
                  </button>
                </div>
              </div>

              {/* Category Filter Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1 rounded-lg bg-[#17281F] p-1">
                  {(
                    [
                      ['All', t(language, 'allCategories')],
                      ['Vegetables', t(language, 'vegetables')],
                      ['Fruits', t(language, 'fruits')],
                      ['Grains', t(language, 'grains')],
                      ['Pulses', t(language, 'pulses')],
                      ['Spices', t(language, 'spices')],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setCategoryFilter(val)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        categoryFilter === val ? 'bg-[#237853] text-white shadow-xs' : 'text-[#9BB5A5] hover:text-[#E8F3EC]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {selectedFarmerFilter && (
                  <button
                    type="button"
                    onClick={() => setSelectedFarmerFilter(null)}
                    className="text-xs font-medium text-[#52C78E] underline"
                  >
                    Clear farm filter
                  </button>
                )}
              </div>

              {showMap && (
                <NearbyFarmersMap
                  farmers={farmers}
                  selectedFarmerId={selectedFarmerFilter}
                  onSelectFarmer={setSelectedFarmerFilter}
                />
              )}

              {/* Compact Product Cards Grid */}
              {loading ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-64 animate-pulse rounded-xl border border-[#253D30] bg-[#111E17]" />
                  ))}
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-10 text-center text-sm text-[#9BB5A5]">
                  No produce matches your current search filters.
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredProducts.map((p) => {
                    const outOfStock = p.quantity <= 0;
                    const wished = wishlistIds.has(p.id);
                    return (
                      <article
                        key={p.id}
                        className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#253D30] bg-[#111E17] transition-transform duration-150 hover:-translate-y-0.5"
                      >
                        <div>
                          {/* Compact image footprint (h-32 = 128px) */}
                          <div className="relative h-32 w-full overflow-hidden border-b border-[#253D30] bg-[#17281F]">
                            <img
                              src={p.image_url}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              className={`h-full w-full object-cover ${outOfStock ? 'opacity-50 grayscale' : ''}`}
                            />
                            {outOfStock && (
                              <span className="absolute left-3 top-3 rounded-md border border-red-800/60 bg-[#0B1510]/90 px-2 py-0.5 text-[11px] font-semibold text-red-300">
                                {t(language, 'outOfStock')}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleToggleWishlist(p.id)}
                              className="absolute right-2.5 top-2.5 rounded-full border border-[#253D30] bg-[#111E17]/90 p-1.5 text-[#9BB5A5] hover:text-red-400"
                              aria-label="Save to wishlist"
                            >
                              <Heart className={`h-3.5 w-3.5 ${wished ? 'fill-red-500 text-red-500' : ''}`} />
                            </button>
                          </div>

                          <div className="p-4">
                            <div className="flex items-center gap-1.5 text-xs text-[#9BB5A5]">
                              <span>{p.category}</span>
                              <span>·</span>
                              <span className="truncate">{p.farmer_location}</span>
                              {p.farmer_verified === 1 && (
                                <>
                                  <span>·</span>
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#52C78E]" />
                                </>
                              )}
                            </div>

                            <h2 className="mt-1 font-display text-base font-semibold text-[#E8F3EC]">{p.name}</h2>
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#9BB5A5]">{p.description}</p>

                            <div className="mt-3 flex items-center justify-between text-xs">
                              <button
                                type="button"
                                onClick={() => void openFarmerDetails(p.farmer_id)}
                                className="font-medium text-[#52C78E] underline-offset-2 hover:underline"
                              >
                                {p.farm_name || p.farmer_name}
                              </button>
                              <span className="inline-flex items-center gap-1 font-mono text-[#9BB5A5]">
                                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                {p.farmer_rating || 4.8}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-[#253D30] bg-[#17281F]/60 px-4 py-3">
                          <div>
                            <p className="font-mono text-base font-semibold text-[#E8F3EC]">
                              ₹{p.price}
                              <span className="text-xs font-normal text-[#9BB5A5]">/{p.unit}</span>
                            </p>
                            <p className="font-mono text-[11px] text-[#9BB5A5]">
                              {outOfStock ? 'Unavailable' : `${p.quantity} ${p.unit} left`}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setQrCodeTarget(p.qr_code);
                                setQrModalOpen(true);
                              }}
                              className="rounded-lg border border-[#253D30] bg-[#17281F] p-2 text-[#52C78E] hover:bg-[#1E3529]"
                              title="View Batch QR Code"
                              aria-label={`View QR code for ${p.name}`}
                            >
                              <QrCode className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={outOfStock}
                              onClick={() => handleAddToCart(p)}
                              className="rounded-lg bg-[#237853] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1C6143] disabled:cursor-not-allowed disabled:bg-[#2A3F33] disabled:text-[#6E8B7A] whitespace-nowrap"
                            >
                              {outOfStock ? t(language, 'outOfStock') : t(language, 'addToCart')}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {activeSection === 'track' && (
          <TrackOrderView
            language={language}
            user={user}
            orders={orders}
            onRefresh={handleRefreshAll}
            onOpenInvoice={setInvoiceOrder}
          />
        )}

        {activeSection === 'prices' && (
          <MarketPricesView language={language} prices={marketPrices} onRefresh={refreshData} />
        )}

        {activeSection === 'donations' && (
          <FoodDonationView language={language} user={user} donations={donations} onRefresh={refreshData} />
        )}

        {activeSection === 'dashboard' && user?.role === 'farmer' && (
          <FarmerDashboard
            language={language}
            user={user}
            products={products}
            orders={orders}
            notifications={notifications}
            onUserUpdated={setUser}
            onRefreshAll={handleRefreshAll}
            onOpenVoiceProduct={openVoiceProductInput}
            onOpenQR={(code) => {
              setQrCodeTarget(code);
              setQrModalOpen(true);
            }}
            onOpenInvoice={setInvoiceOrder}
          />
        )}

        {activeSection === 'dashboard' && user?.role === 'buyer' && (
          <BuyerDashboard
            language={language}
            user={user}
            products={products}
            orders={orders}
            groupBuys={groupBuys}
            notifications={notifications}
            onRefreshAll={handleRefreshAll}
            onAddToCart={handleAddToCart}
            onGoTrackOrder={() => setActiveSection('track')}
            onOpenInvoice={setInvoiceOrder}
          />
        )}

        {activeSection === 'dashboard' && user?.role === 'admin' && (
          <AdminDashboard language={language} onRefreshAll={handleRefreshAll} />
        )}
      </main>

      {/* Prominent Mobile Voice Assistant FAB (compact, <= 15% mobile height) */}
      <button
        type="button"
        onClick={openVoiceSearch}
        className="no-print fixed bottom-4 right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-[#237853] text-white shadow-lg hover:bg-[#1C6143] md:hidden"
        aria-label={t(language, 'voiceAssistant')}
      >
        <Mic className="h-5 w-5" />
      </button>

      {/* Quiet Footer */}
      <footer className="no-print mt-14 border-t border-[#253D30] bg-[#0E1B14] py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[#9BB5A5] sm:px-6">
          <span>KisanDirect · Direct Smallholder Farm-to-Buyer Marketplace</span>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => setActiveSection('track')} className="hover:text-[#E8F3EC]">
              {t(language, 'navTrack')}
            </button>
            <button type="button" onClick={() => setActiveSection('donations')} className="hover:text-[#E8F3EC]">
              {t(language, 'navDonations')}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthInitialRole('admin');
                setAuthModalOpen(true);
              }}
              className="hover:text-[#E8F3EC]"
            >
              Admin Access
            </button>
          </div>
        </div>
      </footer>

      {/* Farmer Profile & Reviews Modal */}
      {farmerProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-xl border border-[#253D30] bg-[#111E17] p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#253D30] pb-4">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-[#52C78E]">
                  {farmerProfileModal.farmer.verified === 1 && <CheckCircle2 className="h-3.5 w-3.5" />}
                  <span>{farmerProfileModal.farmer.verified === 1 ? t(language, 'verifiedFarmer') : 'Registered Farm'}</span>
                  <span>·</span>
                  <span className="font-mono">{farmerProfileModal.farmer.avg_rating}★</span>
                </div>
                <h2 className="mt-1 font-display text-lg font-semibold text-[#E8F3EC]">
                  {farmerProfileModal.farmer.farm_name || farmerProfileModal.farmer.name}
                </h2>
                <p className="text-xs text-[#9BB5A5]">
                  {farmerProfileModal.farmer.name} · {farmerProfileModal.farmer.location} · {farmerProfileModal.farmer.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFarmerProfileModal(null)}
                className="rounded-lg p-1.5 text-[#9BB5A5] hover:bg-[#17281F]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 text-sm text-[#9BB5A5]">{farmerProfileModal.farmer.farm_bio}</p>

            <div className="mt-5 border-t border-[#253D30] pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#9BB5A5]">
                Customer Reviews ({farmerProfileModal.reviews.length})
              </h3>
              <div className="mt-2 max-h-40 space-y-2 overflow-y-auto text-xs">
                {farmerProfileModal.reviews.length === 0 ? (
                  <p className="text-[#9BB5A5]">No reviews yet.</p>
                ) : (
                  farmerProfileModal.reviews.map((r) => (
                    <div key={r.id} className="rounded-lg border border-[#253D30] bg-[#17281F] p-2.5">
                      <p className="font-medium text-[#E8F3EC]">
                        {r.buyer_name} · {r.rating}★
                      </p>
                      <p className="mt-0.5 text-[#9BB5A5]">{r.comment}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modals & Drawers */}
      <AuthModal
        open={authModalOpen}
        initialRole={authInitialRole}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(u) => {
          setUser(u);
          setActiveSection('dashboard');
          showToast(`Signed in as ${u.name} (${u.role}).`);
        }}
      />

      <VoiceAssistantModal
        open={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        language={language}
        mode={voiceMode}
        onResult={(res) => {
          voiceCallback?.(res);
        }}
      />

      <QRTraceabilityModal
        open={qrModalOpen}
        initialCode={qrCodeTarget}
        onClose={() => setQrModalOpen(false)}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        language={language}
        user={user}
        items={cart}
        onUpdateQty={(id, qty) =>
          setCart((prev) => prev.map((i) => (i.product.id === id ? { ...i, quantity: qty } : i)))
        }
        onUpdateMode={(id, orderType, subscriptionCadence) =>
          setCart((prev) => prev.map((i) => (i.product.id === id ? { ...i, orderType, subscriptionCadence } : i)))
        }
        onRemove={(id) => setCart((prev) => prev.filter((i) => i.product.id !== id))}
        onClear={() => setCart([])}
        onRequireAuth={() => {
          setCartOpen(false);
          setAuthInitialRole('buyer');
          setAuthModalOpen(true);
        }}
        onOrderPlaced={(newOrders) => {
          void handleRefreshAll();
          setActiveSection('track');
          showToast(`Order ${newOrders[0]?.order_number || ''} placed! Track live progress below.`);
        }}
      />

      <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
    </div>
  );
}
