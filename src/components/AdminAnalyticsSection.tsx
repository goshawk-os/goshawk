import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { getAuthHeaders } from '../utils/authHeaders';
import { resolveWallpaperImageUrl } from '../utils/dbStorage';
import {
  BarChart3,
  RefreshCw,
  Download,
  Eye,
  Users,
  Sparkles,
  Image as ImageIcon,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Search,
  Globe,
  Bot,
  Monitor,
  Smartphone,
  Tablet,
  HardDrive,
  Database,
  ShieldCheck,
  FolderHeart,
  MessagesSquare,
  Wrench,
  Clock,
  AlertCircle,
  ExternalLink,
  Trash2,
} from 'lucide-react';

type AnalyticsRange = '24h' | '7d' | '30d' | '90d' | 'all';

interface AnalyticsPayload {
  generatedAt: string;
  range: AnalyticsRange;
  includeBots: boolean;
  granularity: 'hourly' | 'daily';
  trackingWindow: {
    earliestEventAt: string | null;
    latestEventAt: string | null;
    totalRecordedEvents: number;
    isEventLogPopulated: boolean;
  };
  traffic: {
    pageViews: number;
    uniqueVisitors: number;
    uniqueSessions: number;
    pagesPerSession: number;
    wallpaperViewsInPeriod: number;
    wallpaperDownloadsInPeriod: number;
    searchesInPeriod: number;
    aiGenerationsInPeriod: number;
    signupsInPeriod: number;
    toolOpensInPeriod: number;
    wallscanSearchesInPeriod: number;
    wallscanDownloadsInPeriod: number;
    previousPeriod: {
      pageViews: number;
      uniqueVisitors: number;
      wallpaperViews: number;
      wallpaperDownloads: number;
    } | null;
    botRequestsInPeriod: number;
    botBreakdown: Array<{ botName: string; count: number }>;
    timeSeries: Array<{
      key: string;
      label: string;
      pageViews: number;
      uniqueVisitors: number;
      wallpaperViews: number;
      wallpaperDownloads: number;
      aiGenerations: number;
    }>;
    topPaths: Array<{ path: string; views: number; uniqueVisitors: number }>;
    topReferrers: Array<{ domain: string; visits: number }>;
    topSearches: Array<{ query: string; count: number }>;
    toolUsage: Array<{ tool: string; eventType: string; count: number }>;
    deviceBreakdown: Array<{ deviceType: string; count: number }>;
    browserBreakdown: Array<{ browser: string; count: number }>;
  };
  catalog: {
    totalWallpapers: number;
    approvedCount: number;
    pendingCount: number;
    rejectedCount: number;
    aiCount: number;
    classicCount: number;
    sfwCount: number;
    nsfwCount: number;
    cleanWatermarkCount: number;
    flaggedWatermarkCount: number;
    duplicateFlaggedCount: number;
    totalViewsAllTime: number;
    totalDownloadsAllTime: number;
    totalFavoritesAllTime: number;
    avgViewsPerWallpaper: number;
    downloadPerViewRate: number;
    totalCatalogSizeMb: number;
    resolutionTiers: Array<{ tier: string; count: number; percent: number }>;
    orientations: Array<{ orientation: string; count: number; percent: number }>;
    topCategories: Array<{
      id: string;
      name: string;
      count: number;
      views: number;
      downloads: number;
      favorites: number;
      aiCount: number;
      classicCount: number;
    }>;
    topWallpapers: {
      byViews: Array<WallpaperRankItem>;
      byDownloads: Array<WallpaperRankItem>;
      byFavorites: Array<WallpaperRankItem>;
      byRating: Array<WallpaperRankItem>;
    };
  };
  communityAndRevenue: {
    users: {
      totalUsers: number;
      adminCount: number;
      moderatorCount: number;
      creatorCount: number;
      memberCount: number;
      emailVerifiedCount: number;
      ageVerifiedCount: number;
      newUsersInPeriod: number;
    };
    collections: {
      totalCollections: number;
      publicCollections: number;
      privateCollections: number;
    };
    forum: {
      totalSubjects: number;
      totalThreads: number;
      totalReplies: number;
      totalForumViews: number;
    };
    aiCharactersCount: number;
    moderation: {
      auditApprovedCount: number;
      auditRejectedCount: number;
      totalAuditDecisions: number;
      approvalRate: number | null;
    };
    credits: {
      totalPurchasedCredits: number;
      totalSpentCredits: number;
      totalAdminGiftedCredits: number;
      totalBalanceInCirculation: number;
      activeCreditHolders: number;
      paidPurchaseCount: number;
      demoPurchaseCount: number;
      generationTxCount: number;
      liveRevenueCents: number;
      recentTransactions: Array<{
        id: string;
        userName: string;
        amount: number;
        type: string;
        description: string;
        isDemo: boolean;
        createdAt: string;
      }>;
    };
  };
  storage: {
    wallpapersFilesCount: number;
    wallpapersSizeMb: number;
    thumbnailsFilesCount: number;
    thumbnailsSizeMb: number;
    totalUploadsSizeMb: number;
    dbSizeMb: number;
  };
}

interface WallpaperRankItem {
  id: string;
  title: string;
  thumbnail: string;
  width: number;
  height: number;
  resolutionTier: string;
  uploaderName: string;
  views: number;
  downloads: number;
  favorites: number;
  ratingAvg: number;
  ratingCount: number;
  isAi: boolean;
  createdAt: string;
}

const formatNum = (n: number | null | undefined) =>
  Number(n || 0).toLocaleString('en-US');

const formatUsd = (cents: number) =>
  `$${(Number(cents || 0) / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatMb = (mb: number) => {
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${mb.toFixed(1)} MB`;
};

const formatDateShort = (iso: string | null | undefined) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const computeDeltaPct = (curr: number, prev: number | undefined | null): number | null => {
  if (prev === undefined || prev === null) return null;
  if (prev === 0) return curr > 0 ? 100 : 0;
  return Math.round(((curr - prev) / prev) * 1000) / 10;
};

export const AdminAnalyticsSection: React.FC = () => {
  const { theme, wallpapers, setSelectedWallpaper, showToast } = useApp();
  const isLight = theme === 'light' || theme === 'passive';

  const [range, setRange] = useState<AnalyticsRange>('30d');
  const [includeBots, setIncludeBots] = useState<boolean>(false);
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [leaderboardTab, setLeaderboardTab] = useState<'byViews' | 'byDownloads' | 'byFavorites' | 'byRating'>('byViews');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [confirmPrune, setConfirmPrune] = useState<boolean>(false);
  const [pruning, setPruning] = useState<boolean>(false);

  const fetchAnalytics = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/admin/analytics?range=${encodeURIComponent(range)}&includeBots=${includeBots ? 'true' : 'false'}`,
          {
            headers: {
              ...getAuthHeaders(),
            },
          }
        );
        const json = await res.json();
        if (!res.ok || !json?.success || !json?.analytics) {
          throw new Error(json?.error || `HTTP ${res.status}`);
        }
        setData(json.analytics as AnalyticsPayload);
      } catch (err: any) {
        setError(err?.message || 'Unable to load analytics metrics.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [range, includeBots]
  );

  useEffect(() => {
    fetchAnalytics(false);
  }, [fetchAnalytics]);

  const handleOpenWallpaper = (item: WallpaperRankItem) => {
    const match = wallpapers.find((w) => w.id === item.id);
    if (match) {
      setSelectedWallpaper(match);
    } else {
      showToast({
        type: 'info',
        title: item.title,
        message: `${item.width}×${item.height} · ${formatNum(item.views)} views · ${formatNum(item.downloads)} downloads`,
      });
    }
  };

  const handlePruneLogs = async () => {
    setPruning(true);
    try {
      const res = await fetch('/api/admin/analytics/prune', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ days: 90 }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Failed to prune analytics logs');
      }
      showToast({
        type: 'success',
        title: 'Analytics Logs Pruned',
        message: `Removed ${formatNum(json.deletedCount)} event rows older than 90 days.`,
      });
      setConfirmPrune(false);
      fetchAnalytics(true);
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Prune Failed',
        message: err?.message || 'Could not prune analytics logs.',
      });
    } finally {
      setPruning(false);
    }
  };

  const handleExportCsv = () => {
    if (!data) return;
    const rows: string[][] = [
      ['mydesktop.club Analytics Export', data.generatedAt, `Range: ${data.range}`, `Include Bots: ${data.includeBots}`],
      [],
      ['SUMMARY METRICS', 'Value'],
      ['Page Views (Period)', String(data.traffic.pageViews)],
      ['Unique Visitors (Period)', String(data.traffic.uniqueVisitors)],
      ['Unique Sessions (Period)', String(data.traffic.uniqueSessions)],
      ['Wallpaper Views (Period Events)', String(data.traffic.wallpaperViewsInPeriod)],
      ['Wallpaper Downloads (Period Events)', String(data.traffic.wallpaperDownloadsInPeriod)],
      ['Bot Crawls (Period)', String(data.traffic.botRequestsInPeriod)],
      ['Approved Wallpapers (All-Time)', String(data.catalog.approvedCount)],
      ['AI Wallpapers (Approved)', String(data.catalog.aiCount)],
      ['Classic Wallpapers (Approved)', String(data.catalog.classicCount)],
      ['Total Gallery Views (All-Time)', String(data.catalog.totalViewsAllTime)],
      ['Total Downloads (All-Time)', String(data.catalog.totalDownloadsAllTime)],
      ['Total Favorites (All-Time)', String(data.catalog.totalFavoritesAllTime)],
      ['Registered Members', String(data.communityAndRevenue.users.totalUsers)],
      ['Live Stripe Revenue (USD)', formatUsd(data.communityAndRevenue.credits.liveRevenueCents)],
      ['Disk Uploads Size (MB)', String(data.storage.totalUploadsSizeMb)],
      ['SQLite DB Size (MB)', String(data.storage.dbSizeMb)],
      [],
      ['TIME SERIES', 'Page Views', 'Unique Visitors', 'Wallpaper Views', 'Downloads', 'AI Generations'],
      ...data.traffic.timeSeries.map((b) => [
        b.key,
        String(b.pageViews),
        String(b.uniqueVisitors),
        String(b.wallpaperViews),
        String(b.wallpaperDownloads),
        String(b.aiGenerations),
      ]),
      [],
      ['TOP CATEGORIES', 'Wallpapers', 'Views', 'Downloads', 'Favorites'],
      ...data.catalog.topCategories.map((c) => [
        c.name,
        String(c.count),
        String(c.views),
        String(c.downloads),
        String(c.favorites),
      ]),
    ];

    const csvContent = rows
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mydesktop-analytics-${data.range}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast({
      type: 'success',
      title: 'Analytics CSV Exported',
      message: `Saved ${data.range.toUpperCase()} verified metrics snapshot.`,
    });
  };

  // Design tokens strictly separated for Light & Dark modes
  const cardCls = isLight
    ? 'bg-white border border-slate-200 rounded-[10px]'
    : 'bg-[#070B14]/90 border border-white/10 rounded-[10px]';
  const subSurfaceCls = isLight
    ? 'bg-slate-50 border border-slate-200/80 rounded-[8px]'
    : 'bg-[#0B1221]/80 border border-white/10 rounded-[8px]';
  const headingCls = isLight ? 'text-slate-900' : 'text-[#F5F5F7]';
  const mutedCls = isLight ? 'text-slate-500' : 'text-slate-400';
  const bodyCls = isLight ? 'text-slate-700' : 'text-slate-300';
  const dividerCls = isLight ? 'border-slate-200' : 'border-white/10';
  const rowHoverCls = isLight ? 'hover:bg-slate-50' : 'hover:bg-white/[0.03]';
  const btnSecondaryCls = isLight
    ? 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900'
    : 'bg-[#0B1221] border border-white/15 text-slate-200 hover:bg-white/10 hover:text-white';

  // Chart calculations (SVG viewBox 760 x 230)
  const chartData = data?.traffic.timeSeries || [];
  const hasAnyChartActivity = useMemo(
    () =>
      chartData.some(
        (pt) =>
          pt.pageViews > 0 ||
          pt.uniqueVisitors > 0 ||
          pt.wallpaperViews > 0 ||
          pt.wallpaperDownloads > 0
      ),
    [chartData]
  );

  const chartSvg = useMemo(() => {
    const W = 760;
    const H = 220;
    const padL = 42;
    const padR = 16;
    const padT = 16;
    const padB = 30;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const maxVal = Math.max(
      4,
      ...chartData.map((d) => Math.max(d.pageViews, d.wallpaperViews, d.uniqueVisitors, d.wallpaperDownloads))
    );
    const niceMax = Math.ceil(maxVal / 4) * 4;

    const count = chartData.length;
    const xAt = (i: number) =>
      count <= 1 ? padL + innerW / 2 : padL + (i / (count - 1)) * innerW;
    const yAt = (val: number) => padT + innerH - (val / niceMax) * innerH;

    const buildLine = (getter: (d: (typeof chartData)[number]) => number) =>
      chartData.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(getter(d)).toFixed(1)}`).join(' ');

    const buildArea = (getter: (d: (typeof chartData)[number]) => number) => {
      if (chartData.length === 0) return '';
      const line = buildLine(getter);
      const lastX = xAt(chartData.length - 1).toFixed(1);
      const firstX = xAt(0).toFixed(1);
      const baseY = (padT + innerH).toFixed(1);
      return `${line} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
    };

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      val: Math.round(niceMax * t),
      y: padT + innerH - t * innerH,
    }));

    const xLabelStep = count <= 8 ? 1 : count <= 15 ? 2 : count <= 31 ? 5 : 12;

    return {
      W,
      H,
      padL,
      padR,
      padT,
      padB,
      innerW,
      innerH,
      xAt,
      yAt,
      yTicks,
      xLabelStep,
      pvLine: buildLine((d) => d.pageViews),
      pvArea: buildArea((d) => d.pageViews),
      wpViewLine: buildLine((d) => d.wallpaperViews),
      dlLine: buildLine((d) => d.wallpaperDownloads),
      uvLine: buildLine((d) => d.uniqueVisitors),
    };
  }, [chartData]);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className={`${cardCls} p-5 animate-pulse space-y-4`}>
          <div className={`h-6 w-64 rounded ${isLight ? 'bg-slate-200' : 'bg-white/10'}`} />
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className={`h-24 rounded-[8px] ${isLight ? 'bg-slate-100' : 'bg-white/5'}`} />
            ))}
          </div>
          <div className={`h-60 rounded-[8px] ${isLight ? 'bg-slate-100' : 'bg-white/5'}`} />
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className={`${cardCls} p-8 text-center space-y-3`}>
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
        <h3 className={`text-sm font-bold ${headingCls}`}>Failed to Load Live Analytics</h3>
        <p className={`text-xs ${mutedCls} max-w-md mx-auto`}>{error}</p>
        <button
          type="button"
          onClick={() => fetchAnalytics(false)}
          className="px-4 py-2 rounded-[8px] bg-[#0A84FF] hover:bg-[#0070E0] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry Query</span>
        </button>
      </div>
    );
  }

  if (!data) return null;

  const pvDelta = computeDeltaPct(data.traffic.pageViews, data.traffic.previousPeriod?.pageViews);
  const wpvDelta = computeDeltaPct(data.traffic.wallpaperViewsInPeriod, data.traffic.previousPeriod?.wallpaperViews);
  const dlDelta = computeDeltaPct(data.traffic.wallpaperDownloadsInPeriod, data.traffic.previousPeriod?.wallpaperDownloads);

  const activeLeaderboard = data.catalog.topWallpapers[leaderboardTab] || [];

  const totalHumanDeviceEvents = data.traffic.deviceBreakdown.reduce((s, d) => s + d.count, 0);
  const totalHumanBrowserEvents = data.traffic.browserBreakdown.reduce((s, b) => s + b.count, 0);

  return (
    <div className="space-y-4">
      {/* ============================================================ */}
      {/* TOP CONTROL BAR: TITLE, TRACKING WINDOW, FILTERS & EXPORT    */}
      {/* ============================================================ */}
      <div className={`${cardCls} p-4 sm:p-5`}>
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className={`w-8 h-8 rounded-[8px] flex items-center justify-center border ${isLight ? 'bg-blue-50 border-blue-200 text-blue-600' : 'bg-[#0A84FF]/15 border-[#0A84FF]/30 text-[#409CFF]'}`}>
                <BarChart3 className="w-4 h-4" />
              </div>
              <h2 className={`text-base font-bold tracking-tight ${headingCls}`}>
                Live Platform Analytics
              </h2>
            </div>
            <p className={`text-xs ${mutedCls} font-mono tabular-nums`}>
              Verified SQLite &amp; Disk Telemetry ·{' '}
              {data.trackingWindow.isEventLogPopulated
                ? `Event log active since ${formatDateShort(data.trackingWindow.earliestEventAt)} (${formatNum(data.trackingWindow.totalRecordedEvents)} events)`
                : 'Event logging armed (awaiting new visitor activity)'}
              {' '}· Updated {formatDateShort(data.generatedAt)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Timeframe Segmented Control */}
            <div
              className={`inline-flex items-center p-0.5 rounded-[8px] border ${
                isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0B1221] border-white/10'
              }`}
              role="group"
              aria-label="Analytics timeframe"
            >
              {(
                [
                  { id: '24h', label: '24H' },
                  { id: '7d', label: '7D' },
                  { id: '30d', label: '30D' },
                  { id: '90d', label: '90D' },
                  { id: 'all', label: 'All Time' },
                ] as const
              ).map((opt) => {
                const active = range === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRange(opt.id)}
                    className={`px-2.5 py-1.5 rounded-[6px] text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0A84FF] text-white shadow-sm'
                        : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Human vs Include Bots Segmented Toggle */}
            <div
              className={`inline-flex items-center p-0.5 rounded-[8px] border ${
                isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0B1221] border-white/10'
              }`}
            >
              <button
                type="button"
                onClick={() => setIncludeBots(false)}
                className={`px-2.5 py-1.5 rounded-[6px] text-xs font-semibold transition-colors cursor-pointer ${
                  !includeBots
                    ? 'bg-[#0A84FF] text-white shadow-sm'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Humans Only
              </button>
              <button
                type="button"
                onClick={() => setIncludeBots(true)}
                className={`px-2.5 py-1.5 rounded-[6px] text-xs font-semibold transition-colors cursor-pointer ${
                  includeBots
                    ? 'bg-[#0A84FF] text-white shadow-sm'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                + Bots ({formatNum(data.traffic.botRequestsInPeriod)})
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${btnSecondaryCls}`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => fetchAnalytics(true)}
              disabled={refreshing}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${btnSecondaryCls}`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* ROW 1: 6 CORE KPI CARDS (ALL REAL NUMBERS, TABULAR NUMERALS) */}
      {/* ============================================================ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {/* KPI 1: Page Views & Unique Visitors */}
        <div className={`${cardCls} p-4 flex flex-col justify-between`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedCls}`}>
              Page Views ({range.toUpperCase()})
            </span>
            <Globe className={`w-4 h-4 ${isLight ? 'text-blue-600' : 'text-[#409CFF]'}`} />
          </div>
          <div className="mt-2">
            <div className={`text-2xl font-bold font-mono tabular-nums ${headingCls}`}>
              {formatNum(data.traffic.pageViews)}
            </div>
            <div className={`mt-1 text-[11px] font-mono tabular-nums flex items-center justify-between gap-2 ${mutedCls}`}>
              <span>{formatNum(data.traffic.uniqueVisitors)} unique visitors</span>
              {pvDelta !== null && (
                <span className={`inline-flex items-center gap-0.5 font-semibold ${pvDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {pvDelta >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  {pvDelta > 0 ? `+${pvDelta}%` : `${pvDelta}%`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* KPI 2: Catalog Views (All-time + Period) */}
        <div className={`${cardCls} p-4 flex flex-col justify-between`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedCls}`}>
              Wallpaper Views
            </span>
            <Eye className={`w-4 h-4 ${isLight ? 'text-sky-600' : 'text-sky-400'}`} />
          </div>
          <div className="mt-2">
            <div className={`text-2xl font-bold font-mono tabular-nums ${headingCls}`}>
              {formatNum(data.catalog.totalViewsAllTime)}
            </div>
            <div className={`mt-1 text-[11px] font-mono tabular-nums flex items-center justify-between gap-2 ${mutedCls}`}>
              <span>{formatNum(data.traffic.wallpaperViewsInPeriod)} in period</span>
              {wpvDelta !== null && (
                <span className={`font-semibold ${wpvDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {wpvDelta > 0 ? `+${wpvDelta}%` : `${wpvDelta}%`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* KPI 3: Downloads & Conversion */}
        <div className={`${cardCls} p-4 flex flex-col justify-between`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedCls}`}>
              Downloads (All-Time)
            </span>
            <Download className={`w-4 h-4 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
          </div>
          <div className="mt-2">
            <div className={`text-2xl font-bold font-mono tabular-nums ${headingCls}`}>
              {formatNum(data.catalog.totalDownloadsAllTime)}
            </div>
            <div className={`mt-1 text-[11px] font-mono tabular-nums flex items-center justify-between gap-2 ${mutedCls}`}>
              <span>{formatNum(data.traffic.wallpaperDownloadsInPeriod)} in period · {data.catalog.downloadPerViewRate}%</span>
              {dlDelta !== null && (
                <span className={`font-semibold ${dlDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {dlDelta > 0 ? `+${dlDelta}%` : `${dlDelta}%`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* KPI 4: Approved Vault Size (AI vs Classic) */}
        <div className={`${cardCls} p-4 flex flex-col justify-between`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedCls}`}>
              Approved Vault
            </span>
            <ImageIcon className={`w-4 h-4 ${isLight ? 'text-purple-600' : 'text-purple-400'}`} />
          </div>
          <div className="mt-2">
            <div className={`text-2xl font-bold font-mono tabular-nums ${headingCls}`}>
              {formatNum(data.catalog.approvedCount)}
            </div>
            <div className={`mt-1 text-[11px] font-mono tabular-nums ${mutedCls}`}>
              {formatNum(data.catalog.aiCount)} AI · {formatNum(data.catalog.classicCount)} Classic · {formatNum(data.catalog.pendingCount)} pending
            </div>
          </div>
        </div>

        {/* KPI 5: Registered Members */}
        <div className={`${cardCls} p-4 flex flex-col justify-between`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedCls}`}>
              Members
            </span>
            <Users className={`w-4 h-4 ${isLight ? 'text-amber-600' : 'text-amber-400'}`} />
          </div>
          <div className="mt-2">
            <div className={`text-2xl font-bold font-mono tabular-nums ${headingCls}`}>
              {formatNum(data.communityAndRevenue.users.totalUsers)}
            </div>
            <div className={`mt-1 text-[11px] font-mono tabular-nums ${mutedCls}`}>
              {formatNum(data.communityAndRevenue.users.newUsersInPeriod)} in period · {formatNum(data.communityAndRevenue.users.emailVerifiedCount)} verified
            </div>
          </div>
        </div>

        {/* KPI 6: Real Revenue & Credits */}
        <div className={`${cardCls} p-4 flex flex-col justify-between`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedCls}`}>
              Stripe Revenue
            </span>
            <DollarSign className={`w-4 h-4 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
          </div>
          <div className="mt-2">
            <div className={`text-2xl font-bold font-mono tabular-nums ${headingCls}`}>
              {formatUsd(data.communityAndRevenue.credits.liveRevenueCents)}
            </div>
            <div className={`mt-1 text-[11px] font-mono tabular-nums ${mutedCls}`}>
              {formatNum(data.communityAndRevenue.credits.paidPurchaseCount)} paid · {formatNum(data.communityAndRevenue.credits.demoPurchaseCount)} sandbox · {formatNum(data.communityAndRevenue.credits.totalSpentCredits)} cr spent
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* ROW 2: TRAFFIC & ENGAGEMENT TIME-SERIES CHART                */}
      {/* ============================================================ */}
      <div className={`${cardCls} p-4 sm:p-5 space-y-3`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className={`text-sm font-bold ${headingCls}`}>
              Traffic &amp; Wallpaper Engagement Over Time ({data.granularity === 'hourly' ? 'Hourly UTC' : 'Daily UTC'})
            </h3>
            <p className={`text-xs ${mutedCls}`}>
              Live event telemetry recorded from visitors, wallpaper inspections, downloads, and search engine bots.
            </p>
          </div>
          <div className={`flex flex-wrap items-center gap-4 text-xs font-medium ${bodyCls}`}>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0A84FF]" />
              Page Views
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-purple-500" />
              Wallpaper Views
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              Downloads
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
              Unique Visitors
            </span>
          </div>
        </div>

        {!hasAnyChartActivity ? (
          <div className={`${subSurfaceCls} p-8 text-center space-y-2`}>
            <Clock className={`w-6 h-6 mx-auto ${mutedCls}`} />
            <p className={`text-xs font-semibold ${headingCls}`}>
              No live visitor events captured inside the {range.toUpperCase()} window yet
            </p>
            <p className={`text-xs ${mutedCls} max-w-lg mx-auto leading-relaxed`}>
              Real-time event logging begins accumulating as visitors browse pages, inspect wallpapers, search, use interactive tools, and trigger crawler visits. All-time catalog totals above remain 100% populated from your SQLite database.
            </p>
          </div>
        ) : (
          <div className="relative w-full">
            <svg
              viewBox={`0 0 ${chartSvg.W} ${chartSvg.H}`}
              className="w-full h-56 select-none overflow-visible"
              onMouseLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id="mywpPvAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0A84FF" stopOpacity={isLight ? '0.18' : '0.28'} />
                  <stop offset="100%" stopColor="#0A84FF" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Y Grid Lines */}
              {chartSvg.yTicks.map((tick, idx) => (
                <g key={idx}>
                  <line
                    x1={chartSvg.padL}
                    x2={chartSvg.W - chartSvg.padR}
                    y1={tick.y}
                    y2={tick.y}
                    stroke={isLight ? '#E2E8F0' : 'rgba(255,255,255,0.08)'}
                    strokeDasharray={idx === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={chartSvg.padL - 8}
                    y={tick.y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                    fill={isLight ? '#64748B' : '#94A3B8'}
                  >
                    {tick.val}
                  </text>
                </g>
              ))}

              {/* Area & Lines */}
              {chartSvg.pvArea && <path d={chartSvg.pvArea} fill="url(#mywpPvAreaGrad)" />}
              {chartSvg.uvLine && (
                <path d={chartSvg.uvLine} fill="none" stroke="#F59E0B" strokeWidth="1.75" strokeDasharray="4 3" />
              )}
              {chartSvg.wpViewLine && (
                <path d={chartSvg.wpViewLine} fill="none" stroke="#A855F7" strokeWidth="2" />
              )}
              {chartSvg.dlLine && (
                <path d={chartSvg.dlLine} fill="none" stroke="#10B981" strokeWidth="2" />
              )}
              {chartSvg.pvLine && (
                <path d={chartSvg.pvLine} fill="none" stroke="#0A84FF" strokeWidth="2.5" />
              )}

              {/* X Axis Labels */}
              {chartData.map((pt, i) => {
                if (i % chartSvg.xLabelStep !== 0 && i !== chartData.length - 1) return null;
                return (
                  <text
                    key={pt.key}
                    x={chartSvg.xAt(i)}
                    y={chartSvg.H - 6}
                    textAnchor="middle"
                    fontSize="10"
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                    fill={isLight ? '#64748B' : '#94A3B8'}
                  >
                    {pt.label}
                  </text>
                );
              })}

              {/* Hover Crosshair & Interactive Columns */}
              {hoverIdx !== null && chartData[hoverIdx] && (
                <g>
                  <line
                    x1={chartSvg.xAt(hoverIdx)}
                    x2={chartSvg.xAt(hoverIdx)}
                    y1={chartSvg.padT}
                    y2={chartSvg.padT + chartSvg.innerH}
                    stroke={isLight ? '#94A3B8' : 'rgba(255,255,255,0.28)'}
                    strokeDasharray="3 3"
                  />
                  <circle cx={chartSvg.xAt(hoverIdx)} cy={chartSvg.yAt(chartData[hoverIdx].pageViews)} r="4" fill="#0A84FF" />
                  <circle cx={chartSvg.xAt(hoverIdx)} cy={chartSvg.yAt(chartData[hoverIdx].wallpaperViews)} r="3.5" fill="#A855F7" />
                  <circle cx={chartSvg.xAt(hoverIdx)} cy={chartSvg.yAt(chartData[hoverIdx].wallpaperDownloads)} r="3.5" fill="#10B981" />
                </g>
              )}

              {chartData.map((pt, i) => {
                const colW = chartData.length > 0 ? chartSvg.innerW / chartData.length : chartSvg.innerW;
                const cx = chartSvg.xAt(i);
                return (
                  <rect
                    key={pt.key}
                    x={cx - colW / 2}
                    y={chartSvg.padT}
                    width={Math.max(8, colW)}
                    height={chartSvg.innerH}
                    fill="transparent"
                    onMouseEnter={() => setHoverIdx(i)}
                  />
                );
              })}
            </svg>

            {/* Hover Readout Strip */}
            <div className={`mt-2 px-3 py-2 rounded-[8px] flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums ${subSurfaceCls}`}>
              {hoverIdx !== null && chartData[hoverIdx] ? (
                <>
                  <span className={`font-bold ${headingCls}`}>{chartData[hoverIdx].key}</span>
                  <div className="flex flex-wrap items-center gap-4">
                    <span className={isLight ? 'text-blue-700' : 'text-[#409CFF]'}>
                      Page Views: {formatNum(chartData[hoverIdx].pageViews)}
                    </span>
                    <span className={isLight ? 'text-amber-700' : 'text-amber-400'}>
                      Unique Visitors: {formatNum(chartData[hoverIdx].uniqueVisitors)}
                    </span>
                    <span className={isLight ? 'text-purple-700' : 'text-purple-400'}>
                      Wallpaper Views: {formatNum(chartData[hoverIdx].wallpaperViews)}
                    </span>
                    <span className={isLight ? 'text-emerald-700' : 'text-emerald-400'}>
                      Downloads: {formatNum(chartData[hoverIdx].wallpaperDownloads)}
                    </span>
                    <span className={mutedCls}>
                      AI Studio Gen: {formatNum(chartData[hoverIdx].aiGenerations)}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <span className={mutedCls}>Hover over chart columns to inspect exact bucket counts</span>
                  <div className={`flex flex-wrap items-center gap-4 ${bodyCls}`}>
                    <span>Pages/Session: {data.traffic.pagesPerSession}</span>
                    <span>Sessions: {formatNum(data.traffic.uniqueSessions)}</span>
                    <span>Searches: {formatNum(data.traffic.searchesInPeriod)}</span>
                    <span>AI Creations: {formatNum(data.traffic.aiGenerationsInPeriod)}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* ROW 3: TOP PERFORMING WALLPAPERS + RESOLUTION / ORIENTATION  */}
      {/* ============================================================ */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Top Wallpapers Leaderboard (7 cols) */}
        <div className={`${cardCls} xl:col-span-7 p-4 sm:p-5 space-y-3`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className={`text-sm font-bold ${headingCls}`}>Top Performing Wallpapers</h3>
              <p className={`text-xs ${mutedCls}`}>
                Click any wallpaper row to open its full-screen preview and metadata inspector.
              </p>
            </div>
            <div
              className={`inline-flex items-center p-0.5 rounded-[8px] border self-start sm:self-auto ${
                isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0B1221] border-white/10'
              }`}
            >
              {(
                [
                  { id: 'byViews', label: 'Views' },
                  { id: 'byDownloads', label: 'Downloads' },
                  { id: 'byFavorites', label: 'Favorites' },
                  { id: 'byRating', label: 'Rated' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLeaderboardTab(tab.id)}
                  className={`px-2.5 py-1 rounded-[6px] text-[11px] font-semibold transition-colors cursor-pointer ${
                    leaderboardTab === tab.id
                      ? 'bg-[#0A84FF] text-white'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {activeLeaderboard.length === 0 ? (
            <div className={`${subSurfaceCls} p-6 text-center text-xs ${mutedCls}`}>
              No wallpapers match this leaderboard ranking yet.
            </div>
          ) : (
            <div className={`divide-y ${dividerCls} overflow-x-auto`}>
              {activeLeaderboard.map((wp, idx) => (
                <button
                  key={wp.id}
                  type="button"
                  onClick={() => handleOpenWallpaper(wp)}
                  className={`w-full py-2.5 px-2 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer rounded-[6px] ${rowHoverCls}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-5 text-xs font-mono tabular-nums font-bold shrink-0 ${mutedCls}`}>
                      #{idx + 1}
                    </span>
                    <img
                      src={resolveWallpaperImageUrl(wp.thumbnail)}
                      alt={wp.title}
                      loading="lazy"
                      className={`w-14 h-9 rounded-[6px] object-cover shrink-0 border ${dividerCls}`}
                    />
                    <div className="min-w-0">
                      <div className={`text-xs font-semibold truncate flex items-center gap-1.5 ${headingCls}`}>
                        <span className="truncate">{wp.title}</span>
                        <ExternalLink className={`w-3 h-3 shrink-0 opacity-60 ${mutedCls}`} />
                      </div>
                      <div className={`text-[11px] font-mono tabular-nums truncate ${mutedCls}`}>
                        {wp.resolutionTier || `${wp.width}×${wp.height}`} · {wp.isAi ? 'AI Studio' : 'Classic'} · by {wp.uploaderName}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 shrink-0 text-xs font-mono tabular-nums">
                    <div className="text-right">
                      <div className={`font-bold ${headingCls}`}>{formatNum(wp.views)}</div>
                      <div className={`text-[10px] ${mutedCls}`}>views</div>
                    </div>
                    <div className="text-right">
                      <div className={`font-bold ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                        {formatNum(wp.downloads)}
                      </div>
                      <div className={`text-[10px] ${mutedCls}`}>downloads</div>
                    </div>
                    <div className="text-right hidden sm:block">
                      <div className={`font-bold ${headingCls}`}>{formatNum(wp.favorites)}</div>
                      <div className={`text-[10px] ${mutedCls}`}>favs</div>
                    </div>
                    <div className="text-right hidden md:block">
                      <div className={`font-bold ${isLight ? 'text-amber-700' : 'text-amber-400'}`}>
                        {wp.ratingAvg.toFixed(1)}★
                      </div>
                      <div className={`text-[10px] ${mutedCls}`}>({wp.ratingCount})</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Catalog Composition: Resolution Tiers, Orientations, Safety (5 cols) */}
        <div className={`${cardCls} xl:col-span-5 p-4 sm:p-5 space-y-5`}>
          <div>
            <h3 className={`text-sm font-bold ${headingCls}`}>Catalog Resolution &amp; Format Mix</h3>
            <p className={`text-xs ${mutedCls}`}>
              Distribution across {formatNum(data.catalog.approvedCount)} approved wallpapers · {formatMb(data.catalog.totalCatalogSizeMb)} indexed catalog weight
            </p>
          </div>

          {/* Resolution Tiers */}
          <div className="space-y-2">
            <div className={`text-[11px] font-semibold uppercase tracking-wider ${mutedCls}`}>
              Resolution Tiers
            </div>
            {data.catalog.resolutionTiers.map((rt) => (
              <div key={rt.tier} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className={`font-semibold ${bodyCls}`}>{rt.tier}</span>
                  <span className={mutedCls}>
                    {formatNum(rt.count)} · {rt.percent}%
                  </span>
                </div>
                <div className={`h-1.5 rounded-full overflow-hidden ${isLight ? 'bg-slate-100' : 'bg-white/10'}`}>
                  <div
                    className="h-full rounded-full bg-[#0A84FF]"
                    style={{ width: `${Math.min(100, Math.max(2, rt.percent))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Orientations */}
          <div className={`pt-3 border-t ${dividerCls} space-y-2`}>
            <div className={`text-[11px] font-semibold uppercase tracking-wider ${mutedCls}`}>
              Aspect Orientations
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {data.catalog.orientations.map((or) => (
                <div key={or.orientation} className={`${subSurfaceCls} p-2.5`}>
                  <div className={`text-[11px] font-semibold truncate ${bodyCls}`}>{or.orientation}</div>
                  <div className={`text-sm font-bold font-mono tabular-nums mt-0.5 ${headingCls}`}>
                    {formatNum(or.count)} <span className={`text-[11px] font-normal ${mutedCls}`}>({or.percent}%)</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Safety & Quality Audit Summary */}
          <div className={`pt-3 border-t ${dividerCls} grid grid-cols-3 gap-2 text-xs font-mono tabular-nums`}>
            <div className={`${subSurfaceCls} p-2.5`}>
              <div className={`text-[10px] uppercase ${mutedCls}`}>SFW / 18+</div>
              <div className={`font-bold mt-0.5 ${headingCls}`}>
                {formatNum(data.catalog.sfwCount)} / {formatNum(data.catalog.nsfwCount)}
              </div>
            </div>
            <div className={`${subSurfaceCls} p-2.5`}>
              <div className={`text-[10px] uppercase ${mutedCls}`}>Watermark Clean</div>
              <div className={`font-bold mt-0.5 ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                {formatNum(data.catalog.cleanWatermarkCount)}
              </div>
            </div>
            <div className={`${subSurfaceCls} p-2.5`}>
              <div className={`text-[10px] uppercase ${mutedCls}`}>Flagged / Dupes</div>
              <div className={`font-bold mt-0.5 ${data.catalog.flaggedWatermarkCount + data.catalog.duplicateFlaggedCount > 0 ? 'text-amber-500' : headingCls}`}>
                {formatNum(data.catalog.flaggedWatermarkCount)} / {formatNum(data.catalog.duplicateFlaggedCount)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* ROW 4: TOP CATEGORIES PERFORMANCE TABLE                      */}
      {/* ============================================================ */}
      <div className={`${cardCls} p-4 sm:p-5 space-y-3`}>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className={`text-sm font-bold ${headingCls}`}>Top Categories Breakdown</h3>
            <p className={`text-xs ${mutedCls}`}>
              All-time catalog volume, views, downloads, and favorites grouped by category.
            </p>
          </div>
          <span className={`text-xs font-mono tabular-nums ${mutedCls}`}>
            Avg {data.catalog.avgViewsPerWallpaper} views / wallpaper
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className={`border-b ${dividerCls} ${mutedCls} text-[11px] uppercase tracking-wider`}>
                <th className="py-2 pr-4 font-semibold">Category</th>
                <th className="py-2 px-3 font-semibold text-right">Wallpapers</th>
                <th className="py-2 px-3 font-semibold text-right">AI / Classic</th>
                <th className="py-2 px-3 font-semibold text-right">Total Views</th>
                <th className="py-2 px-3 font-semibold text-right">Downloads</th>
                <th className="py-2 pl-3 font-semibold text-right">Favorites</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${dividerCls} font-mono tabular-nums`}>
              {data.catalog.topCategories.map((cat) => (
                <tr key={cat.id} className={rowHoverCls}>
                  <td className={`py-2.5 pr-4 font-sans font-semibold ${headingCls}`}>{cat.name}</td>
                  <td className={`py-2.5 px-3 text-right font-bold ${headingCls}`}>{formatNum(cat.count)}</td>
                  <td className={`py-2.5 px-3 text-right ${mutedCls}`}>
                    {formatNum(cat.aiCount)} / {formatNum(cat.classicCount)}
                  </td>
                  <td className={`py-2.5 px-3 text-right ${bodyCls}`}>{formatNum(cat.views)}</td>
                  <td className={`py-2.5 px-3 text-right ${isLight ? 'text-emerald-700 font-semibold' : 'text-emerald-400 font-semibold'}`}>
                    {formatNum(cat.downloads)}
                  </td>
                  <td className={`py-2.5 pl-3 text-right ${bodyCls}`}>{formatNum(cat.favorites)}</td>
                </tr>
              ))}
              {data.catalog.topCategories.length === 0 && (
                <tr>
                  <td colSpan={6} className={`py-6 text-center font-sans ${mutedCls}`}>
                    No categorized approved wallpapers found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ============================================================ */}
      {/* ROW 5: AUDIENCE, SEARCHES, TOOLS, DEVICES & BOT CRAWLERS     */}
      {/* ============================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Card A: Top Pages & External Referrers */}
        <div className={`${cardCls} p-4 sm:p-5 space-y-4`}>
          <div>
            <h3 className={`text-sm font-bold ${headingCls}`}>Top Visited Routes</h3>
            <p className={`text-xs ${mutedCls}`}>Routes recorded in {range.toUpperCase()} window</p>
          </div>
          {data.traffic.topPaths.length === 0 ? (
            <p className={`text-xs ${mutedCls}`}>No page visits logged in this timeframe yet.</p>
          ) : (
            <div className={`divide-y ${dividerCls} text-xs font-mono tabular-nums`}>
              {data.traffic.topPaths.slice(0, 7).map((p) => (
                <div key={p.path} className="py-2 flex items-center justify-between gap-2">
                  <span className={`truncate ${bodyCls}`}>{p.path}</span>
                  <span className={`shrink-0 font-semibold ${headingCls}`}>
                    {formatNum(p.views)} <span className={`font-normal ${mutedCls}`}>({formatNum(p.uniqueVisitors)} uniq)</span>
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className={`pt-3 border-t ${dividerCls} space-y-2`}>
            <h4 className={`text-xs font-bold uppercase tracking-wider ${mutedCls}`}>
              External Referrer Domains
            </h4>
            {data.traffic.topReferrers.length === 0 ? (
              <p className={`text-xs ${mutedCls}`}>No external referrers logged in this timeframe.</p>
            ) : (
              <div className={`divide-y ${dividerCls} text-xs font-mono tabular-nums`}>
                {data.traffic.topReferrers.slice(0, 6).map((r) => (
                  <div key={r.domain} className="py-1.5 flex items-center justify-between gap-2">
                    <span className={`truncate ${bodyCls}`}>{r.domain}</span>
                    <span className={`font-semibold ${headingCls}`}>{formatNum(r.visits)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Card B: Search Queries & Interactive Tools */}
        <div className={`${cardCls} p-4 sm:p-5 space-y-4`}>
          <div>
            <h3 className={`text-sm font-bold flex items-center gap-1.5 ${headingCls}`}>
              <Search className="w-3.5 h-3.5 text-[#0A84FF]" />
              <span>Top Search Queries</span>
            </h3>
            <p className={`text-xs ${mutedCls}`}>Real search terms entered by visitors</p>
          </div>
          {data.traffic.topSearches.length === 0 ? (
            <p className={`text-xs ${mutedCls}`}>No gallery searches recorded in this timeframe.</p>
          ) : (
            <div className={`divide-y ${dividerCls} text-xs`}>
              {data.traffic.topSearches.slice(0, 7).map((s) => (
                <div key={s.query} className="py-2 flex items-center justify-between gap-2">
                  <span className={`truncate font-medium ${bodyCls}`}>&ldquo;{s.query}&rdquo;</span>
                  <span className={`font-mono tabular-nums font-semibold ${headingCls}`}>{formatNum(s.count)}</span>
                </div>
              ))}
            </div>
          )}

          <div className={`pt-3 border-t ${dividerCls} space-y-2`}>
            <h4 className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${mutedCls}`}>
              <Wrench className="w-3.5 h-3.5" />
              <span>Interactive Tools &amp; WallScan</span>
            </h4>
            {data.traffic.toolUsage.length === 0 ? (
              <p className={`text-xs ${mutedCls}`}>No interactive tool opens or WallScan actions logged yet.</p>
            ) : (
              <div className={`divide-y ${dividerCls} text-xs`}>
                {data.traffic.toolUsage.slice(0, 8).map((t, i) => (
                  <div key={`${t.eventType}-${t.tool}-${i}`} className="py-1.5 flex items-center justify-between gap-2">
                    <span className={`truncate ${bodyCls}`}>
                      {t.tool}{' '}
                      <span className={`text-[10px] font-mono ${mutedCls}`}>· {t.eventType}</span>
                    </span>
                    <span className={`font-mono tabular-nums font-semibold ${headingCls}`}>{formatNum(t.count)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Card C: Devices, Browsers & Search Engine Bots */}
        <div className={`${cardCls} p-4 sm:p-5 space-y-4`}>
          <div>
            <h3 className={`text-sm font-bold ${headingCls}`}>Human Devices &amp; Browsers</h3>
            <p className={`text-xs ${mutedCls}`}>Parsed from non-bot HTTP requests</p>
          </div>
          {data.traffic.deviceBreakdown.length === 0 ? (
            <p className={`text-xs ${mutedCls}`}>No human device telemetry recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {data.traffic.deviceBreakdown.map((d) => {
                const pct = totalHumanDeviceEvents > 0 ? Math.round((d.count / totalHumanDeviceEvents) * 1000) / 10 : 0;
                const Icon = d.deviceType === 'mobile' ? Smartphone : d.deviceType === 'tablet' ? Tablet : Monitor;
                return (
                  <div key={d.deviceType} className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className={`inline-flex items-center gap-2 capitalize font-sans font-medium ${bodyCls}`}>
                      <Icon className="w-3.5 h-3.5 text-[#0A84FF]" />
                      {d.deviceType}
                    </span>
                    <span className={headingCls}>
                      {formatNum(d.count)} <span className={mutedCls}>({pct}%)</span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {data.traffic.browserBreakdown.length > 0 && (
            <div className={`pt-2 border-t ${dividerCls} space-y-1.5`}>
              {data.traffic.browserBreakdown.map((b) => {
                const pct = totalHumanBrowserEvents > 0 ? Math.round((b.count / totalHumanBrowserEvents) * 1000) / 10 : 0;
                return (
                  <div key={b.browser} className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className={`font-sans ${bodyCls}`}>{b.browser}</span>
                    <span className={mutedCls}>
                      {formatNum(b.count)} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className={`pt-3 border-t ${dividerCls} space-y-2`}>
            <h4 className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${mutedCls}`}>
              <Bot className="w-3.5 h-3.5 text-amber-500" />
              <span>Search &amp; Social Bot Crawls ({formatNum(data.traffic.botRequestsInPeriod)})</span>
            </h4>
            {data.traffic.botBreakdown.length === 0 ? (
              <p className={`text-xs ${mutedCls}`}>No crawler requests recorded in this window yet.</p>
            ) : (
              <div className={`divide-y ${dividerCls} text-xs font-mono tabular-nums`}>
                {data.traffic.botBreakdown.map((bot) => (
                  <div key={bot.botName} className="py-1.5 flex items-center justify-between">
                    <span className={`font-sans font-medium ${bodyCls}`}>{bot.botName}</span>
                    <span className={`font-semibold ${headingCls}`}>{formatNum(bot.count)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* ROW 6: COMMUNITY, CREDITS LEDGER & DISK STORAGE FOOTPRINT    */}
      {/* ============================================================ */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Credits & Revenue Ledger (7 cols) */}
        <div className={`${cardCls} xl:col-span-7 p-4 sm:p-5 space-y-3`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className={`text-sm font-bold flex items-center gap-1.5 ${headingCls}`}>
                <Sparkles className="w-4 h-4 text-purple-500" />
                <span>AI Credits &amp; Stripe Ledger</span>
              </h3>
              <p className={`text-xs ${mutedCls}`}>
                Live Stripe purchases are separated from sandbox test runs so revenue stays 100% accurate.
              </p>
            </div>
            <div className={`text-xs font-mono tabular-nums ${bodyCls}`}>
              Balance in circulation: <strong className={headingCls}>{formatNum(data.communityAndRevenue.credits.totalBalanceInCirculation)} cr</strong> ({formatNum(data.communityAndRevenue.credits.activeCreditHolders)} users)
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
            <div className={`${subSurfaceCls} p-2.5`}>
              <div className={`text-[10px] uppercase ${mutedCls}`}>Purchased</div>
              <div className={`font-bold mt-0.5 ${headingCls}`}>{formatNum(data.communityAndRevenue.credits.totalPurchasedCredits)} cr</div>
            </div>
            <div className={`${subSurfaceCls} p-2.5`}>
              <div className={`text-[10px] uppercase ${mutedCls}`}>Spent on AI</div>
              <div className={`font-bold mt-0.5 ${headingCls}`}>{formatNum(data.communityAndRevenue.credits.totalSpentCredits)} cr</div>
            </div>
            <div className={`${subSurfaceCls} p-2.5`}>
              <div className={`text-[10px] uppercase ${mutedCls}`}>Admin Gifted</div>
              <div className={`font-bold mt-0.5 ${headingCls}`}>{formatNum(data.communityAndRevenue.credits.totalAdminGiftedCredits)} cr</div>
            </div>
            <div className={`${subSurfaceCls} p-2.5`}>
              <div className={`text-[10px] uppercase ${mutedCls}`}>Paid USD</div>
              <div className={`font-bold mt-0.5 ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                {formatUsd(data.communityAndRevenue.credits.liveRevenueCents)}
              </div>
            </div>
          </div>

          {data.communityAndRevenue.credits.recentTransactions.length === 0 ? (
            <p className={`text-xs ${mutedCls} py-4 text-center`}>No credit transactions recorded in SQLite yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className={`border-b ${dividerCls} ${mutedCls} text-[11px] uppercase tracking-wider`}>
                    <th className="py-2 pr-3 font-semibold">Member</th>
                    <th className="py-2 px-3 font-semibold">Description</th>
                    <th className="py-2 px-3 font-semibold text-right">Credits</th>
                    <th className="py-2 pl-3 font-semibold text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${dividerCls} font-mono tabular-nums`}>
                  {data.communityAndRevenue.credits.recentTransactions.map((tx) => (
                    <tr key={tx.id} className={rowHoverCls}>
                      <td className={`py-2 pr-3 font-sans font-medium ${headingCls}`}>{tx.userName}</td>
                      <td className={`py-2 px-3 font-sans ${bodyCls}`}>
                        {tx.description}
                        {tx.isDemo && (
                          <span className={`ml-1.5 text-[10px] font-mono ${isLight ? 'text-amber-700' : 'text-amber-400'}`}>
                            [Sandbox]
                          </span>
                        )}
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-bold ${
                          tx.amount >= 0
                            ? isLight
                              ? 'text-emerald-700'
                              : 'text-emerald-400'
                            : isLight
                            ? 'text-rose-700'
                            : 'text-rose-400'
                        }`}
                      >
                        {tx.amount > 0 ? `+${tx.amount}` : tx.amount}
                      </td>
                      <td className={`py-2 pl-3 text-right ${mutedCls}`}>{formatDateShort(tx.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Community, Moderation & Disk Storage (5 cols) */}
        <div className={`${cardCls} xl:col-span-5 p-4 sm:p-5 space-y-4`}>
          <div>
            <h3 className={`text-sm font-bold ${headingCls}`}>Community, Moderation &amp; Disk Health</h3>
            <p className={`text-xs ${mutedCls}`}>Direct filesystem stat &amp; community table counts</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className={`${subSurfaceCls} p-3 space-y-1`}>
              <div className={`flex items-center gap-1.5 font-semibold ${bodyCls}`}>
                <MessagesSquare className="w-3.5 h-3.5 text-amber-500" />
                <span>Clubhouse Forum</span>
              </div>
              <div className={`font-mono tabular-nums font-bold text-sm ${headingCls}`}>
                {formatNum(data.communityAndRevenue.forum.totalThreads)} threads · {formatNum(data.communityAndRevenue.forum.totalReplies)} replies
              </div>
              <div className={`font-mono tabular-nums text-[11px] ${mutedCls}`}>
                {formatNum(data.communityAndRevenue.forum.totalForumViews)} forum views · {formatNum(data.communityAndRevenue.forum.totalSubjects)} subjects
              </div>
            </div>

            <div className={`${subSurfaceCls} p-3 space-y-1`}>
              <div className={`flex items-center gap-1.5 font-semibold ${bodyCls}`}>
                <FolderHeart className="w-3.5 h-3.5 text-purple-500" />
                <span>Collections &amp; AI</span>
              </div>
              <div className={`font-mono tabular-nums font-bold text-sm ${headingCls}`}>
                {formatNum(data.communityAndRevenue.collections.totalCollections)} collections
              </div>
              <div className={`font-mono tabular-nums text-[11px] ${mutedCls}`}>
                {formatNum(data.communityAndRevenue.collections.publicCollections)} public · {formatNum(data.communityAndRevenue.aiCharactersCount)} AI characters
              </div>
            </div>

            <div className={`${subSurfaceCls} p-3 space-y-1`}>
              <div className={`flex items-center gap-1.5 font-semibold ${bodyCls}`}>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                <span>Moderation Audit</span>
              </div>
              <div className={`font-mono tabular-nums font-bold text-sm ${headingCls}`}>
                {data.communityAndRevenue.moderation.approvalRate !== null
                  ? `${data.communityAndRevenue.moderation.approvalRate}% approval`
                  : 'No audit decisions'}
              </div>
              <div className={`font-mono tabular-nums text-[11px] ${mutedCls}`}>
                {formatNum(data.communityAndRevenue.moderation.auditApprovedCount)} approved · {formatNum(data.communityAndRevenue.moderation.auditRejectedCount)} rejected
              </div>
            </div>

            <div className={`${subSurfaceCls} p-3 space-y-1`}>
              <div className={`flex items-center gap-1.5 font-semibold ${bodyCls}`}>
                <Users className="w-3.5 h-3.5 text-[#0A84FF]" />
                <span>Member Roles</span>
              </div>
              <div className={`font-mono tabular-nums font-bold text-sm ${headingCls}`}>
                {formatNum(data.communityAndRevenue.users.ageVerifiedCount)} 18+ verified
              </div>
              <div className={`font-mono tabular-nums text-[11px] ${mutedCls}`}>
                {formatNum(data.communityAndRevenue.users.adminCount)} admin · {formatNum(data.communityAndRevenue.users.moderatorCount)} mod · {formatNum(data.communityAndRevenue.users.creatorCount)} creator
              </div>
            </div>
          </div>

          {/* Exact Disk Storage Footprint */}
          <div className={`pt-3 border-t ${dividerCls} space-y-2`}>
            <div className={`text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 ${mutedCls}`}>
              <HardDrive className="w-3.5 h-3.5" />
              <span>Server Disk Footprint (Exact File Sizes)</span>
            </div>
            <div className={`divide-y ${dividerCls} text-xs font-mono tabular-nums`}>
              <div className="py-1.5 flex items-center justify-between">
                <span className={`font-sans ${bodyCls}`}>
                  Full-Res Wallpapers ({formatNum(data.storage.wallpapersFilesCount)} files)
                </span>
                <span className={`font-bold ${headingCls}`}>{formatMb(data.storage.wallpapersSizeMb)}</span>
              </div>
              <div className="py-1.5 flex items-center justify-between">
                <span className={`font-sans ${bodyCls}`}>
                  WebP / Thumbnails ({formatNum(data.storage.thumbnailsFilesCount)} files)
                </span>
                <span className={`font-bold ${headingCls}`}>{formatMb(data.storage.thumbnailsSizeMb)}</span>
              </div>
              <div className="py-1.5 flex items-center justify-between">
                <span className={`font-sans inline-flex items-center gap-1.5 ${bodyCls}`}>
                  <Database className="w-3.5 h-3.5 text-[#0A84FF]" />
                  SQLite Database (mydesktop.db)
                </span>
                <span className={`font-bold ${headingCls}`}>{formatMb(data.storage.dbSizeMb)}</span>
              </div>
            </div>

            {/* Retention / Prune Controls */}
            <div className={`pt-2 flex items-center justify-between gap-2 text-xs`}>
              <span className={`${mutedCls} font-mono tabular-nums`}>
                {formatNum(data.trackingWindow.totalRecordedEvents)} telemetry rows stored
              </span>
              {!confirmPrune ? (
                <button
                  type="button"
                  onClick={() => setConfirmPrune(true)}
                  className={`px-2.5 py-1 rounded-[6px] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${btnSecondaryCls}`}
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Prune &gt; 90d Logs</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={pruning}
                    onClick={handlePruneLogs}
                    className="px-2.5 py-1 rounded-[6px] bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    {pruning ? 'Pruning...' : 'Confirm Prune'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmPrune(false)}
                    className={`px-2 py-1 rounded-[6px] text-[11px] font-semibold cursor-pointer ${btnSecondaryCls}`}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
