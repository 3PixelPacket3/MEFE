import React, { useState, useMemo } from 'react';
import {
  Zap,
  TrendingUp,
  Award,
  Layers,
  Palette,
  BarChart3,
  Activity,
  Calendar,
  Shirt,
  Info,
  DollarSign,
  Clock,
  BookOpen,
  Plus,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { JournalEntry, ClosetItem, Outfit, CurrencyCode } from '../../types';
import { translations, Language } from '../../i18n/translations';

interface Props {
  journals: JournalEntry[];
  closetItems: ClosetItem[];
  outfits: Outfit[];
  currency: CurrencyCode;
  onNavigateToJournal: () => void;
  onNavigateToCloset: () => void;
  lang: Language;
}

const COLOR_HEX_MAP: Record<string, string> = {
  terracotta: '#B84A34',
  rust: '#A04028',
  cocoa: '#3C2F2F',
  brown: '#5C4033',
  espresso: '#2C1E1B',
  cream: '#EDE3D2',
  ivory: '#F4EFE6',
  white: '#F8F8F8',
  black: '#1F1B1A',
  charcoal: '#424242',
  beige: '#D5C3AA',
  camel: '#C19A6B',
  gold: '#C5A059',
  yellow: '#D9A11E',
  saffron: '#D49424',
  red: '#A32626',
  burgundy: '#72202A',
  wine: '#6A1B29',
  sage: '#7A9178',
  green: '#3E6B48',
  olive: '#5D6637',
  blue: '#3A5F8A',
  navy: '#20324D',
  pink: '#C97A8A',
  purple: '#6B4E71',
  gray: '#7A7A7A',
  grey: '#7A7A7A',
};

const CURRENCY_SYMBOL: Record<CurrencyCode, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  CAD: 'CA$',
};

export const InsightsScreen: React.FC<Props> = ({
  journals,
  closetItems,
  outfits,
  currency,
  onNavigateToJournal,
  onNavigateToCloset,
  lang,
}) => {
  const [chartMetric, setChartMetric] = useState<'mood' | 'wears'>('mood');
  const t = translations[lang] || translations.en;
  const symbol = CURRENCY_SYMBOL[currency] || '$';

  const hasEnoughData = journals.length >= 3;

  // Deterministic computations strictly from user's real records
  const totalWearCount = useMemo(
    () => closetItems.reduce((sum, item) => sum + (item.wearCount || 0), 0),
    [closetItems]
  );

  const highMoodPercent = useMemo(() => {
    if (journals.length === 0) return 0;
    const high = journals.filter((j) => j.moodScore >= 8).length;
    return Math.round((high / journals.length) * 100);
  }, [journals]);

  const avgCostPerWear = useMemo(() => {
    const priced = closetItems.filter(
      (i) => typeof i.purchasePrice === 'number' && i.purchasePrice > 0 && i.wearCount > 0
    );
    if (priced.length === 0) return null;
    const totalCpw = priced.reduce((sum, i) => sum + (i.purchasePrice || 0) / i.wearCount, 0);
    return (totalCpw / priced.length).toFixed(2);
  }, [closetItems]);

  const unworn30Days = useMemo(() => {
    const cutoff = Date.now() - 30 * 86400000;
    return closetItems.filter((item) => {
      if (!item.lastWornAt) return true;
      return new Date(item.lastWornAt).getTime() < cutoff;
    });
  }, [closetItems]);

  const categoryStats = useMemo(() => {
    const categories = ['outerwear', 'tops', 'bottoms', 'dresses', 'shoes', 'accessories'] as const;
    return categories
      .map((cat) => {
        const matchingJournals = journals.filter((j) => {
          const linkedOutfit = outfits.find((o) => o.outfitId === j.outfitId);
          const itemIds = new Set([
            ...(j.wornItemIds || []),
            ...(linkedOutfit ? linkedOutfit.itemIds : []),
          ]);
          return closetItems.some((ci) => itemIds.has(ci.itemId) && ci.category === cat);
        });

        const wears = closetItems
          .filter((ci) => ci.category === cat)
          .reduce((sum, item) => sum + (item.wearCount || 0), 0);

        const mood =
          matchingJournals.length > 0
            ? Number(
                (
                  matchingJournals.reduce((acc, j) => acc + j.moodScore, 0) /
                  matchingJournals.length
                ).toFixed(1)
              )
            : 0;

        return {
          category: cat.charAt(0).toUpperCase() + cat.slice(1),
          mood,
          wears,
          loggedDays: matchingJournals.length,
        };
      })
      .filter((row) => row.wears > 0 || row.loggedDays > 0);
  }, [journals, closetItems, outfits]);

  const colorStats = useMemo(() => {
    const buckets = new Map<string, { scores: number[]; wears: number }>();
    const overallAvg =
      journals.length > 0
        ? journals.reduce((s, j) => s + j.moodScore, 0) / journals.length
        : 0;

    journals.forEach((j) => {
      const linked = outfits.find((o) => o.outfitId === j.outfitId);
      const ids = new Set([...(j.wornItemIds || []), ...(linked?.itemIds || [])]);
      const seenColors = new Set<string>();
      closetItems
        .filter((ci) => ids.has(ci.itemId))
        .forEach((ci) => {
          ci.colors.forEach((c) => {
            const key = c.trim().toLowerCase();
            if (!key || seenColors.has(key)) return;
            seenColors.add(key);
            const curr = buckets.get(key) || { scores: [], wears: 0 };
            curr.scores.push(j.moodScore);
            curr.wears += 1;
            buckets.set(key, curr);
          });
        });
    });

    return Array.from(buckets.entries())
      .map(([color, data]) => {
        const avgMood = Number(
          (data.scores.reduce((a, b) => a + b, 0) / data.scores.length).toFixed(1)
        );
        const deltaPct =
          overallAvg > 0 ? Math.round(((avgMood - overallAvg) / overallAvg) * 100) : 0;
        return {
          color: color.charAt(0).toUpperCase() + color.slice(1),
          hex: COLOR_HEX_MAP[color] || '#A67F38',
          avgMood,
          wears: data.wears,
          deltaLabel: deltaPct >= 0 ? `+${deltaPct}%` : `${deltaPct}%`,
        };
      })
      .sort((a, b) => b.avgMood - a.avgMood || b.wears - a.wears)
      .slice(0, 6);
  }, [journals, closetItems, outfits]);

  const topOutfitStat = useMemo(() => {
    const map = new Map<string, number[]>();
    journals.forEach((j) => {
      if (!j.outfitId) return;
      const arr = map.get(j.outfitId) || [];
      arr.push(j.moodScore);
      map.set(j.outfitId, arr);
    });
    let best: { outfit: Outfit; avgMood: number; count: number } | null = null;
    map.forEach((scores, outfitId) => {
      const outfit = outfits.find((o) => o.outfitId === outfitId);
      if (!outfit) return;
      const avgMood = Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1));
      if (!best || avgMood > best.avgMood) {
        best = { outfit, avgMood, count: scores.length };
      }
    });
    return best as { outfit: Outfit; avgMood: number; count: number } | null;
  }, [journals, outfits]);

  const powerColor = colorStats[0] || null;
  const barColors = ['#B84A34', '#3C2F2F', '#A67F38', '#E2725B', '#78350F', '#6B5E58'];

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-[#3C2F2F] text-[#F3DFB0] flex items-center justify-center">
            <Activity className="w-4 h-4" />
          </span>
          <h2 className="font-serif font-extrabold text-2xl sm:text-3xl text-[#3C2F2F] tracking-tight">
            {t.insightsTitle}
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-[#6B5E58] mt-1">
          Real-time wear metrics, cost-per-wear, and mood correlations computed directly from your wardrobe and journal.
        </p>
      </div>

      {/* Real KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-4 rounded-2xl bg-white border border-[#EAE2D8] shadow-xs">
          <div className="flex items-center justify-between text-[#6B5E58] mb-1">
            <span className="text-[10px] uppercase font-bold tracking-wider">Logged Wears</span>
            <Shirt className="w-3.5 h-3.5 text-[#B84A34]" />
          </div>
          <p className="text-2xl font-bold font-serif text-[#3C2F2F]">{totalWearCount}</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#EAE2D8] shadow-xs">
          <div className="flex items-center justify-between text-[#6B5E58] mb-1">
            <span className="text-[10px] uppercase font-bold tracking-wider">High Mood</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-700" />
          </div>
          <p className="text-2xl font-bold font-serif text-[#3C2F2F]">
            {journals.length > 0 ? `${highMoodPercent}%` : '—'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#EAE2D8] shadow-xs">
          <div className="flex items-center justify-between text-[#6B5E58] mb-1">
            <span className="text-[10px] uppercase font-bold tracking-wider">Closet Pieces</span>
            <Layers className="w-3.5 h-3.5 text-[#3C2F2F]" />
          </div>
          <p className="text-2xl font-bold font-serif text-[#3C2F2F]">{closetItems.length}</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#EAE2D8] shadow-xs">
          <div className="flex items-center justify-between text-[#6B5E58] mb-1">
            <span className="text-[10px] uppercase font-bold tracking-wider">Outfits</span>
            <Calendar className="w-3.5 h-3.5 text-[#A67F38]" />
          </div>
          <p className="text-2xl font-bold font-serif text-[#3C2F2F]">{outfits.length}</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#EAE2D8] shadow-xs">
          <div className="flex items-center justify-between text-[#6B5E58] mb-1">
            <span className="text-[10px] uppercase font-bold tracking-wider">Avg Cost/Wear</span>
            <DollarSign className="w-3.5 h-3.5 text-emerald-700" />
          </div>
          <p className="text-xl font-bold font-serif text-[#3C2F2F]">
            {avgCostPerWear ? `${symbol}${avgCostPerWear}` : '—'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#EAE2D8] shadow-xs">
          <div className="flex items-center justify-between text-[#6B5E58] mb-1">
            <span className="text-[10px] uppercase font-bold tracking-wider">Unworn 30d+</span>
            <Clock className="w-3.5 h-3.5 text-[#B84A34]" />
          </div>
          <p className="text-2xl font-bold font-serif text-[#3C2F2F]">{unworn30Days.length}</p>
        </div>
      </div>

      {/* Progress Empty State when fewer than 3 logged check-ins */}
      {!hasEnoughData ? (
        <div className="p-8 sm:p-10 rounded-3xl bg-white border border-[#EAE2D8] shadow-xs text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FAF7F2] border border-[#EAE2D8] flex items-center justify-center text-[#B84A34]">
            <BarChart3 className="w-7 h-7" />
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <h3 className="font-serif font-bold text-xl text-[#3C2F2F]">
              Log 3 outfits & mood check-ins to unlock your personal style patterns
            </h3>
            <p className="text-xs sm:text-sm text-[#6B5E58] leading-relaxed">
              Every chart and stat in MEFE is calculated strictly from your real entries—no placeholder estimates. You have logged <strong>{journals.length} of 3</strong> check-ins so far.
            </p>
          </div>

          {/* Progress Bar */}
          <div className="max-w-xs mx-auto space-y-1.5">
            <div className="h-2.5 rounded-full bg-[#F3EDE3] overflow-hidden border border-[#EAE2D8]">
              <div
                className="h-full bg-[#B84A34] rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, Math.round((journals.length / 3) * 100))}%` }}
              />
            </div>
            <p className="text-[11px] font-bold text-[#6B5E58]">{journals.length} / 3 check-ins completed</p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onNavigateToJournal}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shadow-sm cursor-pointer min-h-[44px]"
            >
              <BookOpen className="w-4 h-4" />
              <span>Log Today’s Mood</span>
            </button>
            <button
              type="button"
              onClick={onNavigateToCloset}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#3C2F2F] hover:bg-[#261E1D] text-white text-xs font-bold shadow-sm cursor-pointer min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              <span>Add Garment</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Hero Metrics: Real Power Color & Top Mood-Boosting Outfit */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-3xl p-6 bg-gradient-to-br from-[#B84A34] to-[#7C2D12] text-white shadow-md flex flex-col justify-between min-h-[164px]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-widest text-[#F3DFB0] flex items-center gap-1.5">
                  <Zap className="w-4 h-4 fill-current" />
                  {t.heroPowerColor}
                </span>
                {powerColor && (
                  <span className="px-2.5 py-1 rounded-full bg-white/20 text-[11px] font-extrabold">
                    Avg {powerColor.avgMood}/10
                  </span>
                )}
              </div>
              <div className="my-2">
                <h3 className="font-serif text-3xl font-extrabold tracking-tight">
                  {powerColor ? powerColor.color : 'Link colors in check-ins'}
                </h3>
                <p className="text-xs text-white/90 mt-1">
                  {powerColor
                    ? `Recorded across ${powerColor.wears} logged day${powerColor.wears === 1 ? '' : 's'} (${powerColor.deltaLabel} vs. your average).`
                    : 'Link outfits with colored garments in your Mood Journal to reveal your power color.'}
                </p>
              </div>
            </div>

            <div className="rounded-3xl p-6 bg-[#3C2F2F] text-white shadow-md flex flex-col justify-between min-h-[164px]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-widest text-[#C5A059] flex items-center gap-1.5">
                  <Award className="w-4 h-4" />
                  {t.heroTopOutfit}
                </span>
                {topOutfitStat && (
                  <span className="px-2.5 py-1 rounded-full bg-[#B84A34] text-white text-[11px] font-extrabold">
                    {topOutfitStat.avgMood}/10 Avg
                  </span>
                )}
              </div>
              <div className="my-2 flex items-center gap-4">
                {topOutfitStat?.outfit.previewImageUrl && (
                  <img
                    src={topOutfitStat.outfit.previewImageUrl}
                    alt={topOutfitStat.outfit.name}
                    className="w-14 h-20 rounded-xl object-cover border-2 border-[#C5A059]/60 shrink-0"
                  />
                )}
                <div>
                  <h3 className="font-serif text-xl font-bold text-white">
                    {topOutfitStat ? topOutfitStat.outfit.name : 'No linked outfits yet'}
                  </h3>
                  <p className="text-xs text-[#E6DDD0] mt-0.5">
                    {topOutfitStat
                      ? `${topOutfitStat.outfit.moodTarget} • Logged ${topOutfitStat.count}×`
                      : 'Attach saved outfits to your daily journal entries to rank top looks.'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Real Category Mood / Wear Frequency Chart */}
          {categoryStats.length > 0 && (
            <div className="p-6 rounded-3xl bg-white border border-[#EAE2D8] shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-[#B84A34]" />
                  <h3 className="font-serif font-bold text-lg text-[#3C2F2F]">
                    Category Mood & Wear Telemetry
                  </h3>
                </div>
                <div className="flex items-center p-1 bg-[#FAF7F2] border border-[#D8CFC4] rounded-xl text-xs">
                  <button
                    onClick={() => setChartMetric('mood')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                      chartMetric === 'mood' ? 'bg-[#3C2F2F] text-white' : 'text-[#6B5E58]'
                    }`}
                  >
                    Mean Mood
                  </button>
                  <button
                    onClick={() => setChartMetric('wears')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                      chartMetric === 'wears' ? 'bg-[#3C2F2F] text-white' : 'text-[#6B5E58]'
                    }`}
                  >
                    Wear Frequency
                  </button>
                </div>
              </div>

              <div className="h-64 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryStats} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                    <XAxis
                      dataKey="category"
                      tick={{ fontSize: 11, fill: '#6B5E58', fontWeight: 600 }}
                      axisLine={{ stroke: '#EAE2D8' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={chartMetric === 'mood' ? [0, 10] : [0, 'auto']}
                      tick={{ fontSize: 11, fill: '#6B5E58' }}
                      axisLine={{ stroke: '#EAE2D8' }}
                      tickLine={false}
                    />
                    <Tooltip />
                    <Bar dataKey={chartMetric === 'mood' ? 'mood' : 'wears'} radius={[8, 8, 0, 0]}>
                      {categoryStats.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={barColors[index % barColors.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Real Color Palette Telemetry Table */}
          {colorStats.length > 0 && (
            <div className="p-6 rounded-3xl bg-white border border-[#EAE2D8] shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <Palette className="w-5 h-5 text-[#B84A34]" />
                <h3 className="font-serif font-bold text-lg text-[#3C2F2F]">
                  Color Palette Performance
                </h3>
              </div>
              <div className="border border-[#EAE2D8] rounded-2xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF7F2] text-[#3C2F2F] uppercase font-bold border-b border-[#EAE2D8]">
                    <tr>
                      <th className="p-3">Color</th>
                      <th className="p-3">Logged Days</th>
                      <th className="p-3">Mean Mood</th>
                      <th className="p-3 text-right">vs. Baseline</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE2D8]">
                    {colorStats.map((p) => (
                      <tr key={p.color}>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-4 h-4 rounded-full border border-black/15"
                              style={{ backgroundColor: p.hex }}
                            />
                            <span className="font-bold text-[#3C2F2F]">{p.color}</span>
                          </div>
                        </td>
                        <td className="p-3 text-[#6B5E58]">{p.wears}</td>
                        <td className="p-3 font-extrabold text-[#3C2F2F]">{p.avgMood}/10</td>
                        <td className="p-3 text-right">
                          <span className="px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#EAE2D8] text-[#3C2F2F] font-bold text-[10px]">
                            {p.deltaLabel}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Unworn Pieces (30+ Days) Rediscovery */}
      {unworn30Days.length > 0 && (
        <div className="p-6 rounded-3xl bg-white border border-[#EAE2D8] shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif font-bold text-base text-[#3C2F2F] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#B84A34]" />
              Unworn in 30+ Days ({unworn30Days.length})
            </h3>
            <span className="text-xs text-[#6B5E58]">Ready to re-style</span>
          </div>
          <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
            {unworn30Days.slice(0, 8).map((item) => (
              <div
                key={item.itemId}
                className="w-28 shrink-0 rounded-2xl overflow-hidden border border-[#EAE2D8] bg-[#FAF7F2]"
              >
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="w-full aspect-square object-cover"
                />
                <p className="p-2 text-[11px] font-bold text-[#3C2F2F] truncate">{item.name}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Non-Medical Wellness Disclaimer */}
      <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EAE2D8] flex items-start gap-2.5 text-xs text-[#6B5E58]">
        <Info className="w-4 h-4 text-[#A67F38] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Wellness Note:</strong> MEFE Insights summarize your self-logged wardrobe and mood entries for personal style reflection only and are not medical or clinical advice.
        </p>
      </div>
    </div>
  );
};
