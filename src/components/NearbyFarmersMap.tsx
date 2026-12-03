import { useMemo, useState } from 'react';
import { MapPin, CheckCircle2, Star, Navigation } from 'lucide-react';
import type { FarmerSummary } from '../types';

interface NearbyFarmersMapProps {
  farmers: FarmerSummary[];
  selectedFarmerId: number | null;
  onSelectFarmer: (farmerId: number | null) => void;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function NearbyFarmersMap({ farmers, selectedFarmerId, onSelectFarmer }: NearbyFarmersMapProps) {
  const [hub, setHub] = useState<{ label: string; lat: number; lng: number }>({
    label: 'Hyderabad Hub',
    lat: 17.385,
    lng: 78.4867,
  });
  const [maxDistanceKm, setMaxDistanceKm] = useState(850);

  const hubs = [
    { label: 'Hyderabad Hub', lat: 17.385, lng: 78.4867 },
    { label: 'Vijayawada Hub', lat: 16.5062, lng: 80.648 },
    { label: 'Bengaluru Hub', lat: 12.9716, lng: 77.5946 },
    { label: 'Coimbatore Hub', lat: 11.0168, lng: 76.9558 },
  ];

  const enriched = useMemo(() => {
    return farmers
      .map((f) => ({
        ...f,
        distanceKm: haversineKm(hub.lat, hub.lng, f.lat, f.lng),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [farmers, hub]);

  const withinRadius = enriched.filter((f) => f.distanceKm <= maxDistanceKm);
  const activeFarmer = enriched.find((f) => f.id === selectedFarmerId) || withinRadius[0] || enriched[0];

  // Project lat/lng cleanly onto SVG viewport (lat 9..20, lng 75..83)
  const project = (lat: number, lng: number) => {
    const x = ((lng - 75.5) / (82.5 - 75.5)) * 520 + 40;
    const y = ((19.5 - lat) / (19.5 - 9.5)) * 240 + 30;
    return {
      x: Math.min(570, Math.max(30, x)),
      y: Math.min(275, Math.max(25, y)),
    };
  };

  const hubPos = project(hub.lat, hub.lng);

  return (
    <div className="rounded-xl border border-[#253D30] bg-[#111E17] p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#253D30] pb-4">
        <div>
          <h3 className="font-display text-base font-semibold text-[#E8F3EC]">Interactive Regional Farm Map</h3>
          <p className="text-xs text-[#9BB5A5]">Select your delivery hub and radius to locate verified growers near you.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs">
            <Navigation className="h-3.5 w-3.5 text-[#52C78E]" />
            <select
              value={hub.label}
              onChange={(e) => {
                const next = hubs.find((h) => h.label === e.target.value);
                if (next) setHub(next);
              }}
              className="rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-1.5 text-xs font-medium text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
            >
              {hubs.map((h) => (
                <option key={h.label} value={h.label} className="bg-[#111E17]">
                  {h.label}
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs text-[#9BB5A5]">
            <span>Radius:</span>
            <input
              type="range"
              min={50}
              max={900}
              step={25}
              value={maxDistanceKm}
              onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
              className="w-24 accent-[#52C78E]"
            />
            <span className="font-mono font-medium text-[#E8F3EC]">{maxDistanceKm} km</span>
          </label>
        </div>
      </div>

      <div className="mt-4 grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="overflow-hidden rounded-lg border border-[#253D30] bg-[#0B1510]">
          <svg viewBox="0 0 600 300" className="h-64 w-full select-none">
            <defs>
              <pattern id="farmGrid" width="30" height="30" patternUnits="userSpaceOnUse">
                <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#182C21" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="600" height="300" fill="url(#farmGrid)" />

            {/* Subtle coastal & plateau contour lines */}
            <path
              d="M 110 20 Q 170 95, 165 175 T 230 285"
              fill="none"
              stroke="#20382B"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
            <path
              d="M 465 30 Q 430 120, 385 180 T 300 285"
              fill="none"
              stroke="#284636"
              strokeWidth="2"
            />

            {/* Radius ring */}
            <circle
              cx={hubPos.x}
              cy={hubPos.y}
              r={Math.min(180, Math.max(24, maxDistanceKm / 4.5))}
              fill="#52C78E"
              fillOpacity="0.08"
              stroke="#52C78E"
              strokeOpacity="0.35"
              strokeDasharray="4 3"
            />

            {/* Buyer hub marker */}
            <g transform={`translate(${hubPos.x}, ${hubPos.y})`}>
              <circle r="6" fill="#D4A373" stroke="#0B1510" strokeWidth="2" />
              <text y="-11" textAnchor="middle" className="fill-[#D4A373] text-[10px] font-semibold">
                {hub.label}
              </text>
            </g>

            {/* Farmer pins */}
            {enriched.map((f) => {
              const pos = project(f.lat, f.lng);
              const isSelected = activeFarmer?.id === f.id;
              const inRange = f.distanceKm <= maxDistanceKm;
              return (
                <g
                  key={f.id}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  onClick={() => onSelectFarmer(f.id)}
                  className="cursor-pointer"
                >
                  {isSelected && <circle r="15" fill="#52C78E" fillOpacity="0.2" />}
                  <circle
                    r={isSelected ? 8 : 6}
                    fill={inRange ? '#52C78E' : '#4C6658'}
                    stroke="#0B1510"
                    strokeWidth="2"
                  />
                  <text
                    y="19"
                    textAnchor="middle"
                    className={`text-[10px] font-medium ${isSelected ? 'fill-[#E8F3EC]' : 'fill-[#9BB5A5]'}`}
                  >
                    {f.farm_name || f.name}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="flex flex-col justify-between gap-3">
          {activeFarmer ? (
            <div className="rounded-lg border border-[#253D30] bg-[#17281F] p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-[#52C78E]">
                    {activeFarmer.verified === 1 && <CheckCircle2 className="h-3.5 w-3.5" />}
                    <span className="font-medium">
                      {activeFarmer.verified === 1 ? 'Verified Farm' : 'Registered Grower'}
                    </span>
                    <span className="text-[#9BB5A5]">·</span>
                    <span className="font-mono text-[#9BB5A5]">{activeFarmer.distanceKm} km away</span>
                  </div>
                  <h4 className="mt-1 font-display text-base font-semibold text-[#E8F3EC]">
                    {activeFarmer.farm_name || activeFarmer.name}
                  </h4>
                  <p className="text-xs text-[#9BB5A5]">
                    {activeFarmer.name} · {activeFarmer.location}
                  </p>
                </div>
                <div className="flex items-center gap-1 font-mono text-xs font-medium text-[#E8F3EC]">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  <span>{activeFarmer.avg_rating}</span>
                </div>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-[#9BB5A5]">{activeFarmer.farm_bio}</p>
              <div className="mt-3 flex items-center justify-between border-t border-[#253D30] pt-3">
                <span className="font-mono text-xs text-[#9BB5A5]">
                  {activeFarmer.active_products} active harvests
                </span>
                <button
                  type="button"
                  onClick={() => onSelectFarmer(selectedFarmerId === activeFarmer.id ? null : activeFarmer.id)}
                  className="rounded-lg bg-[#237853] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1C6143]"
                >
                  {selectedFarmerId === activeFarmer.id ? 'Show All Farms' : 'Filter This Farm'}
                </button>
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#9BB5A5]">
              Farms within {maxDistanceKm} km ({withinRadius.length})
            </p>
            <div className="max-h-28 space-y-1 overflow-y-auto pr-1">
              {withinRadius.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onSelectFarmer(f.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                    activeFarmer?.id === f.id ? 'bg-[#17281F] font-medium text-[#E8F3EC]' : 'hover:bg-[#17281F]/60 text-[#9BB5A5]'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <MapPin className="h-3 w-3 shrink-0 text-[#52C78E]" />
                    <span className="truncate">{f.farm_name || f.name}</span>
                  </span>
                  <span className="font-mono text-[11px]">{f.distanceKm} km</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
