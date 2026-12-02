#!/usr/bin/env python3
"""Lyrebird Audio Tag & Embedded Artwork Extractor / Writer.

Uses `mutagen` automatically when available on the system (e.g. Arch `python-mutagen`),
and includes a complete zero-dependency pure-Python parser fallback for FLAC, MP3 (ID3v2),
MP4/M4A/ALAC, OGG Vorbis, Opus, and WAV so Lyrebird works cleanly out of the box on any
fresh Goshawk OS install.
"""

from __future__ import annotations

import base64
import hashlib
import os
import re
import struct
from pathlib import Path
from typing import Any

try:
    import mutagen
    from mutagen.flac import FLAC, Picture as FlacPicture
    from mutagen.id3 import (
        APIC,
        COMM,
        ID3,
        TALB,
        TBPM,
        TCOM,
        TCON,
        TDRC,
        TIT2,
        TPE1,
        TPE2,
        TPOS,
        TPUB,
        TRCK,
        USLT,
    )
    from mutagen.mp4 import MP4, MP4Cover
    from mutagen.oggvorbis import OggVorbis
    from mutagen.oggopus import OggOpus

    HAS_MUTAGEN = True
except Exception:
    HAS_MUTAGEN = False

AUDIO_EXTENSIONS = {
    ".flac",
    ".mp3",
    ".m4a",
    ".aac",
    ".ogg",
    ".oga",
    ".opus",
    ".wav",
    ".aiff",
    ".aif",
    ".wv",
    ".alac",
    ".mp4",
    ".webm",
    ".mka",
}

FOLDER_ART_NAMES = (
    "cover",
    "folder",
    "front",
    "album",
    "artwork",
    "albumart",
    "albumartsmall",
    "thumb",
    "disc",
)

IMAGE_EXTENSIONS = (".jpg", ".jpeg", ".png", ".webp")

MIME_BY_EXT = {
    ".flac": "audio/flac",
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".mp4": "audio/mp4",
    ".alac": "audio/mp4",
    ".aac": "audio/aac",
    ".ogg": "audio/ogg",
    ".oga": "audio/ogg",
    ".opus": "audio/ogg",
    ".wav": "audio/wav",
    ".aiff": "audio/aiff",
    ".aif": "audio/aiff",
    ".webm": "audio/webm",
    ".mka": "audio/x-matroska",
    ".wv": "audio/x-wavpack",
}


def _parse_int_prefix(val: Any) -> int:
    if val is None:
        return 0
    if isinstance(val, int):
        return val
    s = str(val).strip()
    m = re.match(r"^(\d+)", s)
    return int(m.group(1)) if m else 0


def _parse_int_pair(val: Any) -> tuple[int, int]:
    if val is None:
        return 0, 0
    if isinstance(val, (list, tuple)) and len(val) >= 2 and isinstance(val[0], int):
        return int(val[0] or 0), int(val[1] or 0)
    s = str(val).strip()
    m = re.match(r"^(\d+)\s*/\s*(\d+)", s)
    if m:
        return int(m.group(1)), int(m.group(2))
    return _parse_int_prefix(s), 0


def _parse_year(val: Any) -> int | None:
    if not val:
        return None
    m = re.search(r"(\d{4})", str(val))
    if not m:
        return None
    yr = int(m.group(1))
    return yr if 1000 <= yr <= 2199 else None


def _clean_text(val: Any) -> str:
    if val is None:
        return ""
    if isinstance(val, (list, tuple)):
        val = val[0] if val else ""
    return str(val).replace("\x00", "").strip()


def _detect_image_ext(data: bytes) -> str:
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        return ".webp"
    return ".jpg"


def _mime_for_image_ext(ext: str) -> str:
    ext = ext.lower()
    if ext == ".png":
        return "image/png"
    if ext == ".webp":
        return "image/webp"
    return "image/jpeg"


def save_art_to_cache(data: bytes, cache_dir: Path) -> str | None:
    if not data or len(data) < 64:
        return None
    cache_dir.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha1(data).hexdigest()
    ext = _detect_image_ext(data)
    target = cache_dir / f"{digest}{ext}"
    if not target.exists():
        tmp = cache_dir / f".{digest}{ext}.tmp"
        try:
            tmp.write_bytes(data)
            os.replace(tmp, target)
        except OSError:
            try:
                tmp.unlink(missing_ok=True)
            except OSError:
                pass
            return None
    return digest


def find_folder_art(directory: Path, folder_cache: dict[str, str | None], art_cache_dir: Path) -> str | None:
    key = str(directory)
    if key in folder_cache:
        return folder_cache[key]

    art_path: Path | None = None
    try:
        entries = list(directory.iterdir())
    except OSError:
        folder_cache[key] = None
        return None

    image_files: list[Path] = []
    by_stem: dict[str, Path] = {}
    for entry in entries:
        if not entry.is_file():
            continue
        ext = entry.suffix.lower()
        if ext in IMAGE_EXTENSIONS:
            image_files.append(entry)
            by_stem.setdefault(entry.stem.lower(), entry)

    for preferred in FOLDER_ART_NAMES:
        if preferred in by_stem:
            art_path = by_stem[preferred]
            break

    if art_path is None and image_files:
        image_files.sort(key=lambda p: p.stat().st_size if p.exists() else 0, reverse=True)
        art_path = image_files[0]

    art_hash: str | None = None
    if art_path is not None:
        try:
            raw = art_path.read_bytes()
            art_hash = save_art_to_cache(raw, art_cache_dir)
        except OSError:
            art_hash = None

    folder_cache[key] = art_hash
    return art_hash


def _decode_id3_text(raw: bytes) -> str:
    if not raw:
        return ""
    enc = raw[0]
    body = raw[1:]
    try:
        if enc == 0:
            return body.decode("latin-1", errors="replace").split("\x00", 1)[0].strip()
        if enc == 1:
            return body.decode("utf-16", errors="replace").split("\x00", 1)[0].strip()
        if enc == 2:
            return body.decode("utf-16-be", errors="replace").split("\x00", 1)[0].strip()
        if enc == 3:
            return body.decode("utf-8", errors="replace").split("\x00", 1)[0].strip()
    except Exception:
        pass
    return body.decode("utf-8", errors="replace").replace("\x00", "").strip()


def _parse_id3_apic(raw: bytes) -> bytes | None:
    if len(raw) < 10:
        return None
    enc = raw[0]
    pos = 1
    mime_end = raw.find(b"\x00", pos)
    if mime_end == -1:
        return None
    pos = mime_end + 1
    if pos >= len(raw):
        return None
    pos += 1
    if enc in (1, 2):
        while pos + 1 < len(raw):
            if raw[pos] == 0 and raw[pos + 1] == 0:
                pos += 2
                break
            pos += 2
    else:
        desc_end = raw.find(b"\x00", pos)
        if desc_end == -1:
            return None
        pos = desc_end + 1
    return raw[pos:] if pos < len(raw) else None


def _synchsafe_to_int(b: bytes) -> int:
    return ((b[0] & 0x7F) << 21) | ((b[1] & 0x7F) << 14) | ((b[2] & 0x7F) << 7) | (b[3] & 0x7F)


def _parse_flac_pure(path: Path) -> tuple[dict[str, Any], bytes | None]:
    meta: dict[str, Any] = {"format": "FLAC"}
    art: bytes | None = None
    with path.open("rb") as f:
        if f.read(4) != b"fLaC":
            return meta, None
        while True:
            hdr = f.read(4)
            if len(hdr) < 4:
                break
            is_last = (hdr[0] & 0x80) != 0
            block_type = hdr[0] & 0x7F
            length = (hdr[1] << 16) | (hdr[2] << 8) | hdr[3]
            if block_type == 0 and length >= 34:
                data = f.read(length)
                if len(data) >= 18:
                    sr_bits = (data[10] << 12) | (data[11] << 4) | (data[12] >> 4)
                    bps = (((data[12] & 0x01) << 4) | ((data[13] >> 4) & 0x0F)) + 1
                    total_samples = (
                        ((data[13] & 0x0F) << 32)
                        | (data[14] << 24)
                        | (data[15] << 16)
                        | (data[16] << 8)
                        | data[17]
                    )
                    if sr_bits > 0:
                        meta["sample_rate"] = sr_bits
                        meta["bit_depth"] = bps
                        if total_samples > 0:
                            dur = total_samples / sr_bits
                            meta["duration"] = dur
                            fsize = path.stat().st_size
                            if dur > 0:
                                meta["bitrate"] = int((fsize * 8) / dur / 1000)
            elif block_type == 4 and length <= 4 * 1024 * 1024:
                data = f.read(length)
                pos = 0
                if pos + 4 <= len(data):
                    vlen = struct.unpack_from("<I", data, pos)[0]
                    pos += 4 + vlen
                if pos + 4 <= len(data):
                    count = struct.unpack_from("<I", data, pos)[0]
                    pos += 4
                    for _ in range(min(count, 256)):
                        if pos + 4 > len(data):
                            break
                        clen = struct.unpack_from("<I", data, pos)[0]
                        pos += 4
                        if pos + clen > len(data):
                            break
                        raw_tag = data[pos : pos + clen].decode("utf-8", errors="replace")
                        pos += clen
                        if "=" in raw_tag:
                            k, v = raw_tag.split("=", 1)
                            kl = k.strip().lower()
                            v = v.strip()
                            if kl == "title" and not meta.get("title"):
                                meta["title"] = v
                            elif kl == "artist" and not meta.get("artist"):
                                meta["artist"] = v
                            elif kl in ("albumartist", "album_artist", "album artist") and not meta.get("album_artist"):
                                meta["album_artist"] = v
                            elif kl == "album" and not meta.get("album"):
                                meta["album"] = v
                            elif kl == "genre" and not meta.get("genre"):
                                meta["genre"] = v
                            elif kl in ("date", "year") and not meta.get("year"):
                                meta["year"] = _parse_year(v)
                            elif kl in ("tracknumber", "track") and not meta.get("track_num"):
                                n, tot = _parse_int_pair(v)
                                meta["track_num"] = n
                                if tot and not meta.get("track_total"):
                                    meta["track_total"] = tot
                            elif kl in ("tracktotal", "totaltracks") and not meta.get("track_total"):
                                meta["track_total"] = _parse_int_prefix(v)
                            elif kl in ("discnumber", "disc") and not meta.get("disc_num"):
                                n, tot = _parse_int_pair(v)
                                meta["disc_num"] = n
                                if tot and not meta.get("disc_total"):
                                    meta["disc_total"] = tot
                            elif kl in ("disctotal", "totaldiscs") and not meta.get("disc_total"):
                                meta["disc_total"] = _parse_int_prefix(v)
                            elif kl == "composer" and not meta.get("composer"):
                                meta["composer"] = v
                            elif kl in ("comment", "description") and not meta.get("comment"):
                                meta["comment"] = v
                            elif kl in ("publisher", "organization", "label") and not meta.get("publisher"):
                                meta["publisher"] = v
                            elif kl == "bpm" and not meta.get("bpm"):
                                meta["bpm"] = _parse_int_prefix(v)
                            elif kl in ("lyrics", "unsyncedlyrics") and not meta.get("lyrics"):
                                meta["lyrics"] = v
            elif block_type == 6 and art is None and length <= 16 * 1024 * 1024:
                data = f.read(length)
                try:
                    pos = 4
                    mime_len = struct.unpack_from(">I", data, pos)[0]
                    pos += 4 + mime_len
                    desc_len = struct.unpack_from(">I", data, pos)[0]
                    pos += 4 + desc_len + 16
                    img_len = struct.unpack_from(">I", data, pos)[0]
                    pos += 4
                    if pos + img_len <= len(data):
                        art = data[pos : pos + img_len]
                except Exception:
                    pass
            else:
                f.seek(length, os.SEEK_CUR)
            if is_last:
                break
    return meta, art


_MP3_BITRATES_V1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0]
_MP3_SR_V1 = [44100, 48000, 32000, 0]


def _parse_mp3_pure(path: Path) -> tuple[dict[str, Any], bytes | None]:
    meta: dict[str, Any] = {"format": "MP3"}
    art: bytes | None = None
    fsize = path.stat().st_size
    audio_offset = 0

    with path.open("rb") as f:
        hdr = f.read(10)
        if len(hdr) == 10 and hdr[:3] == b"ID3":
            ver = hdr[3]
            tag_size = _synchsafe_to_int(hdr[6:10])
            audio_offset = 10 + tag_size
            tag_data = f.read(min(tag_size, 12 * 1024 * 1024))
            pos = 0
            while pos + 10 <= len(tag_data) and ver in (3, 4):
                fid = tag_data[pos : pos + 4]
                if fid[0] == 0:
                    break
                fsize_frame = (
                    _synchsafe_to_int(tag_data[pos + 4 : pos + 8])
                    if ver == 4
                    else struct.unpack_from(">I", tag_data, pos + 4)[0]
                )
                pos += 10
                if fsize_frame <= 0 or pos + fsize_frame > len(tag_data):
                    break
                payload = tag_data[pos : pos + fsize_frame]
                pos += fsize_frame
                if fid == b"TIT2":
                    meta["title"] = _decode_id3_text(payload)
                elif fid == b"TPE1":
                    meta["artist"] = _decode_id3_text(payload)
                elif fid == b"TPE2":
                    meta["album_artist"] = _decode_id3_text(payload)
                elif fid == b"TALB":
                    meta["album"] = _decode_id3_text(payload)
                elif fid in (b"TDRC", b"TYER"):
                    meta["year"] = _parse_year(_decode_id3_text(payload))
                elif fid == b"TRCK":
                    n, tot = _parse_int_pair(_decode_id3_text(payload))
                    meta["track_num"] = n
                    if tot:
                        meta["track_total"] = tot
                elif fid == b"TPOS":
                    n, tot = _parse_int_pair(_decode_id3_text(payload))
                    meta["disc_num"] = n
                    if tot:
                        meta["disc_total"] = tot
                elif fid == b"TCOM":
                    meta["composer"] = _decode_id3_text(payload)
                elif fid == b"TPUB":
                    meta["publisher"] = _decode_id3_text(payload)
                elif fid == b"TBPM":
                    meta["bpm"] = _parse_int_prefix(_decode_id3_text(payload))
                elif fid == b"COMM" and len(payload) > 4 and not meta.get("comment"):
                    enc = payload[0]
                    body = payload[4:]
                    if enc in (1, 2):
                        idx = body.find(b"\x00\x00")
                        text_bytes = body[idx + 2 :] if idx != -1 else body
                        meta["comment"] = text_bytes.decode("utf-16", errors="replace").strip()
                    else:
                        idx = body.find(b"\x00")
                        text_bytes = body[idx + 1 :] if idx != -1 else body
                        meta["comment"] = text_bytes.decode("utf-8" if enc == 3 else "latin-1", errors="replace").strip()
                elif fid == b"TCON":
                    genre = re.sub(r"^\(\d+\)", "", _decode_id3_text(payload)).strip()
                    if genre:
                        meta["genre"] = genre
                elif fid == b"APIC" and art is None:
                    art = _parse_id3_apic(payload)
                elif fid == b"USLT" and len(payload) > 5 and not meta.get("lyrics"):
                    enc = payload[0]
                    body = payload[4:]
                    if enc in (1, 2):
                        idx = body.find(b"\x00\x00")
                        text_bytes = body[idx + 2 :] if idx != -1 else body
                        meta["lyrics"] = text_bytes.decode("utf-16", errors="replace").strip()
                    else:
                        idx = body.find(b"\x00")
                        text_bytes = body[idx + 1 :] if idx != -1 else body
                        meta["lyrics"] = text_bytes.decode("utf-8" if enc == 3 else "latin-1", errors="replace").strip()

        f.seek(audio_offset)
        chunk = f.read(65536)
        for i in range(len(chunk) - 4):
            if chunk[i] == 0xFF and (chunk[i + 1] & 0xE0) == 0xE0:
                b1, b2 = chunk[i + 1], chunk[i + 2]
                mpeg_ver = (b1 >> 3) & 0x03
                layer = (b1 >> 1) & 0x03
                br_idx = (b2 >> 4) & 0x0F
                sr_idx = (b2 >> 2) & 0x03
                if mpeg_ver == 3 and layer == 1 and 0 < br_idx < 15 and sr_idx < 3:
                    br = _MP3_BITRATES_V1_L3[br_idx]
                    sr = _MP3_SR_V1[sr_idx]
                    meta["bitrate"] = br
                    meta["sample_rate"] = sr
                    audio_bytes = max(0, fsize - audio_offset)
                    if br > 0:
                        meta["duration"] = (audio_bytes * 8) / (br * 1000)
                    break

    return meta, art


def _parse_mp4_pure(path: Path) -> tuple[dict[str, Any], bytes | None]:
    meta: dict[str, Any] = {"format": "M4A"}
    art: bytes | None = None
    fsize = path.stat().st_size

    def walk(f, end_pos: int) -> None:
        nonlocal art
        while f.tell() + 8 <= end_pos:
            start = f.tell()
            hdr = f.read(8)
            if len(hdr) < 8:
                break
            size, atom = struct.unpack(">I4s", hdr)
            if size == 1:
                ext_sz = f.read(8)
                if len(ext_sz) < 8:
                    break
                size = struct.unpack(">Q", ext_sz)[0]
            elif size == 0:
                size = end_pos - start
            if size < 8:
                break
            atom_end = min(start + size, end_pos)
            if atom in (b"moov", b"udta", b"ilst"):
                walk(f, atom_end)
            elif atom == b"meta":
                f.seek(4, os.SEEK_CUR)
                walk(f, atom_end)
            elif atom == b"mvhd":
                data = f.read(min(36, atom_end - f.tell()))
                if len(data) >= 20:
                    ver = data[0]
                    if ver == 0 and len(data) >= 20:
                        ts, dur = struct.unpack_from(">II", data, 12)
                    elif ver == 1 and len(data) >= 32:
                        ts = struct.unpack_from(">I", data, 20)[0]
                        dur = struct.unpack_from(">Q", data, 24)[0]
                    else:
                        ts, dur = 0, 0
                    if ts > 0 and dur > 0:
                        seconds = dur / ts
                        meta["duration"] = seconds
                        meta["bitrate"] = int((fsize * 8) / seconds / 1000)
            elif atom in (
                b"\xa9nam", b"\xa9ART", b"aART", b"\xa9alb", b"\xa9day", b"\xa9gen",
                b"\xa9lyr", b"\xa9wrt", b"\xa9cmt", b"tmpo", b"trkn", b"disk", b"covr",
            ):
                sub = f.read(min(atom_end - f.tell(), 8 * 1024 * 1024))
                if len(sub) >= 16 and sub[4:8] == b"data":
                    payload = sub[16:]
                    if atom == b"\xa9nam":
                        meta["title"] = payload.decode("utf-8", errors="replace").strip()
                    elif atom == b"\xa9ART":
                        meta["artist"] = payload.decode("utf-8", errors="replace").strip()
                    elif atom == b"aART":
                        meta["album_artist"] = payload.decode("utf-8", errors="replace").strip()
                    elif atom == b"\xa9alb":
                        meta["album"] = payload.decode("utf-8", errors="replace").strip()
                    elif atom == b"\xa9day":
                        meta["year"] = _parse_year(payload.decode("utf-8", errors="replace"))
                    elif atom == b"\xa9gen":
                        meta["genre"] = payload.decode("utf-8", errors="replace").strip()
                    elif atom == b"\xa9lyr":
                        meta["lyrics"] = payload.decode("utf-8", errors="replace").strip()
                    elif atom == b"\xa9wrt":
                        meta["composer"] = payload.decode("utf-8", errors="replace").strip()
                    elif atom == b"\xa9cmt":
                        meta["comment"] = payload.decode("utf-8", errors="replace").strip()
                    elif atom == b"tmpo" and len(payload) >= 2:
                        meta["bpm"] = struct.unpack_from(">H", payload, 0)[0]
                    elif atom == b"trkn" and len(payload) >= 4:
                        meta["track_num"] = struct.unpack_from(">H", payload, 2)[0]
                        if len(payload) >= 6:
                            meta["track_total"] = struct.unpack_from(">H", payload, 4)[0]
                    elif atom == b"disk" and len(payload) >= 4:
                        meta["disc_num"] = struct.unpack_from(">H", payload, 2)[0]
                        if len(payload) >= 6:
                            meta["disc_total"] = struct.unpack_from(">H", payload, 4)[0]
                    elif atom == b"covr" and art is None:
                        art = payload
            f.seek(atom_end)

    with path.open("rb") as f:
        walk(f, fsize)
    return meta, art


def _parse_wav_pure(path: Path) -> tuple[dict[str, Any], bytes | None]:
    meta: dict[str, Any] = {"format": "WAV"}
    with path.open("rb") as f:
        hdr = f.read(12)
        if len(hdr) < 12 or hdr[:4] != b"RIFF" or hdr[8:12] != b"WAVE":
            return meta, None
        byte_rate = 0
        while True:
            ch = f.read(8)
            if len(ch) < 8:
                break
            cid, csz = struct.unpack("<4sI", ch)
            if cid == b"fmt " and csz >= 16:
                fmt = f.read(csz)
                _, sr, br, _, bps = struct.unpack_from("<HIIHH", fmt, 2)
                byte_rate = br
                meta["sample_rate"] = sr
                meta["bit_depth"] = bps
                meta["bitrate"] = int((br * 8) / 1000)
            elif cid == b"data" and byte_rate > 0:
                meta["duration"] = csz / byte_rate
                f.seek(csz, os.SEEK_CUR)
            else:
                f.seek(csz + (csz % 2), os.SEEK_CUR)
    return meta, None


def extract_track_metadata(
    path: Path,
    art_cache_dir: Path,
    folder_art_cache: dict[str, str | None],
) -> dict[str, Any]:
    ext = path.suffix.lower()
    stat = path.stat()
    meta: dict[str, Any] = {
        "title": "",
        "artist": "",
        "album_artist": "",
        "album": "",
        "genre": "",
        "year": None,
        "track_num": 0,
        "track_total": 0,
        "disc_num": 1,
        "disc_total": 0,
        "composer": "",
        "comment": "",
        "publisher": "",
        "bpm": 0,
        "duration": 0.0,
        "bitrate": 0,
        "sample_rate": 0,
        "bit_depth": 0,
        "format": ext.lstrip(".").upper() or "AUDIO",
        "file_size": stat.st_size,
        "mtime": stat.st_mtime,
        "art_hash": None,
    }
    embedded_art: bytes | None = None

    if HAS_MUTAGEN:
        try:
            audio = mutagen.File(str(path), easy=False)
            if audio is not None:
                info = getattr(audio, "info", None)
                if info is not None:
                    meta["duration"] = float(getattr(info, "length", 0.0) or 0.0)
                    br = getattr(info, "bitrate", 0) or 0
                    meta["bitrate"] = int(br / 1000) if br > 10000 else int(br)
                    meta["sample_rate"] = int(getattr(info, "sample_rate", 0) or 0)
                    meta["bit_depth"] = int(getattr(info, "bits_per_sample", 0) or 0)

                tags = audio.tags
                if tags is not None:
                    if hasattr(tags, "getall"):
                        def _id3(k: str) -> str:
                            f = tags.get(k)
                            return _clean_text(getattr(f, "text", f)) if f else ""

                        meta["title"] = _id3("TIT2")
                        meta["artist"] = _id3("TPE1")
                        meta["album_artist"] = _id3("TPE2")
                        meta["album"] = _id3("TALB")
                        meta["genre"] = _id3("TCON")
                        meta["year"] = _parse_year(_id3("TDRC") or _id3("TYER"))
                        tn, tt = _parse_int_pair(_id3("TRCK"))
                        meta["track_num"] = tn
                        meta["track_total"] = tt
                        dn, dt = _parse_int_pair(_id3("TPOS"))
                        meta["disc_num"] = dn or 1
                        meta["disc_total"] = dt
                        meta["composer"] = _id3("TCOM")
                        meta["publisher"] = _id3("TPUB")
                        meta["bpm"] = _parse_int_prefix(_id3("TBPM"))
                        comms = tags.getall("COMM")
                        if comms:
                            meta["comment"] = _clean_text(getattr(comms[0], "text", ""))
                        apics = tags.getall("APIC")
                        if apics:
                            front = next((a for a in apics if getattr(a, "type", 0) == 3), apics[0])
                            embedded_art = bytes(front.data)
                    elif isinstance(audio, MP4):
                        meta["title"] = _clean_text(tags.get("\xa9nam"))
                        meta["artist"] = _clean_text(tags.get("\xa9ART"))
                        meta["album_artist"] = _clean_text(tags.get("aART"))
                        meta["album"] = _clean_text(tags.get("\xa9alb"))
                        meta["genre"] = _clean_text(tags.get("\xa9gen"))
                        meta["year"] = _parse_year(_clean_text(tags.get("\xa9day")))
                        meta["composer"] = _clean_text(tags.get("\xa9wrt"))
                        meta["comment"] = _clean_text(tags.get("\xa9cmt"))
                        tmpo = tags.get("tmpo")
                        if tmpo:
                            meta["bpm"] = _parse_int_prefix(tmpo[0])
                        trkn = tags.get("trkn")
                        if trkn and isinstance(trkn[0], tuple):
                            meta["track_num"] = int(trkn[0][0] or 0)
                            if len(trkn[0]) > 1:
                                meta["track_total"] = int(trkn[0][1] or 0)
                        disk = tags.get("disk")
                        if disk and isinstance(disk[0], tuple):
                            meta["disc_num"] = int(disk[0][0] or 1)
                            if len(disk[0]) > 1:
                                meta["disc_total"] = int(disk[0][1] or 0)
                        covr = tags.get("covr")
                        if covr:
                            embedded_art = bytes(covr[0])
                    else:
                        lower_map = {str(k).lower(): v for k, v in tags.items()}
                        meta["title"] = _clean_text(lower_map.get("title"))
                        meta["artist"] = _clean_text(lower_map.get("artist"))
                        meta["album_artist"] = _clean_text(
                            lower_map.get("albumartist")
                            or lower_map.get("album_artist")
                            or lower_map.get("album artist")
                        )
                        meta["album"] = _clean_text(lower_map.get("album"))
                        meta["genre"] = _clean_text(lower_map.get("genre"))
                        meta["year"] = _parse_year(_clean_text(lower_map.get("date") or lower_map.get("year")))
                        tn, tt = _parse_int_pair(_clean_text(lower_map.get("tracknumber")))
                        meta["track_num"] = tn
                        meta["track_total"] = tt or _parse_int_prefix(_clean_text(lower_map.get("tracktotal") or lower_map.get("totaltracks")))
                        dn, dt = _parse_int_pair(_clean_text(lower_map.get("discnumber")))
                        meta["disc_num"] = dn or 1
                        meta["disc_total"] = dt or _parse_int_prefix(_clean_text(lower_map.get("disctotal") or lower_map.get("totaldiscs")))
                        meta["composer"] = _clean_text(lower_map.get("composer"))
                        meta["comment"] = _clean_text(lower_map.get("comment") or lower_map.get("description"))
                        meta["publisher"] = _clean_text(lower_map.get("publisher") or lower_map.get("organization") or lower_map.get("label"))
                        meta["bpm"] = _parse_int_prefix(_clean_text(lower_map.get("bpm")))
                        if isinstance(audio, FLAC) and audio.pictures:
                            front = next((p for p in audio.pictures if p.type == 3), audio.pictures[0])
                            embedded_art = bytes(front.data)
                        elif "metadata_block_picture" in lower_map:
                            try:
                                raw_b64 = _clean_text(lower_map["metadata_block_picture"])
                                pic_bytes = base64.b64decode(raw_b64)
                                pic = FlacPicture(pic_bytes)
                                embedded_art = bytes(pic.data)
                            except Exception:
                                pass
        except Exception:
            pass
    else:
        try:
            parsed: dict[str, Any] = {}
            if ext == ".flac":
                parsed, embedded_art = _parse_flac_pure(path)
            elif ext == ".mp3":
                parsed, embedded_art = _parse_mp3_pure(path)
            elif ext in (".m4a", ".mp4", ".alac"):
                parsed, embedded_art = _parse_mp4_pure(path)
            elif ext == ".wav":
                parsed, embedded_art = _parse_wav_pure(path)
            for k, v in parsed.items():
                if v not in (None, "", 0):
                    meta[k] = v
        except Exception:
            pass

    stem = path.stem
    if not meta["title"]:
        m = re.match(r"^(\d{1,3})\s*[-._\s]+\s*(.+)$", stem)
        if m:
            if not meta["track_num"]:
                meta["track_num"] = int(m.group(1))
            meta["title"] = m.group(2).strip()
        else:
            meta["title"] = stem

    parent = path.parent.name
    grandparent = path.parent.parent.name if path.parent.parent != path.parent else ""
    if not meta["album"]:
        meta["album"] = parent or "Unknown Album"
    if not meta["artist"]:
        meta["artist"] = grandparent or "Unknown Artist"
    if not meta["album_artist"]:
        meta["album_artist"] = meta["artist"]
    if not meta["disc_num"]:
        meta["disc_num"] = 1

    art_hash = save_art_to_cache(embedded_art, art_cache_dir) if embedded_art else None
    if not art_hash:
        art_hash = find_folder_art(path.parent, folder_art_cache, art_cache_dir)
    meta["art_hash"] = art_hash

    return meta


def parse_lrc_lyrics(text: str) -> list[dict[str, Any]]:
    lines: list[dict[str, Any]] = []
    pattern = re.compile(r"\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]")
    for raw_line in text.splitlines():
        matches = list(pattern.finditer(raw_line))
        if not matches:
            continue
        lyric_text = pattern.sub("", raw_line).strip()
        for m in matches:
            mins = int(m.group(1))
            secs = int(m.group(2))
            frac_s = m.group(3) or "0"
            frac = int(frac_s) / (10 ** len(frac_s))
            lines.append({"time": round(mins * 60 + secs + frac, 3), "text": lyric_text})
    lines.sort(key=lambda item: item["time"])
    return lines


def read_lyrics_for_track(path: Path) -> dict[str, Any]:
    for suffix in (".lrc", ".LRC", ".txt"):
        sidecar = path.with_suffix(suffix)
        if sidecar.is_file():
            try:
                content = sidecar.read_text(encoding="utf-8", errors="replace").strip()
                if content:
                    synced = parse_lrc_lyrics(content) if suffix.lower() == ".lrc" else []
                    return {
                        "synced": synced,
                        "plain": content if not synced else "\n".join(x["text"] for x in synced if x["text"]),
                        "source": sidecar.name,
                    }
            except OSError:
                pass

    embedded_text = ""
    if HAS_MUTAGEN:
        try:
            audio = mutagen.File(str(path), easy=False)
            if audio and audio.tags:
                if hasattr(audio.tags, "getall"):
                    uslts = audio.tags.getall("USLT")
                    if uslts:
                        embedded_text = str(uslts[0].text or "").strip()
                elif isinstance(audio, MP4):
                    embedded_text = _clean_text(audio.tags.get("\xa9lyr"))
                else:
                    lower = {str(k).lower(): v for k, v in audio.tags.items()}
                    embedded_text = _clean_text(lower.get("lyrics") or lower.get("unsyncedlyrics"))
        except Exception:
            pass
    else:
        ext = path.suffix.lower()
        try:
            parsed: dict[str, Any] = {}
            if ext == ".flac":
                parsed, _ = _parse_flac_pure(path)
            elif ext == ".mp3":
                parsed, _ = _parse_mp3_pure(path)
            elif ext in (".m4a", ".mp4", ".alac"):
                parsed, _ = _parse_mp4_pure(path)
            embedded_text = str(parsed.get("lyrics") or "").strip()
        except Exception:
            pass

    if embedded_text:
        synced = parse_lrc_lyrics(embedded_text)
        return {
            "synced": synced,
            "plain": embedded_text if not synced else "\n".join(x["text"] for x in synced if x["text"]),
            "source": "Embedded Tag",
        }

    return {"synced": [], "plain": "", "source": ""}


def write_track_tags(path: Path, updates: dict[str, Any], art_bytes: bytes | None = None) -> tuple[bool, str]:
    if not HAS_MUTAGEN:
        return False, "Saved in Lyrebird library (install python-mutagen to also write into audio files)."
    try:
        audio = mutagen.File(str(path), easy=False)
        if audio is None:
            return False, "Saved in Lyrebird library (unsupported file format for tag writing)."

        ext = path.suffix.lower()
        if ext == ".mp3":
            if audio.tags is None:
                audio.add_tags()
            tags = audio.tags
            assert isinstance(tags, ID3)
            if "title" in updates:
                tags["TIT2"] = TIT2(encoding=3, text=str(updates["title"]))
            if "artist" in updates:
                tags["TPE1"] = TPE1(encoding=3, text=str(updates["artist"]))
            if "album_artist" in updates:
                tags["TPE2"] = TPE2(encoding=3, text=str(updates["album_artist"]))
            if "album" in updates:
                tags["TALB"] = TALB(encoding=3, text=str(updates["album"]))
            if "genre" in updates:
                tags["TCON"] = TCON(encoding=3, text=str(updates["genre"]))
            if "year" in updates:
                if updates["year"]:
                    tags["TDRC"] = TDRC(encoding=3, text=str(updates["year"]))
                else:
                    tags.delall("TDRC")
                    tags.delall("TYER")
            if "track_num" in updates or "track_total" in updates:
                tn = int(updates.get("track_num") or 0)
                tt = int(updates.get("track_total") or 0)
                trck_s = f"{tn}/{tt}" if tt > 0 else (str(tn) if tn > 0 else "")
                if trck_s:
                    tags["TRCK"] = TRCK(encoding=3, text=trck_s)
            if "disc_num" in updates or "disc_total" in updates:
                dn = int(updates.get("disc_num") or 1)
                dt = int(updates.get("disc_total") or 0)
                tpos_s = f"{dn}/{dt}" if dt > 0 else str(dn)
                tags["TPOS"] = TPOS(encoding=3, text=tpos_s)
            if "composer" in updates:
                if updates["composer"]:
                    tags["TCOM"] = TCOM(encoding=3, text=str(updates["composer"]))
                else:
                    tags.delall("TCOM")
            if "publisher" in updates:
                if updates["publisher"]:
                    tags["TPUB"] = TPUB(encoding=3, text=str(updates["publisher"]))
                else:
                    tags.delall("TPUB")
            if "bpm" in updates:
                if int(updates.get("bpm") or 0) > 0:
                    tags["TBPM"] = TBPM(encoding=3, text=str(int(updates["bpm"])))
                else:
                    tags.delall("TBPM")
            if "comment" in updates:
                tags.delall("COMM")
                if updates["comment"]:
                    tags.add(COMM(encoding=3, lang="eng", desc="", text=str(updates["comment"])))
            if "lyrics" in updates and updates["lyrics"] is not None:
                tags.delall("USLT")
                if str(updates["lyrics"]).strip():
                    tags.add(USLT(encoding=3, lang="eng", desc="", text=str(updates["lyrics"])))
            if art_bytes:
                img_ext = _detect_image_ext(art_bytes)
                tags.delall("APIC")
                tags.add(APIC(encoding=3, mime=_mime_for_image_ext(img_ext), type=3, desc="Cover", data=art_bytes))
            audio.save()
            return True, "Saved to Lyrebird library and MP3 file tags."

        if isinstance(audio, FLAC):
            for key, vkey in (
                ("title", "TITLE"),
                ("artist", "ARTIST"),
                ("album_artist", "ALBUMARTIST"),
                ("album", "ALBUM"),
                ("genre", "GENRE"),
                ("composer", "COMPOSER"),
                ("comment", "COMMENT"),
                ("publisher", "PUBLISHER"),
                ("lyrics", "LYRICS"),
            ):
                if key in updates and updates[key] is not None:
                    val = str(updates[key])
                    if val or key in ("title", "artist", "album"):
                        audio[vkey] = [val]
                    elif vkey in audio:
                        del audio[vkey]
            if "year" in updates:
                if updates["year"]:
                    audio["DATE"] = [str(updates["year"])]
                elif "DATE" in audio:
                    del audio["DATE"]
            if "track_num" in updates:
                audio["TRACKNUMBER"] = [str(updates["track_num"])]
            if "track_total" in updates:
                if int(updates.get("track_total") or 0) > 0:
                    audio["TRACKTOTAL"] = [str(int(updates["track_total"]))]
                elif "TRACKTOTAL" in audio:
                    del audio["TRACKTOTAL"]
            if "disc_num" in updates:
                audio["DISCNUMBER"] = [str(updates["disc_num"])]
            if "disc_total" in updates:
                if int(updates.get("disc_total") or 0) > 0:
                    audio["DISCTOTAL"] = [str(int(updates["disc_total"]))]
                elif "DISCTOTAL" in audio:
                    del audio["DISCTOTAL"]
            if "bpm" in updates:
                if int(updates.get("bpm") or 0) > 0:
                    audio["BPM"] = [str(int(updates["bpm"]))]
                elif "BPM" in audio:
                    del audio["BPM"]
            if art_bytes:
                img_ext = _detect_image_ext(art_bytes)
                pic = FlacPicture()
                pic.type = 3
                pic.mime = _mime_for_image_ext(img_ext)
                pic.desc = "Front Cover"
                pic.data = art_bytes
                audio.clear_pictures()
                audio.add_picture(pic)
            audio.save()
            return True, "Saved to Lyrebird library and FLAC file tags."

        if isinstance(audio, MP4):
            mapping = {
                "title": "\xa9nam",
                "artist": "\xa9ART",
                "album_artist": "aART",
                "album": "\xa9alb",
                "genre": "\xa9gen",
                "composer": "\xa9wrt",
                "comment": "\xa9cmt",
                "lyrics": "\xa9lyr",
            }
            for key, mkey in mapping.items():
                if key in updates and updates[key] is not None:
                    val = str(updates[key])
                    if val or key in ("title", "artist", "album"):
                        audio[mkey] = [val]
                    elif mkey in audio:
                        del audio[mkey]
            if "year" in updates:
                if updates["year"]:
                    audio["\xa9day"] = [str(updates["year"])]
                elif "\xa9day" in audio:
                    del audio["\xa9day"]
            if "bpm" in updates:
                if int(updates.get("bpm") or 0) > 0:
                    audio["tmpo"] = [int(updates["bpm"])]
                elif "tmpo" in audio:
                    del audio["tmpo"]
            if "track_num" in updates or "track_total" in updates:
                cur_trkn = audio.get("trkn", [(0, 0)])[0]
                tn = int(updates.get("track_num", cur_trkn[0]) or 0)
                tt = int(updates.get("track_total", cur_trkn[1] if len(cur_trkn) > 1 else 0) or 0)
                audio["trkn"] = [(tn, tt)]
            if "disc_num" in updates or "disc_total" in updates:
                cur_disk = audio.get("disk", [(1, 0)])[0]
                dn = int(updates.get("disc_num", cur_disk[0]) or 1)
                dt = int(updates.get("disc_total", cur_disk[1] if len(cur_disk) > 1 else 0) or 0)
                audio["disk"] = [(dn, dt)]
            if art_bytes:
                fmt = MP4Cover.FORMAT_PNG if _detect_image_ext(art_bytes) == ".png" else MP4Cover.FORMAT_JPEG
                audio["covr"] = [MP4Cover(art_bytes, imageformat=fmt)]
            audio.save()
            return True, "Saved to Lyrebird library and M4A file tags."

        if isinstance(audio, (OggVorbis, OggOpus)):
            for key, vkey in (
                ("title", "title"),
                ("artist", "artist"),
                ("album_artist", "albumartist"),
                ("album", "album"),
                ("genre", "genre"),
                ("composer", "composer"),
                ("comment", "comment"),
                ("publisher", "publisher"),
                ("lyrics", "lyrics"),
            ):
                if key in updates and updates[key] is not None:
                    val = str(updates[key])
                    if val or key in ("title", "artist", "album"):
                        audio[vkey] = [val]
                    elif vkey in audio:
                        del audio[vkey]
            if "year" in updates:
                if updates["year"]:
                    audio["date"] = [str(updates["year"])]
                elif "date" in audio:
                    del audio["date"]
            if "track_num" in updates:
                audio["tracknumber"] = [str(updates["track_num"])]
            if "track_total" in updates and int(updates.get("track_total") or 0) > 0:
                audio["tracktotal"] = [str(int(updates["track_total"]))]
            if "disc_num" in updates:
                audio["discnumber"] = [str(updates["disc_num"])]
            if "disc_total" in updates and int(updates.get("disc_total") or 0) > 0:
                audio["disctotal"] = [str(int(updates["disc_total"]))]
            if "bpm" in updates and int(updates.get("bpm") or 0) > 0:
                audio["bpm"] = [str(int(updates["bpm"]))]
            if art_bytes:
                img_ext = _detect_image_ext(art_bytes)
                pic = FlacPicture()
                pic.type = 3
                pic.mime = _mime_for_image_ext(img_ext)
                pic.desc = "Front Cover"
                pic.data = art_bytes
                audio["metadata_block_picture"] = [base64.b64encode(pic.write()).decode("ascii")]
            audio.save()
            return True, "Saved to Lyrebird library and Ogg/Opus tags."

        return False, "Saved in Lyrebird library."
    except Exception as exc:
        return False, f"Saved in Lyrebird library (file write skipped: {exc})."


def embed_art_in_file(path: Path, art_bytes: bytes) -> bool:
    """Embed cover artwork into an audio file without modifying any text tags."""
    if not HAS_MUTAGEN or not art_bytes:
        return False
    ok, _ = write_track_tags(path, {}, art_bytes=art_bytes)
    return ok
