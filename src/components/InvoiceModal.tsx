import { Printer, X } from 'lucide-react';
import type { Order } from '../types';

interface InvoiceModalProps {
  order: Order | null;
  onClose: () => void;
}

export function InvoiceModal({ order, onClose }: InvoiceModalProps) {
  if (!order) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div className="print-reset w-full max-w-xl rounded-xl border border-[#253D30] bg-[#111E17] p-6 shadow-2xl">
        <div className="no-print flex items-center justify-between border-b border-[#253D30] pb-3">
          <span className="text-xs font-medium text-[#9BB5A5]">Digital Direct-Farm Invoice</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#237853] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1C6143]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / PDF</span>
            </button>
            <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#9BB5A5] hover:bg-[#17281F]">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-5 space-y-5 text-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#253D30] pb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-[#52C78E]">KisanDirect</h2>
              <p className="text-xs text-[#9BB5A5]">Smart Farm-to-Buyer Direct Settlement</p>
            </div>
            <div className="text-right font-mono text-xs">
              <p className="font-semibold text-[#E8F3EC]">{order.invoice_number}</p>
              <p className="text-[#9BB5A5]">Order: {order.order_number}</p>
              <p className="text-[#9BB5A5]">Date: {order.created_at}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <p className="font-semibold uppercase tracking-wide text-[#9BB5A5]">Seller (Farmer)</p>
              <p className="mt-1 font-medium text-[#E8F3EC]">{order.farm_name || order.farmer_name}</p>
              <p className="text-[#9BB5A5]">{order.farmer_location}</p>
              {order.farmer_phone && <p className="font-mono text-[#9BB5A5]">{order.farmer_phone}</p>}
            </div>
            <div>
              <p className="font-semibold uppercase tracking-wide text-[#9BB5A5]">Buyer</p>
              <p className="mt-1 font-medium text-[#E8F3EC]">{order.buyer_name}</p>
              <p className="text-[#9BB5A5]">{order.delivery_address}</p>
              <p className="font-mono text-[#9BB5A5]">{order.delivery_phone}</p>
            </div>
          </div>

          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-y border-[#253D30] bg-[#17281F] text-[#9BB5A5]">
                <th className="py-2 pl-2">Produce</th>
                <th className="py-2 text-right">Qty</th>
                <th className="py-2 text-right">Rate</th>
                <th className="py-2 pr-2 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#253D30]">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 pl-2 font-medium text-[#E8F3EC]">{item.product_name}</td>
                  <td className="py-2.5 text-right font-mono text-[#E8F3EC]">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="py-2.5 text-right font-mono text-[#9BB5A5]">₹{item.unit_price}</td>
                  <td className="py-2.5 pr-2 text-right font-mono font-medium text-[#E8F3EC]">₹{item.subtotal}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex items-center justify-between border-t border-[#253D30] pt-4 text-sm font-semibold text-[#E8F3EC]">
            <span>Total Direct Farmer Payout (0% Middleman Fee)</span>
            <span className="font-mono text-lg text-[#52C78E]">₹{order.total_amount}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
