import React, { useState } from 'react';
import {
  Home,
  Shirt,
  Layers,
  BookOpen,
  Menu as MenuIcon,
  BarChart3,
  Shield,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { translations, Language } from '../i18n/translations';
import { UserRole } from '../types';

export type NavTab = 'home' | 'closet' | 'outfits' | 'journal' | 'insights' | 'menu';

interface Props {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  language: Language;
  userRole: UserRole;
  onOpenAdmin: () => void;
}

export const Navigation: React.FC<Props> = ({
  activeTab,
  onTabChange,
  language,
  userRole,
  onOpenAdmin,
}) => {
  const [railExpanded, setRailExpanded] = useState(false);
  const t = translations[language] || translations.en;

  const fullNavItems = [
    { id: 'home' as NavTab, label: t.navHome, icon: Home },
    { id: 'closet' as NavTab, label: t.navCloset, icon: Shirt },
    { id: 'outfits' as NavTab, label: t.navOutfits, icon: Layers },
    { id: 'journal' as NavTab, label: t.navJournal, icon: BookOpen },
    { id: 'insights' as NavTab, label: t.navInsights, icon: BarChart3 },
    { id: 'menu' as NavTab, label: t.navMenu, icon: MenuIcon },
  ];

  const mobileNavItems = [
    { id: 'home' as NavTab, label: t.navHome, icon: Home },
    { id: 'closet' as NavTab, label: t.navCloset, icon: Shirt },
    { id: 'outfits' as NavTab, label: t.navOutfits, icon: Layers },
    { id: 'journal' as NavTab, label: t.navJournal, icon: BookOpen },
    { id: 'menu' as NavTab, label: t.navMenu, icon: MenuIcon },
  ];

  return (
    <>
      {/* Tablet Collapsible Navigation Rail (768px - 1023px) */}
      <aside
        className={`hidden md:flex lg:hidden flex-col border-r border-[#E6DDD0] bg-[#FAF7F2] py-4 px-2.5 shrink-0 min-h-[calc(100dvh-65px)] transition-all duration-200 ${
          railExpanded ? 'w-56' : 'w-[76px]'
        }`}
      >
        <div className="flex justify-end mb-3">
          <button
            type="button"
            onClick={() => setRailExpanded((v) => !v)}
            className="w-10 h-10 rounded-xl bg-white border border-[#E6DDD0] flex items-center justify-center text-[#3C2F2F] hover:border-[#C5A059] cursor-pointer"
            title={railExpanded ? 'Collapse navigation rail' : 'Expand navigation rail'}
          >
            {railExpanded ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="space-y-2 flex-1">
          {fullNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                title={item.label}
                className={`w-full flex items-center ${
                  railExpanded ? 'justify-start px-3.5 gap-3' : 'justify-center px-0'
                } min-h-[46px] rounded-2xl text-xs font-bold transition cursor-pointer ${
                  isActive
                    ? 'bg-[#B84A34] text-white shadow-sm'
                    : 'text-[#5C4D4D] hover:bg-[#F3EDE3] hover:text-[#3C2F2F]'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                {railExpanded && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {userRole === 'admin' && (
          <button
            onClick={onOpenAdmin}
            title={t.navAdmin}
            className={`mt-4 flex items-center ${
              railExpanded ? 'justify-start px-3.5 gap-2.5' : 'justify-center'
            } min-h-[44px] rounded-xl bg-[#3C2F2F] text-[#F3DFB0] text-xs font-bold cursor-pointer`}
          >
            <Shield className="w-4 h-4 text-[#C5A059]" />
            {railExpanded && <span>{t.navAdmin}</span>}
          </button>
        )}
      </aside>

      {/* Desktop Full Left Sidebar (>=1024px) */}
      <aside className="hidden lg:flex flex-col w-64 border-r border-[#E6DDD0] bg-[#FAF7F2] p-5 shrink-0 min-h-[calc(100dvh-65px)]">
        <div className="mb-6">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A6A6A] px-3 mb-2">
            Wardrobe Studio
          </p>
          <nav className="space-y-1.5">
            {fullNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  className={`w-full flex items-center gap-3.5 px-3.5 py-3 rounded-2xl text-sm font-bold transition-all cursor-pointer min-h-[46px] ${
                    isActive
                      ? 'bg-[#B84A34] text-white shadow-md shadow-[#B84A34]/20'
                      : 'text-[#5C4D4D] hover:bg-[#F3EDE3] hover:text-[#3C2F2F]'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-[#7A6A6A]'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Mindful Ritual CTA Card */}
        <div className="mt-auto p-4 rounded-2xl bg-gradient-to-br from-[#3C2F2F] to-[#261E1D] text-white shadow-lg border border-[#C5A059]/30">
          <div className="flex items-center gap-2 mb-1.5">
            <Sparkles className="w-4 h-4 text-[#C5A059]" />
            <span className="text-xs font-bold uppercase tracking-wider text-[#F3DFB0]">
              Daily Alignment
            </span>
          </div>
          <p className="text-xs text-[#E6DDD0] mb-3 leading-relaxed">
            Pick the feeling first, dress for it, and log how your look supported your day.
          </p>
          <button
            onClick={() => onTabChange('journal')}
            className="w-full py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold transition shadow-sm cursor-pointer min-h-[42px]"
          >
            Log Today’s Mood
          </button>
        </div>

        {userRole === 'admin' && (
          <div className="mt-4 pt-4 border-t border-[#E6DDD0]">
            <button
              onClick={onOpenAdmin}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-[#C5A059]/15 text-[#3C2F2F] hover:bg-[#C5A059]/25 transition cursor-pointer min-h-[44px]"
            >
              <Shield className="w-4 h-4 text-[#8E6B32]" />
              <span>{t.navAdmin}</span>
            </button>
          </div>
        )}
      </aside>

      {/* Mobile Sticky Bottom Tab Bar (<768px; hides text labels <360px for Z Fold cover screens) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-lg border-t border-[#E6DDD0] px-1.5 pt-1.5 safe-pb shadow-lg">
        <div className="flex items-center justify-around">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                aria-label={item.label}
                className={`flex flex-col items-center justify-center min-w-[48px] min-h-[48px] py-1 px-1.5 rounded-xl transition cursor-pointer ${
                  isActive ? 'text-[#B84A34]' : 'text-[#7A6A6A] hover:text-[#3C2F2F]'
                }`}
              >
                <div
                  className={`p-1.5 rounded-xl transition ${
                    isActive ? 'bg-[#B84A34]/15 text-[#B84A34]' : ''
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className="nav-label-responsive text-[10px] font-bold tracking-tight mt-0.5">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
