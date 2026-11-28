import React, { useState } from 'react';
import {
  Plus,
  ShoppingBag,
  Trash2,
  X,
  Calendar,
  Tag,
  Heart,
  Pencil,
  Scissors,
  Images,
} from 'lucide-react';
import { ClosetItem, CurrencyCode } from '../../types';
import { translations, Language } from '../../i18n/translations';
import { ClosetItemModal } from './ClosetItemModal';
import { BatchImportModal } from './BatchImportModal';
import { ClosetDoorsIntro } from './ClosetDoorsIntro';
import { PullToRefresh } from '../common/PullToRefresh';

interface Props {
  items: ClosetItem[];
  searchQuery: string;
  onAddItem: (item: ClosetItem) => void;
  onAddItemsBatch: (items: ClosetItem[]) => Promise<void>;
  onUpdateItem: (item: ClosetItem) => void;
  onDeleteItem: (itemId: string) => void;
  onShopSimilar: (query: string, item?: ClosetItem) => void;
  onRefresh?: () => Promise<void> | void;
  userId: string;
  currency: CurrencyCode;
  reducedMotion?: boolean;
  lang: Language;
}

export const ClosetScreen: React.FC<Props> = ({
  items,
  searchQuery,
  onAddItem,
  onAddItemsBatch,
  onUpdateItem,
  onDeleteItem,
  onShopSimilar,
  onRefresh,
  userId,
  currency,
  reducedMotion = false,
  lang,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeItem, setActiveItem] = useState<ClosetItem | null>(null);
  const [editingItem, setEditingItem] = useState<ClosetItem | null>(null);
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);

  const t = translations[lang] || translations.en;

  const categories = [
    { id: 'all', label: t.filterAll },
    { id: 'tops', label: t.categoryTops },
    { id: 'bottoms', label: t.categoryBottoms },
    { id: 'dresses', label: t.categoryDresses },
    { id: 'outerwear', label: t.categoryOuterwear },
    { id: 'shoes', label: t.categoryShoes },
    { id: 'accessories', label: t.categoryAccessories },
  ];

  const filteredItems = items.filter((item) => {
    const matchesCat = selectedCategory === 'all' || item.category === selectedCategory;
    if (!matchesCat) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      (item.brand || '').toLowerCase().includes(q) ||
      item.colors.some((c) => c.toLowerCase().includes(q)) ||
      item.emotionalTags.some((v) => v.toLowerCase().includes(q)) ||
      item.useCases.some((u) => u.toLowerCase().includes(q))
    );
  });

  const openCreateModal = () => {
    setEditingItem(null);
    setIsItemModalOpen(true);
  };

  const openEditModal = (item: ClosetItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setActiveItem(null);
    setEditingItem(item);
    setIsItemModalOpen(true);
  };

  const handleSaveItem = (saved: ClosetItem, isEdit: boolean) => {
    if (isEdit) {
      onUpdateItem(saved);
    } else {
      onAddItem(saved);
    }
  };

  return (
    <PullToRefresh onRefresh={() => (onRefresh ? onRefresh() : undefined)}>
    <div className="space-y-6 pb-8">
      <ClosetDoorsIntro reducedMotion={reducedMotion} lang={lang} />
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif font-extrabold text-2xl sm:text-3xl text-[#3C2F2F] tracking-tight">
            {t.navCloset}
          </h2>
          <p className="text-xs sm:text-sm text-[#6B5E58]">
            {t.closetSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setIsBatchModalOpen(true)}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-white hover:bg-[#FAF7F2] text-[#3C2F2F] border border-[#C5A059]/60 text-xs sm:text-sm font-bold shadow-xs hover:border-[#3C2F2F] transition cursor-pointer min-h-[44px]"
          >
            <Images className="w-4 h-4 text-[#B84A34] shrink-0" />
            <span>Batch Import (Up to 10)</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#3C2F2F] hover:bg-[#251D1D] text-white text-xs sm:text-sm font-bold shadow-lg shadow-[#3C2F2F]/20 hover:scale-[1.01] active:scale-[0.98] transition cursor-pointer min-h-[44px]"
          >
            <Plus className="w-4 h-4 text-[#C5A059] shrink-0" />
            <span>{t.addNewItem}</span>
          </button>
        </div>
      </div>

      {/* Filter Ribbon */}
      <div className="overflow-x-auto no-scrollbar py-1 -mx-2 px-2">
        <div className="flex items-center gap-2 min-w-max">
          {categories.map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-4 py-2 rounded-full text-xs font-bold tracking-wide transition min-h-[44px] cursor-pointer ${
                  isActive
                    ? 'bg-[#B84A34] text-white shadow-md shadow-[#B84A34]/25'
                    : 'bg-[#F3EDE3] text-[#5C4D4D] hover:bg-[#E6DDD0] border border-[#D9CFC4]/70'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Multi-Column Responsive Grid (2 -> 3 -> 4 -> 5 cols) */}
      {items.length === 0 ? (
        <div className="text-center py-16 px-4 rounded-3xl bg-white border border-[#E6DDD0] shadow-xs">
          <ShirtIcon className="w-12 h-12 mx-auto text-[#C5A059] mb-3" />
          <h3 className="font-serif text-lg font-bold text-[#3C2F2F] mb-1">
            Your Wardrobe is Ready
          </h3>
          <p className="text-xs text-[#6E5E5E] max-w-sm mx-auto mb-5">
            Add your first garment from your Camera or Camera Roll to begin dressing by intention.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={openCreateModal}
              className="px-6 py-3 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shadow-md cursor-pointer min-h-[44px]"
            >
              + Add Your First Garment
            </button>
            <button
              type="button"
              onClick={() => setIsBatchModalOpen(true)}
              className="px-5 py-3 rounded-xl bg-white border border-[#C5A059]/60 hover:border-[#3C2F2F] text-[#3C2F2F] text-xs font-bold shadow-xs cursor-pointer min-h-[44px] inline-flex items-center gap-1.5"
            >
              <Images className="w-4 h-4 text-[#B84A34]" /> Batch Import (Up to 10)
            </button>
          </div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="text-center py-16 px-4 rounded-3xl bg-white border border-[#E6DDD0]">
          <ShirtIcon className="w-12 h-12 mx-auto text-[#C2B4A8] mb-3" />
          <h3 className="font-serif text-lg font-bold text-[#3C2F2F] mb-1">{t.noItemsFound}</h3>
          <p className="text-xs text-[#6E5E5E] max-w-sm mx-auto mb-4">
            Adjust your filter or add a new piece to your wardrobe archive.
          </p>
          <button
            onClick={openCreateModal}
            className="px-5 py-2.5 rounded-xl bg-[#B84A34] text-white text-xs font-bold shadow-sm min-h-[44px] cursor-pointer"
          >
            {t.addNewItem}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {filteredItems.map((item) => (
            <div
              key={item.itemId}
              onClick={() => setActiveItem(item)}
              className="group relative rounded-2xl sm:rounded-3xl overflow-hidden bg-white border border-[#E6DDD0] hover:border-[#C5A059] shadow-xs hover:shadow-lg transition cursor-pointer flex flex-col"
            >
              <div className="aspect-[3/4] relative overflow-hidden bg-[#F3EDE3]">
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[#3C2F2F]/85 backdrop-blur-xs text-[10px] uppercase font-bold tracking-wider text-white">
                  {item.category}
                </span>

                {/* Quick Edit button on card */}
                <button
                  type="button"
                  onClick={(e) => openEditModal(item, e)}
                  title="Edit Item"
                  aria-label={`Edit ${item.name}`}
                  className="absolute top-2 right-2 w-9 h-9 rounded-full bg-white/90 hover:bg-[#3C2F2F] text-[#3C2F2F] hover:text-white flex items-center justify-center shadow-sm transition cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>

                {item.transparentPngUrl && (
                  <span
                    className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full bg-emerald-700/90 text-white text-[9px] font-bold flex items-center gap-1"
                    title="Transparent PNG cutout ready for Avatar Studio"
                  >
                    <Scissors className="w-2.5 h-2.5" /> Cutout
                  </span>
                )}

                <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full bg-white/95 text-[10px] font-bold text-[#3C2F2F] shadow-xs">
                  {item.wearCount}×
                </span>
              </div>

              <div className="p-3 sm:p-3.5 flex flex-col flex-1 justify-between">
                <div>
                  <h3 className="font-bold text-xs sm:text-sm text-[#3C2F2F] line-clamp-1 group-hover:text-[#B84A34] transition">
                    {item.name}
                  </h3>
                  {item.brand && (
                    <p className="text-[10px] font-semibold text-[#8C7C7C] truncate">
                      {item.brand}
                      {typeof item.purchasePrice === 'number' ? ` • $${item.purchasePrice}` : ''}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {item.emotionalTags.slice(0, 2).map((tag, idx) => (
                      <span
                        key={idx}
                        className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-[#E2725B]/12 text-[#B84A34]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-2.5 pt-2 border-t border-[#F2ECE4] flex items-center justify-between text-[10px] text-[#7A6A6A]">
                  <span className="capitalize">{item.colors[0]}</span>
                  <span className="text-[#B84A34] font-bold">Inspect →</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Item Detail Overlay */}
      {activeItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm safe-modal overflow-y-auto">
          <div className="w-full max-w-xl bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#C5A059]/30 overflow-hidden my-auto animate-in zoom-in-95 duration-200">
            <div className="p-4 sm:p-5 bg-[#3C2F2F] text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[#C5A059] font-bold">
                  {activeItem.category}
                  {activeItem.brand ? ` • ${activeItem.brand}` : ''}
                </span>
                <h3 className="font-serif font-bold text-base sm:text-lg text-white">
                  {activeItem.name}
                </h3>
              </div>
              <button
                onClick={() => setActiveItem(null)}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5 max-h-[75dvh] overflow-y-auto">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-black/5 relative">
                <img
                  src={activeItem.imageUrl}
                  alt={activeItem.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-black/65 backdrop-blur-md text-white text-xs font-semibold">
                  {t.wearCount.replace('{count}', String(activeItem.wearCount))}
                </div>
                {typeof activeItem.purchasePrice === 'number' && (
                  <div className="absolute bottom-3 right-3 px-3 py-1 rounded-full bg-[#FAF7F2]/95 text-[#3C2F2F] text-xs font-bold">
                    ${activeItem.purchasePrice}
                    {activeItem.wearCount > 0
                      ? ` • $${Math.round(activeItem.purchasePrice / activeItem.wearCount)}/wear`
                      : ''}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-white p-4 rounded-2xl border border-[#E6DDD0]">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#7A6A6A] flex items-center gap-1.5 mb-1.5">
                    <Tag className="w-3.5 h-3.5 text-[#E2725B]" />
                    {t.useFor}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {activeItem.useCases.map((u, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#F3EDE3] text-[#3C2F2F]"
                      >
                        {u}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#7A6A6A] flex items-center gap-1.5 mb-1.5">
                    <Heart className="w-3.5 h-3.5 text-[#E2725B]" />
                    {t.vibe}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {activeItem.emotionalTags.map((tag, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#E2725B]/15 text-[#B84A34]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-[#6E5E5E] px-1">
                <div>
                  <span className="font-semibold text-[#3C2F2F]">Palette: </span>
                  {activeItem.colors.join(', ')}
                </div>
                <div className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#8C7C7C]" />
                  <span>
                    {activeItem.lastWornAt
                      ? `${t.lastWorn} ${new Date(activeItem.lastWornAt).toLocaleDateString()}`
                      : t.neverWorn}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E6DDD0] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const idToDelete = activeItem.itemId;
                      setActiveItem(null);
                      onDeleteItem(idToDelete);
                    }}
                    className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold text-rose-700 hover:bg-rose-50 transition min-h-[44px] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{t.delete}</span>
                  </button>
                  <button
                    onClick={() => openEditModal(activeItem)}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F3EDE3] hover:bg-[#E6DDD0] text-[#3C2F2F] text-xs font-bold transition min-h-[44px] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Item</span>
                  </button>
                </div>

                <button
                  onClick={() => {
                    const itemRef = activeItem;
                    const query = `${itemRef.colors[0] || ''} ${itemRef.name}`.trim();
                    setActiveItem(null);
                    onShopSimilar(query, itemRef);
                  }}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shadow-md shadow-[#B84A34]/25 transition cursor-pointer min-h-[44px]"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{t.shopSimilar}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Closet Item Modal */}
      <ClosetItemModal
        isOpen={isItemModalOpen}
        onClose={() => {
          setIsItemModalOpen(false);
          setEditingItem(null);
        }}
        onSave={handleSaveItem}
        userId={userId}
        currency={currency}
        lang={lang}
        initialItem={editingItem}
      />

      {/* Multi-Photo Batch Import Modal (Up to 10 items) */}
      <BatchImportModal
        isOpen={isBatchModalOpen}
        onClose={() => setIsBatchModalOpen(false)}
        onSaveBatch={onAddItemsBatch}
        userId={userId}
        currency={currency}
        lang={lang}
      />
    </div>
    </PullToRefresh>
  );
};

function ShirtIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" {...props}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
      />
    </svg>
  );
}
