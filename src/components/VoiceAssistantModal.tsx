import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, X, Check } from 'lucide-react';
import { LANGUAGES, type LanguageCode, t } from '../i18n/translations';
import { apiFetch } from '../lib/api';

export interface VoiceActionResult {
  intent: 'add_product' | 'search';
  name?: string;
  category?: string;
  quantity?: number;
  price?: number;
  unit?: string;
  description?: string;
  query?: string;
  source: 'gemini' | 'rule-based';
}

interface VoiceAssistantModalProps {
  open: boolean;
  onClose: () => void;
  language: LanguageCode;
  mode: 'auto' | 'product' | 'search';
  onResult: (result: VoiceActionResult) => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function VoiceAssistantModal({ open, onClose, language, mode, onResult }: VoiceAssistantModalProps) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const langMeta = LANGUAGES.find((l) => l.code === language) || LANGUAGES[0];

  useEffect(() => {
    if (!open && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
    }
  }, [open]);

  if (!open) return null;

  const speakGuidance = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const guidance =
      mode === 'product'
        ? `Please speak your product name, quantity, and price in ${langMeta.englishName}.`
        : `Speak the produce name you want to find in ${langMeta.englishName}.`;
    const utter = new SpeechSynthesisUtterance(guidance);
    utter.lang = langMeta.speechLocale;
    window.speechSynthesis.speak(utter);
  };

  const startListening = () => {
    setError('');
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      setError('Browser microphone speech recognition is unavailable here. You can type or paste your spoken phrase below.');
      return;
    }

    try {
      const rec = new Rec();
      rec.lang = langMeta.speechLocale;
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        let text = '';
        for (let i = 0; i < event.results.length; i++) {
          text += event.results[i][0].transcript + ' ';
        }
        setTranscript(text.trim());
      };

      rec.onerror = (ev) => {
        setListening(false);
        setError(`Microphone notice: ${ev.error}. You can also type your phrase below and click Apply.`);
      };

      rec.onend = () => {
        setListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      setError('Could not start microphone. Type your phrase below to parse it.');
    }
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setListening(false);
  };

  const handleApply = async (textOverride?: string) => {
    const finalText = (textOverride ?? transcript).trim();
    if (!finalText) {
      setError('Please speak or enter a phrase first.');
      return;
    }
    setProcessing(true);
    setError('');
    try {
      const parsed = await apiFetch<VoiceActionResult>('/api/ai/voice-parse', {
        method: 'POST',
        body: JSON.stringify({
          transcript: finalText,
          mode,
          language: langMeta.englishName,
        }),
      });
      onResult(parsed);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process voice command.');
    } finally {
      setProcessing(false);
    }
  };

  const quickExamples =
    mode === 'product'
      ? [
          'Tomatoes 50 kg 35 rupees',
          'టమాటా 50 కిలోలు 38 రూపాయలు',
          'आम 30 किलो 140 रुपये',
        ]
      : ['Tomatoes', 'Sona Masoori Rice', 'టమాటా', 'Mangoes under 150'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-xl border border-[#253D30] bg-[#111E17] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#253D30] pb-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#E8F3EC]">{t(language, 'voiceAssistant')}</h3>
            <p className="mt-1 text-sm text-[#9BB5A5]">
              {langMeta.nativeLabel} ({langMeta.englishName}) · {mode === 'product' ? t(language, 'speakToAddProduct') : t(language, 'speakSearch')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#9BB5A5] hover:bg-[#17281F] hover:text-[#E8F3EC]"
            aria-label="Close voice assistant"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={listening ? stopListening : startListening}
              className={`flex h-16 w-16 items-center justify-center rounded-full text-white transition-transform active:scale-95 ${
                listening ? 'bg-red-600 ring-4 ring-red-900/60' : 'bg-[#237853] hover:bg-[#1C6143]'
              }`}
              aria-label={listening ? 'Stop recording' : 'Start voice input'}
            >
              {listening ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
            </button>
            <button
              type="button"
              onClick={speakGuidance}
              className="flex items-center gap-2 rounded-lg border border-[#253D30] bg-[#17281F] px-3.5 py-2 text-sm font-medium text-[#E8F3EC] hover:bg-[#1E3529]"
            >
              <Volume2 className="h-4 w-4 text-[#52C78E]" />
              <span>Voice Instructions</span>
            </button>
          </div>

          <p className="text-center text-xs text-[#9BB5A5]">{t(language, 'voiceHint')}</p>

          <div className="w-full">
            <label className="mb-1.5 block text-xs font-medium text-[#9BB5A5]">Recognized Speech / Quick Input</label>
            <textarea
              rows={3}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder={
                mode === 'product'
                  ? 'e.g., "Tomatoes 40 kg 36 rupees" or speak in Telugu, Kannada, Tamil, Hindi...'
                  : 'e.g., "Fresh tomatoes" or speak crop name...'
              }
              className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3.5 py-2.5 text-sm text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
            />
          </div>

          <div className="w-full">
            <p className="mb-2 text-xs text-[#9BB5A5]">Try a regional voice phrase:</p>
            <div className="flex flex-wrap gap-2">
              {quickExamples.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => {
                    setTranscript(ex);
                    void handleApply(ex);
                  }}
                  className="rounded-lg border border-[#253D30] bg-[#17281F] px-2.5 py-1.5 text-xs text-[#E8F3EC] hover:border-[#52C78E] hover:bg-[#1E3529]"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="w-full rounded-lg border border-amber-800/60 bg-amber-950/60 px-3 py-2 text-xs text-amber-300">
              {error}
            </p>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-3 border-t border-[#253D30] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium text-[#9BB5A5] hover:bg-[#17281F]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={processing}
            onClick={() => void handleApply()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#237853] px-4 py-2 text-sm font-medium text-white hover:bg-[#1C6143] disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            <span>{processing ? 'Processing...' : 'Apply Voice Input'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
