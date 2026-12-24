-- ============================================================================
-- MIGRATION: App Download Settings & App-Exclusive Promos (Mie Dower)
-- Jalankan file ini di Supabase SQL Editor untuk mengaktifkan fitur:
-- 1. Pengaturan Banner Download APK di Admin Panel
-- 2. Promo Khusus Pengguna Aplikasi (bisa diatur per outlet / semua outlet)
-- 3. Kolom promo_code & discount_amount pada tabel orders
-- ============================================================================

-- 1. Extend orders table safely
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS promo_code TEXT,
  ADD COLUMN IF NOT EXISTS discount_amount INTEGER NOT NULL DEFAULT 0 CHECK (discount_amount >= 0);

-- 2. App Settings (single row config managed in Admin Panel)
CREATE TABLE IF NOT EXISTS public.app_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  apk_download_url TEXT NOT NULL DEFAULT '/downloads/miedower.apk',
  app_banner_enabled BOOLEAN NOT NULL DEFAULT true,
  app_banner_title TEXT NOT NULL DEFAULT 'Pasang Aplikasi Mie Dower',
  app_banner_subtitle TEXT NOT NULL DEFAULT 'Akses lebih cepat & nikmati promo khusus pengguna aplikasi Android.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. App Promos (can be scoped to specific outlet or all outlets)
CREATE TABLE IF NOT EXISTS public.app_promos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID REFERENCES public.outlets(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value INTEGER NOT NULL CHECK (discount_value > 0),
  min_subtotal INTEGER NOT NULL DEFAULT 0 CHECK (min_subtotal >= 0),
  max_discount INTEGER CHECK (max_discount IS NULL OR max_discount > 0),
  app_only BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  start_date TIMESTAMPTZ,
  end_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_promos_active ON public.app_promos (is_active, app_only);
CREATE INDEX IF NOT EXISTS idx_app_promos_code ON public.app_promos (UPPER(code));

-- Auto-update updated_at triggers
DROP TRIGGER IF EXISTS trg_app_settings_updated_at ON public.app_settings;
CREATE TRIGGER trg_app_settings_updated_at
  BEFORE UPDATE ON public.app_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_app_promos_updated_at ON public.app_promos;
CREATE TRIGGER trg_app_promos_updated_at
  BEFORE UPDATE ON public.app_promos
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. Row Level Security (RLS)
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_promos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read app_settings" ON public.app_settings;
CREATE POLICY "Public read app_settings"
  ON public.app_settings FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admin manage app_settings" ON public.app_settings;
CREATE POLICY "Admin manage app_settings"
  ON public.app_settings FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Public read active app_promos" ON public.app_promos;
CREATE POLICY "Public read active app_promos"
  ON public.app_promos FOR SELECT
  USING (is_active = true OR auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Admin manage app_promos" ON public.app_promos;
CREATE POLICY "Admin manage app_promos"
  ON public.app_promos FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- 5. Seed default settings & example app promo
INSERT INTO public.app_settings (
  id,
  apk_download_url,
  app_banner_enabled,
  app_banner_title,
  app_banner_subtitle
)
VALUES (
  1,
  '/downloads/miedower.apk',
  true,
  'Pasang Aplikasi Mie Dower',
  'Akses lebih cepat & nikmati promo khusus pengguna aplikasi Android.'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.app_promos (
  outlet_id,
  code,
  title,
  description,
  discount_type,
  discount_value,
  min_subtotal,
  max_discount,
  app_only,
  is_active
)
SELECT
  NULL,
  'APP10',
  'Diskon 10% Khusus Aplikasi!',
  'Pesan melalui Aplikasi Android Mie Dower dan dapatkan potongan 10% (min. Rp25.000, maks. Rp10.000).',
  'percentage',
  10,
  25000,
  10000,
  true,
  true
WHERE NOT EXISTS (
  SELECT 1 FROM public.app_promos WHERE UPPER(code) = 'APP10'
);
