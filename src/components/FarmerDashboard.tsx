import { useEffect, useState, type FormEvent } from 'react';
import {
  Mic,
  Plus,
  QrCode,
  Trash2,
  Edit3,
  CheckCircle2,
  CloudSun,
  TrendingUp,
  Bell,
  MessageSquare,
  Upload,
} from 'lucide-react';
import { LANGUAGES, type LanguageCode, t } from '../i18n/translations';
import { apiFetch } from '../lib/api';
import {
  ORDER_STAGES,
  type ChatMessage,
  type NotificationItem,
  type Order,
  type Product,
  type Review,
  type User,
  type WeatherData,
} from '../types';
import { type VoiceActionResult } from './VoiceAssistantModal';

interface FarmerDashboardProps {
  language: LanguageCode;
  user: User;
  products: Product[];
  orders: Order[];
  notifications: NotificationItem[];
  onUserUpdated: (u: User) => void;
  onRefreshAll: () => Promise<void>;
  onOpenVoiceProduct: (callback: (res: VoiceActionResult) => void) => void;
  onOpenQR: (qrCode: string) => void;
  onOpenInvoice: (order: Order) => void;
}

interface DemandPrediction {
  source: string;
  generatedAt: string;
  summary: string;
  predictions: Array<{
    crop: string;
    category: string;
    demandOutlook: string;
    recommendedStockKg: number;
    suggestedPricePerKg: number;
    reasoning: string;
  }>;
}

export function FarmerDashboard({
  language,
  user,
  products,
  orders,
  notifications,
  onUserUpdated,
  onRefreshAll,
  onOpenVoiceProduct,
  onOpenQR,
  onOpenInvoice,
}: FarmerDashboardProps) {
  const [tab, setTab] = useState<'products' | 'orders' | 'insights' | 'profile'>('products');
  const myProducts = products.filter((p) => p.farmer_id === user.id);
  const myOrders = orders.filter((o) => o.farmer_id === user.id);

  // Product Form State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Vegetables');
  const [price, setPrice] = useState('40');
  const [unit, setUnit] = useState('kg');
  const [quantity, setQuantity] = useState('50');
  const [description, setDescription] = useState('');
  const [origin, setOrigin] = useState(user.location);
  const [harvestDate, setHarvestDate] = useState(new Date().toISOString().slice(0, 10));
  const [bulkMinQty, setBulkMinQty] = useState('25');
  const [bulkPrice, setBulkPrice] = useState('34');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [formMsg, setFormMsg] = useState('');
  const [formErr, setFormErr] = useState('');

  // Profile State
  const [pName, setPName] = useState(user.name);
  const [pPhone, setPPhone] = useState(user.phone);
  const [pLocation, setPLocation] = useState(user.location);
  const [pFarmName, setPFarmName] = useState(user.farm_name);
  const [pFarmSize, setPFarmSize] = useState(user.farm_size);
  const [pFarmBio, setPFarmBio] = useState(user.farm_bio);
  const [profileSaved, setProfileSaved] = useState('');

  // Weather, AI, Reviews, Messages
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [demand, setDemand] = useState<DemandPrediction | null>(null);
  const [demandLoading, setDemandLoading] = useState(false);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [replyReceiverId, setReplyReceiverId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');

  useEffect(() => {
    apiFetch<WeatherData>(`/api/weather?lat=${user.lat}&lng=${user.lng}&location=${encodeURIComponent(user.location)}`)
      .then(setWeather)
      .catch(() => setWeather(null));
    apiFetch<{ reviews: Review[] }>(`/api/reviews?farmerId=${user.id}`)
      .then((r) => setReviews(r.reviews))
      .catch(() => setReviews([]));
    apiFetch<{ messages: ChatMessage[] }>('/api/messages')
      .then((m) => {
        setMessages(m.messages);
        const buyerMsg = m.messages.find((x) => x.sender_id !== user.id);
        if (buyerMsg) setReplyReceiverId(buyerMsg.sender_id);
      })
      .catch(() => setMessages([]));
  }, [user.id, user.lat, user.lng, user.location]);

  // Metrics
  const totalStock = myProducts.reduce((s, p) => s + p.quantity, 0);
  const pendingOrders = myOrders.filter((o) => !['Delivered', 'Rejected', 'Cancelled'].includes(o.status)).length;
  const completedOrders = myOrders.filter((o) => o.status === 'Delivered').length;
  const totalEarnings = myOrders
    .filter((o) => !['Rejected', 'Cancelled'].includes(o.status))
    .reduce((s, o) => s + o.total_amount, 0);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCategory('Vegetables');
    setPrice('40');
    setUnit('kg');
    setQuantity('50');
    setDescription('');
    setOrigin(user.location);
    setHarvestDate(new Date().toISOString().slice(0, 10));
    setBulkMinQty('25');
    setBulkPrice('34');
    setImageUrl('');
  };

  const handleVoiceAutoFill = () => {
    onOpenVoiceProduct((res) => {
      if (res.name) setName(res.name);
      if (res.category) setCategory(res.category);
      if (res.quantity) setQuantity(String(res.quantity));
      if (res.price) {
        setPrice(String(res.price));
        setBulkPrice(String(Math.round(res.price * 0.85)));
      }
      if (res.unit) setUnit(res.unit);
      if (res.description) setDescription(res.description);
      setFormMsg(`Voice input filled (${res.source}). Review details and click Save Product.`);
    });
  };

  const handleImageFile = async (file: File) => {
    setUploadingImg(true);
    setFormErr('');
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiFetch<{ url: string }>('/api/upload', {
          method: 'POST',
          body: JSON.stringify({ dataUrl: String(reader.result) }),
        });
        setImageUrl(res.url);
      } catch (err) {
        setFormErr(err instanceof Error ? err.message : 'Image upload failed.');
      } finally {
        setUploadingImg(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleProductSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormErr('');
    setFormMsg('');
    try {
      const payload = {
        name,
        category,
        description,
        price: Number(price),
        unit,
        quantity: Number(quantity),
        harvest_date: harvestDate,
        origin,
        bulk_min_qty: Number(bulkMinQty),
        bulk_price: Number(bulkPrice),
        image_url: imageUrl || undefined,
      };
      if (editingId) {
        await apiFetch(`/api/products/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
        setFormMsg('Product updated.');
      } else {
        await apiFetch('/api/products', { method: 'POST', body: JSON.stringify(payload) });
        setFormMsg('New harvest product published with unique batch QR code.');
      }
      resetForm();
      await onRefreshAll();
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Could not save product.');
    }
  };

  const handleEditClick = (p: Product) => {
    setEditingId(p.id);
    setName(p.name);
    setCategory(p.category);
    setPrice(String(p.price));
    setUnit(p.unit);
    setQuantity(String(p.quantity));
    setDescription(p.description);
    setOrigin(p.origin);
    setHarvestDate(p.harvest_date);
    setBulkMinQty(String(p.bulk_min_qty));
    setBulkPrice(String(p.bulk_price));
    setImageUrl(p.image_url);
    setTab('products');
  };

  const handleDeleteProduct = async (id: number) => {
    await apiFetch(`/api/products/${id}`, { method: 'DELETE' });
    await onRefreshAll();
  };

  const handleOrderStatus = async (orderId: number, status: string) => {
    setFormErr('');
    try {
      await apiFetch(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await onRefreshAll();
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleRunDemandForecast = async () => {
    setDemandLoading(true);
    try {
      const langName = LANGUAGES.find((l) => l.code === language)?.englishName || 'English';
      const res = await apiFetch<DemandPrediction>('/api/ai/demand-prediction', {
        method: 'POST',
        body: JSON.stringify({ language: langName }),
      });
      setDemand(res);
    } finally {
      setDemandLoading(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ user: User }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify({
        name: pName,
        phone: pPhone,
        location: pLocation,
        farm_name: pFarmName,
        farm_size: pFarmSize,
        farm_bio: pFarmBio,
      }),
    });
    onUserUpdated(res.user);
    setProfileSaved('Farm profile updated.');
    await onRefreshAll();
  };

  const handleSendReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!replyReceiverId || !replyText.trim()) return;
    await apiFetch('/api/messages', {
      method: 'POST',
      body: JSON.stringify({ receiver_id: replyReceiverId, body: replyText.trim() }),
    });
    setReplyText('');
    const m = await apiFetch<{ messages: ChatMessage[] }>('/api/messages');
    setMessages(m.messages);
  };

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      {/* Header & Verified Badge */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#253D30] pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#9BB5A5]">
            <span>{user.farm_name || 'Farmer Workspace'}</span>
            <span>·</span>
            <span>{user.location}</span>
            {user.verified === 1 && (
              <>
                <span>·</span>
                <span className="inline-flex items-center gap-1 font-medium text-[#52C78E]">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {t(language, 'verifiedFarmer')}
                </span>
              </>
            )}
          </div>
          <h1 className="mt-1 font-display text-2xl font-semibold text-[#E8F3EC]">
            {t(language, 'farmerDashboard')} — {user.name}
          </h1>
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg bg-[#17281F] p-1">
          {(
            [
              ['products', 'Harvest & Upload'],
              ['orders', `Orders (${myOrders.length})`],
              ['insights', 'Weather & AI Forecast'],
              ['profile', 'Profile & Messages'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === key ? 'bg-[#237853] text-white shadow-xs' : 'text-[#9BB5A5] hover:text-[#E8F3EC]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Clean KPI Metrics */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-4">
          <p className="text-xs text-[#9BB5A5]">Products Uploaded</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#E8F3EC]">{myProducts.length}</p>
        </div>
        <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-4">
          <p className="text-xs text-[#9BB5A5]">Available Stock</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#E8F3EC]">{totalStock} units</p>
        </div>
        <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-4">
          <p className="text-xs text-[#9BB5A5]">Orders (Pending / Done)</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#E8F3EC]">
            {pendingOrders} / {completedOrders}
          </p>
        </div>
        <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-4">
          <p className="text-xs text-[#9BB5A5]">Direct Earnings</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#52C78E]">₹{totalEarnings}</p>
        </div>
      </div>

      {formMsg && (
        <p className="rounded-lg border border-[#52C78E]/30 bg-[#17281F] px-4 py-2.5 text-xs font-medium text-[#52C78E]">
          {formMsg}
        </p>
      )}
      {formErr && (
        <p className="rounded-lg border border-red-800/60 bg-red-950/60 px-4 py-2.5 text-xs text-red-300">{formErr}</p>
      )}

      {tab === 'products' && (
        <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
          {/* Product Upload Form with Voice Input */}
          <form onSubmit={handleProductSubmit} className="space-y-3 rounded-xl border border-[#253D30] bg-[#111E17] p-5">
            <div className="flex items-center justify-between border-b border-[#253D30] pb-3">
              <h2 className="font-display text-base font-semibold text-[#E8F3EC]">
                {editingId ? 'Edit Product' : t(language, 'addProduct')}
              </h2>
              <button
                type="button"
                onClick={handleVoiceAutoFill}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#237853] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1C6143]"
              >
                <Mic className="h-3.5 w-3.5" />
                <span>{t(language, 'speakToAddProduct')}</span>
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Product Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Country Tomatoes"
                className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-2 text-sm text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
                >
                  <option className="bg-[#111E17]">Vegetables</option>
                  <option className="bg-[#111E17]">Fruits</option>
                  <option className="bg-[#111E17]">Grains</option>
                  <option className="bg-[#111E17]">Pulses</option>
                  <option className="bg-[#111E17]">Spices</option>
                  <option className="bg-[#111E17]">Other</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Unit</label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-2 text-sm text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
                >
                  <option value="kg" className="bg-[#111E17]">kg</option>
                  <option value="dozen" className="bg-[#111E17]">dozen</option>
                  <option value="bunch" className="bg-[#111E17]">bunch</option>
                  <option value="quintal" className="bg-[#111E17]">quintal</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Price (₹)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 font-mono text-sm text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Available Stock</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 font-mono text-sm text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Bulk Min Qty</label>
                <input
                  type="number"
                  min={1}
                  value={bulkMinQty}
                  onChange={(e) => setBulkMinQty(e.target.value)}
                  className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 font-mono text-sm text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Bulk Price (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={bulkPrice}
                  onChange={(e) => setBulkPrice(e.target.value)}
                  className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 font-mono text-sm text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Harvest Date</label>
                <input
                  type="date"
                  value={harvestDate}
                  onChange={(e) => setHarvestDate(e.target.value)}
                  className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-2 font-mono text-xs text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Plot / Origin</label>
                <input
                  type="text"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-2 text-xs text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Fresh morning harvest, natural compost..."
                className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-xs text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-xs font-medium text-[#E8F3EC] hover:bg-[#1E3529]">
                <Upload className="h-3.5 w-3.5 text-[#52C78E]" />
                <span>{uploadingImg ? 'Uploading...' : imageUrl ? 'Photo Attached' : 'Upload Photo (Optional)'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImageFile(f);
                  }}
                />
              </label>
              {editingId && (
                <button type="button" onClick={resetForm} className="text-xs text-[#9BB5A5] underline">
                  Cancel Edit
                </button>
              )}
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#237853] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1C6143]"
            >
              <Plus className="h-4 w-4" />
              <span>{editingId ? 'Save Changes' : 'Publish Harvest'}</span>
            </button>
          </form>

          {/* My Product Inventory */}
          <div className="space-y-3">
            {myProducts.length === 0 ? (
              <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-10 text-center text-sm text-[#9BB5A5]">
                No products uploaded yet. Add your first crop on the left or tap the microphone button.
              </div>
            ) : (
              myProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-[#253D30] bg-[#111E17] p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3.5">
                    <img
                      src={p.image_url}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="h-16 w-20 shrink-0 rounded-lg border border-[#253D30] object-cover"
                    />
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#9BB5A5]">
                        <span>{p.category}</span>
                        <span>·</span>
                        <span className="font-mono">{p.qr_code}</span>
                        {p.quantity === 0 && (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-red-400">Out of Stock</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-base font-semibold text-[#E8F3EC]">{p.name}</h3>
                      <p className="font-mono text-xs text-[#9BB5A5]">
                        ₹{p.price}/{p.unit} · Stock: {p.quantity} {p.unit}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenQR(p.qr_code)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-1.5 text-xs font-medium text-[#E8F3EC] hover:bg-[#1E3529]"
                    >
                      <QrCode className="h-3.5 w-3.5 text-[#52C78E]" />
                      <span>QR Label</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditClick(p)}
                      className="rounded-lg border border-[#253D30] p-1.5 text-[#9BB5A5] hover:bg-[#17281F] hover:text-[#E8F3EC]"
                      aria-label={`Edit ${p.name}`}
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteProduct(p.id)}
                      className="rounded-lg border border-[#253D30] p-1.5 text-[#9BB5A5] hover:bg-red-950/60 hover:text-red-300"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {myOrders.length === 0 ? (
            <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-10 text-center text-sm text-[#9BB5A5]">
              No orders received yet.
            </div>
          ) : (
            myOrders.map((ord) => {
              const stageIdx = ORDER_STAGES.indexOf(ord.status as (typeof ORDER_STAGES)[number]);
              const nextStage = stageIdx >= 0 && stageIdx < ORDER_STAGES.length - 1 ? ORDER_STAGES[stageIdx + 1] : null;
              return (
                <div key={ord.id} className="rounded-xl border border-[#253D30] bg-[#111E17] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#253D30] pb-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#9BB5A5]">
                        <span className="font-mono font-semibold text-[#E8F3EC]">{ord.order_number}</span>
                        <span>·</span>
                        <span>Buyer: {ord.buyer_name}</span>
                        <span>·</span>
                        <span>{ord.order_type}</span>
                      </div>
                      <p className="mt-0.5 text-sm font-medium text-[#52C78E]">Status: {ord.status}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenInvoice(ord)}
                        className="rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-1.5 text-xs font-medium text-[#E8F3EC] hover:bg-[#1E3529]"
                      >
                        Invoice
                      </button>
                      {ord.status === 'Order Placed' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleOrderStatus(ord.id, 'Order Accepted')}
                            className="rounded-lg bg-[#237853] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1C6143]"
                          >
                            {t(language, 'acceptOrder')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleOrderStatus(ord.id, 'Rejected')}
                            className="rounded-lg border border-red-800/60 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-950/60"
                          >
                            {t(language, 'rejectOrder')}
                          </button>
                        </>
                      )}
                      {ord.status !== 'Order Placed' && nextStage && (
                        <button
                          type="button"
                          onClick={() => void handleOrderStatus(ord.id, nextStage)}
                          className="rounded-lg bg-[#237853] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1C6143]"
                        >
                          Mark: {nextStage}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#9BB5A5]">
                    <div>
                      {ord.items.map((i) => `${i.product_name} (${i.quantity} ${i.unit})`).join(', ')}
                    </div>
                    <span className="font-mono text-sm font-semibold text-[#E8F3EC]">₹{ord.total_amount}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'insights' && (
        <div className="grid gap-6 md:grid-cols-2">
          {/* Weather Alerts */}
          <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-5">
            <div className="flex items-center justify-between border-b border-[#253D30] pb-3">
              <div className="flex items-center gap-2">
                <CloudSun className="h-5 w-5 text-[#52C78E]" />
                <h2 className="font-display text-base font-semibold text-[#E8F3EC]">{t(language, 'weatherAlerts')}</h2>
              </div>
              <span className="text-[11px] text-[#9BB5A5]">{weather?.location}</span>
            </div>
            {weather ? (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-lg border border-[#253D30] bg-[#17281F] p-3">
                    <p className="text-[11px] text-[#9BB5A5]">Temp</p>
                    <p className="font-mono text-lg font-semibold text-[#E8F3EC]">{weather.temperatureC}°C</p>
                  </div>
                  <div className="rounded-lg border border-[#253D30] bg-[#17281F] p-3">
                    <p className="text-[11px] text-[#9BB5A5]">Humidity</p>
                    <p className="font-mono text-lg font-semibold text-[#E8F3EC]">{weather.humidity}%</p>
                  </div>
                  <div className="rounded-lg border border-[#253D30] bg-[#17281F] p-3">
                    <p className="text-[11px] text-[#9BB5A5]">Rain Chance</p>
                    <p className="font-mono text-lg font-semibold text-[#E8F3EC]">{weather.rainProbability}%</p>
                  </div>
                </div>
                <ul className="space-y-2 text-xs text-[#E8F3EC]">
                  {weather.alerts.map((a, idx) => (
                    <li key={idx} className="rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2">
                      {a}
                    </li>
                  ))}
                </ul>
                <p className="font-mono text-[11px] text-[#9BB5A5]">Source: {weather.source}</p>
              </div>
            ) : (
              <p className="mt-4 text-xs text-[#9BB5A5]">Loading farm weather...</p>
            )}
          </div>

          {/* AI Crop Demand Prediction */}
          <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-5">
            <div className="flex items-center justify-between border-b border-[#253D30] pb-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-[#52C78E]" />
                <h2 className="font-display text-base font-semibold text-[#E8F3EC]">{t(language, 'demandForecast')}</h2>
              </div>
              <button
                type="button"
                disabled={demandLoading}
                onClick={() => void handleRunDemandForecast()}
                className="rounded-lg bg-[#237853] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1C6143] disabled:opacity-50"
              >
                {demandLoading ? 'Analyzing...' : 'Generate Forecast'}
              </button>
            </div>
            {!demand ? (
              <p className="mt-4 text-xs leading-relaxed text-[#9BB5A5]">
                Click Generate Forecast to analyze your actual order history and inventory using AI crop demand modeling.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                <p className="text-xs leading-relaxed text-[#E8F3EC]">{demand.summary}</p>
                <div className="space-y-2">
                  {demand.predictions.map((item, idx) => (
                    <div key={idx} className="rounded-lg border border-[#253D30] bg-[#17281F] p-3 text-xs">
                      <div className="flex items-center justify-between font-medium text-[#E8F3EC]">
                        <span>
                          {item.crop} ({item.demandOutlook})
                        </span>
                        <span className="font-mono text-[#52C78E]">
                          Stock {item.recommendedStockKg} kg · ₹{item.suggestedPricePerKg}/kg
                        </span>
                      </div>
                      <p className="mt-1 text-[#9BB5A5]">{item.reasoning}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={handleSaveProfile} className="space-y-3 rounded-xl border border-[#253D30] bg-[#111E17] p-5">
            <h2 className="font-display text-base font-semibold text-[#E8F3EC]">Edit Farm Profile</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Farmer Name</label>
                <input
                  type="text"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Phone</label>
                <input
                  type="text"
                  value={pPhone}
                  onChange={(e) => setPPhone(e.target.value)}
                  className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Farm Name</label>
                <input
                  type="text"
                  value={pFarmName}
                  onChange={(e) => setPFarmName(e.target.value)}
                  className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Farm Area</label>
                <input
                  type="text"
                  value={pFarmSize}
                  onChange={(e) => setPFarmSize(e.target.value)}
                  className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Location</label>
              <input
                type="text"
                value={pLocation}
                onChange={(e) => setPLocation(e.target.value)}
                className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Farm Bio</label>
              <textarea
                rows={2}
                value={pFarmBio}
                onChange={(e) => setPFarmBio(e.target.value)}
                className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-xs text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
              />
            </div>
            {profileSaved && <p className="text-xs font-medium text-[#52C78E]">{profileSaved}</p>}
            <button
              type="submit"
              className="rounded-lg bg-[#237853] px-4 py-2 text-xs font-medium text-white hover:bg-[#1C6143]"
            >
              Update Profile
            </button>
          </form>

          <div className="space-y-4">
            <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-5">
              <div className="flex items-center gap-2 border-b border-[#253D30] pb-2.5">
                <Bell className="h-4 w-4 text-[#52C78E]" />
                <h3 className="font-display text-sm font-semibold text-[#E8F3EC]">Notifications & Stock Alerts</h3>
              </div>
              <div className="mt-3 max-h-36 space-y-2 overflow-y-auto text-xs">
                {notifications.length === 0 ? (
                  <p className="text-[#9BB5A5]">No notifications yet.</p>
                ) : (
                  notifications.map((n) => (
                    <div key={n.id} className="rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2">
                      <p className="font-medium text-[#E8F3EC]">{n.title}</p>
                      <p className="text-[#9BB5A5]">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-5">
              <div className="flex items-center gap-2 border-b border-[#253D30] pb-2.5">
                <MessageSquare className="h-4 w-4 text-[#52C78E]" />
                <h3 className="font-display text-sm font-semibold text-[#E8F3EC]">Buyer Messages & Reviews ({reviews.length})</h3>
              </div>
              <div className="mt-3 max-h-36 space-y-2 overflow-y-auto text-xs">
                {messages.map((m) => (
                  <div key={m.id} className="rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2">
                    <span className="font-medium text-[#E8F3EC]">{m.sender_name}: </span>
                    <span className="text-[#9BB5A5]">{m.body}</span>
                  </div>
                ))}
                {reviews.map((r) => (
                  <div key={r.id} className="rounded-lg border border-[#253D30] bg-[#17281F]/50 px-3 py-2">
                    <span className="font-medium text-[#E8F3EC]">{r.buyer_name} ({r.rating}★): </span>
                    <span className="text-[#9BB5A5]">{r.comment}</span>
                  </div>
                ))}
              </div>
              {replyReceiverId && (
                <form onSubmit={handleSendReply} className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Reply to buyer..."
                    className="flex-1 rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-1.5 text-xs text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
                  />
                  <button type="submit" className="rounded-lg bg-[#237853] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1C6143]">
                    Send
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
