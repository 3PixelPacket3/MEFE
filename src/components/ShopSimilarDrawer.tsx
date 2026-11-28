import React, { useState, useEffect, useMemo } from 'react';
import { X, Search, ExternalLink, ShoppingBag, Info, Tag } from 'lucide-react';
import { ClosetItem, Retailer, TaggedClosetSnapshot } from '../types';
import { storage } from '../services/storageService';
import { Language } from '../i18n/translations';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialQuery?: string;
  selectedItem?: ClosetItem | TaggedClosetSnapshot | null;
  lang: Language;
}

export const ShopSimilarDrawer: React.FC<Props> = ({
  isOpen,
  onClose,
  initialQuery = '',
  selectedItem = null,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const retailers = storage.getRetailers().filter((r) => r.isActive);

  // Build deterministic precision search query directly from real garment tags
  const computedTags = useMemo(() => {
    if (!selectedItem) return [];
    const list = [
      ...(selectedItem.colors || []).slice(0, 2),
      selectedItem.category,
      ...('useCases' in selectedItem && Array.isArray(selectedItem.useCases)
        ? selectedItem.useCases.slice(0, 2)
        : []),
    ].filter(Boolean);
    return Array.from(new Set(list));
  }, [selectedItem]);

  useEffect(() => {
    if (!isOpen) return;
    if (selectedItem) {
      const built = [selectedItem.colors?.[0], selectedItem.name].filter(Boolean).join(' ').trim();
      setQuery(built || initialQuery);
    } else {
      setQuery(initialQuery || 'tailored blazer');
    }
  }, [isOpen, initialQuery, selectedItem]);

  if (!isOpen) return null;

  const buildSearchUrl = (retailer: Retailer, searchStr: string) => {
    const encoded = encodeURIComponent(searchStr.trim() || 'tailored blazer');
    return retailer.searchUrlTemplate
      .replace('{query}', encoded)
      .replace('{affiliateId}', encodeURIComponent(retailer.affiliateId));
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-[#FAF7F2] h-[100dvh] shadow-2xl flex flex-col border-l border-[#EAE2D8]">
        {/* Header */}
        <div className="p-5 safe-pt border-b border-[#EAE2D8] bg-[#3C2F2F] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#B84A34] text-white flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg text-white leading-tight">
                Shop Similar Pieces
              </h2>
              <p className="text-xs text-[#E6DDD0]">
                Direct tag-based search across verified partner retailers
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/80 hover:bg-white/10 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* FTC Conspicuous Affiliate Disclosure Banner */}
        <div className="px-4 py-2.5 bg-[#F3EDE3] border-b border-[#EAE2D8] flex items-start gap-2 text-xs text-[#3C2F2F] shrink-0">
          <Info className="w-4 h-4 text-[#A67F38] shrink-0 mt-0.5" />
          <p className="leading-snug">
            <strong>FTC Affiliate Disclosure:</strong> MEFE may earn a small commission if you purchase through partner links below at no extra cost to you.
          </p>
        </div>

        {/* Search Input + Garment Tag Chips */}
        <div className="p-4 border-b border-[#EAE2D8] bg-white space-y-3 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-[#6B5E58] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Refine garment search terms..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-[#FDFBF8] text-[#3C2F2F]"
            />
          </div>

          {computedTags.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold text-[#6B5E58] flex items-center gap-1">
                <Tag className="w-3 h-3 text-[#B84A34]" /> Add tag:
              </span>
              {computedTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    if (!query.toLowerCase().includes(tag.toLowerCase())) {
                      setQuery((q) => `${q} ${tag}`.trim());
                    }
                  }}
                  className="px-2.5 py-1 rounded-full bg-[#FAF7F2] border border-[#D8CFC4] hover:border-[#3C2F2F] text-[11px] font-bold text-[#3C2F2F] capitalize cursor-pointer"
                >
                  + {tag}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Partner Retailer Cards */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-[#6B5E58]">
            Search “{query || 'tailored blazer'}” on Partner Stores ({retailers.length})
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {retailers.map((ret) => {
              const url = buildSearchUrl(ret, query);
              return (
                <a
                  key={ret.retailerId}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group p-4 rounded-2xl bg-white border border-[#EAE2D8] hover:border-[#B84A34] hover:shadow-md transition flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={ret.logoUrl}
                      alt={ret.name}
                      className="w-11 h-11 rounded-xl object-cover border border-[#EAE2D8] shrink-0"
                    />
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-[#3C2F2F] group-hover:text-[#B84A34] transition truncate">
                        {ret.name}
                      </h3>
                      <p className="text-[11px] text-[#6B5E58] truncate">
                        “{query || 'tailored blazer'}”
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#F3EDE3] text-xs font-bold text-[#B84A34]">
                    <span>Browse Matches</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
