import { useEffect, useState } from 'react';
import jsQR from 'jsqr';
import { QrCode, Download, Printer, Upload, Search, X, CheckCircle2, MapPin, Calendar } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { TraceabilityRecord } from '../types';

interface QRTraceabilityModalProps {
  open: boolean;
  initialCode?: string | null;
  onClose: () => void;
}

export function QRTraceabilityModal({ open, initialCode, onClose }: QRTraceabilityModalProps) {
  const [codeInput, setCodeInput] = useState(initialCode || 'KD-BATCH-TOM-2026-01');
  const [record, setRecord] = useState<TraceabilityRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchTraceability = async (code: string) => {
    const clean = code.trim();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{ traceability: TraceabilityRecord }>(`/api/qr/${encodeURIComponent(clean)}`);
      setRecord(data.traceability);
    } catch (err) {
      setRecord(null);
      setError(err instanceof Error ? err.message : 'Batch code not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      const target = initialCode || 'KD-BATCH-TOM-2026-01';
      setCodeInput(target);
      void fetchTraceability(target);
    }
  }, [open, initialCode]);

  if (!open) return null;

  const handleImageScan = (file: File) => {
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height);
        if (!decoded?.data) {
          setError('No readable QR code found in that image.');
          return;
        }
        let extracted = decoded.data.trim();
        try {
          const url = new URL(decoded.data);
          const qp = url.searchParams.get('qr');
          if (qp) extracted = qp;
        } catch {
          // Raw batch code
        }
        setCodeInput(extracted);
        void fetchTraceability(extracted);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleDownload = () => {
    if (!record?.qrDataUrl) return;
    const link = document.createElement('a');
    link.href = record.qrDataUrl;
    link.download = `${record.qr_code}.png`;
    link.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div className="print-reset max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#253D30] bg-[#111E17] p-6 shadow-2xl">
        <div className="no-print flex items-center justify-between border-b border-[#253D30] pb-4">
          <div className="flex items-center gap-2.5">
            <QrCode className="h-5 w-5 text-[#52C78E]" />
            <h2 className="font-display text-lg font-semibold text-[#E8F3EC]">Product QR Traceability</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#9BB5A5] hover:bg-[#17281F]"
            aria-label="Close QR viewer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="no-print mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Enter Batch QR ID (e.g. KD-BATCH-TOM-2026-01)"
              className="w-full rounded-lg border border-[#253D30] bg-[#17281F] py-2 pl-3 pr-10 font-mono text-xs text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void fetchTraceability(codeInput)}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#52C78E] hover:bg-[#1E3529]"
              aria-label="Lookup QR code"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>
          <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#253D30] bg-[#17281F] px-3.5 py-2 text-xs font-medium text-[#E8F3EC] hover:bg-[#1E3529]">
            <Upload className="h-4 w-4 text-[#52C78E]" />
            <span>Scan QR Image</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImageScan(file);
              }}
            />
          </label>
        </div>

        {loading && <div className="py-10 text-center text-sm text-[#9BB5A5]">Verifying batch traceability...</div>}
        {error && (
          <div className="mt-4 rounded-lg border border-red-800/60 bg-red-950/60 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        )}

        {record && !loading && (
          <div className="mt-5 grid gap-6 sm:grid-cols-[200px_1fr]">
            <div className="flex flex-col items-center rounded-xl border border-[#253D30] bg-[#17281F] p-4">
              <img
                src={record.qrDataUrl}
                alt={`QR Code for ${record.name}`}
                className="h-40 w-40 rounded-lg border border-[#253D30] bg-white p-1.5"
              />
              <span className="mt-2 font-mono text-[11px] font-medium text-[#E8F3EC]">{record.qr_code}</span>
              <div className="no-print mt-3 flex w-full gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex flex-1 items-center justify-center gap-1 rounded-md border border-[#253D30] bg-[#111E17] px-2.5 py-1.5 text-xs font-medium text-[#E8F3EC] hover:bg-[#1E3529]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex flex-1 items-center justify-center gap-1 rounded-md bg-[#237853] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#1C6143]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print</span>
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#9BB5A5]">
                  <span>{record.category}</span>
                  <span>·</span>
                  <span>{record.organic ? 'Organic / Natural' : 'Farm Grade'}</span>
                  {record.farmer_verified === 1 && (
                    <>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#52C78E]">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Verified Grower
                      </span>
                    </>
                  )}
                </div>
                <h3 className="mt-1 font-display text-xl font-semibold text-[#E8F3EC]">{record.name}</h3>
                <p className="mt-1 text-sm text-[#9BB5A5]">{record.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 border-y border-[#253D30] py-3 text-xs">
                <div>
                  <span className="text-[#9BB5A5]">Farmer & Farm</span>
                  <p className="mt-0.5 font-medium text-[#E8F3EC]">
                    {record.farmer_name} · {record.farm_name}
                  </p>
                </div>
                <div>
                  <span className="text-[#9BB5A5]">Origin & Location</span>
                  <p className="mt-0.5 flex items-center gap-1 font-medium text-[#E8F3EC]">
                    <MapPin className="h-3.5 w-3.5 text-[#52C78E]" /> {record.origin}
                  </p>
                </div>
                <div>
                  <span className="text-[#9BB5A5]">Harvest Date</span>
                  <p className="mt-0.5 flex items-center gap-1 font-mono font-medium text-[#E8F3EC]">
                    <Calendar className="h-3.5 w-3.5 text-[#52C78E]" /> {record.harvest_date}
                  </p>
                </div>
                <div>
                  <span className="text-[#9BB5A5]">Direct Farm Price</span>
                  <p className="mt-0.5 font-mono font-medium text-[#E8F3EC]">
                    ₹{record.price} / {record.unit}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-[#9BB5A5]">Traceability Log</h4>
                <ol className="mt-2 space-y-2">
                  {record.steps.map((s, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#237853] font-mono text-[10px] text-white">
                        {idx + 1}
                      </span>
                      <div>
                        <span className="font-medium text-[#E8F3EC]">{s.label}: </span>
                        <span className="text-[#9BB5A5]">{s.detail}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
