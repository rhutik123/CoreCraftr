export type ThemeMode = 'dark' | 'light' | 'system';

export interface Category {
  id: number;
  name: string;
  slug: string;
  component_slot: string;
  description: string;
  icon_class: string;
  display_order: number;
  is_pc_component: boolean;
  show_in_nav: boolean;
  is_active: boolean;
  product_count?: number;
}

export interface Brand {
  id: number;
  name: string;
  slug: string;
  product_count?: number;
}

export interface SpecProfile {
  socket?: string | null;
  chipset?: string | null;
  form_factor?: string | null;
  memory_type?: string | null;
  supported_memory_types?: string[];
  memory_slots?: number | null;
  max_memory_gb?: number | null;
  cores?: number | null;
  threads?: number | null;
  base_clock_ghz?: number | null;
  boost_clock_ghz?: number | null;
  tdp_watts?: number | null;
  integrated_graphics?: boolean | null;
  igpu_name?: string | null;
  vram_gb?: number | null;
  gpu_length_mm?: number | null;
  recommended_psu_watts?: number | null;
  wattage?: number | null;
  efficiency_rating?: string | null;
  modular_type?: string | null;
  storage_interface?: string | null;
  capacity_gb?: number | null;
  read_speed_mbps?: number | null;
  write_speed_mbps?: number | null;
  max_gpu_length_mm?: number | null;
  max_cooler_height_mm?: number | null;
  supported_form_factors?: string[];
}

export interface ProductGalleryImage {
  id: number;
  url: string;
  alt_text: string;
  is_primary: boolean;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  sku: string;
  price: number;
  original_price: number | null;
  discount_percent: number;
  short_description: string;
  description?: string;
  image_url: string;
  availability_status: string;
  stock_quantity: number;
  in_stock: boolean;
  rating_avg: number;
  rating_count: number;
  is_featured: boolean;
  is_trending: boolean;
  is_special_offer: boolean;
  status: string;
  is_active: boolean;
  warranty_months?: number;
  requires_shipping?: boolean;
  category: {
    id: number;
    name: string;
    slug: string;
    component_slot: string;
  } | null;
  brand: {
    id: number;
    name: string;
    slug: string;
  } | null;
  key_highlights: string[];
  in_wishlist: boolean;
  in_compare: boolean;
  gallery?: ProductGalleryImage[];
  grouped_specs?: Record<string, { name: string; value: string }[]>;
  spec_profile?: SpecProfile | null;
}

export interface UserSession {
  is_authenticated: boolean;
  id?: number;
  username?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  role: 'owner' | 'manager' | 'customer' | 'guest';
  is_owner: boolean;
  is_manager: boolean;
  can_access_portal: boolean;
  customer?: {
    name: string;
    email: string;
    phone: string;
    default_address: string;
    default_city: string;
    default_state: string;
    default_zipcode: string;
    preferred_builder_mode: 'beginner' | 'expert';
  };
  cart_count: number;
  wishlist_count: number;
  compare_count: number;
}

export interface CartItem {
  id: number;
  quantity: number;
  line_total: number;
  source_build_id: number | null;
  product: Product;
}

export interface CartCompatibility {
  status: 'compatible' | 'warning' | 'incompatible' | 'unknown' | 'empty';
  summary?: string;
  estimated_wattage?: number;
  recommended_psu_wattage?: number;
  issues?: Array<{
    code?: string;
    severity?: string;
    title: string;
    beginner_message?: string;
    expert_message?: string;
    affected_slots?: string[];
  }>;
  advice?: string[];
  swap_suggestions?: Array<{
    remove_product_id: number;
    remove_product_name: string;
    add_product_id: number;
    add_product_name: string;
    add_product_price: number;
    reason: string;
  }>;
}

export interface CartPayload {
  items: CartItem[];
  total_items: number;
  subtotal: number;
  shipping_fee: number;
  free_shipping_threshold: number;
  total: number;
  requires_shipping: boolean;
  compatibility: CartCompatibility;
}

export interface CompatibilityReport {
  overall_status: 'compatible' | 'warning' | 'incompatible' | 'unknown';
  status_label?: string;
  is_build_valid_compatible?: boolean;
  estimated_wattage: number;
  recommended_psu_wattage: number;
  issues: Array<{
    code: string;
    severity: string;
    title: string;
    beginner_message: string;
    expert_message: string;
    affected_slots: string[];
  }>;
  checks?: Array<{
    name: string;
    status: string;
    detail: string;
  }>;
}

export interface BuilderSlot {
  slot: string;
  label: string;
  required: boolean;
  icon: string;
  has_conflict: boolean;
  component: {
    id: number;
    quantity: number;
    line_total: number;
    added_via_mode: string;
    selection_reason: string;
    tradeoffs: string;
    product: Product;
  } | null;
  replacements: Product[];
  alternatives: Record<
    string,
    {
      label: string;
      product: Product;
      price_diff: number;
      compat_status: string;
      tradeoff: string;
    }
  >;
}

export interface BuilderWorkspace {
  build: {
    uuid: string;
    name: string;
    mode: 'beginner' | 'expert';
    budget: number;
    primary_use: string;
    priority_preference: string;
    upgradeability_preference: string;
    preferred_brands: string[];
    include_monitor: boolean;
    include_peripherals: boolean;
    total_price: number;
    component_count: number;
    ai_summary: string;
    ai_source: string;
  };
  slots: BuilderSlot[];
  compatibility: CompatibilityReport;
  guidance: any;
  recommendation_notice?: string;
  source_label?: string;
}
