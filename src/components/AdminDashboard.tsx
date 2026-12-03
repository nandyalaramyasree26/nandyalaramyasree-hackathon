import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, ShieldAlert, Plus } from 'lucide-react';
import { type LanguageCode, t } from '../i18n/translations';
import { apiFetch } from '../lib/api';

interface AdminDashboardProps {
  language: LanguageCode;
  onRefreshAll: () => Promise<void>;
}

interface AdminOverview {
  stats: {
    totalUsers: number;
    totalFarmers: number;
    totalBuyers: number;
    totalProducts: number;
    totalOrders: number;
    totalRevenue: number;
    totalDonations: number;
  };
  users: Array<{ id: number; role: string; name: string; email: string; location: string; farm_name: string; verified: number }>;
  products: Array<{ id: number; name: string; category: string; price: number; quantity: number; unit: string; farmer_name: string }>;
  orders: Array<{ id: number; order_number: string; buyer_name: string; farmer_name: string; status: string; total_amount: number }>;
  donations: Array<{ id: number; product_name: string; quantity: number; unit: string; farmer_name: string; ngo_name: string; status: string }>;
  reviews: Array<{ id: number; buyer_name: string; farmer_name: string; rating: number; comment: string; is_complaint: number; status: string }>;
}

export function AdminDashboard({ language, onRefreshAll }: AdminDashboardProps) {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [tab, setTab] = useState<'farmers' | 'orders' | 'prices' | 'reviews'>('farmers');

  // Add Market Price form
  const [commodity, setCommodity] = useState('');
  const [category, setCategory] = useState('Vegetables');
  const [marketName, setMarketName] = useState('');
  const [location, setLocation] = useState('');
  const [modalPrice, setModalPrice] = useState('45');
  const [notice, setNotice] = useState('');

  const loadOverview = async () => {
    const res = await apiFetch<AdminOverview>('/api/admin/overview');
    setData(res);
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  const handleToggleVerify = async (userId: number, current: number) => {
    await apiFetch(`/api/admin/users/${userId}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verified: current !== 1 }),
    });
    await loadOverview();
    await onRefreshAll();
  };

  const handlePublishPrice = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/market-prices', {
      method: 'POST',
      body: JSON.stringify({
        commodity,
        category,
        market_name: marketName,
        location,
        modal_price: Number(modalPrice),
      }),
    });
    setCommodity('');
    setMarketName('');
    setLocation('');
    setNotice('Published verified mandi price update.');
    await onRefreshAll();
  };

  const handleReviewStatus = async (id: number, status: 'published' | 'resolved' | 'flagged') => {
    await apiFetch(`/api/admin/reviews/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadOverview();
  };

  if (!data) {
    return <div className="py-12 text-center text-sm text-[#9BB5A5]">Loading Admin Console...</div>;
  }

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#253D30] pb-5">
        <div>
          <p className="text-xs text-[#9BB5A5]">Platform Governance & Verification</p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-[#E8F3EC]">{t(language, 'adminDashboard')}</h1>
        </div>
        <div className="flex flex-wrap gap-1 rounded-lg bg-[#17281F] p-1">
          {(
            [
              ['farmers', 'Users & Farmers'],
              ['orders', 'Orders & Donations'],
              ['prices', 'Market Prices'],
              ['reviews', 'Reviews & Complaints'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                tab === key ? 'bg-[#237853] text-white shadow-xs' : 'text-[#9BB5A5] hover:text-[#E8F3EC]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Platform Stats */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-4">
          <p className="text-xs text-[#9BB5A5]">Farmers / Buyers</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#E8F3EC]">
            {data.stats.totalFarmers} / {data.stats.totalBuyers}
          </p>
        </div>
        <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-4">
          <p className="text-xs text-[#9BB5A5]">Active Products</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#E8F3EC]">{data.stats.totalProducts}</p>
        </div>
        <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-4">
          <p className="text-xs text-[#9BB5A5]">Total Orders</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#E8F3EC]">{data.stats.totalOrders}</p>
        </div>
        <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-4">
          <p className="text-xs text-[#9BB5A5]">Direct Trade Volume</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#52C78E]">₹{data.stats.totalRevenue}</p>
        </div>
      </div>

      {notice && (
        <p className="rounded-lg border border-[#52C78E]/30 bg-[#17281F] px-4 py-2.5 text-xs font-medium text-[#52C78E]">
          {notice}
        </p>
      )}

      {tab === 'farmers' && (
        <div className="overflow-x-auto rounded-xl border border-[#253D30] bg-[#111E17]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#253D30] bg-[#17281F] text-[#9BB5A5]">
                <th className="px-4 py-3">Name & Farm</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#253D30]">
              {data.users
                .filter((u) => u.role !== 'admin')
                .map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#E8F3EC]">{u.name}</p>
                      <p className="text-[#9BB5A5]">{u.farm_name || u.email}</p>
                    </td>
                    <td className="px-4 py-3 capitalize text-[#E8F3EC]">{u.role}</td>
                    <td className="px-4 py-3 text-[#9BB5A5]">{u.location}</td>
                    <td className="px-4 py-3">
                      {u.verified === 1 ? (
                        <span className="inline-flex items-center gap-1 font-medium text-[#52C78E]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <ShieldAlert className="h-3.5 w-3.5" /> Pending
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {u.role === 'farmer' && (
                        <button
                          type="button"
                          onClick={() => void handleToggleVerify(u.id, u.verified)}
                          className="rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-1 text-xs font-medium text-[#E8F3EC] hover:bg-[#1E3529]"
                        >
                          {u.verified === 1 ? 'Revoke Badge' : 'Verify Farmer'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'orders' && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-5">
            <h2 className="font-display text-sm font-semibold text-[#E8F3EC]">All Platform Orders</h2>
            <div className="mt-3 divide-y divide-[#253D30] text-xs">
              {data.orders.map((o) => (
                <div key={o.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-mono font-medium text-[#E8F3EC]">{o.order_number}</p>
                    <p className="text-[#9BB5A5]">
                      {o.buyer_name} → {o.farmer_name} ({o.status})
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-[#52C78E]">₹{o.total_amount}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-5">
            <h2 className="font-display text-sm font-semibold text-[#E8F3EC]">Surplus Food Donations</h2>
            <div className="mt-3 divide-y divide-[#253D30] text-xs">
              {data.donations.map((d) => (
                <div key={d.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-[#E8F3EC]">
                      {d.product_name} ({d.quantity} {d.unit})
                    </p>
                    <p className="text-[#9BB5A5]">
                      {d.farmer_name} {d.ngo_name ? `→ ${d.ngo_name}` : ''}
                    </p>
                  </div>
                  <span className="font-mono text-[#52C78E]">{d.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'prices' && (
        <form onSubmit={handlePublishPrice} className="grid gap-4 rounded-xl border border-[#253D30] bg-[#111E17] p-5 md:grid-cols-5">
          <input
            type="text"
            required
            value={commodity}
            onChange={(e) => setCommodity(e.target.value)}
            placeholder="Commodity (e.g. Onions)"
            className="rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-xs text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-xs text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
          >
            <option className="bg-[#111E17]">Vegetables</option>
            <option className="bg-[#111E17]">Fruits</option>
            <option className="bg-[#111E17]">Grains</option>
            <option className="bg-[#111E17]">Pulses</option>
            <option className="bg-[#111E17]">Spices</option>
          </select>
          <input
            type="text"
            required
            value={marketName}
            onChange={(e) => setMarketName(e.target.value)}
            placeholder="Market Yard"
            className="rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-xs text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
          />
          <input
            type="text"
            required
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="City / State"
            className="rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-xs text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
          />
          <div className="flex gap-2">
            <input
              type="number"
              required
              min={1}
              value={modalPrice}
              onChange={(e) => setModalPrice(e.target.value)}
              placeholder="Modal ₹"
              className="w-24 rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-2 font-mono text-xs text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#237853] px-3 py-2 text-xs font-medium text-white hover:bg-[#1C6143]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Publish</span>
            </button>
          </div>
        </form>
      )}

      {tab === 'reviews' && (
        <div className="space-y-3">
          {data.reviews.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#253D30] bg-[#111E17] p-4 text-xs">
              <div>
                <p className="font-medium text-[#E8F3EC]">
                  {r.buyer_name} → {r.farmer_name} ({r.rating}★) · <span className="font-mono">{r.status}</span>
                </p>
                <p className="mt-0.5 text-[#9BB5A5]">{r.comment}</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleReviewStatus(r.id, 'published')}
                  className="rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-1 text-[#E8F3EC] hover:bg-[#1E3529]"
                >
                  Publish
                </button>
                <button
                  type="button"
                  onClick={() => void handleReviewStatus(r.id, 'resolved')}
                  className="rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-1 text-[#E8F3EC] hover:bg-[#1E3529]"
                >
                  Resolve
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
