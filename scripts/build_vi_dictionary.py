import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

DATA_DIR = Path(r"d:\English\Tieng_anh_cho_cho\src\data")
OUT_PATH = DATA_DIR / "dictionary-vi-offline.json"

CURATED_OVERRIDES = {
    "must": "phải, chắc hẳn",
    "can": "có thể, cái lon",
    "could": "có thể (quá khứ/lịch sự)",
    "should": "nên",
    "would": "sẽ, muốn",
    "may": "có thể, được phép",
    "might": "có thể, có lẽ",
    "will": "sẽ",
    "shall": "sẽ, nên",
    "like": "thích, giống như",
    "just": "chỉ, vừa mới",
    "act": "diễn xuất, hành động",
    "actor": "diễn viên",
    "actors": "các diễn viên",
    "acting": "diễn xuất, đang đóng vai",
    "stage": "sân khấu, giai đoạn",
    "stages": "các sân khấu, giai đoạn",
    "great": "tuyệt vời, vĩ đại",
    "right": "đúng, bên phải",
    "kind": "loại, tốt bụng",
    "mean": "có nghĩa là, xấu tính",
    "miss": "nhớ, bỏ lỡ",
    "watch": "xem, đồng hồ đeo tay",
    "play": "chơi, vở kịch",
    "well": "tốt, khỏe",
    "being": "việc trở thành, đang là",
    "confidence": "sự tự tin",
    "audience": "khán giả",
    "theater": "nhà hát, rạp hát",
    "theatre": "nhà hát, rạp hát",
    "front": "phía trước",
    "movie": "bộ phim",
    "movies": "các bộ phim",
    "successful": "thành công",
    "lucky": "may mắn",
    "huge": "khổng lồ, rất lớn",
    "amounts": "số lượng",
    "favourite": "yêu thích",
    "favorite": "yêu thích",
    "dead": "đã mất, không còn nữa",
    "cool": "ngầu, mát mẻ",
    "glamour": "vẻ hào nhoáng, quyến rũ",
    "glamorous": "hào nhoáng, quyến rũ",
    "famous": "nổi tiếng",
    "wish": "ước, mong muốn",
    "love": "yêu thích",
    "wonder": "tự hỏi, băn khoăn",
    "need": "cần",
    "really": "thực sự",
    "today's": "của ngày nay",
    "i'd": "tôi muốn / tôi sẽ (I would)",
    "it's": "nó là (it is)",
    "don't": "không (do not)",
    "can't": "không thể (cannot)",
    "won't": "sẽ không (will not)",
    "i'm": "tôi là (I am)",
    "you're": "bạn là (you are)",
    "we're": "chúng tôi là (we are)",
    "they're": "họ là (they are)",
    "he's": "anh ấy là (he is)",
    "she's": "cô ấy là (she is)",
    "there's": "có (there is)",
    "that's": "đó là (that is)",
    "what's": "cái gì là (what is)",
    "let's": "hãy cùng (let us)",
    "didn't": "đã không (did not)",
    "doesn't": "không (does not)",
    "isn't": "không phải (is not)",
    "aren't": "không phải (are not)",
    "wasn't": "đã không phải (was not)",
    "weren't": "đã không phải (were not)",
    "haven't": "vẫn chưa (have not)",
    "hasn't": "vẫn chưa (has not)",
    "i've": "tôi đã (I have)",
    "i'll": "tôi sẽ (I will)",
    "you'll": "bạn sẽ (you will)",
    "we'll": "chúng ta sẽ (we will)",
    "they'll": "họ sẽ (they will)",
    "in front of": "ở phía trước",
    "at the theater": "ở nhà hát",
    "black and white": "đen trắng",
    "in the old days": "ngày xưa",
    "huge amounts": "số lượng lớn",
}


def collect_corpus_terms() -> list[str]:
    terms: set[str] = set(CURATED_OVERRIDES.keys())
    word_re = re.compile(r"[a-zA-Z]+(?:'[a-zA-Z]+)?")

    for fn in [
        "lessons-basic.json",
        "lessons-intermediate.json",
        "lessons-a1.json",
        "lessons-voa.json",
    ]:
        lessons = json.loads((DATA_DIR / fn).read_text(encoding="utf-8"))
        for l in lessons:
            for s in l.get("sentences", []):
                for w in word_re.findall(s.get("text", "").lower()):
                    if len(w) >= 2:
                        terms.add(w)
            for kp in l.get("keyPhrases", []):
                ph = kp.get("phrase", "").strip().lower()
                if 2 <= len(ph) <= 40:
                    terms.add(ph)

    rw = json.loads((DATA_DIR / "reading-writing-a1.json").read_text(encoding="utf-8"))
    for u in rw:
        for k in ["mainReading", "story"]:
            for p in u[k].get("paragraphs", []):
                for w in word_re.findall(p.lower()):
                    if len(w) >= 2:
                        terms.add(w)

    return sorted(terms)


def gtx_translate(text: str) -> str:
    params = urllib.parse.urlencode(
        {"client": "gtx", "sl": "en", "tl": "vi", "dt": "t", "q": text}
    )
    url = f"https://translate.googleapis.com/translate_a/single?{params}"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=12) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    return "".join(seg[0] for seg in data[0] if seg and seg[0]).strip()


def translate_batch(batch: list[str]) -> dict[str, str]:
    joined = "\n".join(batch)
    try:
        out = gtx_translate(joined)
        lines = [ln.strip() for ln in out.split("\n")]
        if len(lines) == len(batch):
            return {src: dst for src, dst in zip(batch, lines) if dst}
    except Exception as e:
        print(f"  Batch err ({len(batch)}): {e}", flush=True)

    # Safe per-term fallback if newline count mismatched
    result: dict[str, str] = {}
    for term in batch:
        try:
            tr = gtx_translate(term)
            if tr:
                result[term] = tr
            time.sleep(0.08)
        except Exception as e:
            print(f"  Single err '{term}': {e}", flush=True)
    return result


def main():
    terms = collect_corpus_terms()
    print(f"Collected {len(terms)} unique English words/phrases.", flush=True)

    vi_map: dict[str, str] = {}
    if OUT_PATH.exists():
        try:
            vi_map = json.loads(OUT_PATH.read_text(encoding="utf-8"))
            print(f"Loaded {len(vi_map)} cached entries from existing file.", flush=True)
        except Exception:
            vi_map = {}

    todo = [t for t in terms if t not in vi_map and t not in CURATED_OVERRIDES]
    print(f"Need to translate {len(todo)} terms...", flush=True)

    BATCH_SIZE = 35
    for i in range(0, len(todo), BATCH_SIZE):
        batch = todo[i : i + BATCH_SIZE]
        translated = translate_batch(batch)
        vi_map.update(translated)
        if (i // BATCH_SIZE) % 10 == 0 or i + BATCH_SIZE >= len(todo):
            print(
                f"  Progress: {min(i + BATCH_SIZE, len(todo))}/{len(todo)} (total={len(vi_map)})",
                flush=True,
            )
            OUT_PATH.write_text(
                json.dumps(vi_map, ensure_ascii=False, separators=(",", ":")),
                encoding="utf-8",
            )
        time.sleep(0.18)

    # Apply curated high-quality overrides last
    vi_map.update(CURATED_OVERRIDES)

    # Final sorted compact save
    sorted_map = dict(sorted(vi_map.items()))
    OUT_PATH.write_text(
        json.dumps(sorted_map, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    size_kb = OUT_PATH.stat().st_size / 1024
    print(f"\nDONE! Saved {len(sorted_map)} entries to {OUT_PATH} ({size_kb:.1f} KB)", flush=True)
    for sample in ["must", "actor", "confidence", "great", "audience", "theater", "being"]:
        print(f"  {sample}: {sorted_map.get(sample)}")


if __name__ == "__main__":
    main()
