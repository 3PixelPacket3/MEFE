import React, { useState, useEffect } from 'react';
import {
  X,
  Search,
  ExternalLink,
  ShoppingBag,
  Sparkles,
  Info,
  RefreshCw,
} from 'lucide-react';
import { ClosetItem, Retailer, SimilarProductCard } from '../types';
import { storage } from '../services/storageService';
import { Language } from '../i18n/translations';
import { findSimilarProducts } from '../services/geminiService';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialQuery?: string;
  selectedItem?: ClosetItem | null;
  lang: Language;
}

export const ShopSimilarDrawer: React.FC<Props> = ({
  isOpen,
  onClose,
  initialQuery = '',
  selectedItem = null,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [refinedQuery, setRefinedQuery] = useState(initialQuery);
  const [products, setProducts] = useState<SimilarProductCard[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const retailers = storage.getRetailers().filter((r) => r.isActive);

  useEffect(() => {
    if (!isOpen) return;
    const baseQuery =
      initialQuery ||
      (selectedItem ? `${selectedItem.colors[0] || ''} ${selectedItem.name}`.trim() : 'terracotta linen oversized blazer');
    setQuery(baseQuery);
    runProductSearch(baseQuery, selectedItem);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialQuery, selectedItem?.itemId]);

  const runProductSearch = async (searchText: string, item?: ClosetItem | null) => {
    setIsLoading(true);
    try {
      const res = await findSimilarProducts({
        query: searchText,
        imageUrl: item?.imageUrl,
        category: item?.category,
        colors: item?.colors,
      });
      setRefinedQuery(res.refinedQuery || searchText);
      setProducts(res.products || []);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  const buildSearchUrl = (retailer: Retailer) => {
    const encoded = encodeURIComponent(refinedQuery.trim() || query.trim() || 'terracotta blazer');
    return retailer.searchUrlTemplate
      .replace('{query}', encoded)
      .replace('{affiliateId}', encodeURIComponent(retailer.affiliateId));
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs transition-opacity">
      <div className="w-full max-w-lg bg-[#FAF7F2] h-[100dvh] shadow-2xl flex flex-col border-l border-[#C5A059]/30 animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="p-5 safe-pt border-b border-[#E6DDD0] bg-[#3C2F2F] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#B84A34] text-white flex items-center justify-center shadow-sm">
              <ShoppingBag className="w-5 h-5 text-[#F3DFB0]" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg text-white leading-tight">
                Shop Similar Pieces
              </h2>
              <p className="text-[11px] text-[#E6DDD0]">
                Visual garment matching & curated partner stores
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/75 hover:bg-white/10 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* FTC Conspicuous Affiliate Disclosure Banner */}
        <div className="px-4 py-2.5 bg-[#C5A059]/15 border-b border-[#C5A059]/40 flex items-start gap-2 text-[11px] text-[#3C2F2F] shrink-0">
          <Info className="w-4 h-4 text-[#8E6B32] shrink-0 mt-0.5" />
          <p className="leading-snug">
            <strong>FTC Affiliate Disclosure:</strong> MEFE may earn a small commission if you purchase through partner links below at no extra cost to you.
          </p>
        </div>

        {/* Search Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runProductSearch(query, selectedItem);
          }}
          className="p-4 border-b border-[#E6DDD0] bg-white shrink-0"
        >
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8C7C7C] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g., terracotta linen oversized blazer..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#D9CFC4] bg-[#FAF7F2] text-[#3C2F2F] focus:outline-none focus:border-[#B84A34]"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="px-4 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold transition cursor-pointer min-h-[44px] flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Match</span>
            </button>
          </div>
          {refinedQuery && (
            <p className="text-[11px] text-[#6E5E5E] mt-2 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#C5A059]" />
              AI-refined query: <strong className="text-[#3C2F2F]">“{refinedQuery}”</strong>
            </p>
          )}
        </form>

        {/* Scrollable Results */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Specific Product Matches — Responsive 2-Column Grid */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <h3 className="font-bold uppercase tracking-wider text-[#3C2F2F]">
                Visual Product Matches
              </h3>
              <span className="text-[11px] text-[#7A6A6A]">24h cached search</span>
            </div>

            {isLoading ? (
              <div className="grid grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="rounded-2xl bg-white border border-[#E6DDD0] overflow-hidden animate-pulse"
                  >
                    <div className="aspect-[4/5] bg-[#E6DDD0]/60" />
                    <div className="p-3 space-y-2">
                      <div className="h-3 bg-[#E6DDD0] rounded w-3/4" />
                      <div className="h-3 bg-[#E6DDD0]/70 rounded w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {products.map((prod) => (
                  <a
                    key={prod.id}
                    href={prod.productUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group rounded-2xl bg-white border border-[#E6DDD0] hover:border-[#B84A34] hover:shadow-md overflow-hidden flex flex-col transition"
                  >
                    <div className="aspect-[4/5] bg-[#F3EDE3] relative overflow-hidden">
                      <img
                        src={prod.imageUrl}
                        alt={prod.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#3C2F2F]/85 text-[#F3DFB0] text-[10px] font-bold">
                        {prod.retailer}
                      </span>
                    </div>
                    <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-xs text-[#3C2F2F] line-clamp-2 group-hover:text-[#B84A34] transition">
                          {prod.title}
                        </h4>
                        {prod.matchReason && (
                          <p className="text-[10px] text-[#7A6A6A] mt-0.5 line-clamp-1">
                            {prod.matchReason}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-[#F3EDE3]">
                        <span className="text-xs font-extrabold text-[#3C2F2F]">{prod.price}</span>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#B84A34]">
                          Shop <ExternalLink className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Admin-Managed Partner Quick-Search Chips */}
          <div className="space-y-3 pt-3 border-t border-[#E6DDD0]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#3C2F2F]">
              Search “{refinedQuery || query}” on Partner Retailers ({retailers.length})
            </h3>
            <div className="flex flex-wrap gap-2">
              {retailers.map((ret) => (
                <a
                  key={ret.retailerId}
                  href={buildSearchUrl(ret)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-[#D9CFC4] hover:border-[#B84A34] hover:bg-[#FAF7F2] text-xs font-bold text-[#3C2F2F] transition shadow-2xs min-h-[40px]"
                >
                  <img
                    src={ret.logoUrl}
                    alt={ret.name}
                    className="w-5 h-5 rounded-full object-cover"
                  />
                  <span>{ret.name}</span>
                  <ExternalLink className="w-3 h-3 text-[#B84A34]" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
