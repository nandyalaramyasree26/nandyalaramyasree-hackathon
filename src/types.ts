export type UserRole = 'farmer' | 'buyer' | 'admin';

export interface User {
  id: number;
  role: UserRole;
  name: string;
  email: string;
  phone: string;
  location: string;
  lat: number;
  lng: number;
  farm_name: string;
  farm_size: string;
  farm_bio: string;
  verified: number;
  is_demo: number;
}

export interface FarmerSummary {
  id: number;
  name: string;
  location: string;
  lat: number;
  lng: number;
  phone: string;
  farm_name: string;
  farm_size: string;
  farm_bio: string;
  verified: number;
  avg_rating: number;
  review_count: number;
  active_products: number;
}

export interface Product {
  id: number;
  farmer_id: number;
  name: string;
  category: 'Vegetables' | 'Fruits' | 'Grains' | 'Pulses' | 'Spices' | 'Other' | string;
  description: string;
  price: number;
  unit: string;
  quantity: number;
  image_url: string;
  harvest_date: string;
  origin: string;
  organic: number;
  qr_code: string;
  bulk_min_qty: number;
  bulk_price: number;
  subscription_available: number;
  created_at: string;
  farmer_name?: string;
  farm_name?: string;
  farmer_location?: string;
  farmer_lat?: number;
  farmer_lng?: number;
  farmer_verified?: number;
  farmer_phone?: string;
  farmer_rating?: number;
}

export const ORDER_STAGES = [
  'Order Placed',
  'Order Accepted',
  'Preparing Order',
  'Ready for Delivery',
  'Out for Delivery',
  'Delivered',
] as const;

export type OrderStatus = (typeof ORDER_STAGES)[number] | 'Rejected' | 'Cancelled';

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  product_name: string;
  quantity: number;
  unit: string;
  unit_price: number;
  subtotal: number;
}

export interface Order {
  id: number;
  order_number: string;
  buyer_id: number;
  farmer_id: number;
  order_type: string;
  subscription_cadence: string;
  status: OrderStatus;
  total_amount: number;
  delivery_address: string;
  delivery_phone: string;
  notes: string;
  invoice_number: string;
  created_at: string;
  updated_at: string;
  buyer_name?: string;
  buyer_phone?: string;
  farmer_name?: string;
  farm_name?: string;
  farmer_location?: string;
  farmer_phone?: string;
  items: OrderItem[];
}

export interface MarketPrice {
  id: number;
  commodity: string;
  category: string;
  market_name: string;
  location: string;
  min_price: number;
  modal_price: number;
  max_price: number;
  unit: string;
  source_label: string;
  updated_at: string;
}

export interface Donation {
  id: number;
  farmer_id: number;
  product_name: string;
  category: string;
  quantity: number;
  unit: string;
  expiry_note: string;
  pickup_location: string;
  status: 'Available' | 'Requested' | 'Accepted' | 'Completed';
  ngo_name: string;
  ngo_contact: string;
  created_at: string;
  updated_at: string;
  farmer_name?: string;
  farm_name?: string;
  farmer_phone?: string;
  farmer_location?: string;
}

export interface Review {
  id: number;
  order_id: number | null;
  buyer_id: number;
  farmer_id: number;
  rating: number;
  comment: string;
  is_complaint: number;
  status: string;
  created_at: string;
  buyer_name?: string;
  farmer_name?: string;
  farm_name?: string;
}

export interface GroupBuy {
  id: number;
  product_id: number;
  organizer_name: string;
  neighborhood: string;
  target_qty: number;
  current_qty: number;
  discount_percent: number;
  expires_at: string;
  status: string;
  product_name: string;
  unit_price: number;
  unit: string;
  image_url: string;
  farm_name: string;
  farmer_location: string;
}

export interface ChatMessage {
  id: number;
  sender_id: number;
  receiver_id: number;
  product_id: number | null;
  body: string;
  created_at: string;
  sender_name: string;
  sender_role: string;
  receiver_name: string;
  product_name?: string;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: string;
  is_read: number;
  created_at: string;
}

export interface WeatherData {
  source: string;
  location: string;
  temperatureC: number;
  humidity: number;
  windKmh: number;
  rainProbability: number;
  alerts: string[];
  updatedAt: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  orderType: 'standard' | 'bulk' | 'subscription';
  subscriptionCadence: 'none' | 'weekly' | 'monthly';
}

export interface TraceabilityRecord {
  id: number;
  name: string;
  category: string;
  description: string;
  price: number;
  unit: string;
  quantity: number;
  harvest_date: string;
  origin: string;
  organic: number;
  qr_code: string;
  farmer_name: string;
  farm_name: string;
  farmer_location: string;
  farmer_phone: string;
  farmer_verified: number;
  farm_bio: string;
  scanUrl: string;
  qrDataUrl: string;
  steps: Array<{ label: string; detail: string }>;
}
