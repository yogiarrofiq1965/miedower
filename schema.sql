-- ============================================================================
-- MIE DOWER - Full-Stack QR Table Self-Ordering System
-- Supabase PostgreSQL Schema, RLS Policies, Realtime & Seed Data
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. TABLES DEFINITION
-- ============================================================================

-- 1.1 Outlets
CREATE TABLE IF NOT EXISTS public.outlets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.2 Tables (Meja per Outlet)
CREATE TABLE IF NOT EXISTS public.tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL REFERENCES public.outlets(id) ON DELETE CASCADE,
  table_number INTEGER NOT NULL CHECK (table_number > 0),
  qr_token TEXT NOT NULL UNIQUE DEFAULT gen_random_uuid()::TEXT,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'occupied')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (outlet_id, table_number)
);

-- 1.3 Categories
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.4 Menu Items
CREATE TABLE IF NOT EXISTS public.menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL CHECK (price >= 0),
  image_url TEXT NOT NULL DEFAULT '',
  is_available BOOLEAN NOT NULL DEFAULT true,
  has_spice_level BOOLEAN NOT NULL DEFAULT false,
  is_popular BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.5 Menu Add-ons
CREATE TABLE IF NOT EXISTS public.menu_addons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_item_id UUID NOT NULL REFERENCES public.menu_items(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  additional_price INTEGER NOT NULL DEFAULT 0 CHECK (additional_price >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.6 Orders
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code TEXT NOT NULL UNIQUE,
  outlet_id UUID NOT NULL REFERENCES public.outlets(id) ON DELETE RESTRICT,
  table_number INTEGER NOT NULL CHECK (table_number > 0),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  order_mode TEXT NOT NULL DEFAULT 'dinein' CHECK (order_mode IN ('dinein', 'takeaway')),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('qris_online', 'cashier')),
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'paid', 'expired')),
  order_status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (
    order_status IN (
      'pending_payment',
      'waiting_cashier',
      'confirmed',
      'cooking',
      'ready',
      'completed',
      'cancelled'
    )
  ),
  subtotal INTEGER NOT NULL CHECK (subtotal >= 0),
  tax INTEGER NOT NULL CHECK (tax >= 0),
  total_amount INTEGER NOT NULL CHECK (total_amount >= 0),
  xendit_external_id TEXT,
  xendit_qr_id TEXT,
  xendit_qr_string TEXT,
  payment_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.7 Order Items
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  menu_item_id UUID REFERENCES public.menu_items(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
  selected_addons JSONB NOT NULL DEFAULT '[]'::JSONB,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. INDEXES & TRIGGERS
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_tables_outlet_token ON public.tables (outlet_id, table_number, qr_token);
CREATE INDEX IF NOT EXISTS idx_menu_items_category ON public.menu_items (category_id);
CREATE INDEX IF NOT EXISTS idx_menu_addons_item ON public.menu_addons (menu_item_id);
CREATE INDEX IF NOT EXISTS idx_orders_code ON public.orders (order_code);
CREATE INDEX IF NOT EXISTS idx_orders_outlet_created ON public.orders (outlet_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders (order_status, payment_status);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items (order_id);

-- Auto-update updated_at on orders
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 3. ROW LEVEL SECURITY (RLS)
-- ============================================================================

ALTER TABLE public.outlets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Outlets: Public reads active outlets; Authenticated Admin full CRUD
DROP POLICY IF EXISTS "Public read active outlets" ON public.outlets;
CREATE POLICY "Public read active outlets"
  ON public.outlets FOR SELECT
  USING (is_active = true OR auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Admin manage outlets" ON public.outlets;
CREATE POLICY "Admin manage outlets"
  ON public.outlets FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Tables: Authenticated Admin full CRUD
-- Note: Public table QR validation uses server-side Service Role API (/api/validate-table)
-- so anonymous users cannot enumerate all qr_tokens directly via anon key.
DROP POLICY IF EXISTS "Admin manage tables" ON public.tables;
CREATE POLICY "Admin manage tables"
  ON public.tables FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Categories: Public read; Authenticated Admin full CRUD
DROP POLICY IF EXISTS "Public read categories" ON public.categories;
CREATE POLICY "Public read categories"
  ON public.categories FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admin manage categories" ON public.categories;
CREATE POLICY "Admin manage categories"
  ON public.categories FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Menu Items: Public read; Authenticated Admin full CRUD
DROP POLICY IF EXISTS "Public read menu_items" ON public.menu_items;
CREATE POLICY "Public read menu_items"
  ON public.menu_items FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admin manage menu_items" ON public.menu_items;
CREATE POLICY "Admin manage menu_items"
  ON public.menu_items FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Menu Add-ons: Public read; Authenticated Admin full CRUD
DROP POLICY IF EXISTS "Public read menu_addons" ON public.menu_addons;
CREATE POLICY "Public read menu_addons"
  ON public.menu_addons FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admin manage menu_addons" ON public.menu_addons;
CREATE POLICY "Admin manage menu_addons"
  ON public.menu_addons FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Orders:
-- Public SELECT is allowed so Customer Order Status page can receive Supabase Realtime updates.
-- Order creation & payment mutations happen via Next.js Server API (Service Role).
DROP POLICY IF EXISTS "Public read orders for tracking" ON public.orders;
CREATE POLICY "Public read orders for tracking"
  ON public.orders FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admin manage orders" ON public.orders;
CREATE POLICY "Admin manage orders"
  ON public.orders FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Order Items: Public read for order summary; Admin full CRUD
DROP POLICY IF EXISTS "Public read order_items" ON public.order_items;
CREATE POLICY "Public read order_items"
  ON public.order_items FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admin manage order_items" ON public.order_items;
CREATE POLICY "Admin manage order_items"
  ON public.order_items FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- ============================================================================
-- 4. SUPABASE REALTIME PUBLICATION
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'tables'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.tables;
  END IF;
END $$;

-- ============================================================================
-- 5. SUPABASE STORAGE BUCKET (menu-images)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('menu-images', 'menu-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read menu images" ON storage.objects;
CREATE POLICY "Public read menu images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'menu-images');

DROP POLICY IF EXISTS "Admin upload menu images" ON storage.objects;
CREATE POLICY "Admin upload menu images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'menu-images' AND auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Admin update menu images" ON storage.objects;
CREATE POLICY "Admin update menu images"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'menu-images' AND auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Admin delete menu images" ON storage.objects;
CREATE POLICY "Admin delete menu images"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'menu-images' AND auth.role() = 'authenticated');

-- ============================================================================
-- 6. SEED DATA (DUMMY MIE DOWER - JANTI, MEJA 1-10, KATEGORI, MENU & ADD-ONS)
-- ============================================================================

-- 6.1 Outlet: Mie Dower - Janti
INSERT INTO public.outlets (id, slug, name, address, is_active)
VALUES (
  '11111111-1111-4111-8111-111111111101',
  'janti',
  'Mie Dower - Janti',
  'Jl. Laksda Adisucipto No. 88, Janti, Depok, Sleman, Yogyakarta',
  true
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  address = EXCLUDED.address,
  is_active = EXCLUDED.is_active;

-- 6.2 Meja 1 - 10 untuk Mie Dower - Janti
INSERT INTO public.tables (outlet_id, table_number, qr_token, status)
VALUES
  ('11111111-1111-4111-8111-111111111101', 1,  'md-janti-t01-8f3a9c21', 'available'),
  ('11111111-1111-4111-8111-111111111101', 2,  'md-janti-t02-7b2e4d10', 'available'),
  ('11111111-1111-4111-8111-111111111101', 3,  'md-janti-t03-5c9a1e44', 'available'),
  ('11111111-1111-4111-8111-111111111101', 4,  'md-janti-t04-3d8f6b72', 'available'),
  ('11111111-1111-4111-8111-111111111101', 5,  'md-janti-t05-9a4c2e19', 'available'),
  ('11111111-1111-4111-8111-111111111101', 6,  'md-janti-t06-1e7b8d33', 'available'),
  ('11111111-1111-4111-8111-111111111101', 7,  'md-janti-t07-6f2d4a58', 'available'),
  ('11111111-1111-4111-8111-111111111101', 8,  'md-janti-t08-4b5e9c61', 'available'),
  ('11111111-1111-4111-8111-111111111101', 9,  'md-janti-t09-2c6f1d85', 'available'),
  ('11111111-1111-4111-8111-111111111101', 10, 'md-janti-t10-0a3e7b94', 'available')
ON CONFLICT (outlet_id, table_number) DO NOTHING;

-- 6.3 Categories
INSERT INTO public.categories (id, name, sort_order)
VALUES
  ('22222222-2222-4222-8222-222222222201', 'Mie Pedas', 1),
  ('22222222-2222-4222-8222-222222222202', 'Dimsum', 2),
  ('22222222-2222-4222-8222-222222222203', 'Minuman', 3),
  ('22222222-2222-4222-8222-222222222204', 'Es', 4)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  sort_order = EXCLUDED.sort_order;

-- 6.4 Menu Items
INSERT INTO public.menu_items (id, category_id, name, description, price, image_url, is_available, has_spice_level, is_popular)
VALUES
  -- Mie Pedas
  (
    '33333333-3333-4333-8333-333333333301',
    '22222222-2222-4222-8222-222222222201',
    'Mie Dower Ori',
    'Mie kenyal racikan bawang gurih dengan taburan ayam cincang, pangsit goreng renyah, dan daun bawang.',
    13000,
    'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=600&q=80',
    true, true, true
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    '22222222-2222-4222-8222-222222222201',
    'Mie Dower Iblis',
    'Mie pedas manis legit khas Mie Dower dengan kecap spesial, cabai rawit ulek, dan topping ayam melimpah.',
    14500,
    'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=600&q=80',
    true, true, true
  ),
  (
    '33333333-3333-4333-8333-333333333303',
    '22222222-2222-4222-8222-222222222201',
    'Mie Dower Kuah Seblak',
    'Mie pedas kuah kencur gurih hangat lengkap dengan kerupuk, sosis, dan bakso.',
    16000,
    'https://images.unsplash.com/photo-1617093727343-374698b1b08d?auto=format&fit=crop&w=600&q=80',
    true, true, false
  ),
  (
    '33333333-3333-4333-8333-333333333304',
    '22222222-2222-4222-8222-222222222201',
    'Mie Dower Keju Lumer',
    'Kombinasi mie pedas gurih dengan saus keju cheddar lumer yang creamy dan pangsit kriuk.',
    17500,
    'https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?auto=format&fit=crop&w=600&q=80',
    true, true, true
  ),

  -- Dimsum
  (
    '33333333-3333-4333-8333-333333333305',
    '22222222-2222-4222-8222-222222222202',
    'Siomay Ayam Udang (4 pcs)',
    'Dimsum kukus lembut isi daging ayam paha dan udang segar dengan saus chili oil.',
    12000,
    'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=600&q=80',
    true, false, true
  ),
  (
    '33333333-3333-4333-8333-333333333306',
    '22222222-2222-4222-8222-222222222202',
    'Udang Keju Lumer (3 pcs)',
    'Bola udang goreng renyah di luar dengan isian keju mozzarella lumer di dalam.',
    13500,
    'https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?auto=format&fit=crop&w=600&q=80',
    true, false, true
  ),
  (
    '33333333-3333-4333-8333-333333333307',
    '22222222-2222-4222-8222-222222222202',
    'Udang Rambutan (3 pcs)',
    'Adonan ayam udang berbalut kulit pangsit serut super krispi dengan cocolan mayo pedas.',
    13000,
    'https://images.unsplash.com/photo-1625220194771-7ebdea0b70b9?auto=format&fit=crop&w=600&q=80',
    true, false, false
  ),
  (
    '33333333-3333-4333-8333-333333333308',
    '22222222-2222-4222-8222-222222222202',
    'Pangsit Goreng Dower (5 pcs)',
    'Pangsit goreng isi ayam cincang berbumbu, renyah maksimal untuk teman makan mie.',
    11000,
    'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=600&q=80',
    true, false, false
  ),

  -- Minuman
  (
    '33333333-3333-4333-8333-333333333309',
    '22222222-2222-4222-8222-222222222203',
    'Teh Tarik Dower',
    'Teh susu creamy racikan klasik penawar pedas terbaik (tersedia hangat/dingin).',
    9000,
    'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=600&q=80',
    true, false, false
  ),
  (
    '33333333-3333-4333-8333-333333333310',
    '22222222-2222-4222-8222-222222222203',
    'Air Mineral 600ml',
    'Air mineral dingin kemasan botol 600ml.',
    5000,
    'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=600&q=80',
    true, false, false
  ),

  -- Es
  (
    '33333333-3333-4333-8333-333333333311',
    '22222222-2222-4222-8222-222222222204',
    'Es Genderuwo',
    'Es buah segar campur susu kental manis, sirup cocopandan, cincau hitam, dan nata de coco.',
    12500,
    'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=600&q=80',
    true, false, true
  ),
  (
    '33333333-3333-4333-8333-333333333312',
    '22222222-2222-4222-8222-222222222204',
    'Es Lemon Tea Jumbo',
    'Es teh melati segar dengan perasan lemon asli ukuran jumbo.',
    8500,
    'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=600&q=80',
    true, false, false
  )
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  image_url = EXCLUDED.image_url,
  is_available = EXCLUDED.is_available,
  has_spice_level = EXCLUDED.has_spice_level,
  is_popular = EXCLUDED.is_popular;

-- 6.5 Menu Add-ons (Toppings & Extra)
INSERT INTO public.menu_addons (id, menu_item_id, name, additional_price)
VALUES
  ('44444444-4444-4444-8444-444444444401', '33333333-3333-4333-8333-333333333301', 'Pangsit Goreng Ekstra (2 pcs)', 3000),
  ('44444444-4444-4444-8444-444444444402', '33333333-3333-4333-8333-333333333301', 'Bakso Sapi (2 pcs)', 4000),
  ('44444444-4444-4444-8444-444444444403', '33333333-3333-4333-8333-333333333301', 'Telur Mata Sapi', 4000),
  ('44444444-4444-4444-8444-444444444404', '33333333-3333-4333-8333-333333333301', 'Keju Parut', 3500),

  ('44444444-4444-4444-8444-444444444405', '33333333-3333-4333-8333-333333333302', 'Pangsit Goreng Ekstra (2 pcs)', 3000),
  ('44444444-4444-4444-8444-444444444406', '33333333-3333-4333-8333-333333333302', 'Ceker Lunak Pedas (2 pcs)', 5000),
  ('44444444-4444-4444-8444-444444444407', '33333333-3333-4333-8333-333333333302', 'Bakso Sapi (2 pcs)', 4000),

  ('44444444-4444-4444-8444-444444444408', '33333333-3333-4333-8333-333333333303', 'Kerupuk Seblak Ekstra', 2500),
  ('44444444-4444-4444-8444-444444444409', '33333333-3333-4333-8333-333333333303', 'Ceker Lunak Pedas (2 pcs)', 5000),

  ('44444444-4444-4444-8444-444444444410', '33333333-3333-4333-8333-333333333304', 'Saus Keju Ekstra', 4500),
  ('44444444-4444-4444-8444-444444444411', '33333333-3333-4333-8333-333333333304', 'Pangsit Goreng Ekstra (2 pcs)', 3000),

  ('44444444-4444-4444-8444-444444444412', '33333333-3333-4333-8333-333333333305', 'Ekstra Chili Oil', 2000),
  ('44444444-4444-4444-8444-444444444413', '33333333-3333-4333-8333-333333333306', 'Saus Mentai', 3500)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  additional_price = EXCLUDED.additional_price;
