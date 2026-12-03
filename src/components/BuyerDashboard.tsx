import { useEffect, useState, type FormEvent } from 'react';
import { Heart, Users, Sparkles, FileText, Navigation, MessageSquare, Bell } from 'lucide-react';
import { LANGUAGES, type LanguageCode, t } from '../i18n/translations';
import { apiFetch } from '../lib/api';
import type {
  ChatMessage,
  FarmerSummary,
  GroupBuy,
  NotificationItem,
  Order,
  Product,
  User,
} from '../types';

interface BuyerDashboardProps {
  language: LanguageCode;
  user: User;
  products: Product[];
  orders: Order[];
  groupBuys: GroupBuy[];
  notifications: NotificationItem[];
  onRefreshAll: () => Promise<void>;
  onAddToCart: (product: Product) => void;
  onGoTrackOrder: () => void;
  onOpenInvoice: (order: Order) => void;
}

export function BuyerDashboard({
  language,
  user,
  products,
  orders,
  groupBuys,
  notifications,
  onRefreshAll,
  onAddToCart,
  onGoTrackOrder,
  onOpenInvoice,
}: BuyerDashboardProps) {
  const [wishlist, setWishlist] = useState<Product[]>([]);
  const [savedFarmers, setSavedFarmers] = useState<FarmerSummary[]>([]);
  const [recs, setRecs] = useState<{
    headline: string;
    recommendedProductIds: number[];
    reasons: Record<string, string>;
  } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatFarmerId, setChatFarmerId] = useState<number>(1);
  const [chatBody, setChatBody] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    apiFetch<{ wishlist: Product[]; savedFarmers: FarmerSummary[] }>('/api/buyer/saved')
      .then((res) => {
        setWishlist(res.wishlist);
        setSavedFarmers(res.savedFarmers);
        if (res.savedFarmers[0]) setChatFarmerId(res.savedFarmers[0].id);
      })
      .catch(() => {});

    apiFetch<{ messages: ChatMessage[] }>('/api/messages')
      .then((res) => setMessages(res.messages))
      .catch(() => {});

    const langName = LANGUAGES.find((l) => l.code === language)?.englishName || 'English';
    apiFetch<{ headline: string; recommendedProductIds: number[]; reasons: Record<string, string> }>('/api/ai/recommendations', {
      method: 'POST',
      body: JSON.stringify({ language: langName }),
    })
      .then(setRecs)
      .catch(() => {});
  }, [language, orders.length]);

  const handleJoinGroupBuy = async (id: number) => {
    await apiFetch(`/api/group-buys/${id}/join`, {
      method: 'POST',
      body: JSON.stringify({ quantity: 5 }),
    });
    setNotice('Joined neighborhood group buy (+5 kg reserved).');
    await onRefreshAll();
  };

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!chatBody.trim()) return;
    await apiFetch('/api/messages', {
      method: 'POST',
      body: JSON.stringify({ receiver_id: chatFarmerId, body: chatBody.trim() }),
    });
    setChatBody('');
    const res = await apiFetch<{ messages: ChatMessage[] }>('/api/messages');
    setMessages(res.messages);
  };

  const myOrders = orders.filter((o) => o.buyer_id === user.id);
  const recommendedProducts = recs
    ? products.filter((p) => recs.recommendedProductIds.includes(p.id))
    : [];

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#253D30] pb-5">
        <div>
          <p className="text-xs text-[#9BB5A5]">{user.location}</p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-[#E8F3EC]">
            {t(language, 'buyerDashboard')} — {user.name}
          </h1>
        </div>
        <button
          type="button"
          onClick={onGoTrackOrder}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#237853] px-4 py-2 text-xs font-medium text-white hover:bg-[#1C6143]"
        >
          <Navigation className="h-3.5 w-3.5" />
          <span>{t(language, 'navTrack')}</span>
        </button>
      </div>

      {notice && (
        <p className="rounded-lg border border-[#52C78E]/30 bg-[#17281F] px-4 py-2.5 text-xs font-medium text-[#52C78E]">
          {notice}
        </p>
      )}

      {/* Recent Orders & Purchase History */}
      <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-5">
        <h2 className="font-display text-base font-semibold text-[#E8F3EC]">Recent Orders & Purchase History</h2>
        {myOrders.length === 0 ? (
          <p className="mt-3 text-xs text-[#9BB5A5]">You have not placed any orders yet.</p>
        ) : (
          <div className="mt-3 divide-y divide-[#253D30]">
            {myOrders.map((ord) => (
              <div key={ord.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-mono text-xs font-semibold text-[#E8F3EC]">
                    {ord.order_number} · <span className="text-[#52C78E]">{ord.status}</span>
                  </p>
                  <p className="text-xs text-[#9BB5A5]">
                    {ord.farm_name || ord.farmer_name} · {ord.items.map((i) => `${i.product_name} (${i.quantity})`).join(', ')}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono font-semibold text-[#E8F3EC]">₹{ord.total_amount}</span>
                  <button
                    type="button"
                    onClick={() => onOpenInvoice(ord)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-1 text-xs font-medium text-[#E8F3EC] hover:bg-[#1E3529]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#52C78E]" />
                    <span>Invoice</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Wishlist, Saved Farmers & Smart AI Recommendations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-5">
          <div className="flex items-center gap-2 border-b border-[#253D30] pb-3">
            <Heart className="h-4 w-4 text-[#52C78E]" />
            <h2 className="font-display text-base font-semibold text-[#E8F3EC]">Favourite Products & Saved Farmers</h2>
          </div>
          <div className="mt-3 space-y-2.5">
            {wishlist.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-xs">
                <div>
                  <p className="font-medium text-[#E8F3EC]">{p.name}</p>
                  <p className="text-[#9BB5A5]">
                    {p.farm_name} · ₹{p.price}/{p.unit}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={p.quantity === 0}
                  onClick={() => onAddToCart(p)}
                  className="rounded-md bg-[#237853] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#1C6143] disabled:opacity-40"
                >
                  {p.quantity === 0 ? 'Out of Stock' : 'Add'}
                </button>
              </div>
            ))}
            {savedFarmers.length > 0 && (
              <div className="border-t border-[#253D30] pt-3">
                <p className="text-xs font-medium text-[#9BB5A5]">Saved Farmers</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {savedFarmers.map((f) => (
                    <span key={f.id} className="rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-1 text-xs text-[#E8F3EC]">
                      {f.farm_name || f.name} ({f.avg_rating}★)
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-5">
          <div className="flex items-center gap-2 border-b border-[#253D30] pb-3">
            <Sparkles className="h-4 w-4 text-[#52C78E]" />
            <h2 className="font-display text-base font-semibold text-[#E8F3EC]">Smart Harvest Recommendations</h2>
          </div>
          <p className="mt-2 text-xs text-[#9BB5A5]">{recs?.headline || 'Fresh seasonal picks for your kitchen.'}</p>
          <div className="mt-3 space-y-2.5">
            {recommendedProducts.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-xs">
                <div>
                  <p className="font-medium text-[#E8F3EC]">{p.name}</p>
                  <p className="text-[#9BB5A5]">{recs?.reasons[String(p.id)]}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onAddToCart(p)}
                  className="ml-3 shrink-0 rounded-md bg-[#237853] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#1C6143]"
                >
                  ₹{p.price}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Group Buying & Direct Farmer Chat */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-5">
          <div className="flex items-center gap-2 border-b border-[#253D30] pb-3">
            <Users className="h-4 w-4 text-[#52C78E]" />
            <h2 className="font-display text-base font-semibold text-[#E8F3EC]">Neighborhood Group Buying</h2>
          </div>
          <div className="mt-3 space-y-3">
            {groupBuys.map((gb) => {
              const pct = Math.min(100, Math.round((gb.current_qty / gb.target_qty) * 100));
              return (
                <div key={gb.id} className="rounded-lg border border-[#253D30] bg-[#17281F] p-3 text-xs">
                  <div className="flex items-center justify-between font-medium text-[#E8F3EC]">
                    <span>
                      {gb.product_name} ({gb.discount_percent}% off)
                    </span>
                    <span className="font-mono text-[#52C78E]">
                      {gb.current_qty}/{gb.target_qty} {gb.unit}
                    </span>
                  </div>
                  <p className="mt-1 text-[#9BB5A5]">
                    {gb.organizer_name} · {gb.neighborhood}
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#253D30]">
                    <div className="h-full bg-[#52C78E]" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-mono text-[11px] text-[#9BB5A5]">Ends {gb.expires_at}</span>
                    <button
                      type="button"
                      onClick={() => void handleJoinGroupBuy(gb.id)}
                      className="rounded-md bg-[#237853] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#1C6143]"
                    >
                      Join (+5 {gb.unit})
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-5">
            <div className="flex items-center gap-2 border-b border-[#253D30] pb-2.5">
              <MessageSquare className="h-4 w-4 text-[#52C78E]" />
              <h2 className="font-display text-sm font-semibold text-[#E8F3EC]">Farmer Direct Chat</h2>
            </div>
            <div className="mt-3 max-h-32 space-y-2 overflow-y-auto text-xs">
              {messages.map((m) => (
                <div key={m.id} className="rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2">
                  <span className="font-medium text-[#E8F3EC]">{m.sender_name}: </span>
                  <span className="text-[#9BB5A5]">{m.body}</span>
                </div>
              ))}
            </div>
            <form onSubmit={handleSendMessage} className="mt-3 flex gap-2">
              <input
                type="text"
                value={chatBody}
                onChange={(e) => setChatBody(e.target.value)}
                placeholder="Message farmer about harvest or delivery..."
                className="flex-1 rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-1.5 text-xs text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
              />
              <button type="submit" className="rounded-lg bg-[#237853] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1C6143]">
                Send
              </button>
            </form>
          </div>

          <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-5">
            <div className="flex items-center gap-2 border-b border-[#253D30] pb-2.5">
              <Bell className="h-4 w-4 text-[#52C78E]" />
              <h3 className="font-display text-sm font-semibold text-[#E8F3EC]">Recent Alerts</h3>
            </div>
            <div className="mt-2 max-h-28 space-y-1.5 overflow-y-auto text-xs">
              {notifications.map((n) => (
                <div key={n.id} className="text-[#9BB5A5]">
                  <span className="font-medium text-[#E8F3EC]">{n.title}: </span>
                  {n.message}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
