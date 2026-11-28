export interface HomepageBanner {
  id: string;
  section_id: string;
  title: string;
  subtitle?: string;
  highlight_text?: string;
  description?: string;
  cta_text?: string;
  cta_url?: string;
  desktop_image_url: string;
  mobile_image_url?: string;
  bg_gradient?: string;
  product_id?: string;
  sort_order: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface HomepageSection {
  id: string;
  section_key: string;
  title: string;
  subtitle?: string;
  section_type: string;
  sort_order: number;
  is_active: boolean;
  starts_at?: string | null;
  ends_at?: string | null;
  display_config?: Record<string, any>;
  banners?: HomepageBanner[];
  products?: any[];
  created_at?: string;
  updated_at?: string;
}

export interface HomepagePayload {
  sections: HomepageSection[];
  cached_at: string;
}
