import { useState, type FormEvent } from 'react';
import { HeartHandshake, MapPin, CheckCircle2, Plus } from 'lucide-react';
import { type LanguageCode, t } from '../i18n/translations';
import { apiFetch } from '../lib/api';
import type { Donation, User } from '../types';

interface FoodDonationViewProps {
  language: LanguageCode;
  user: User | null;
  donations: Donation[];
  onRefresh: () => Promise<void>;
}

export function FoodDonationView({ language, user, donations, onRefresh }: FoodDonationViewProps) {
  const [requestTargetId, setRequestTargetId] = useState<number | null>(null);
  const [ngoName, setNgoName] = useState('');
  const [ngoContact, setNgoContact] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Farmer add surplus form
  const [showAddForm, setShowAddForm] = useState(false);
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('Vegetables');
  const [quantity, setQuantity] = useState('25');
  const [unit, setUnit] = useState('kg');
  const [expiryNote, setExpiryNote] = useState('Fresh unsold harvest, best collected today');
  const [pickupLocation, setPickupLocation] = useState(user?.location || '');

  const activeLots = donations.filter((d) => d.status !== 'Completed');
  const completedLots = donations.filter((d) => d.status === 'Completed');

  const handleRequestSubmit = async (e: FormEvent, id: number) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiFetch(`/api/donations/${id}/request`, {
        method: 'POST',
        body: JSON.stringify({ ngo_name: ngoName, ngo_contact: ngoContact }),
      });
      setRequestTargetId(null);
      setNgoName('');
      setNgoContact('');
      setNotice('Pickup request sent to the farmer.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    }
  };

  const handleStatusChange = async (id: number, status: 'Accepted' | 'Completed') => {
    setError('');
    try {
      await apiFetch(`/api/donations/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update donation status.');
    }
  };

  const handleCreateDonation = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/donations', {
        method: 'POST',
        body: JSON.stringify({
          product_name: productName,
          category,
          quantity: Number(quantity),
          unit,
          expiry_note: expiryNote,
          pickup_location: pickupLocation || user?.location,
        }),
      });
      setProductName('');
      setShowAddForm(false);
      setNotice('Surplus produce listed for NGOs & food banks.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not list donation.');
    }
  };

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#253D30] pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#E8F3EC]">{t(language, 'donationsTitle')}</h1>
          <p className="mt-1 text-sm text-[#9BB5A5]">{t(language, 'donationsSubtitle')}</p>
        </div>
        {user?.role === 'farmer' && (
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#237853] px-4 py-2 text-xs font-medium text-white hover:bg-[#1C6143]"
          >
            <Plus className="h-4 w-4" />
            <span>List Surplus Produce</span>
          </button>
        )}
      </div>

      {notice && (
        <p className="rounded-lg border border-[#52C78E]/30 bg-[#17281F] px-4 py-2.5 text-xs font-medium text-[#52C78E]">
          {notice}
        </p>
      )}
      {error && (
        <p className="rounded-lg border border-red-800/60 bg-red-950/60 px-4 py-2.5 text-xs text-red-300">{error}</p>
      )}

      {showAddForm && user?.role === 'farmer' && (
        <form onSubmit={handleCreateDonation} className="grid gap-4 rounded-xl border border-[#253D30] bg-[#111E17] p-5 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Surplus Crop Name</label>
            <input
              type="text"
              required
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="e.g. Ripe Country Tomatoes"
              className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-2 py-2 text-sm text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
              >
                <option className="bg-[#111E17]">Vegetables</option>
                <option className="bg-[#111E17]">Fruits</option>
                <option className="bg-[#111E17]">Grains</option>
                <option className="bg-[#111E17]">Pulses</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Qty</label>
              <input
                type="number"
                min={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-2 py-2 font-mono text-sm text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Unit</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-2 py-2 text-sm text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
              >
                <option className="bg-[#111E17]">kg</option>
                <option className="bg-[#111E17]">dozen</option>
                <option className="bg-[#111E17]">bunch</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Pickup Location</label>
            <input
              type="text"
              required
              value={pickupLocation}
              onChange={(e) => setPickupLocation(e.target.value)}
              placeholder="Farm gate or collection point"
              className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Freshness & Storage Note</label>
            <input
              type="text"
              required
              value={expiryNote}
              onChange={(e) => setExpiryNote(e.target.value)}
              className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
            />
          </div>
          <div className="flex items-end justify-end">
            <button
              type="submit"
              className="w-full rounded-lg bg-[#237853] px-4 py-2 text-sm font-medium text-white hover:bg-[#1C6143]"
            >
              Publish Surplus Lot
            </button>
          </div>
        </form>
      )}

      {/* Available & Requested Surplus Lots */}
      <div className="grid gap-5 md:grid-cols-2">
        {activeLots.map((lot) => (
          <div key={lot.id} className="flex flex-col justify-between rounded-xl border border-[#253D30] bg-[#111E17] p-5">
            <div>
              <div className="flex items-center justify-between text-xs text-[#9BB5A5]">
                <span>
                  {lot.category} · {lot.farm_name || lot.farmer_name}
                </span>
                <span className="font-mono font-semibold text-[#52C78E]">{lot.status}</span>
              </div>
              <h3 className="mt-1.5 font-display text-lg font-semibold text-[#E8F3EC]">
                {lot.product_name} ({lot.quantity} {lot.unit})
              </h3>
              <p className="mt-1 text-sm text-[#9BB5A5]">{lot.expiry_note}</p>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-[#9BB5A5]">
                <MapPin className="h-3.5 w-3.5 text-[#52C78E]" />
                <span>{lot.pickup_location}</span>
              </p>

              {lot.ngo_name && (
                <div className="mt-3 rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-xs text-[#E8F3EC]">
                  Requested by <span className="font-semibold">{lot.ngo_name}</span> ({lot.ngo_contact})
                </div>
              )}
            </div>

            <div className="mt-4 border-t border-[#253D30] pt-4">
              {lot.status === 'Available' && requestTargetId !== lot.id && (
                <button
                  type="button"
                  onClick={() => setRequestTargetId(lot.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#237853] px-4 py-2 text-xs font-medium text-white hover:bg-[#1C6143]"
                >
                  <HeartHandshake className="h-3.5 w-3.5" />
                  <span>{t(language, 'requestPickup')} (NGO / Food Bank)</span>
                </button>
              )}

              {lot.status === 'Available' && requestTargetId === lot.id && (
                <form onSubmit={(e) => void handleRequestSubmit(e, lot.id)} className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={ngoName}
                      onChange={(e) => setNgoName(e.target.value)}
                      placeholder="NGO / Food Bank Name"
                      className="rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-1.5 text-xs text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
                    />
                    <input
                      type="tel"
                      required
                      value={ngoContact}
                      onChange={(e) => setNgoContact(e.target.value)}
                      placeholder="Contact Number"
                      className="rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-1.5 text-xs text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="rounded-lg bg-[#237853] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1C6143]"
                    >
                      Submit Request
                    </button>
                    <button
                      type="button"
                      onClick={() => setRequestTargetId(null)}
                      className="rounded-lg px-3 py-1.5 text-xs text-[#9BB5A5] hover:bg-[#17281F]"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {user && (user.id === lot.farmer_id || user.role === 'admin') && lot.status === 'Requested' && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleStatusChange(lot.id, 'Accepted')}
                    className="rounded-lg bg-[#237853] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1C6143]"
                  >
                    Accept NGO Pickup
                  </button>
                </div>
              )}

              {user && (user.id === lot.farmer_id || user.role === 'admin') && lot.status === 'Accepted' && (
                <button
                  type="button"
                  onClick={() => void handleStatusChange(lot.id, 'Completed')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#237853] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1C6143]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Mark Donation Handed Over</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Completed Donation History */}
      <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-5">
        <h2 className="font-display text-base font-semibold text-[#E8F3EC]">Completed Donation History</h2>
        {completedLots.length === 0 ? (
          <p className="mt-2 text-xs text-[#9BB5A5]">No completed donations recorded yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#253D30] text-[#9BB5A5]">
                  <th className="py-2 pr-4">Produce</th>
                  <th className="py-2 pr-4">Quantity</th>
                  <th className="py-2 pr-4">Donor Farm</th>
                  <th className="py-2 pr-4">Receiving NGO</th>
                  <th className="py-2">Completed On</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#253D30]">
                {completedLots.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-4 font-medium text-[#E8F3EC]">{c.product_name}</td>
                    <td className="py-2.5 pr-4 font-mono">
                      {c.quantity} {c.unit}
                    </td>
                    <td className="py-2.5 pr-4 text-[#9BB5A5]">{c.farm_name || c.farmer_name}</td>
                    <td className="py-2.5 pr-4 text-[#E8F3EC]">{c.ngo_name}</td>
                    <td className="py-2.5 font-mono text-[#9BB5A5]">{c.updated_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
