import React, { useEffect, useState } from 'react';
import { Check, Minus, Plus, Scale, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CATEGORY_LABELS } from '../types/wildtrail';

export const ProductDetailModal: React.FC = () => {
  const { selectedProduct, setSelectedProduct, addToCart } = useStore();
  const [selectedVariant, setSelectedVariant] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    if (selectedProduct) {
      setSelectedVariant(selectedProduct.variants[0] || 'Standard');
      setQuantity(1);
      setImgError(false);
    }
  }, [selectedProduct]);

  if (!selectedProduct) return null;

  const isOutOfStock = selectedProduct.stock <= 0;

  const handleAdd = async () => {
    await addToCart(selectedProduct, selectedVariant, quantity);
    setSelectedProduct(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={() => setSelectedProduct(null)}
    >
      <div
        className="bg-white w-full sm:max-w-4xl rounded-t-2xl sm:rounded-xl border border-[#E4E2DC] overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E4E2DC]">
          <div className="flex items-center gap-2 text-xs text-[#575A56] font-mono">
            <span>{CATEGORY_LABELS[selectedProduct.category]}</span>
            <span aria-hidden="true">/</span>
            <span>{selectedProduct.sku}</span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedProduct(null)}
            aria-label="ปิดหน้าต่าง"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#575A56] hover:bg-[#F3F1EC] hover:text-[#141815]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto grid grid-cols-1 md:grid-cols-12">
          {/* Left: Product Image */}
          <div className="md:col-span-6 bg-[#F3F1EC] flex items-center justify-center p-4 sm:p-6">
            <div className="w-full aspect-[4/3] rounded-lg overflow-hidden bg-[#E9E6DE]">
              {!imgError ? (
                <img
                  src={selectedProduct.imageUrl}
                  alt={selectedProduct.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-[#575A56] p-6 text-center">
                  <ShoppingBag className="w-10 h-10 mb-2 opacity-50" />
                  <span className="text-sm font-medium">{selectedProduct.name}</span>
                </div>
              )}
            </div>
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="md:col-span-6 p-5 sm:p-7 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#575A56] mb-1.5">
                  <span>{CATEGORY_LABELS[selectedProduct.category]}</span>
                  {selectedProduct.weightGrams ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Scale className="w-3.5 h-3.5" />
                        {selectedProduct.weightGrams.toLocaleString()} g
                      </span>
                    </>
                  ) : null}
                  <span aria-hidden="true">·</span>
                  <span className={isOutOfStock ? 'text-[#C85A32] font-medium' : 'text-[#1B4332] font-medium'}>
                    {isOutOfStock ? 'สินค้าหมด' : `พร้อมส่ง ${selectedProduct.stock} ชิ้น`}
                  </span>
                </div>

                <h2 id="pdp-title" className="text-xl sm:text-2xl font-semibold text-[#141815] leading-snug">
                  {selectedProduct.name}
                </h2>
              </div>

              <div className="flex items-baseline gap-3">
                <span className="text-2xl font-bold font-mono tabular-nums text-[#141815]">
                  ฿{selectedProduct.price.toLocaleString()}
                </span>
                {selectedProduct.compareAtPrice &&
                  selectedProduct.compareAtPrice > selectedProduct.price && (
                    <span className="text-sm font-mono tabular-nums text-[#8A8D87] line-through">
                      ฿{selectedProduct.compareAtPrice.toLocaleString()}
                    </span>
                  )}
              </div>

              {selectedProduct.specs && (
                <p className="text-xs sm:text-sm text-[#1B4332] bg-[#F3F7F4] border border-[#DCE7DF] rounded-lg px-3.5 py-2.5 leading-relaxed">
                  {selectedProduct.specs}
                </p>
              )}

              <p className="text-sm text-[#575A56] leading-relaxed">
                {selectedProduct.description}
              </p>

              {/* Variants */}
              {selectedProduct.variants.length > 0 && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#141815]">
                    ตัวเลือกสินค้า
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {selectedProduct.variants.map((variant) => {
                      const active = selectedVariant === variant;
                      return (
                        <button
                          key={variant}
                          type="button"
                          onClick={() => setSelectedVariant(variant)}
                          className={`min-h-[40px] px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                            active
                              ? 'border-[#1B4332] bg-[#1B4332] text-white'
                              : 'border-[#E4E2DC] bg-white text-[#141815] hover:border-[#1B4332]'
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5" />}
                          <span>{variant}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Stepper + Buy CTA */}
            <div className="pt-4 border-t border-[#E4E2DC] flex items-center gap-3">
              <div className="flex items-center border border-[#E4E2DC] rounded-lg">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="ลดจำนวน"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#141815] hover:bg-[#F3F1EC]"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center text-sm font-mono tabular-nums font-medium">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(Math.max(1, selectedProduct.stock), q + 1))
                  }
                  aria-label="เพิ่มจำนวน"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#141815] hover:bg-[#F3F1EC]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleAdd}
                className="flex-1 min-h-[44px] px-5 py-2.5 bg-[#C85A32] hover:bg-[#B24D28] disabled:bg-[#D1CFC7] text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>
                  {isOutOfStock
                    ? 'สินค้าหมดชั่วคราว'
                    : `เพิ่มลงตะกร้า · ฿${(selectedProduct.price * quantity).toLocaleString()}`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
