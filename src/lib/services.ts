export type Service = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  image_url: string | null;
  price_cents: number;
  active: boolean;
  sort_order?: number;
  created_at?: string;
  updated_at?: string;
};
