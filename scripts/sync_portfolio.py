#!/usr/bin/env python3
"""
emirshoots.com — Otomatik Portfolyo Senkronizasyon Scripti
~/Desktop/portfolyo_yukle klasöründeki branş/etkinlik/antrenman fotoğraflarını
optimize eder, ASCII slug adlandırmasıyla images/ klasörüne kaydeder,
index.html (ve data/gallery.json) galeri listesini yalnızca etkinlik adı ve
tarih gösterecek şekilde günceller, işlenenleri _islenenler/ arşivine taşır.
"""

import datetime
import hashlib
import html as htmllib
import json
import os
import re
import shutil
import subprocess
import sys
import unicodedata
from PIL import Image, ImageOps

DESKTOP = os.path.expanduser("~/Desktop")
REPO_DIR = os.path.join(DESKTOP, "emirshoots.github.io")


def resolve_upload_dir():
    for name in ("portfolyo_yukle", "Portfolyo_Yukle"):
        candidate = os.path.join(DESKTOP, name)
        if os.path.isdir(candidate):
            return candidate
    return os.path.join(DESKTOP, "portfolyo_yukle")


def resolve_site_dir():
    alt_v2 = os.path.join(REPO_DIR, "alt-v2")
    if os.path.isfile(os.path.join(alt_v2, "css", "style.css")) and os.path.isfile(
        os.path.join(alt_v2, "index.html")
    ):
        return alt_v2
    return REPO_DIR


# Klasör adı (slug) -> (data-cat, Sekme Adı)
BRANCH_MAP = {
    "amerikan-futbolu": ("futbol", "Amerikan Futbolu"),
    "motor-sporlari": ("drift", "Motor Sporları"),
    "drift": ("drift", "Motor Sporları"),
    "havacilik": ("air", "Havacılık"),
    "air": ("air", "Havacılık"),
    "futbol": ("soccer", "Futbol"),
    "basketbol": ("basketbol", "Basketbol"),
    "voleybol": ("voleybol", "Voleybol"),
}

ACRONYMS = {
    "thk": "THK",
    "esogu": "ESOGÜ",
    "esogü": "ESOGÜ",
    "tobb": "TOBB",
    "odtu": "ODTÜ",
    "odtü": "ODTÜ",
    "itu": "İTÜ",
    "itü": "İTÜ",
    "iibf": "İİBF",
    "i̇ibf": "İİBF",
    "shg": "SHG",
    "usaf": "USAF",
    "fpv": "FPV",
    "vs": "vs",
    "ve": "ve",
}

IMAGE_EXTS = (".jpg", ".jpeg", ".png", ".webp")
SKIP_DIRS = {"_islenenler", "_archive", ".git", "__pycache__"}


def slugify(text):
    text = unicodedata.normalize("NFC", text)
    tr_map = str.maketrans(
        {
            "ç": "c",
            "Ç": "c",
            "ğ": "g",
            "Ğ": "g",
            "ı": "i",
            "I": "i",
            "İ": "i",
            "ö": "o",
            "Ö": "o",
            "ş": "s",
            "Ş": "s",
            "ü": "u",
            "Ü": "u",
        }
    )
    text = text.translate(tr_map).lower()
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return text or "etkinlik"


def tr_title_word(word):
    low = word.lower()
    if low in ACRONYMS:
        return ACRONYMS[low]
    if not word:
        return word
    first = word[0]
    upper_first = "İ" if first == "i" else ("I" if first == "ı" else first.upper())
    return upper_first + word[1:].lower()


def smart_title(text):
    text = unicodedata.normalize("NFC", text).strip()
    words = re.split(r"\s+", text)
    return " ".join(tr_title_word(w) for w in words if w)


def parse_event_and_date(folder_name, fallback_label):
    """Klasör adından etkinlik adını ve sondaki DD.MM.YYYY / YYYY tarihini ayırır."""
    clean = unicodedata.normalize("NFC", folder_name).strip()
    clean = re.sub(r"[_]+", " ", clean)
    clean = re.sub(r"\s+", " ", clean).strip()

    # DD.MM.YYYY veya DD-MM-YYYY
    m = re.match(r"^(.*?)\s+(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})$", clean)
    if m:
        event_raw = m.group(1).strip(" -_")
        d, mo, y = int(m.group(2)), int(m.group(3)), m.group(4)
        date_str = f"{d:02d}.{mo:02d}.{y}"
        return smart_title(event_raw) or fallback_label, date_str

    # Sadece sondaki 4 haneli yıl
    m_year = re.match(r"^(.*?)\s+(\d{4})$", clean)
    if m_year:
        event_raw = m_year.group(1).strip(" -_")
        return smart_title(event_raw) or fallback_label, m_year.group(2)

    return smart_title(clean) or fallback_label, ""


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def optimize_image(src, dst):
    with Image.open(src) as img:
        img = ImageOps.exif_transpose(img).convert("RGB")
        max_dim = 2000
        ratio = min(max_dim / max(img.width, 1), max_dim / max(img.height, 1))
        if ratio < 1.0:
            img = img.resize(
                (max(1, int(img.width * ratio)), max(1, int(img.height * ratio))),
                Image.Resampling.LANCZOS,
            )
        img.save(dst, "JPEG", quality=85, optimize=True)


def next_slug_filename(slug_base, images_dir):
    idx = 1
    while True:
        candidate = f"{slug_base}-{idx:02d}.jpg"
        if not os.path.exists(os.path.join(images_dir, candidate)):
            return candidate
        idx += 1


def ensure_filter_tab(html_text, cat_key, cat_label):
    if f'data-filter="{cat_key}"' in html_text:
        return html_text
    tab_btn = f'            <button type="button" class="tab-btn" data-filter="{cat_key}" role="tab" aria-selected="false">{htmllib.escape(cat_label)}</button>\n'
    marker = '          </div>\n        </div>\n\n        <div class="fpv-stage"'
    if marker in html_text:
        return html_text.replace(marker, tab_btn + marker, 1)
    return html_text


def collect_uploads(upload_dir):
    """
    Desteklenen yapı:
      portfolyo_yukle/<brans>/antrenman/<alt-klasor>/*.jpg
      portfolyo_yukle/<brans>/antrenman/*.jpg
      portfolyo_yukle/<brans>/<etkinlik ve tarih>/*.jpg
      portfolyo_yukle/<brans>/*.jpg
    """
    batches = []
    if not os.path.isdir(upload_dir):
        return batches

    for entry in sorted(os.listdir(upload_dir)):
        if entry.startswith(".") or entry.lower() in SKIP_DIRS:
            continue
        branch_path = os.path.join(upload_dir, entry)
        if not os.path.isdir(branch_path):
            continue

        branch_slug = slugify(entry)
        if branch_slug not in BRANCH_MAP:
            continue
        cat_key, cat_label = BRANCH_MAP[branch_slug]

        # 1) Branş klasörünün doğrudan içindeki görseller
        direct_imgs = sorted(
            f
            for f in os.listdir(branch_path)
            if not f.startswith(".")
            and os.path.isfile(os.path.join(branch_path, f))
            and f.lower().endswith(IMAGE_EXTS)
        )
        if direct_imgs:
            batches.append(
                {
                    "cat_key": cat_key,
                    "cat_label": cat_label,
                    "event_name": cat_label,
                    "date_str": "",
                    "files": [os.path.join(branch_path, f) for f in direct_imgs],
                }
            )

        # 2) Alt klasörler (antrenman veya etkinlik/tarih)
        for sub in sorted(os.listdir(branch_path)):
            if sub.startswith(".") or sub.lower() in SKIP_DIRS:
                continue
            sub_path = os.path.join(branch_path, sub)
            if not os.path.isdir(sub_path):
                continue

            sub_slug = slugify(sub)
            if sub_slug == "antrenman":
                # antrenman/ içindeki doğrudan görseller
                ant_imgs = sorted(
                    f
                    for f in os.listdir(sub_path)
                    if not f.startswith(".")
                    and os.path.isfile(os.path.join(sub_path, f))
                    and f.lower().endswith(IMAGE_EXTS)
                )
                if ant_imgs:
                    batches.append(
                        {
                            "cat_key": cat_key,
                            "cat_label": cat_label,
                            "event_name": f"{cat_label} Antrenman",
                            "date_str": "",
                            "files": [os.path.join(sub_path, f) for f in ant_imgs],
                        }
                    )
                # antrenman/<alt-klasor>/
                for nested in sorted(os.listdir(sub_path)):
                    if nested.startswith(".") or nested.lower() in SKIP_DIRS:
                        continue
                    nested_path = os.path.join(sub_path, nested)
                    if not os.path.isdir(nested_path):
                        continue
                    n_imgs = sorted(
                        f
                        for f in os.listdir(nested_path)
                        if not f.startswith(".")
                        and os.path.isfile(os.path.join(nested_path, f))
                        and f.lower().endswith(IMAGE_EXTS)
                    )
                    if n_imgs:
                        ev, dt = parse_event_and_date(nested, f"{cat_label} Antrenman")
                        batches.append(
                            {
                                "cat_key": cat_key,
                                "cat_label": cat_label,
                                "event_name": ev,
                                "date_str": dt,
                                "files": [os.path.join(nested_path, f) for f in n_imgs],
                            }
                        )
            else:
                ev_imgs = sorted(
                    f
                    for f in os.listdir(sub_path)
                    if not f.startswith(".")
                    and os.path.isfile(os.path.join(sub_path, f))
                    and f.lower().endswith(IMAGE_EXTS)
                )
                if ev_imgs:
                    ev, dt = parse_event_and_date(sub, cat_label)
                    batches.append(
                        {
                            "cat_key": cat_key,
                            "cat_label": cat_label,
                            "event_name": ev,
                            "date_str": dt,
                            "files": [os.path.join(sub_path, f) for f in ev_imgs],
                        }
                    )

    return batches


def main():
    no_push = "--no-push" in sys.argv
    upload_dir = resolve_upload_dir()
    site_dir = resolve_site_dir()
    index_path = os.path.join(site_dir, "index.html")
    images_dir = os.path.join(site_dir, "images")
    data_dir = os.path.join(site_dir, "data")
    manifest_path = os.path.join(data_dir, "processed_uploads.json")
    gallery_json_path = os.path.join(data_dir, "gallery.json")

    if not os.path.isfile(index_path):
        print(f"HATA: {index_path} bulunamadı!")
        sys.exit(1)

    os.makedirs(images_dir, exist_ok=True)
    os.makedirs(data_dir, exist_ok=True)

    processed = {}
    if os.path.isfile(manifest_path):
        try:
            with open(manifest_path, "r", encoding="utf-8") as f:
                processed = json.load(f)
        except Exception:
            processed = {}

    batches = collect_uploads(upload_dir)
    if not batches:
        print(f"Aktif site: {site_dir}")
        print(f"Kaynak klasör: {upload_dir}")
        print("Yüklenecek yeni fotoğraf bulunamadı.")
        return

    with open(index_path, "r", encoding="utf-8") as f:
        html_text = f.read()

    archive_stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
    archive_root = os.path.join(upload_dir, "_islenenler", archive_stamp)

    new_cards = []
    added_records = []
    skipped_dups = 0

    for batch in batches:
        cat_key = batch["cat_key"]
        cat_label = batch["cat_label"]
        event_name = batch["event_name"]
        date_str = batch["date_str"]

        slug_parts = [slugify(event_name)]
        if date_str:
            slug_parts.append(date_str.replace(".", "-"))
        slug_base = "-".join(p for p in slug_parts if p)

        for src_path in batch["files"]:
            file_hash = sha256_file(src_path)
            if file_hash in processed:
                skipped_dups += 1
                continue

            out_name = next_slug_filename(slug_base, images_dir)
            dst_path = os.path.join(images_dir, out_name)
            optimize_image(src_path, dst_path)

            rel_src = f"images/{out_name}"
            esc_event = htmllib.escape(event_name)
            esc_date = htmllib.escape(date_str)
            aria = f"{esc_event} — {esc_date}" if date_str else esc_event

            card_html = (
                f'            <article class="frame" data-cat="{cat_key}" '
                f'data-src="{rel_src}" data-title="{esc_event}" data-meta="{esc_date}" '
                f'tabindex="0" role="button" aria-label="{aria}">\n'
                f'              <div class="frame-img-wrap">\n'
                f'                <img src="{rel_src}" alt="{esc_event}" loading="lazy" decoding="async">\n'
                f'              </div>\n'
                f'              <div class="frame-info">\n'
                f'                <h3 class="frame-title">{esc_event}</h3>\n'
                f'                <span class="frame-meta">{esc_date}</span>\n'
                f'              </div>\n'
                f'            </article>'
            )
            new_cards.append(card_html)
            html_text = ensure_filter_tab(html_text, cat_key, cat_label)

            processed[file_hash] = {
                "file": rel_src,
                "cat": cat_key,
                "event": event_name,
                "date": date_str,
                "added_at": archive_stamp,
            }
            added_records.append(processed[file_hash])

            # Orijinal dosyayı _islenenler/ arşivine taşı
            rel_orig = os.path.relpath(src_path, upload_dir)
            arc_dst = os.path.join(archive_root, rel_orig)
            os.makedirs(os.path.dirname(arc_dst), exist_ok=True)
            shutil.move(src_path, arc_dst)

    if not new_cards:
        print(f"Yeni fotoğraf eklenmedi (mükerrer atlanan: {skipped_dups}).")
        return

    marker = '<div class="contact-sheet" id="contactSheet">'
    if marker not in html_text:
        print("HATA: index.html içinde #contactSheet bulunamadı!")
        sys.exit(1)

    html_text = html_text.replace(
        marker, marker + "\n" + "\n\n".join(new_cards) + "\n", 1
    )

    with open(index_path, "w", encoding="utf-8") as f:
        f.write(html_text)

    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(processed, f, ensure_ascii=False, indent=2)

    gallery_list = []
    if os.path.isfile(gallery_json_path):
        try:
            with open(gallery_json_path, "r", encoding="utf-8") as f:
                gallery_list = json.load(f)
        except Exception:
            gallery_list = []
    gallery_list = added_records + gallery_list
    with open(gallery_json_path, "w", encoding="utf-8") as f:
        json.dump(gallery_list, f, ensure_ascii=False, indent=2)

    print(f"Başarılı: {len(new_cards)} yeni fotoğraf optimize edilip eklendi.")
    if skipped_dups:
        print(f"Mükerrer olduğu için atlanan: {skipped_dups}")
    for rec in added_records:
        dt_part = f" ({rec['date']})" if rec["date"] else ""
        print(f"  + [{rec['cat']}] {rec['event']}{dt_part} -> {rec['file']}")

    if not no_push:
        try:
            subprocess.run(["git", "-C", REPO_DIR, "add", "."], check=True)
            subprocess.run(
                [
                    "git",
                    "-C",
                    REPO_DIR,
                    "commit",
                    "-m",
                    f"Portfolyo guncellendi ({len(new_cards)} yeni kare)",
                ],
                check=False,
            )
            subprocess.run(["git", "-C", REPO_DIR, "push"], check=False)
        except Exception as exc:
            print(f"Git push uyarısı: {exc}")


if __name__ == "__main__":
    main()
