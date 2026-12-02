import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Globe,
  Hash,
  Image as ImageIcon,
  ImagePlus,
  ListMusic,
  Loader2,
  Save,
  Search,
  Tags,
  X,
} from 'lucide-react';
import type { AlbumSummary, ArtworkSearchResult, Track } from '../types';
import { api } from '../api';
import { AlbumArt } from './AlbumArt';

interface AlbumEditModalProps {
  album: AlbumSummary;
  tracks: Track[];
  initialTab?: 'details' | 'artwork' | 'tracks';
  onClose: () => void;
  onSaved: (newAlbumKey: string, message: string) => void;
}

interface EditableTrackRow {
  id: number;
  title: string;
  artist: string;
  track_num: string;
  disc_num: string;
}

export const AlbumEditModal: React.FC<AlbumEditModalProps> = ({
  album,
  tracks,
  initialTab = 'details',
  onClose,
  onSaved,
}) => {
  const first = tracks[0];
  const [tab, setTab] = useState<'details' | 'artwork' | 'tracks'>(initialTab);
  const [albumName, setAlbumName] = useState(album.album);
  const [albumArtist, setAlbumArtist] = useState(album.album_artist);
  const [applyArtistToAll, setApplyArtistToAll] = useState(false);
  const [genre, setGenre] = useState(album.genre || first?.genre || '');
  const [year, setYear] = useState(album.year ? String(album.year) : '');
  const [trackTotal, setTrackTotal] = useState(String(first?.track_total || tracks.length || ''));
  const [discTotal, setDiscTotal] = useState(
    String(first?.disc_total || Math.max(1, ...tracks.map((t) => t.disc_num || 1)))
  );
  const [composer, setComposer] = useState(first?.composer || '');
  const [publisher, setPublisher] = useState(first?.publisher || '');
  const [comment, setComment] = useState(first?.comment || '');

  const [rows, setRows] = useState<EditableTrackRow[]>(() =>
    tracks.map((t) => ({
      id: t.id,
      title: t.title,
      artist: t.artist,
      track_num: String(t.track_num || ''),
      disc_num: String(t.disc_num || 1),
    }))
  );

  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [selectedOnlineUrl, setSelectedOnlineUrl] = useState<string | null>(null);
  const [selectedOnlinePreview, setSelectedOnlinePreview] = useState<string | null>(null);
  const [saveCoverFile, setSaveCoverFile] = useState(true);
  const [embedArtInFiles, setEmbedArtInFiles] = useState(true);

  const [artQuery, setArtQuery] = useState(`${album.album_artist} ${album.album}`.trim());
  const [artSearching, setArtSearching] = useState(false);
  const [artResults, setArtResults] = useState<ArtworkSearchResult[]>([]);
  const [artSearchedOnce, setArtSearchedOnce] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const runArtSearch = async (customQuery?: string) => {
    const q = (customQuery ?? artQuery).trim();
    if (!q) return;
    setArtSearching(true);
    setError(null);
    try {
      const res = await api.searchArtwork({
        artist: albumArtist,
        album: albumName,
        q,
      });
      setArtResults(res.results || []);
      setArtSearchedOnce(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Online artwork search failed');
    } finally {
      setArtSearching(false);
    }
  };

  useEffect(() => {
    if (tab === 'artwork' && !artSearchedOnce && !artSearching) {
      void runArtSearch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const handleImagePick = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageBase64(reader.result);
        setSelectedOnlineUrl(null);
        setSelectedOnlinePreview(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAutoNumber = () => {
    const byDisc = new Map<string, number>();
    setRows((prev) =>
      prev.map((row) => {
        const d = row.disc_num.trim() || '1';
        const nextNum = (byDisc.get(d) || 0) + 1;
        byDisc.set(d, nextNum);
        return { ...row, track_num: String(nextNum) };
      })
    );
    if (byDisc.size === 1) {
      setTrackTotal(String(rows.length));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await api.updateAlbumMeta(album.album_key, {
        album: albumName.trim(),
        album_artist: albumArtist.trim(),
        artist: applyArtistToAll ? albumArtist.trim() : undefined,
        apply_artist_to_all: applyArtistToAll,
        genre: genre.trim(),
        year: year.trim() ? Number(year.trim()) : null,
        track_total: Number(trackTotal) || 0,
        disc_total: Number(discTotal) || 0,
        composer: composer.trim(),
        publisher: publisher.trim(),
        comment: comment.trim(),
        track_updates: rows.map((r) => ({
          id: r.id,
          title: r.title.trim(),
          artist: applyArtistToAll ? albumArtist.trim() : r.artist.trim(),
          track_num: Number(r.track_num) || 0,
          disc_num: Number(r.disc_num) || 1,
        })),
        image_base64: imageBase64 || undefined,
        image_url: !imageBase64 && selectedOnlineUrl ? selectedOnlineUrl : undefined,
        save_cover_file: saveCoverFile,
        embed_art_in_files: embedArtInFiles,
      });
      onSaved(res.album_key, res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update album tags');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0D1017] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500';

  const activePreviewSrc = imageBase64 || selectedOnlinePreview;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[860px] max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#121620] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleImagePick(f);
            e.target.value = '';
          }}
        />

        {/* Header */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-slate-200/80 dark:border-white/[0.07] shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-950 dark:text-white">
              Edit Album Tags &amp; Artwork
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {album.album_artist} — {album.album} · Batch editing {tracks.length}{' '}
              {tracks.length === 1 ? 'audio file' : 'audio files'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="px-6 pt-3 flex items-center gap-1 border-b border-slate-200/70 dark:border-white/[0.06] shrink-0">
          {[
            { id: 'details' as const, label: 'Album Details', icon: Tags },
            { id: 'artwork' as const, label: 'Find Artwork Online', icon: Globe },
            { id: 'tracks' as const, label: `Tracks (${rows.length})`, icon: ListMusic },
          ].map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="px-3.5 py-2 rounded-lg text-xs bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/25">
              {error}
            </div>
          )}

          {tab === 'details' && (
            <div className="grid grid-cols-1 md:grid-cols-[184px_1fr] gap-6">
              <div className="space-y-2.5">
                <div className="w-[184px] h-[184px] rounded-xl overflow-hidden shadow-md ring-1 ring-black/10 dark:ring-white/10">
                  {activePreviewSrc ? (
                    <img src={activePreviewSrc} alt="Selected album cover" className="w-full h-full object-cover" />
                  ) : (
                    <AlbumArt
                      artHash={album.art_hash}
                      title={albumName}
                      subtitle={albumArtist}
                      sizeHint="lg"
                      rounded="rounded-none"
                      className="w-full h-full"
                    />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setTab('artwork')}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 transition-colors cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  Search Cover Online
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-100 dark:bg-white/[0.08] text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/[0.14] cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Choose Local Image
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="col-span-2 sm:col-span-4">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Album Title
                  </label>
                  <input
                    type="text"
                    value={albumName}
                    onChange={(e) => setAlbumName(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="col-span-2 sm:col-span-4">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Album Artist
                  </label>
                  <input
                    type="text"
                    value={albumArtist}
                    onChange={(e) => setAlbumArtist(e.target.value)}
                    className={inputCls}
                  />
                  <label className="mt-1.5 inline-flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={applyArtistToAll}
                      onChange={(e) => setApplyArtistToAll(e.target.checked)}
                      className="accent-amber-500"
                    />
                    Also overwrite every track&apos;s Artist field with Album Artist
                  </label>
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Genre</label>
                  <input type="text" value={genre} onChange={(e) => setGenre(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Year</label>
                  <input
                    type="text"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="2024"
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Tracks
                    </label>
                    <input
                      type="text"
                      value={trackTotal}
                      onChange={(e) => setTrackTotal(e.target.value)}
                      className={`${inputCls} font-mono-num`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Discs
                    </label>
                    <input
                      type="text"
                      value={discTotal}
                      onChange={(e) => setDiscTotal(e.target.value)}
                      className={`${inputCls} font-mono-num`}
                    />
                  </div>
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Composer
                  </label>
                  <input
                    type="text"
                    value={composer}
                    onChange={(e) => setComposer(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Record Label / Publisher
                  </label>
                  <input
                    type="text"
                    value={publisher}
                    onChange={(e) => setPublisher(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="col-span-2 sm:col-span-4">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Album Comment
                  </label>
                  <input
                    type="text"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Release edition, pressing, or catalog number"
                    className={inputCls}
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'artwork' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={artQuery}
                    onChange={(e) => setArtQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void runArtSearch();
                      }
                    }}
                    placeholder="Search artist & album name…"
                    className={`${inputCls} pl-8`}
                  />
                </div>
                <button
                  type="button"
                  disabled={artSearching}
                  onClick={() => void runArtSearch()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-50 cursor-pointer"
                >
                  {artSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  Search Online
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-100 dark:bg-white/[0.08] text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/[0.14] cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Upload Local
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-slate-300">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveCoverFile}
                    onChange={(e) => setSaveCoverFile(e.target.checked)}
                    className="accent-amber-500"
                  />
                  Save <code className="font-mono-num text-[11px]">cover.jpg</code> inside album folder
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={embedArtInFiles}
                    onChange={(e) => setEmbedArtInFiles(e.target.checked)}
                    className="accent-amber-500"
                  />
                  Embed cover art into all {tracks.length} audio files
                </label>
              </div>

              {artSearching ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
                  Searching iTunes &amp; Cover Art Archive for high-resolution covers…
                </div>
              ) : artResults.length === 0 ? (
                <div className="py-10 rounded-xl border border-dashed border-slate-300 dark:border-white/12 text-center text-xs text-slate-500 dark:text-slate-400">
                  <ImageIcon className="w-6 h-6 mx-auto mb-2 opacity-50" />
                  No artwork found for that query. Try removing edition tags like &ldquo;Remastered&rdquo; or &ldquo;Deluxe&rdquo;.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  {artResults.map((item) => {
                    const selected = !imageBase64 && selectedOnlineUrl === item.image_url;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setImageBase64(null);
                          setSelectedOnlineUrl(item.image_url);
                          setSelectedOnlinePreview(item.preview_url);
                        }}
                        className={`group text-left rounded-xl overflow-hidden border transition-all cursor-pointer ${
                          selected
                            ? 'border-amber-500 ring-2 ring-amber-500/40 bg-amber-500/10'
                            : 'border-slate-200 dark:border-white/10 hover:border-amber-500/50 bg-slate-50 dark:bg-white/[0.03]'
                        }`}
                      >
                        <div className="relative aspect-square bg-slate-900 overflow-hidden">
                          <img
                            src={item.preview_url}
                            alt={item.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-medium text-white">
                            {item.source} · {item.resolution}
                          </span>
                          {selected && (
                            <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center shadow">
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <div className="p-2">
                          <div className="text-[11px] font-semibold text-slate-900 dark:text-white truncate">
                            {item.title}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {item.artist}
                            {item.year ? ` · ${item.year}` : ''}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'tracks' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Quickly rename tracks, fix featured artists, or fix disc/track numbering across the album.
                </p>
                <button
                  type="button"
                  onClick={handleAutoNumber}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-white/[0.08] text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/[0.14] cursor-pointer"
                >
                  <Hash className="w-3.5 h-3.5 text-amber-500" />
                  Auto-Number 1…{rows.length}
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden">
                <div className="grid grid-cols-[54px_54px_1fr_1fr] gap-2 px-3 py-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-white/[0.03] border-b border-slate-200 dark:border-white/10">
                  <span>Disc</span>
                  <span>Track</span>
                  <span>Track Title</span>
                  <span>Track Artist</span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                  {rows.map((row, idx) => (
                    <div key={row.id} className="grid grid-cols-[54px_54px_1fr_1fr] gap-2 px-3 py-1.5 items-center">
                      <input
                        type="text"
                        value={row.disc_num}
                        onChange={(e) => {
                          const v = e.target.value;
                          setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, disc_num: v } : r)));
                        }}
                        className={`${inputCls} py-1 px-2 font-mono-num text-center`}
                      />
                      <input
                        type="text"
                        value={row.track_num}
                        onChange={(e) => {
                          const v = e.target.value;
                          setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, track_num: v } : r)));
                        }}
                        className={`${inputCls} py-1 px-2 font-mono-num text-center`}
                      />
                      <input
                        type="text"
                        value={row.title}
                        onChange={(e) => {
                          const v = e.target.value;
                          setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, title: v } : r)));
                        }}
                        className={`${inputCls} py-1 px-2.5`}
                      />
                      <input
                        type="text"
                        value={applyArtistToAll ? albumArtist : row.artist}
                        disabled={applyArtistToAll}
                        onChange={(e) => {
                          const v = e.target.value;
                          setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, artist: v } : r)));
                        }}
                        className={`${inputCls} py-1 px-2.5 disabled:opacity-50`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 flex items-center justify-between gap-3 border-t border-slate-200/80 dark:border-white/[0.07] shrink-0">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Applies changes across all {tracks.length} tracks and writes directly to audio files
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {saving ? 'Updating Album…' : 'Save Album Changes'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
