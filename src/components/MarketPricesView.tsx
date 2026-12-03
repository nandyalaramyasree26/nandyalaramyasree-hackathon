import { useMemo, useState } from 'react';
import { RefreshCw, ArrowUpDown } from 'lucide-react';
import { type LanguageCode, t } from '../i18n/translations';
import type { MarketPrice } from '../types';

interface MarketPricesViewProps {
  language: LanguageCode;
  prices: MarketPrice[];
  onRefresh: () => Promise<void>;
}

export function MarketPricesView({ language, prices, onRefresh }: MarketPricesViewProps) {
  const [selectedCommodity, setSelectedCommodity] = useState('All');
  const [refreshing, setRefreshing] = useState(false);

  const commodities = useMemo(() => {
    const unique = Array.from(new Set(prices.map((p) => p.commodity)));
    return ['All', ...unique];
  }, [prices]);

  const filtered = useMemo(() => {
    if (selectedCommodity === 'All') return prices;
    return prices.filter((p) => p.commodity === selectedCommodity);
  }, [prices, selectedCommodity]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#253D30] pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#E8F3EC]">{t(language, 'pricesTitle')}</h1>
          <p className="mt-1 text-sm text-[#9BB5A5]">{t(language, 'pricesSubtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedCommodity}
            onChange={(e) => setSelectedCommodity(e.target.value)}
            className="rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-xs font-medium text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
          >
            {commodities.map((c) => (
              <option key={c} value={c} className="bg-[#111E17] text-[#E8F3EC]">
                {c === 'All' ? 'All Commodities' : c}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#253D30] bg-[#17281F] px-3.5 py-2 text-xs font-medium text-[#E8F3EC] hover:bg-[#1E3529]"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#52C78E] ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh Feed</span>
          </button>
        </div>
      </div>

      {/* Clear data provenance note */}
      <div className="rounded-lg border border-[#253D30] bg-[#111E17] px-4 py-3 text-xs text-[#9BB5A5]">
        Showing verified regional mandi reference rates and admin-updated market prices. Farmers and buyers can compare direct farm prices against wholesale yard rates.
      </div>

      {/* Commodity Comparison Table */}
      <div className="overflow-x-auto rounded-xl border border-[#253D30] bg-[#111E17]">
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#253D30] bg-[#17281F] text-xs font-medium text-[#9BB5A5]">
              <th className="px-4 py-3">Commodity</th>
              <th className="px-4 py-3">Market Yard</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3 text-right">Min (₹)</th>
              <th className="px-4 py-3 text-right">
                <span className="inline-flex items-center gap-1">
                  Modal Rate (₹) <ArrowUpDown className="h-3 w-3" />
                </span>
              </th>
              <th className="px-4 py-3 text-right">Max (₹)</th>
              <th className="px-4 py-3">Data Source & Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#253D30]">
            {filtered.map((row) => (
              <tr key={row.id} className="hover:bg-[#17281F]/60">
                <td className="px-4 py-3 font-medium text-[#E8F3EC]">
                  {row.commodity}
                  <span className="ml-2 text-xs font-normal text-[#9BB5A5]">/ {row.unit}</span>
                </td>
                <td className="px-4 py-3 text-[#E8F3EC]">{row.market_name}</td>
                <td className="px-4 py-3 text-xs text-[#9BB5A5]">{row.location}</td>
                <td className="px-4 py-3 text-right font-mono text-xs text-[#9BB5A5]">₹{row.min_price}</td>
                <td className="px-4 py-3 text-right font-mono font-semibold text-[#52C78E]">₹{row.modal_price}</td>
                <td className="px-4 py-3 text-right font-mono text-xs text-[#9BB5A5]">₹{row.max_price}</td>
                <td className="px-4 py-3 text-xs text-[#9BB5A5]">
                  <p className="text-[#E8F3EC]">{row.source_label}</p>
                  <p className="font-mono text-[11px]">{row.updated_at}</p>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
