import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Mountain,
  Search,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { HERO_BANNER_IMAGE } from '../data/seedCatalog';
import { CATEGORY_LABELS, Product, ProductCategory } from '../types/wildtrail';

const CATEGORIES: { id: 'all' | ProductCategory; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'tents', label: CATEGORY_LABELS.tents },
  { id: 'backpacks', label: CATEGORY_LABELS.backpacks },
  { id: 'climbing', label: CATEGORY_LABELS.climbing },
  { id: 'footwear', label: CATEGORY_LABELS.footwear },
  { id: 'cookware', label: CATEGORY_LABELS.cookware },
  { id: 'lighting', label: CATEGORY_LABELS.lighting },
];

const ProductCard: React.FC<{
  product: Product;
  onSelect: (p: Product) => void;
  onQuickAdd: (p: Product) => void;
}> = ({ product, onSelect, onQuickAdd }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const outOfStock = product.stock <= 0;

  return (
    <article className="group bg-white border border-[#E4E2DC] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="w-full aspect-[4/3] bg-[#F3F1EC] overflow-hidden relative text-left focus-visible:outline-2 focus-visible:outline-[#1B4332]"
      >
        {!imgFailed ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-[#575A56] p-4">
            <Mountain className="w-8 h-8 mb-2 opacity-50" />
            <span className="text-xs font-medium text-center">{product.name}</span>
          </div>
        )}
      </button>

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          {/* Unboxed Clean Metadata */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#575A56]">
            <span>{CATEGORY_LABELS[product.category]}</span>
            {product.weightGrams ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{product.weightGrams.toLocaleString()} g</span>
              </>
            ) : null}
            {product.variants.length > 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{product.variants.length} ตัวเลือก</span>
              </>
            )}
            {product.stock > 0 && product.stock <= 5 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#C85A32] font-medium">เหลือ {product.stock} ชิ้น</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelect(product)}
            className="text-left block w-full"
          >
            <h3 className="text-base font-semibold text-[#141815] leading-snug line-clamp-2 group-hover:text-[#1B4332] transition-colors">
              {product.name}
            </h3>
          </button>

          {product.specs && (
            <p className="text-xs text-[#575A56] leading-relaxed line-clamp-2">
              {product.specs}
            </p>
          )}
        </div>

        <div className="pt-3 border-t border-[#E4E2DC]/70 flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2">
            <span className="text-base font-bold font-mono tabular-nums text-[#141815]">
              ฿{product.price.toLocaleString()}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="text-xs font-mono tabular-nums text-[#8A8D87] line-through">
                ฿{product.compareAtPrice.toLocaleString()}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onQuickAdd(product)}
            className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium bg-[#1B4332] text-white hover:bg-[#143326] disabled:bg-[#D1CFC7] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{outOfStock ? 'สินค้าหมด' : 'ใส่ตะกร้า'}</span>
          </button>
        </div>
      </div>
    </article>
  );
};

export const StorefrontHome: React.FC<{ catalogOnly?: boolean }> = ({
  catalogOnly = false,
}) => {
  const {
    products,
    productsLoading,
    usingFallbackCatalog,
    isAdmin,
    setSelectedProduct,
    addToCart,
    setActiveView,
    runSeedCatalog,
  } = useStore();

  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [visibleLimit, setVisibleLimit] = useState(12);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: products.length };
    products.forEach((p) => {
      counts[p.category] = (counts[p.category] || 0) + 1;
    });
    return counts;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      const matchCat = categoryFilter === 'all' || p.category === categoryFilter;
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.specs && p.specs.toLowerCase().includes(q));
      return matchCat && matchQuery;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [products, categoryFilter, searchQuery, sortBy]);

  const displayedProducts =
    categoryFilter === 'all' && !searchQuery.trim()
      ? filteredProducts.slice(0, visibleLimit)
      : filteredProducts;

  return (
    <div className="pb-20 md:pb-12">
      {/* Section 1: Storefront Hero (Only on Home view) */}
      {!catalogOnly && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
          <div className="relative rounded-2xl overflow-hidden bg-[#141815] border border-[#242925] min-h-[380px] sm:min-h-[460px] lg:min-h-[520px] flex items-end">
            {!heroImgFailed && (
              <img
                src={HERO_BANNER_IMAGE}
                alt="WildTrail Outdoor Alpine Expedition Ridge"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/15" />

            <div className="relative z-10 w-full p-6 sm:p-10 lg:p-14 max-w-3xl space-y-4">
              <p className="text-xs sm:text-sm font-medium text-[#E4E2DC] tracking-wide">
                WildTrail Outdoor · อุปกรณ์เดินป่าและปีนเขาเกรดมืออาชีพ
              </p>
              <h1
                className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                พร้อมทุกเส้นทางสันเขา ด้วยอุปกรณ์ที่ผ่านการทดสอบจริง
              </h1>
              <p className="text-sm sm:text-base text-[#E4E2DC]/90 max-w-xl leading-relaxed">
                คัดสรรเต็นท์ 4 ฤดู เป้แบ็คแพ็ค Cordura รองเท้าพื้น Vibram และอุปกรณ์ปีนผามาตรฐาน UIAA ส่งตรงถึงมือคุณพร้อมติดตามสถานะเรียลไทม์
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <a
                  href="#gear-catalog"
                  className="min-h-[44px] px-6 py-3 bg-[#C85A32] hover:bg-[#B24D28] text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <span>เลือกชมอุปกรณ์</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => setActiveView('catalog')}
                  className="min-h-[44px] px-5 py-3 bg-white/12 hover:bg-white/20 text-white text-sm font-medium rounded-lg backdrop-blur-xs transition-colors whitespace-nowrap"
                >
                  ดูแคตตาล็อกทั้งหมด
                </button>
              </div>
            </div>
          </div>

          {/* 4-Column Store Assurance Strip (Below Hero) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
            <div className="bg-white border border-[#E4E2DC] rounded-xl p-4 space-y-1">
              <p className="text-xs text-[#575A56]">มาตรฐานความปลอดภัย</p>
              <p className="text-sm font-semibold text-[#141815]">CE / UIAA Certified</p>
            </div>
            <div className="bg-white border border-[#E4E2DC] rounded-xl p-4 space-y-1">
              <p className="text-xs text-[#575A56]">การจัดส่งทั่วประเทศ</p>
              <p className="text-sm font-semibold text-[#141815] tabular-nums">ส่งฟรีเมื่อครบ ฿2,500</p>
            </div>
            <div className="bg-white border border-[#E4E2DC] rounded-xl p-4 space-y-1">
              <p className="text-xs text-[#575A56]">การรับประกันตะเข็บ</p>
              <p className="text-sm font-semibold text-[#141815]">รับประกันโครงสร้าง 2 ปี</p>
            </div>
            <div className="bg-white border border-[#E4E2DC] rounded-xl p-4 space-y-1">
              <p className="text-xs text-[#575A56]">อัปเดตสถานะจัดส่ง</p>
              <p className="text-sm font-semibold text-[#141815]">ติดตามเรียลไทม์ 24 ชม.</p>
            </div>
          </div>
        </section>
      )}

      {/* Section 2: Catalog & Interactive Filter */}
      <section id="gear-catalog" className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#141815] tracking-tight">
              {catalogOnly ? 'อุปกรณ์เดินป่าและปีนเขาทั้งหมด' : 'อุปกรณ์แนะนำประจำฤดูกาล'}
            </h2>
            <p className="text-sm text-[#575A56]">
              เลือกหมวดหมู่ที่ต้องการ หรือคลิกที่สินค้าเพื่อดูสเปกและตัวเลือกขนาด
            </p>
          </div>

          {/* Search & Sort */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#8A8D87] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อสินค้า หรือ SKU..."
                className="w-full sm:w-64 min-h-[44px] pl-10 pr-3.5 py-2 bg-white border border-[#E4E2DC] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="เรียงลำดับสินค้า"
              className="min-h-[44px] px-3.5 py-2 bg-white border border-[#E4E2DC] rounded-lg text-sm text-[#141815] focus:outline-none focus:border-[#1B4332]"
            >
              <option value="featured">เรียงตามสินค้าแนะนำ</option>
              <option value="price-asc">ราคา: ต่ำไปสูง</option>
              <option value="price-desc">ราคา: สูงไปต่ำ</option>
            </select>
          </div>
        </div>

        {/* Interactive Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => {
            const active = categoryFilter === cat.id;
            const count = categoryCounts[cat.id] || 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat.id);
                  setVisibleLimit(12);
                }}
                className={`min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-[#1B4332] text-white'
                    : 'bg-white border border-[#E4E2DC] text-[#575A56] hover:text-[#141815] hover:border-[#1B4332]'
                }`}
              >
                {cat.label} ({count})
              </button>
            );
          })}
        </div>

        {usingFallbackCatalog && isAdmin && (
          <div className="p-4 rounded-xl bg-[#F3F7F4] border border-[#DCE7DF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-[#1B4332]">
              ฐานข้อมูลสินค้า Firestore ยังว่างอยู่ ระบบกำลังแสดงสินค้าตัวอย่างชั่วคราว
            </p>
            <button
              type="button"
              onClick={() => void runSeedCatalog()}
              className="min-h-[40px] px-4 py-2 bg-[#1B4332] text-white text-xs font-medium rounded-lg whitespace-nowrap shrink-0"
            >
              นำเข้าสินค้าเริ่มต้นสู่ Firestore
            </button>
          </div>
        )}

        {/* Product Grid */}
        {productsLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="bg-white border border-[#E4E2DC] rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-[#EAE7DF]" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-24 bg-[#EAE7DF] rounded" />
                  <div className="h-5 w-3/4 bg-[#EAE7DF] rounded" />
                  <div className="h-8 w-full bg-[#EAE7DF] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-[#E4E2DC] rounded-xl p-12 text-center space-y-3">
            <p className="text-base font-medium text-[#141815]">
              ไม่พบสินค้าที่ตรงกับเงื่อนไขการค้นหา
            </p>
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('all');
                setSearchQuery('');
              }}
              className="min-h-[40px] px-4 py-2 border border-[#E4E2DC] rounded-lg text-sm font-medium text-[#141815] hover:bg-[#F3F1EC]"
            >
              ล้างตัวกรองทั้งหมด
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayedProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onSelect={setSelectedProduct}
                  onQuickAdd={(p) => void addToCart(p, p.variants[0] || 'Standard', 1)}
                />
              ))}
            </div>

            {displayedProducts.length < filteredProducts.length && (
              <div className="pt-4 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + 12)}
                  className="min-h-[44px] px-6 py-2.5 bg-white border border-[#E4E2DC] hover:border-[#1B4332] text-sm font-medium text-[#141815] rounded-lg transition-colors tabular-nums"
                >
                  โหลดสินค้าเพิ่มเติม (เหลืออีก {filteredProducts.length - displayedProducts.length} รายการ)
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Section 3: Craftsmanship & Expedition Assurance */}
      {!catalogOnly && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14">
          <div className="bg-[#141815] text-white rounded-2xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="space-y-2.5">
              <ShieldCheck className="w-6 h-6 text-[#C85A32]" />
              <h3 className="text-lg font-semibold">ตรวจสอบอุปกรณ์ปีนเขาทุกชิ้น</h3>
              <p className="text-sm text-[#D1CFC7] leading-relaxed">
                คาราบิเนอร์ ฮาร์เนส และเชือก Dynamic ทุกเส้นจัดเก็บในห้องควบคุมความชื้นและผ่านการรับรองมาตรฐาน UIAA / CE
              </p>
            </div>
            <div className="space-y-2.5">
              <Truck className="w-6 h-6 text-[#C85A32]" />
              <h3 className="text-lg font-semibold">จัดส่งด่วนและติดตามสถานะสด</h3>
              <p className="text-sm text-[#D1CFC7] leading-relaxed">
                อัปเดตสถานะตั้งแต่ตรวจยอด แพ็กสินค้า จนถึงเลขพัสดุจัดส่ง พร้อมแจ้งเตือนผ่านบัญชีของคุณแบบเรียลไทม์
              </p>
            </div>
            <div className="space-y-2.5">
              <Compass className="w-6 h-6 text-[#C85A32]" />
              <h3 className="text-lg font-semibold">บริการให้คำปรึกษาจัดชุดเดินป่า</h3>
              <p className="text-sm text-[#D1CFC7] leading-relaxed">
                ออกแบบรายการอุปกรณ์ตามสภาพอากาศและระยะเวลาเดินป่า ทั้งดอยสูงภาคเหนือและเส้นทางป่าฝนเขตร้อน
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Clean Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-6 mt-12 border-t border-[#E4E2DC] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#575A56]">
        <span>© {new Date().getFullYear()} WildTrail Outdoor · อุปกรณ์เดินป่าและปีนเขา</span>
        <div className="flex items-center gap-6">
          <button type="button" onClick={() => setActiveView('catalog')} className="hover:text-[#141815]">
            แคตตาล็อกสินค้า
          </button>
          <button type="button" onClick={() => setActiveView('orders')} className="hover:text-[#141815]">
            ติดตามคำสั่งซื้อ
          </button>
          <button type="button" onClick={() => setActiveView('account')} className="hover:text-[#141815]">
            บัญชีสมาชิก
          </button>
        </div>
      </footer>
    </div>
  );
};
