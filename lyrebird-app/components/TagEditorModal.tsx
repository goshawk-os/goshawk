import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  FileText,
  Globe,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Save,
  Search,
  Tags,
  X,
} from 'lucide-react';
import type { ArtworkSearchResult, Track } from '../types';
import { api, formatAudioSpec, formatBytes } from '../api';
import { AlbumArt } from './AlbumArt';
import { RatingStars } from './RatingStars';

interface TagEditorModalProps {
  track: Track;
  initialTab?: 'details' | 'artwork' | 'lyrics';
  onClose: () => void;
  onSaved: (track: Track, message: string) => void;
}

export const TagEditorModal: React.FC<TagEditorModalProps> = ({
  track,
  initialTab = 'details',
  onClose,
  onSaved,
}) => {
  const [tab, setTab] = useState<'details' | 'artwork' | 'lyrics'>(initialTab);
  const [title, setTitle] = useState(track.title);
  const [artist, setArtist] = useState(track.artist);
  const [albumArtist, setAlbumArtist] = useState(track.album_artist);
  const [album, setAlbum] = useState(track.album);
  const [genre, setGenre] = useState(track.genre);
  const [year, setYear] = useState(track.year ? String(track.year) : '');
  const [trackNum, setTrackNum] = useState(String(track.track_num || ''));
  const [trackTotal, setTrackTotal] = useState(String(track.track_total || ''));
  const [discNum, setDiscNum] = useState(String(track.disc_num || 1));
  const [discTotal, setDiscTotal] = useState(String(track.disc_total || ''));
  const [composer, setComposer] = useState(track.composer || '');
  const [publisher, setPublisher] = useState(track.publisher || '');
  const [bpm, setBpm] = useState(track.bpm ? String(track.bpm) : '');
  const [comment, setComment] = useState(track.comment || '');
  const [rating, setRating] = useState(track.rating);

  const [lyrics, setLyrics] = useState('');
  const [lyricsLoaded, setLyricsLoaded] = useState(false);

  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [selectedOnlineUrl, setSelectedOnlineUrl] = useState<string | null>(null);
  const [selectedOnlinePreview, setSelectedOnlinePreview] = useState<string | null>(null);
  const [applyArtToAlbum, setApplyArtToAlbum] = useState(true);
  const [embedArtInAlbum, setEmbedArtInAlbum] = useState(true);

  const [artQuery, setArtQuery] = useState(`${track.album_artist || track.artist} ${track.album}`.trim());
  const [artSearching, setArtSearching] = useState(false);
  const [artResults, setArtResults] = useState<ArtworkSearchResult[]>([]);
  const [artSearchedOnce, setArtSearchedOnce] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    api
      .lyrics(track.id)
      .then((res) => {
        if (active) {
          setLyrics(res.plain || '');
          setLyricsLoaded(true);
        }
      })
      .catch(() => {
        if (active) setLyricsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [track.id]);

  const runArtSearch = async (customQuery?: string) => {
    const q = (customQuery ?? artQuery).trim();
    if (!q) return;
    setArtSearching(true);
    setError(null);
    try {
      const res = await api.searchArtwork({
        artist: albumArtist || artist,
        album,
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await api.updateTrackMeta(track.id, {
        title: title.trim(),
        artist: artist.trim(),
        album_artist: albumArtist.trim() || artist.trim(),
        album: album.trim(),
        genre: genre.trim(),
        year: year.trim() ? Number(year.trim()) : null,
        track_num: Number(trackNum) || 0,
        track_total: Number(trackTotal) || 0,
        disc_num: Number(discNum) || 1,
        disc_total: Number(discTotal) || 0,
        composer: composer.trim(),
        publisher: publisher.trim(),
        bpm: Number(bpm) || 0,
        comment: comment.trim(),
        rating,
        lyrics: lyricsLoaded ? lyrics : undefined,
        image_base64: imageBase64 || undefined,
        image_url: !imageBase64 && selectedOnlineUrl ? selectedOnlineUrl : undefined,
        apply_art_to_album: applyArtToAlbum,
        embed_art_in_album: embedArtInAlbum,
      });
      onSaved(res.track, res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save metadata');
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
        className="w-full max-w-[820px] max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#121620] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-slate-200/80 dark:border-white/[0.07] shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-950 dark:text-white">
              Edit Track Details &amp; Album Art
            </h2>
            <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {track.path} · {formatAudioSpec(track)} · {formatBytes(track.file_size)}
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
            { id: 'details' as const, label: 'File Details', icon: Tags },
            { id: 'artwork' as const, label: 'Artwork & Online Search', icon: Globe },
            { id: 'lyrics' as const, label: 'Lyrics', icon: FileText },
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
            <div className="grid grid-cols-1 md:grid-cols-[176px_1fr] gap-6">
              {/* Left Cover Preview */}
              <div className="space-y-2.5">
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
                <div className="w-[176px] h-[176px] rounded-xl overflow-hidden shadow-md ring-1 ring-black/10 dark:ring-white/10">
                  {activePreviewSrc ? (
                    <img src={activePreviewSrc} alt="Selected cover" className="w-full h-full object-cover" />
                  ) : (
                    <AlbumArt
                      artHash={track.art_hash}
                      title={album}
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
                  Search Art Online
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-100 dark:bg-white/[0.08] text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/[0.14] cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  From File…
                </button>
                <div className="pt-1 flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Rating</span>
                  <RatingStars rating={rating} onChange={setRating} size="sm" />
                </div>
              </div>

              {/* Right MusicBee Tag Fields */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="col-span-2 sm:col-span-4">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Title</label>
                  <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Artist</label>
                  <input type="text" value={artist} onChange={(e) => setArtist(e.target.value)} className={inputCls} />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Album Artist
                  </label>
                  <input
                    type="text"
                    value={albumArtist}
                    onChange={(e) => setAlbumArtist(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="col-span-2 sm:col-span-3">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Album</label>
                  <input type="text" value={album} onChange={(e) => setAlbum(e.target.value)} className={inputCls} />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Year</label>
                  <input
                    type="text"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="2024"
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Genre</label>
                  <input type="text" value={genre} onChange={(e) => setGenre(e.target.value)} className={inputCls} />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Composer
                  </label>
                  <input
                    type="text"
                    value={composer}
                    onChange={(e) => setComposer(e.target.value)}
                    placeholder="Optional"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Track #
                  </label>
                  <input
                    type="text"
                    value={trackNum}
                    onChange={(e) => setTrackNum(e.target.value)}
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    of Tracks
                  </label>
                  <input
                    type="text"
                    value={trackTotal}
                    onChange={(e) => setTrackTotal(e.target.value)}
                    placeholder="12"
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Disc #
                  </label>
                  <input
                    type="text"
                    value={discNum}
                    onChange={(e) => setDiscNum(e.target.value)}
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    of Discs
                  </label>
                  <input
                    type="text"
                    value={discTotal}
                    onChange={(e) => setDiscTotal(e.target.value)}
                    placeholder="1"
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div className="col-span-2 sm:col-span-3">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Record Label / Publisher
                  </label>
                  <input
                    type="text"
                    value={publisher}
                    onChange={(e) => setPublisher(e.target.value)}
                    placeholder="Optional"
                    className={inputCls}
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">BPM</label>
                  <input
                    type="text"
                    value={bpm}
                    onChange={(e) => setBpm(e.target.value)}
                    placeholder="120"
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div className="col-span-2 sm:col-span-4">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Comment
                  </label>
                  <input
                    type="text"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Mastering notes, release edition, or personal notes"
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
                    checked={applyArtToAlbum}
                    onChange={(e) => setApplyArtToAlbum(e.target.checked)}
                    className="accent-amber-500"
                  />
                  Apply cover to whole album &amp; save <code className="font-mono-num text-[11px]">cover.jpg</code>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={embedArtInAlbum}
                    onChange={(e) => setEmbedArtInAlbum(e.target.checked)}
                    className="accent-amber-500"
                  />
                  Embed cover inside audio files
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
                  No artwork results yet. Try shortening the query to just the artist and album title.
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

          {tab === 'lyrics' && (
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Embedded Lyrics (supports plain text or <code className="font-mono-num">[mm:ss.xx]</code> synced LRC timestamps)
              </label>
              <textarea
                rows={12}
                value={lyrics}
                onChange={(e) => setLyrics(e.target.value)}
                placeholder="Paste lyrics here…"
                className={`${inputCls} resize-y leading-relaxed font-mono-num`}
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 flex items-center justify-between gap-3 border-t border-slate-200/80 dark:border-white/[0.07] shrink-0">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Writes changes directly to the audio file tags &amp; Lyrebird library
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
              {saving ? 'Writing Tags…' : 'Save Changes'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
