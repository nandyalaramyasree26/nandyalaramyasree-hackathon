import { useState, type FormEvent } from 'react';
import { X, Trash2, Plus, Minus, ShoppingBag } from 'lucide-react';
import { type LanguageCode, t } from '../i18n/translations';
import { apiFetch } from '../lib/api';
import type { CartItem, Order, User } from '../types';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  language: LanguageCode;
  user: User | null;
  items: CartItem[];
  onUpdateQty: (productId: number, qty: number) => void;
  onUpdateMode: (productId: number, orderType: 'standard' | 'bulk' | 'subscription', cadence: 'none' | 'weekly' | 'monthly') => void;
  onRemove: (productId: number) => void;
  onClear: () => void;
  onRequireAuth: () => void;
  onOrderPlaced: (orders: Order[]) => void;
}

export function CartDrawer({
  open,
  onClose,
  language,
  user,
  items,
  onUpdateQty,
  onUpdateMode,
  onRemove,
  onClear,
  onRequireAuth,
  onOrderPlaced,
}: CartDrawerProps) {
  const [address, setAddress] = useState(user?.location || 'Plot 42, Jubilee Hills, Hyderabad');
  const [phone, setPhone] = useState(user?.phone || '+91 91210 44556');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const getEffectivePrice = (item: CartItem) => {
    if ((item.orderType === 'bulk' || item.quantity >= item.product.bulk_min_qty) && item.product.bulk_price > 0) {
      return item.product.bulk_price;
    }
    return item.product.price;
  };

  const subtotal = items.reduce((sum, item) => sum + getEffectivePrice(item) * item.quantity, 0);

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const primaryItem = items[0];
      const res = await apiFetch<{ orders: Order[] }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: items.map((i) => ({ product_id: i.product.id, quantity: i.quantity })),
          delivery_address: address,
          delivery_phone: phone,
          notes,
          order_type: primaryItem?.orderType || 'standard',
          subscription_cadence: primaryItem?.subscriptionCadence || 'none',
        }),
      });
      onClear();
      onOrderPlaced(res.orders);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#253D30] bg-[#111E17] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#253D30] px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-[#52C78E]" />
            <h2 className="font-display text-base font-semibold text-[#E8F3EC]">
              {t(language, 'cart')} ({items.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#9BB5A5] hover:bg-[#17281F]"
            aria-label="Close cart"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="py-16 text-center text-sm text-[#9BB5A5]">
              Your harvest basket is empty. Add fresh vegetables, fruits, or grains from verified farmers.
            </div>
          ) : (
            items.map((item) => {
              const unitPrice = getEffectivePrice(item);
              const isBulkApplied = unitPrice < item.product.price;
              return (
                <div key={item.product.id} className="rounded-xl border border-[#253D30] bg-[#17281F] p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-sm text-[#E8F3EC]">{item.product.name}</p>
                      <p className="text-xs text-[#9BB5A5]">
                        {item.product.farm_name || item.product.farmer_name} · ₹{unitPrice}/{item.product.unit}
                        {isBulkApplied && <span className="ml-1.5 font-medium text-[#52C78E]">(Bulk rate)</span>}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemove(item.product.id)}
                      className="p-1 text-[#9BB5A5] hover:text-red-400"
                      aria-label={`Remove ${item.product.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 rounded-lg border border-[#253D30] bg-[#111E17] px-1 py-0.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.product.id, Math.max(1, item.quantity - 1))}
                        className="p-1 text-[#9BB5A5] hover:text-[#E8F3EC]"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[2.2rem] text-center font-mono text-xs font-medium text-[#E8F3EC]">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.product.id, Math.min(item.product.quantity, item.quantity + 1))}
                        className="p-1 text-[#9BB5A5] hover:text-[#E8F3EC]"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <select
                      value={`${item.orderType}:${item.subscriptionCadence}`}
                      onChange={(e) => {
                        const [otype, cad] = e.target.value.split(':') as [
                          'standard' | 'bulk' | 'subscription',
                          'none' | 'weekly' | 'monthly',
                        ];
                        onUpdateMode(item.product.id, otype, cad);
                        if (otype === 'bulk' && item.quantity < item.product.bulk_min_qty) {
                          onUpdateQty(item.product.id, Math.min(item.product.quantity, item.product.bulk_min_qty));
                        }
                      }}
                      className="rounded-lg border border-[#253D30] bg-[#111E17] px-2 py-1 text-xs text-[#E8F3EC]"
                    >
                      <option value="standard:none" className="bg-[#111E17]">Standard Order</option>
                      <option value="bulk:none" className="bg-[#111E17]">Bulk (min {item.product.bulk_min_qty})</option>
                      {item.product.subscription_available === 1 && (
                        <>
                          <option value="subscription:weekly" className="bg-[#111E17]">Weekly Subscription</option>
                          <option value="subscription:monthly" className="bg-[#111E17]">Monthly Subscription</option>
                        </>
                      )}
                    </select>

                    <span className="font-mono text-sm font-semibold text-[#E8F3EC]">
                      ₹{unitPrice * item.quantity}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <form onSubmit={handleCheckout} className="space-y-3 border-t border-[#253D30] bg-[#0E1A14] p-5">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Delivery Address</label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-xs text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Contact Phone</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-xs text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Delivery Note</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Morning slot preferred"
                  className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-xs text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <p className="rounded-lg border border-red-800/60 bg-red-950/60 px-3 py-2 text-xs text-red-300">
                {error}
              </p>
            )}

            <div className="flex items-center justify-between pt-1 text-sm font-semibold text-[#E8F3EC]">
              <span>Direct Farm Total (Zero Commission)</span>
              <span className="font-mono text-base text-[#52C78E]">₹{subtotal}</span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#237853] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1C6143] disabled:opacity-50"
            >
              {submitting ? 'Confirming Order...' : user ? t(language, 'placeOrder') : 'Sign In & Place Order'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
