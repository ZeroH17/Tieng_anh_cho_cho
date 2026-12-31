import json
import os
import re
import time
from pathlib import Path

from faster_whisper import WhisperModel

REPO_DIR = Path(r"d:\English\Tieng_anh_cho_cho")
DATA_DIR = REPO_DIR / "src" / "data"
AUDIO_DIR = REPO_DIR / "public" / "audio"
CACHE_DIR = Path(
    r"C:\Users\G14\.gemini\antigravity\brain\8143cacf-78e9-4166-a64f-0f7687280833\scratch\asr_cache"
)
CACHE_DIR.mkdir(parents=True, exist_ok=True)

US_UK = {
    "favourite": "favorite",
    "colour": "color",
    "colours": "colors",
    "theatre": "theater",
    "theatres": "theaters",
    "centre": "center",
    "centres": "centers",
    "programme": "program",
    "neighbour": "neighbor",
    "neighbours": "neighbors",
    "honour": "honor",
    "humour": "humor",
    "organise": "organize",
    "realise": "realize",
    "travelling": "traveling",
    "travelled": "traveled",
    "grey": "gray",
    "mum": "mom",
    "mums": "moms",
    "behaviour": "behavior",
    "behaviours": "behaviors",
    "glamour": "glamor",
    "glamorous": "glamorous",
    "flavour": "flavor",
    "labour": "labor",
    "analyse": "analyze",
    "apologise": "apologize",
    "recognise": "recognize",
    "cancelled": "canceled",
}

CONTRACTIONS = {
    "i'm": ["i", "am"],
    "you're": ["you", "are"],
    "he's": ["he", "is"],
    "she's": ["she", "is"],
    "it's": ["it", "is"],
    "we're": ["we", "are"],
    "they're": ["they", "are"],
    "isn't": ["is", "not"],
    "aren't": ["are", "not"],
    "wasn't": ["was", "not"],
    "weren't": ["were", "not"],
    "don't": ["do", "not"],
    "doesn't": ["does", "not"],
    "didn't": ["did", "not"],
    "can't": ["can", "not"],
    "cannot": ["can", "not"],
    "won't": ["will", "not"],
    "wouldn't": ["would", "not"],
    "shouldn't": ["should", "not"],
    "couldn't": ["could", "not"],
    "haven't": ["have", "not"],
    "hasn't": ["has", "not"],
    "i've": ["i", "have"],
    "you've": ["you", "have"],
    "we've": ["we", "have"],
    "they've": ["they", "have"],
    "i'll": ["i", "will"],
    "you'll": ["you", "will"],
    "he'll": ["he", "will"],
    "she'll": ["she", "will"],
    "we'll": ["we", "will"],
    "they'll": ["they", "will"],
    "i'd": ["i", "would"],
    "you'd": ["you", "would"],
    "he'd": ["he", "would"],
    "she'd": ["she", "would"],
    "we'd": ["we", "would"],
    "they'd": ["they", "would"],
    "that's": ["that", "is"],
    "there's": ["there", "is"],
    "what's": ["what", "is"],
    "who's": ["who", "is"],
    "where's": ["where", "is"],
    "let's": ["let", "us"],
    "gotta": ["got", "to"],
    "wanna": ["want", "to"],
    "gonna": ["going", "to"],
    "ya": ["you"],
}


def norm_word(w: str) -> str:
    w = w.lower().replace("’", "'").replace("‘", "'")
    w = re.sub(r"^[^a-z0-9]+|[^a-z0-9]+$", "", w)
    return US_UK.get(w, w)


def tokenize_expanded(text: str) -> list[str]:
    clean = re.sub(r"\[.*?\]", " ", text)
    clean = clean.replace("—", " ").replace("–", " ").replace("-", " ")
    raw_words = clean.split()
    out: list[str] = []
    for rw in raw_words:
        nw = norm_word(rw)
        if not nw:
            continue
        if nw in CONTRACTIONS:
            out.extend(CONTRACTIONS[nw])
        else:
            # Handle trailing possessive 's
            if nw.endswith("'s") and len(nw) > 2:
                out.append(nw[:-2])
            else:
                out.append(nw)
    return out


def levenshtein(a: str, b: str) -> int:
    if a == b:
        return 0
    m, n = len(a), len(b)
    if m == 0:
        return n
    if n == 0:
        return m
    prev = list(range(n + 1))
    for i in range(1, m + 1):
        curr = [i] + [0] * n
        ai = a[i - 1]
        for j in range(1, n + 1):
            cost = 0 if ai == b[j - 1] else 1
            curr[j] = min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
        prev = curr
    return prev[n]


def score_pair(tw: str, aw: str) -> int:
    if tw == aw:
        return 4
    if min(len(tw), len(aw)) >= 4 and levenshtein(tw, aw) <= 1:
        return 2
    if min(len(tw), len(aw)) >= 7 and levenshtein(tw, aw) <= 2:
        return 1
    # Stem/prefix tolerance for e.g. glamour/glamorous, theatres/theater
    if min(len(tw), len(aw)) >= 5 and (tw.startswith(aw[:5]) or aw.startswith(tw[:5])):
        return 1
    return -2


def align_tokens_semi_global(
    target_tokens: list[str],
    asr_tokens: list[dict],
) -> tuple[list[int | None], float]:
    """
    Semi-global Needleman-Wunsch DP:
    - Free leading & trailing gaps on the ASR stream (score 0) so spoken intros
      like "Listen a minute dot com. Actors." and outros are cleanly skipped.
    - Internal gaps: -2 for skipped target token, -1 for extra/noise ASR token.
    Returns mapping: target_idx -> matched asr_idx (or None).
    """
    m = len(target_tokens)
    n = len(asr_tokens)
    if m == 0 or n == 0:
        return [None] * m, 0.0

    # dp[i][j]: best score aligning target[0..i) to some suffix of asr[0..j)
    GAP_T = -2  # skip target token
    GAP_A = -1  # skip internal ASR token

    NEG_INF = -10**9
    # Use flat Python lists / bytearray for fast DP
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    bt = [bytearray(n + 1) for _ in range(m + 1)]  # 1=diag, 2=up(skip target), 3=left(skip asr)

    # Leading ASR gaps are FREE (row 0 stays all 0s)
    for i in range(1, m + 1):
        dp[i][0] = i * GAP_T
        bt[i][0] = 2

    asr_words = [x["norm"] for x in asr_tokens]

    for i in range(1, m + 1):
        tw = target_tokens[i - 1]
        row_dp = dp[i]
        prev_dp = dp[i - 1]
        row_bt = bt[i]
        for j in range(1, n + 1):
            sc = score_pair(tw, asr_words[j - 1])
            d_val = prev_dp[j - 1] + sc
            u_val = prev_dp[j] + GAP_T
            l_val = row_dp[j - 1] + GAP_A
            if d_val >= u_val and d_val >= l_val:
                row_dp[j] = d_val
                row_bt[j] = 1
            elif u_val >= l_val:
                row_dp[j] = u_val
                row_bt[j] = 2
            else:
                row_dp[j] = l_val
                row_bt[j] = 3

    # Free trailing ASR gaps: pick argmax j in last row
    best_j = n
    best_val = NEG_INF
    last_row = dp[m]
    for j in range(1, n + 1):
        if last_row[j] >= best_val:
            best_val = last_row[j]
            best_j = j

    mapping: list[int | None] = [None] * m
    i, j = m, best_j
    matched_count = 0
    while i > 0 and j > 0:
        move = bt[i][j]
        if move == 1:
            sc = score_pair(target_tokens[i - 1], asr_words[j - 1])
            if sc > 0:
                mapping[i - 1] = j - 1
                matched_count += 1
            i -= 1
            j -= 1
        elif move == 2:
            i -= 1
        else:
            j -= 1

    match_rate = matched_count / max(1, m)
    return mapping, match_rate


def transcribe_or_load_cache(model: WhisperModel, lesson_id: str, mp3_path: Path) -> list[dict]:
    cache_file = CACHE_DIR / f"{lesson_id}.json"
    if cache_file.exists():
        return json.loads(cache_file.read_text(encoding="utf-8"))

    segments, _info = model.transcribe(
        str(mp3_path),
        language="en",
        word_timestamps=True,
        beam_size=1,
        vad_filter=False,
        condition_on_previous_text=False,
    )
    words: list[dict] = []
    for seg in segments:
        if not seg.words:
            continue
        for w in seg.words:
            raw = (w.word or "").strip()
            if not raw:
                continue
            expanded = tokenize_expanded(raw)
            if not expanded:
                continue
            w_start = float(w.start)
            w_end = max(w_start + 0.05, float(w.end))
            # Split duration evenly if a contraction expanded to 2 tokens
            step = (w_end - w_start) / len(expanded)
            for k, tok in enumerate(expanded):
                words.append(
                    {
                        "word": raw,
                        "norm": tok,
                        "start": round(w_start + k * step, 3),
                        "end": round(w_start + (k + 1) * step, 3),
                    }
                )

    cache_file.write_text(json.dumps(words, ensure_ascii=False), encoding="utf-8")
    return words


def align_lesson(lesson: dict, asr_words: list[dict]) -> tuple[float, int]:
    duration = float(lesson["durationSec"])
    sentences = lesson["sentences"]

    target_tokens: list[str] = []
    sent_token_ranges: list[tuple[int, int]] = []
    for s in sentences:
        toks = tokenize_expanded(s["text"])
        start_i = len(target_tokens)
        target_tokens.extend(toks)
        sent_token_ranges.append((start_i, len(target_tokens)))

    mapping, match_rate = align_tokens_semi_global(target_tokens, asr_words)

    # Extract raw start/end per sentence from matched anchors
    raw_starts: list[float | None] = []
    raw_ends: list[float | None] = []
    for (ti0, ti1) in sent_token_ranges:
        matched_asr = [mapping[k] for k in range(ti0, ti1) if mapping[k] is not None]
        if matched_asr:
            first_w = asr_words[matched_asr[0]]
            last_w = asr_words[matched_asr[-1]]
            raw_starts.append(first_w["start"])
            raw_ends.append(last_w["end"])
        else:
            raw_starts.append(None)
            raw_ends.append(None)

    # Interpolate any missing sentence boundaries from nearest aligned neighbors
    n_s = len(sentences)
    for i in range(n_s):
        if raw_starts[i] is not None and raw_ends[i] is not None:
            continue
        prev_idx = next((p for p in range(i - 1, -1, -1) if raw_ends[p] is not None), None)
        next_idx = next((q for q in range(i + 1, n_s) if raw_starts[q] is not None), None)
        t_left = raw_ends[prev_idx] if prev_idx is not None else 0.0
        t_right = raw_starts[next_idx] if next_idx is not None else duration
        span_count = ((next_idx if next_idx is not None else n_s) - (prev_idx if prev_idx is not None else -1))
        pos_in_span = i - (prev_idx if prev_idx is not None else -1)
        seg_dur = max(0.5, (t_right - t_left) / max(1, span_count))
        raw_starts[i] = round(max(0.0, t_left + (pos_in_span - 1) * seg_dur), 3)
        raw_ends[i] = round(min(duration, t_left + pos_in_span * seg_dur), 3)

    # Apply subtle pre-roll (-0.08s) and tail padding (+0.14s) and enforce strict monotonicity
    final_starts: list[float] = []
    final_ends: list[float] = []
    for i in range(n_s):
        s_t = max(0.0, float(raw_starts[i]) - 0.08)
        e_t = min(duration, float(raw_ends[i]) + 0.14)
        if i > 0:
            prev_end = final_ends[i - 1]
            # If overlapping previous sentence's padded tail, split midpoint cleanly
            if s_t < prev_end:
                mid = (prev_end + s_t) / 2.0
                final_ends[i - 1] = round(max(final_starts[i - 1] + 0.25, mid), 2)
                s_t = final_ends[i - 1]
        if e_t <= s_t + 0.25:
            e_t = min(duration, s_t + 0.35)
        final_starts.append(round(s_t, 2))
        final_ends.append(round(e_t, 2))

    # Write sentence timestamps
    for i, s in enumerate(sentences):
        s["startSec"] = final_starts[i]
        s["endSec"] = final_ends[i]

    # Recompute exact (startSec, endSec) for keyPhrases & cloze blanks
    def find_sentence_span(phrase: str) -> tuple[float, float] | None:
        p_low = phrase.lower().strip()
        if not p_low:
            return None
        for s in sentences:
            if p_low in s["text"].lower():
                return (s["startSec"], s["endSec"])
        # Fallback: token overlap match
        p_toks = set(tokenize_expanded(phrase))
        if not p_toks:
            return None
        best_s = None
        best_ov = 0
        for s in sentences:
            s_toks = set(tokenize_expanded(s["text"]))
            ov = len(p_toks & s_toks)
            if ov > best_ov:
                best_ov = ov
                best_s = s
        if best_s and best_ov > 0:
            return (best_s["startSec"], best_s["endSec"])
        return None

    for kp in lesson.get("keyPhrases", []):
        span = find_sentence_span(kp.get("phrase", ""))
        if span:
            kp["startSec"], kp["endSec"] = span

    for cl in lesson.get("clozeLines", []):
        for pt in cl.get("parts", []):
            if pt.get("type") == "blank" and pt.get("answer"):
                span = find_sentence_span(pt["answer"])
                if span:
                    pt["startSec"], pt["endSec"] = span

    # Verify monotonicity
    non_mono = sum(
        1 for i in range(n_s) if sentences[i]["endSec"] <= sentences[i]["startSec"] or (i > 0 and sentences[i]["startSec"] < sentences[i - 1]["endSec"] - 0.01)
    )
    return match_rate, non_mono


def main():
    t0 = time.time()
    print("Loading faster-whisper model (base.en, int8, cpu_threads=8)...")
    model = WhisperModel("base.en", device="cpu", compute_type="int8", cpu_threads=8)
    print(f"Model loaded in {time.time() - t0:.1f}s")

    low_matches = []
    mono_errors = []

    for track, filename in [
        ("basic", "lessons-basic.json"),
        ("intermediate", "lessons-intermediate.json"),
    ]:
        json_path = DATA_DIR / filename
        lessons = json.loads(json_path.read_text(encoding="utf-8"))
        print(f"\n=== Aligning {track.upper()} ({len(lessons)} lessons) ===")
        for lesson in lessons:
            lid = lesson["id"]
            mp3_path = AUDIO_DIR / track / f"{lid}.mp3"
            if not mp3_path.exists():
                print(f"  MISSING MP3: {mp3_path}")
                continue
            lt0 = time.time()
            asr_words = transcribe_or_load_cache(model, lid, mp3_path)
            rate, non_mono = align_lesson(lesson, asr_words)
            dt = time.time() - lt0
            flag = " [LOW!]" if rate < 0.70 else ""
            if rate < 0.70:
                low_matches.append((lid, round(rate * 100, 1)))
            if non_mono > 0:
                mono_errors.append((lid, non_mono))
            print(
                f"  {lid}: match={rate*100:5.1f}% | sents={len(lesson['sentences']):2d} | s1={lesson['sentences'][0]['startSec']:5.2f}s->{lesson['sentences'][0]['endSec']:5.2f}s | {dt:.1f}s{flag}",
                flush=True,
            )

        json_path.write_text(json.dumps(lessons, ensure_ascii=False, indent=2), encoding="utf-8")

        if track == "basic":
            print("\n  Sample basic-01 first 4 sentences:")
            for s in lessons[0]["sentences"][:4]:
                print(f"    [{s['startSec']:5.2f}s -> {s['endSec']:5.2f}s] {s['text']}")
        else:
            print("\n  Sample intermediate-01 first 4 sentences:")
            for s in lessons[0]["sentences"][:4]:
                print(f"    [{s['startSec']:5.2f}s -> {s['endSec']:5.2f}s] {s['text']}")

    print("\n================ ALIGNMENT REPORT ================")
    print(f"Total elapsed: {time.time() - t0:.1f}s")
    print(f"Low match (<70%): {low_matches}")
    print(f"Monotonicity errors: {mono_errors}")


if __name__ == "__main__":
    main()
