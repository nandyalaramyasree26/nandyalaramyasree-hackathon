import { useState, type FormEvent } from 'react';
import { Check, Search, FileText, Star, XCircle } from 'lucide-react';
import { type LanguageCode, t } from '../i18n/translations';
import { apiFetch } from '../lib/api';
import { ORDER_STAGES, type Order, type User } from '../types';

interface TrackOrderViewProps {
  language: LanguageCode;
  user: User | null;
  orders: Order[];
  onRefresh: () => Promise<void>;
  onOpenInvoice: (order: Order) => void;
}

const STAGE_TRANSLATION_KEYS = [
  'stagePlaced',
  'stageAccepted',
  'stagePreparing',
  'stageReady',
  'stageOut',
  'stageDelivered',
] as const;

export function TrackOrderView({ language, user, orders, onRefresh, onOpenInvoice }: TrackOrderViewProps) {
  const [lookupInput, setLookupInput] = useState('');
  const [lookupOrder, setLookupOrder] = useState<Order | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(orders[0]?.id ?? null);
  const [lookupError, setLookupError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  // Review state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewNotice, setReviewNotice] = useState('');

  const activeOrder = lookupOrder || orders.find((o) => o.id === selectedOrderId) || orders[0] || null;

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    if (!lookupInput.trim()) return;
    setLookupError('');
    try {
      const res = await apiFetch<{ orders: Order[] }>(`/api/orders?orderNumber=${encodeURIComponent(lookupInput.trim())}`);
      if (res.orders[0]) {
        setLookupOrder(res.orders[0]);
      }
    } catch (err) {
      setLookupOrder(null);
      setLookupError(err instanceof Error ? err.message : 'Order not found.');
    }
  };

  const handleCancelOrder = async (orderId: number) => {
    setActionBusy(true);
    try {
      await apiFetch(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'Cancelled' }),
      });
      await onRefresh();
      if (lookupOrder && lookupOrder.id === orderId) {
        setLookupOrder({ ...lookupOrder, status: 'Cancelled' });
      }
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Could not cancel order.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSubmitReview = async (e: FormEvent, order: Order) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setActionBusy(true);
    setReviewNotice('');
    try {
      await apiFetch('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          order_id: order.id,
          farmer_id: order.farmer_id,
          rating,
          comment,
        }),
      });
      setComment('');
      setReviewNotice('Thank you! Your farmer rating and review have been saved.');
    } catch (err) {
      setReviewNotice(err instanceof Error ? err.message : 'Could not save review.');
    } finally {
      setActionBusy(false);
    }
  };

  const currentStageIndex = activeOrder ? ORDER_STAGES.indexOf(activeOrder.status as (typeof ORDER_STAGES)[number]) : -1;
  const isClosedNegative = activeOrder && (activeOrder.status === 'Cancelled' || activeOrder.status === 'Rejected');

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      {/* Clean search header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#253D30] pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#E8F3EC]">{t(language, 'trackTitle')}</h1>
          <p className="mt-1 text-sm text-[#9BB5A5]">{t(language, 'trackSubtitle')}</p>
        </div>
        <form onSubmit={handleLookup} className="flex w-full max-w-sm gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9BB5A5]" />
            <input
              type="text"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder={t(language, 'enterOrderNumber')}
              className="w-full rounded-lg border border-[#253D30] bg-[#17281F] py-2 pl-9 pr-3 font-mono text-xs text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="whitespace-nowrap rounded-lg bg-[#237853] px-4 py-2 text-xs font-medium text-white hover:bg-[#1C6143]"
          >
            {t(language, 'trackButton')}
          </button>
        </form>
      </div>

      {lookupError && (
        <p className="rounded-lg border border-amber-800/60 bg-amber-950/60 px-4 py-2.5 text-xs text-amber-300">
          {lookupError}
        </p>
      )}

      {/* Quick switch tabs for user's saved orders */}
      {orders.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {orders.map((ord) => {
            const active = activeOrder?.id === ord.id;
            return (
              <button
                key={ord.id}
                type="button"
                onClick={() => {
                  setLookupOrder(null);
                  setSelectedOrderId(ord.id);
                }}
                className={`rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors ${
                  active
                    ? 'border-[#237853] bg-[#237853] text-white'
                    : 'border-[#253D30] bg-[#111E17] text-[#E8F3EC] hover:bg-[#17281F]'
                }`}
              >
                {ord.order_number}
              </button>
            );
          })}
        </div>
      )}

      {!activeOrder ? (
        <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-10 text-center">
          <p className="text-sm text-[#9BB5A5]">
            Enter an order number (such as <span className="font-mono font-medium text-[#E8F3EC]">ORD-2026-1041</span>) or sign in to view your live orders.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-6 md:p-8">
          {/* Top summary line */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#253D30] pb-5">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#9BB5A5]">
                <span className="font-mono font-medium text-[#E8F3EC]">{activeOrder.order_number}</span>
                <span>·</span>
                <span>{activeOrder.farm_name || activeOrder.farmer_name}</span>
                <span>·</span>
                <span>{activeOrder.farmer_location}</span>
              </div>
              <p className="mt-1 font-display text-lg font-semibold text-[#E8F3EC]">
                {isClosedNegative ? activeOrder.status : activeOrder.status}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenInvoice(activeOrder)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#253D30] bg-[#17281F] px-3.5 py-2 text-xs font-medium text-[#E8F3EC] hover:bg-[#1E3529]"
              >
                <FileText className="h-3.5 w-3.5 text-[#52C78E]" />
                <span>Invoice</span>
              </button>
              {user &&
                (user.id === activeOrder.buyer_id || user.role === 'admin') &&
                ['Order Placed', 'Order Accepted'].includes(activeOrder.status) && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleCancelOrder(activeOrder.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-800/60 px-3.5 py-2 text-xs font-medium text-red-300 hover:bg-red-950/60 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>{t(language, 'cancelOrder')}</span>
                  </button>
                )}
            </div>
          </div>

          {/* Uncluttered 6-stage stepper */}
          {!isClosedNegative ? (
            <div className="py-8">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
                {ORDER_STAGES.map((stage, idx) => {
                  const completed = idx <= currentStageIndex;
                  const current = idx === currentStageIndex;
                  return (
                    <div key={stage} className="relative flex flex-col items-start md:items-center md:text-center">
                      <div className="flex items-center gap-2 md:flex-col">
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${
                            completed
                              ? 'border-[#237853] bg-[#237853] text-white'
                              : 'border-[#253D30] bg-[#17281F] text-[#9BB5A5]'
                          } ${current ? 'ring-4 ring-[#52C78E]/20' : ''}`}
                        >
                          {completed ? <Check className="h-4 w-4" /> : idx + 1}
                        </div>
                        <span
                          className={`text-xs leading-snug ${
                            current ? 'font-semibold text-[#52C78E]' : completed ? 'font-medium text-[#E8F3EC]' : 'text-[#9BB5A5]'
                          }`}
                        >
                          {t(language, STAGE_TRANSLATION_KEYS[idx])}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="my-6 rounded-lg border border-red-800/60 bg-red-950/60 px-4 py-3 text-sm text-red-300">
              This order was marked as <span className="font-semibold">{activeOrder.status}</span>.
            </div>
          )}

          {/* Clean 2-column order breakdown */}
          <div className="grid gap-6 border-t border-[#253D30] pt-6 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#9BB5A5]">Order Items</h3>
              <div className="mt-3 divide-y divide-[#253D30] border-y border-[#253D30]">
                {activeOrder.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <p className="font-medium text-[#E8F3EC]">{item.product_name}</p>
                      <p className="font-mono text-xs text-[#9BB5A5]">
                        {item.quantity} {item.unit} × ₹{item.unit_price}
                      </p>
                    </div>
                    <span className="font-mono font-medium text-[#E8F3EC]">₹{item.subtotal}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between text-sm font-semibold text-[#E8F3EC]">
                <span>Total Direct Amount</span>
                <span className="font-mono text-base text-[#52C78E]">₹{activeOrder.total_amount}</span>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#9BB5A5]">Delivery & Farm Contact</h3>
                <div className="mt-2 space-y-1.5 text-sm text-[#E8F3EC]">
                  <p>{activeOrder.delivery_address}</p>
                  <p className="font-mono text-xs text-[#9BB5A5]">Phone: {activeOrder.delivery_phone}</p>
                  {activeOrder.farmer_phone && (
                    <p className="font-mono text-xs text-[#9BB5A5]">Farmer Phone: {activeOrder.farmer_phone}</p>
                  )}
                  <p className="font-mono text-xs text-[#9BB5A5]">Last Updated: {activeOrder.updated_at}</p>
                </div>
              </div>

              {activeOrder.status === 'Delivered' && user && user.role === 'buyer' && (
                <form onSubmit={(e) => void handleSubmitReview(e, activeOrder)} className="border-t border-[#253D30] pt-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[#9BB5A5]">
                    {t(language, 'leaveReview')}
                  </h4>
                  <div className="mt-2 flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRating(n)}
                        className="p-0.5"
                        aria-label={`Rate ${n} stars`}
                      >
                        <Star
                          className={`h-5 w-5 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-[#2D4739]'}`}
                        />
                      </button>
                    ))}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <input
                      type="text"
                      required
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Share freshness & delivery feedback..."
                      className="flex-1 rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-1.5 text-xs text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={actionBusy}
                      className="rounded-lg bg-[#237853] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1C6143]"
                    >
                      Submit
                    </button>
                  </div>
                  {reviewNotice && <p className="mt-2 text-xs text-[#52C78E]">{reviewNotice}</p>}
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
