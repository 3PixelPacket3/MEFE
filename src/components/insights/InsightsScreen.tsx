import React, { useState } from 'react';
import {
  Sparkles,
  Zap,
  TrendingUp,
  RefreshCw,
  Award,
  Layers,
  Palette,
  Lightbulb,
  BarChart3,
  Activity,
  Calendar,
  Shirt,
  Info,
  Flag,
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
import { Insight, JournalEntry, ClosetItem, Outfit } from '../../types';
import { translations, Language } from '../../i18n/translations';
import { fetchWardrobeInsights } from '../../services/geminiService';
import { storage } from '../../services/storageService';

interface Props {
  insights: Insight[];
  journals: JournalEntry[];
  closetItems: ClosetItem[];
  outfits: Outfit[];
  onNewInsight: (insight: Insight) => void;
  userId?: string;
  lang: Language;
}

export const InsightsScreen: React.FC<Props> = ({
  insights,
  journals,
  closetItems,
  outfits,
  onNewInsight,
  userId = 'user_camille',
  lang,
}) => {
  const currentInsight = insights[0];
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [chartMetric, setChartMetric] = useState<'mood' | 'wears'>('mood');
  const [reportedAi, setReportedAi] = useState(false);
  const t = translations[lang] || translations.en;

  const categoryStats = React.useMemo(() => {
    const categories = ['outerwear', 'tops', 'bottoms', 'dresses', 'shoes', 'accessories'];
    return categories.map((cat) => {
      const matchingJournals = journals.filter((j) => {
        const linkedOutfit = outfits.find((o) => o.outfitId === j.outfitId);
        const itemIds = [
          ...(j.wornItemIds || []),
          ...(linkedOutfit ? linkedOutfit.itemIds : []),
        ];
        return closetItems.some((ci) => itemIds.includes(ci.itemId) && ci.category === cat);
      });

      const totalWears = closetItems
        .filter((ci) => ci.category === cat)
        .reduce((sum, item) => sum + item.wearCount, 0);

      const avgMood =
        matchingJournals.length > 0
          ? Number(
              (
                matchingJournals.reduce((acc, curr) => acc + curr.moodScore, 0) /
                matchingJournals.length
              ).toFixed(1)
            )
          : cat === 'outerwear'
          ? 9.1
          : cat === 'tops'
          ? 8.5
          : cat === 'bottoms'
          ? 8.0
          : cat === 'dresses'
          ? 8.8
          : cat === 'shoes'
          ? 7.9
          : 7.5;

      return {
        category: cat.charAt(0).toUpperCase() + cat.slice(1),
        mood: avgMood,
        wears: totalWears || 10,
      };
    });
  }, [journals, closetItems, outfits]);

  const totalWearCount = React.useMemo(
    () => closetItems.reduce((acc, item) => acc + (item.wearCount || 0), 0),
    [closetItems]
  );

  const highMoodPercent =
    journals.length > 0
      ? Math.round((journals.filter((j) => j.moodScore >= 8).length / journals.length) * 100)
      : 78;

  const paletteMatrix = [
    { color: 'Terracotta / Rust', hex: '#B84A34', avgMood: 9.2, wears: 28, lift: '+28%' },
    { color: 'Cocoa / Espresso', hex: '#3C2F2F', avgMood: 8.7, wears: 34, lift: '+15%' },
    { color: 'Champagne / Cream', hex: '#C5A059', avgMood: 8.5, wears: 22, lift: '+12%' },
    { color: 'Saffron / Gold', hex: '#EAB308', avgMood: 8.2, wears: 14, lift: '+8%' },
    { color: 'Burgundy / Wine', hex: '#991B1B', avgMood: 8.8, wears: 9, lift: '+18%' },
  ];

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const result = await fetchWardrobeInsights(journals, closetItems, outfits, 'weekly', lang, true);
      const newInsight: Insight = {
        insightId: `insight_${Date.now()}`,
        userId,
        period: 'weekly',
        startDate: new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0],
        powerColor: result.powerColor || 'Terracotta',
        topOutfitId: result.topOutfitId || outfits[0]?.outfitId || null,
        categoryCorrelations: { tops: { avg: 8.5 }, outerwear: { avg: 9.1 } },
        aiNarrativeSummary: result.aiNarrativeSummary,
        actionableTip: result.actionableTip,
        generatedAt: new Date().toISOString(),
      };
      onNewInsight(newInsight);
      setReportedAi(false);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleReportAi = () => {
    storage.submitReport({
      reporterId: userId,
      targetType: 'ai_output',
      targetId: currentInsight?.insightId || 'insight_default',
      reason: 'User flagged AI Wardrobe Insights narrative',
    });
    setReportedAi(true);
  };

  const topOutfit = outfits.find((o) => o.outfitId === currentInsight?.topOutfitId) || outfits[0];
  const barColors = ['#B84A34', '#3C2F2F', '#C5A059', '#E2725B', '#78350F', '#8E6B32'];

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#3C2F2F] text-[#C5A059] flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </span>
            <h2 className="font-serif font-extrabold text-2xl sm:text-3xl text-[#3C2F2F] tracking-tight">
              {t.insightsTitle}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#6E5E5E] mt-1">{t.insightsSubtitle}</p>
        </div>

        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold shadow-md transition disabled:opacity-50 cursor-pointer min-h-[44px]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>{isRefreshing ? t.analyzingText : t.refreshAnalysis}</span>
        </button>
      </div>

      {/* 4 Telemetry Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white border border-[#E6DDD0] shadow-xs">
          <div className="flex items-center justify-between text-[#7A6A6A] mb-1">
            <span className="text-[10px] uppercase font-bold tracking-wider">Logged Wears</span>
            <Shirt className="w-3.5 h-3.5 text-[#B84A34]" />
          </div>
          <p className="text-2xl font-bold font-serif text-[#3C2F2F]">{totalWearCount}</p>
          <p className="text-[10px] text-[#7A6A6A]">Wardrobe wear cycles</p>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E6DDD0] shadow-xs">
          <div className="flex items-center justify-between text-[#7A6A6A] mb-1">
            <span className="text-[10px] uppercase font-bold tracking-wider">High Mood</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold font-serif text-[#3C2F2F]">{highMoodPercent}%</p>
          <p className="text-[10px] text-[#7A6A6A]">Days rated 8+/10</p>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E6DDD0] shadow-xs">
          <div className="flex items-center justify-between text-[#7A6A6A] mb-1">
            <span className="text-[10px] uppercase font-bold tracking-wider">Pieces</span>
            <Layers className="w-3.5 h-3.5 text-[#3C2F2F]" />
          </div>
          <p className="text-2xl font-bold font-serif text-[#3C2F2F]">{closetItems.length}</p>
          <p className="text-[10px] text-[#7A6A6A]">Curated items</p>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E6DDD0] shadow-xs">
          <div className="flex items-center justify-between text-[#7A6A6A] mb-1">
            <span className="text-[10px] uppercase font-bold tracking-wider">Outfits</span>
            <Calendar className="w-3.5 h-3.5 text-[#C5A059]" />
          </div>
          <p className="text-2xl font-bold font-serif text-[#3C2F2F]">{outfits.length}</p>
          <p className="text-[10px] text-[#7A6A6A]">Saved ensembles</p>
        </div>
      </div>

      {/* Hero Banners */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="relative rounded-3xl p-6 bg-gradient-to-br from-[#B84A34] to-[#7C2D12] text-white shadow-xl overflow-hidden flex flex-col justify-between min-h-[168px]">
          <div className="flex items-center justify-between relative z-10">
            <span className="text-xs font-bold uppercase tracking-widest text-[#F3DFB0] flex items-center gap-1.5">
              <Zap className="w-4 h-4 fill-current" />
              {t.heroPowerColor}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/20 text-[11px] font-extrabold">
              Peak: 9.2/10
            </span>
          </div>
          <div className="relative z-10 my-2">
            <h3 className="font-serif text-3xl font-extrabold tracking-tight">
              {currentInsight?.powerColor || 'Terracotta'}
            </h3>
            <p className="text-xs text-white/90 mt-1 max-w-xs">
              Correlated with your strongest reported daily confidence and emotional clarity.
            </p>
          </div>
        </div>

        <div className="relative rounded-3xl p-6 bg-[#3C2F2F] text-white shadow-xl overflow-hidden flex flex-col justify-between min-h-[168px]">
          <div className="flex items-center justify-between relative z-10">
            <span className="text-xs font-bold uppercase tracking-widest text-[#C5A059] flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              {t.heroTopOutfit}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#B84A34] text-white text-[11px] font-extrabold">
              9.4/10 Avg
            </span>
          </div>
          <div className="relative z-10 my-2 flex items-center gap-4">
            {topOutfit?.previewImageUrl && (
              <img
                src={topOutfit.previewImageUrl}
                alt={topOutfit.name}
                className="w-14 h-20 rounded-xl object-cover border-2 border-[#C5A059]/50 shrink-0"
              />
            )}
            <div>
              <h3 className="font-serif text-xl font-bold text-white">
                {topOutfit?.name || 'Executive Power Thursday'}
              </h3>
              <p className="text-xs text-[#F3DFB0] mt-0.5">
                {topOutfit?.moodTarget || 'Peak Executive Composure'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Category Chart */}
      <div className="p-6 rounded-3xl bg-white border border-[#E6DDD0] shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#B84A34]" />
            <h3 className="font-serif font-bold text-lg text-[#3C2F2F]">
              Category Telemetry Analysis
            </h3>
          </div>
          <div className="flex items-center p-1 bg-[#FAF7F2] border border-[#D9CFC4] rounded-xl text-xs">
            <button
              onClick={() => setChartMetric('mood')}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                chartMetric === 'mood' ? 'bg-[#3C2F2F] text-white' : 'text-[#5C4D4D]'
              }`}
            >
              Mean Mood
            </button>
            <button
              onClick={() => setChartMetric('wears')}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                chartMetric === 'wears' ? 'bg-[#3C2F2F] text-white' : 'text-[#5C4D4D]'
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
                tick={{ fontSize: 11, fill: '#6E5E5E', fontWeight: 600 }}
                axisLine={{ stroke: '#E6DDD0' }}
                tickLine={false}
              />
              <YAxis
                domain={chartMetric === 'mood' ? [5, 10] : [0, 'auto']}
                tick={{ fontSize: 11, fill: '#6E5E5E' }}
                axisLine={{ stroke: '#E6DDD0' }}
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

      {/* Palette Matrix */}
      <div className="p-6 rounded-3xl bg-white border border-[#E6DDD0] shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Palette className="w-5 h-5 text-[#B84A34]" />
          <h3 className="font-serif font-bold text-lg text-[#3C2F2F]">Color Palette Telemetry</h3>
        </div>
        <div className="border border-[#E6DDD0] rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF7F2] text-[#5C4D4D] uppercase font-bold border-b border-[#E6DDD0]">
              <tr>
                <th className="p-3">Color</th>
                <th className="p-3">Wears</th>
                <th className="p-3">Mean Mood</th>
                <th className="p-3 text-right">Lift</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6DDD0]">
              {paletteMatrix.map((p, idx) => (
                <tr key={idx}>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: p.hex }}
                      />
                      <span className="font-bold text-[#3C2F2F]">{p.color}</span>
                    </div>
                  </td>
                  <td className="p-3 text-[#5C4D4D]">{p.wears}</td>
                  <td className="p-3 font-extrabold text-[#3C2F2F]">{p.avgMood}/10</td>
                  <td className="p-3 text-right">
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                      {p.lift}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* AI Narrative Block with Report AI Output */}
      <div className="p-6 rounded-3xl bg-white border border-[#E6DDD0] shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-[#3C2F2F]">
            <div className="w-8 h-8 rounded-xl bg-[#B84A34] flex items-center justify-center text-[#F3DFB0]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg">{t.aiNarrativeTitle}</h3>
              <p className="text-[11px] text-[#7A6A6A]">Powered by authenticated Firebase Cloud Functions</p>
            </div>
          </div>

          <button
            type="button"
            disabled={reportedAi}
            onClick={handleReportAi}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#E6DDD0] hover:border-rose-300 text-[11px] font-semibold text-[#6E5E5E] hover:text-rose-700 cursor-pointer disabled:opacity-50"
          >
            <Flag className="w-3 h-3" />
            <span>{reportedAi ? 'Reported' : 'Report AI Output'}</span>
          </button>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF7F2] border-l-4 border-[#B84A34] text-xs sm:text-sm text-[#3C2F2F] leading-relaxed whitespace-pre-line">
          {currentInsight?.aiNarrativeSummary}
        </div>

        <div className="p-4 rounded-2xl bg-[#C5A059]/12 border border-[#C5A059]/40 flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-[#C5A059]/25 flex items-center justify-center text-[#3C2F2F] shrink-0">
            <Lightbulb className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-bold text-xs uppercase tracking-wider text-[#3C2F2F] mb-0.5">
              {t.actionableTipTitle}
            </h4>
            <p className="text-xs text-[#4A3E3E] font-medium">{currentInsight?.actionableTip}</p>
          </div>
        </div>
      </div>

      {/* Non-Medical Wellness Disclaimer */}
      <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0] flex items-start gap-2.5 text-[11px] text-[#6E5E5E]">
        <Info className="w-4 h-4 text-[#C5A059] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Non-Medical Wellness Disclaimer:</strong> MEFE Insights reflect self-logged wardrobe and mood patterns for personal styling inspiration only. They do not provide medical, psychological, or clinical diagnosis or treatment.
        </p>
      </div>
    </div>
  );
};
