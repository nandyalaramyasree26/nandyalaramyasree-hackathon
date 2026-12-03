import { GoogleGenAI, Type } from '@google/genai';

function getClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface DemandPredictionItem {
  crop: string;
  category: string;
  demandOutlook: 'High' | 'Steady' | 'Seasonal Peak';
  recommendedStockKg: number;
  suggestedPricePerKg: number;
  reasoning: string;
}

export interface DemandPredictionResult {
  source: 'gemini' | 'historical-fallback';
  generatedAt: string;
  summary: string;
  predictions: DemandPredictionItem[];
}

export async function predictCropDemand(
  salesSummary: Array<{ product_name: string; category: string; total_qty: number; total_revenue: number; current_stock: number; unit_price: number }>,
  farmerLocation: string,
  language: string
): Promise<DemandPredictionResult> {
  const ai = getClient();
  if (!ai) {
    return buildFallbackDemand(salesSummary);
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Analyze these real farm-to-buyer historical sales and current stock rows for a farmer in ${farmerLocation}. Respond in ${language} (keeping JSON keys in English). Provide actionable 14-day crop demand predictions.\n\nData:\n${JSON.stringify(salesSummary)}`,
      config: {
        systemInstruction:
          'You are an agricultural market analyst helping smallholder farmers plan harvest quantities and fair direct-to-buyer prices based strictly on their sales data.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING, description: 'Concise 2-sentence demand forecast summary.' },
            predictions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  crop: { type: Type.STRING },
                  category: { type: Type.STRING },
                  demandOutlook: { type: Type.STRING },
                  recommendedStockKg: { type: Type.NUMBER },
                  suggestedPricePerKg: { type: Type.NUMBER },
                  reasoning: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      summary?: string;
      predictions?: DemandPredictionItem[];
    };

    return {
      source: 'gemini',
      generatedAt: new Date().toISOString(),
      summary: parsed.summary || 'Demand remains strong for daily kitchen staples.',
      predictions: Array.isArray(parsed.predictions) && parsed.predictions.length > 0
        ? parsed.predictions
        : buildFallbackDemand(salesSummary).predictions,
    };
  } catch (err) {
    console.error('Gemini demand prediction error:', err);
    return buildFallbackDemand(salesSummary);
  }
}

function buildFallbackDemand(
  salesSummary: Array<{ product_name: string; category: string; total_qty: number; total_revenue: number; current_stock: number; unit_price: number }>
): DemandPredictionResult {
  const predictions: DemandPredictionItem[] = salesSummary.slice(0, 4).map((row) => {
    const highDemand = row.total_qty >= 20 || row.current_stock < 30;
    return {
      crop: row.product_name,
      category: row.category,
      demandOutlook: highDemand ? 'High' : 'Steady',
      recommendedStockKg: Math.max(40, Math.round(row.total_qty * 1.25 + 25)),
      suggestedPricePerKg: Math.round(row.unit_price * (highDemand ? 1.05 : 1.0)),
      reasoning: `Based on ${row.total_qty} units sold and ${row.current_stock} remaining in stock.`,
    };
  });

  if (predictions.length === 0) {
    predictions.push({
      crop: 'Country Tomatoes',
      category: 'Vegetables',
      demandOutlook: 'High',
      recommendedStockKg: 120,
      suggestedPricePerKg: 38,
      reasoning: 'Daily household staple with consistent urban buyer repeat orders.',
    });
  }

  return {
    source: 'historical-fallback',
    generatedAt: new Date().toISOString(),
    summary: 'Calculated from your actual order history and current inventory levels.',
    predictions,
  };
}

export interface BuyerRecommendationResult {
  source: 'gemini' | 'historical-fallback';
  headline: string;
  recommendedProductIds: number[];
  reasons: Record<string, string>;
}

export async function generateBuyerRecommendations(
  catalog: Array<{ id: number; name: string; category: string; price: number; unit: string; organic: number }>,
  buyerHistoryNames: string[],
  language: string
): Promise<BuyerRecommendationResult> {
  const ai = getClient();
  if (!ai) {
    const picks = catalog.slice(0, 3);
    const reasons: Record<string, string> = {};
    for (const p of picks) {
      reasons[String(p.id)] = `Fresh seasonal ${p.category.toLowerCase()} direct from verified local farms.`;
    }
    return {
      source: 'historical-fallback',
      headline: 'Fresh farm picks matched to local seasonal availability',
      recommendedProductIds: picks.map((p) => p.id),
      reasons,
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Buyer previous orders/wishlist: ${JSON.stringify(buyerHistoryNames)}.\nAvailable catalog: ${JSON.stringify(catalog)}.\nPick up to 3 best product IDs to recommend in ${language}.`,
      config: {
        systemInstruction: 'Recommend fresh farm products tailored to the buyer preferences without inventing IDs.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  productId: { type: Type.INTEGER },
                  reason: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      headline?: string;
      items?: Array<{ productId: number; reason: string }>;
    };
    const validIds = new Set(catalog.map((c) => c.id));
    const filtered = (parsed.items || []).filter((i) => validIds.has(i.productId)).slice(0, 3);
    const reasons: Record<string, string> = {};
    for (const item of filtered) {
      reasons[String(item.productId)] = item.reason;
    }
    return {
      source: 'gemini',
      headline: parsed.headline || 'Recommended fresh harvests for your kitchen',
      recommendedProductIds: filtered.map((f) => f.productId),
      reasons,
    };
  } catch (err) {
    console.error('Gemini recommendation error:', err);
    const picks = catalog.slice(0, 3);
    const reasons: Record<string, string> = {};
    for (const p of picks) {
      reasons[String(p.id)] = `Fresh ${p.category.toLowerCase()} directly from verified growers.`;
    }
    return {
      source: 'historical-fallback',
      headline: 'Seasonal farm harvests available now',
      recommendedProductIds: picks.map((p) => p.id),
      reasons,
    };
  }
}

export interface ParsedVoiceCommand {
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

export async function parseVoiceTranscript(
  transcript: string,
  mode: 'auto' | 'product' | 'search',
  language: string
): Promise<ParsedVoiceCommand> {
  const ai = getClient();
  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Speech transcript (${language}, mode=${mode}): "${transcript}".
Extract either:
1) intent="add_product" with English/clean product name, category (one of Vegetables, Fruits, Grains, Pulses, Spices, Other), numeric quantity, numeric price, unit (kg, dozen, bunch, quintal), and short description.
2) intent="search" with clean search query and optional category.
Translate regional crop names (e.g., టమాటా/टमाटर/தக்காளி/ಟೊಮೆಟೊ -> Tomatoes, బెండకాయ/भिंडी -> Okra, మామిడి/आम -> Mangoes, బియ్యం/चावल -> Rice) clearly while keeping recognizable names.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              intent: { type: Type.STRING },
              name: { type: Type.STRING },
              category: { type: Type.STRING },
              quantity: { type: Type.NUMBER },
              price: { type: Type.NUMBER },
              unit: { type: Type.STRING },
              description: { type: Type.STRING },
              query: { type: Type.STRING },
            },
          },
        },
      });
      const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<ParsedVoiceCommand>;
      if (parsed.intent === 'add_product' || mode === 'product') {
        return {
          intent: 'add_product',
          name: parsed.name || transcript.trim(),
          category: normalizeCategory(parsed.category),
          quantity: typeof parsed.quantity === 'number' && parsed.quantity > 0 ? parsed.quantity : 25,
          price: typeof parsed.price === 'number' && parsed.price > 0 ? parsed.price : 40,
          unit: normalizeUnit(parsed.unit),
          description: parsed.description || `Fresh farm harvest: ${parsed.name || transcript.trim()}`,
          source: 'gemini',
        };
      }
      return {
        intent: 'search',
        query: parsed.query || parsed.name || transcript.trim(),
        category: parsed.category ? normalizeCategory(parsed.category) : undefined,
        source: 'gemini',
      };
    } catch (err) {
      console.error('Gemini voice parse error:', err);
    }
  }

  return ruleBasedVoiceParse(transcript, mode);
}

function normalizeCategory(cat?: string): string {
  const valid = ['Vegetables', 'Fruits', 'Grains', 'Pulses', 'Spices', 'Other'];
  if (!cat) return 'Vegetables';
  const match = valid.find((v) => v.toLowerCase() === cat.trim().toLowerCase());
  return match || 'Vegetables';
}

function normalizeUnit(unit?: string): string {
  const valid = ['kg', 'quintal', 'dozen', 'bunch'];
  if (!unit) return 'kg';
  const match = valid.find((v) => v.toLowerCase() === unit.trim().toLowerCase());
  return match || 'kg';
}

function ruleBasedVoiceParse(transcript: string, mode: 'auto' | 'product' | 'search'): ParsedVoiceCommand {
  const clean = transcript.trim();
  const numbers = clean.match(/\d+(\.\d+)?/g)?.map(Number) || [];
  const lower = clean.toLowerCase();

  let category = 'Vegetables';
  if (/mango|banana|pomegranate|apple|fruit|మామిడి|అరటి|आम|केला|மாம்பழம்/.test(lower)) category = 'Fruits';
  else if (/rice|wheat|millet|grain|బియ్యం|గోధుమ|चावल|गेहूं|அரிசி/.test(lower)) category = 'Grains';
  else if (/dal|lentil|pulse|gram|పప్పు|दाल|பருப்பு/.test(lower)) category = 'Pulses';
  else if (/turmeric|chilli|spice|పసుపు|हल्दी|மஞ்சள்/.test(lower)) category = 'Spices';

  const isAdd = mode === 'product' || (mode === 'auto' && numbers.length >= 2);
  if (isAdd) {
    const nameCandidate = clean
      .replace(/\d+(\.\d+)?/g, '')
      .replace(/\b(kg|kilogram|kilos|rupees|rs|price|quantity|qty|per|dozen|bunch|add|upload)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    return {
      intent: 'add_product',
      name: nameCandidate || 'Fresh Farm Produce',
      category,
      quantity: numbers[0] || 20,
      price: numbers[1] || 40,
      unit: /dozen/i.test(lower) ? 'dozen' : /bunch/i.test(lower) ? 'bunch' : 'kg',
      description: `Freshly harvested ${nameCandidate || 'produce'} added via voice input.`,
      source: 'rule-based',
    };
  }

  return {
    intent: 'search',
    query: clean.replace(/^(search|find|show|get|buy)\s+/i, '').trim(),
    source: 'rule-based',
  };
}
