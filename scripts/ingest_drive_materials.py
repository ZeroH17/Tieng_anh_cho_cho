import json
import os
import re
import subprocess
import zipfile
from pathlib import Path

import pymupdf

DRIVE_DIR = Path(
    r"C:\Users\G14\.gemini\antigravity\brain\8143cacf-78e9-4166-a64f-0f7687280833\scratch\drive_materials"
)
REPO_DIR = Path(r"d:\English\Tieng_anh_cho_cho")
AUDIO_BASIC_DIR = REPO_DIR / "public" / "audio" / "basic"
AUDIO_INTER_DIR = REPO_DIR / "public" / "audio" / "intermediate"
DATA_DIR = REPO_DIR / "src" / "data"

AUDIO_BASIC_DIR.mkdir(parents=True, exist_ok=True)
AUDIO_INTER_DIR.mkdir(parents=True, exist_ok=True)
DATA_DIR.mkdir(parents=True, exist_ok=True)

TYPO_FIXES = {
    "bondong time": "bonding time",
    "beautifuf": "beautiful",
    "unbelieveable": "unbelievable",
    "ANWSER KEY": "ANSWER KEY",
}

def clean_text_unicode(s: str) -> str:
    s = s.replace("\u00a0", " ").replace("\u200b", "").replace("\ufeff", "")
    s = s.replace("\u00ad", "")  # soft hyphen
    s = s.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"')
    s = s.replace("–", "-").replace("—", " - ")
    for bad, good in TYPO_FIXES.items():
        if bad.lower() in s.lower() and bad != "ANWSER KEY":
            s = re.sub(re.escape(bad), good, s, flags=re.IGNORECASE)
    return s

def normalize_spaces(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip()

# =========================================================
# 1. AUDIO EXTRACTION & SILENCE-BASED TIMING ALIGNMENT
# =========================================================

def extract_audios():
    basic_map = {}
    with zipfile.ZipFile(DRIVE_DIR / "dictation_basic.zip", "r") as z:
        for info in z.infolist():
            if info.filename.lower().endswith(".mp3"):
                base = os.path.basename(info.filename)
                m = re.search(r"Lesson\s+(\d+)", base, re.IGNORECASE)
                if not m:
                    continue
                num = int(m.group(1))
                out_path = AUDIO_BASIC_DIR / f"basic-{num:02d}.mp3"
                with open(out_path, "wb") as f:
                    f.write(z.read(info.filename))
                basic_map[num] = out_path

    inter_map = {}
    with zipfile.ZipFile(DRIVE_DIR / "dictation_intermediate.zip", "r") as z:
        for info in z.infolist():
            if info.filename.lower().endswith(".mp3"):
                base = os.path.basename(info.filename)
                m = re.match(r"^(\d+)\s+", base)
                if not m:
                    continue
                num = int(m.group(1))
                out_path = AUDIO_INTER_DIR / f"intermediate-{num:02d}.mp3"
                with open(out_path, "wb") as f:
                    f.write(z.read(info.filename))
                inter_map[num] = out_path

    return basic_map, inter_map


def probe_duration(mp3_path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(mp3_path),
        ],
        text=True,
    ).strip()
    return round(float(out), 3)


def detect_silence_midpoints(mp3_path: Path, min_count: int = 3):
    for noise, dur in [("-35dB", "0.4"), ("-28dB", "0.35"), ("-22dB", "0.3"), ("-18dB", "0.25")]:
        res = subprocess.run(
            [
                "ffmpeg",
                "-i",
                str(mp3_path),
                "-af",
                f"silencedetect=noise={noise}:d={dur}",
                "-f",
                "null",
                "-",
            ],
            capture_output=True,
            text=True,
        )
        mids = []
        cur_start = None
        for line in res.stderr.splitlines():
            ms = re.search(r"silence_start:\s*([0-9.]+)", line)
            me = re.search(r"silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)", line)
            if ms:
                cur_start = float(ms.group(1))
            elif me and cur_start is not None:
                end = float(me.group(1))
                mid = (cur_start + end) / 2.0
                if mid > 0.35:
                    mids.append(mid)
                cur_start = None
        if len(mids) >= min_count:
            return sorted(set(round(m, 3) for m in mids))
    return []


def align_sentences_to_audio(sentences: list[dict], duration: float, pauses: list[float]):
    if not sentences:
        return
    weights = [max(8, len(s["text"])) for s in sentences]
    total_w = sum(weights)
    if total_w <= 0 or duration <= 0:
        return

    # Compute raw proportional boundaries
    raw_bounds = [0.0]
    acc = 0.0
    for w in weights[:-1]:
        acc += w
        raw_bounds.append(duration * (acc / total_w))
    raw_bounds.append(duration)

    # Snap internal boundaries to nearest pause midpoint within ±2.5s while keeping monotonic
    snapped = [0.0]
    for i in range(1, len(raw_bounds) - 1):
        target = raw_bounds[i]
        prev_b = snapped[-1] + 0.6
        max_b = duration - 0.5 * (len(sentences) - i)
        candidates = [p for p in pauses if prev_b <= p <= max_b and abs(p - target) <= 2.6]
        if candidates:
            best = min(candidates, key=lambda p: abs(p - target))
            snapped.append(round(best, 2))
        else:
            clamped = max(prev_b, min(max_b, target))
            snapped.append(round(clamped, 2))
    snapped.append(round(duration, 2))

    for i, s in enumerate(sentences):
        s["startSec"] = snapped[i]
        s["endSec"] = max(round(snapped[i] + 0.4, 2), snapped[i + 1])


# =========================================================
# 2. BASIC & INTERMEDIATE DICTATION PDF PARSING
# =========================================================

def strip_basic_line(line: str) -> bool:
    l = line.strip()
    if not l:
        return True
    if any(
        k in l
        for k in [
            "IELTS Online",
            "Lộ trình cá nhân",
            "Website:",
            "Hotline:",
            "ieltsxuanphi",
            "Xuan Phi IELTS",
        ]
    ):
        return True
    if l in ("IELTS", "CONTENT", "CONTENTS"):
        return True
    if re.fullmatch(r"\d{1,3}", l):
        return True
    return False


def parse_answer_key(ans_text: str) -> dict[int, str]:
    ans_text = clean_text_unicode(ans_text)
    # Remove ANSWER KEY / ANWSER KEY header
    ans_text = re.sub(r"^\s*AN[SW]{2}ER\s+KEY\s*", "", ans_text, flags=re.IGNORECASE)
    # Normalize linebreaks inside answer table to spaces
    flat = re.sub(r"\s+", " ", ans_text).strip()
    matches = list(re.finditer(r"\((\d+)\)\s*", flat))
    result = {}
    for i, m in enumerate(matches):
        num = int(m.group(1))
        start = m.end()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(flat)
        val = flat[start:end].strip()
        # Clean stray trailing periods unless part of abbreviation, and stray quotes
        val = re.sub(r"\s*\.\s*$", "", val).strip()
        val = normalize_spaces(val)
        if val:
            result[num] = val
    return result


SPEAKER_RE = re.compile(
    r"^([A-Z][A-Za-z0-9\s\-'\.]{0,22}?):\s*(.*)$"
)
VALID_SPEAKER_MAX_WORDS = 3


def split_speaker(line: str):
    m = SPEAKER_RE.match(line.strip())
    if not m:
        return None, line.strip()
    sp = m.group(1).strip()
    rest = m.group(2).strip()
    # Filter false positives like URLs or times or sentences starting with "Note:"
    if len(sp.split()) > VALID_SPEAKER_MAX_WORDS:
        return None, line.strip()
    if sp.lower() in {"http", "https", "note", "bonus", "lesson", "example", "tip"}:
        return None, line.strip()
    if re.search(r"\d", sp) and sp not in {"Speaker 1", "Speaker 2", "Man 1", "Man 2", "Woman 1", "Woman 2"}:
        return None, line.strip()
    return sp, rest


BLANK_PATTERN = re.compile(r"\((\d+)\)\s*(?:[.\u2026_…][.\u2026_…\s]{1,}|[.\u2026_…]+)")


def build_cloze_and_sentences(
    body_text: str,
    answers: dict[int, str],
    lesson_id: str,
    is_dialogue: bool = False,
):
    raw_lines = [clean_text_unicode(l).rstrip() for l in body_text.splitlines()]
    # Remove empty leading/trailing lines
    while raw_lines and not raw_lines[0].strip():
        raw_lines.pop(0)
    while raw_lines and not raw_lines[-1].strip():
        raw_lines.pop()

    # Merge wrapped lines into logical speaker paragraphs or prose paragraphs
    blocks: list[tuple[str | None, str]] = []
    cur_speaker = None
    cur_text = ""

    def flush():
        nonlocal cur_speaker, cur_text
        t = normalize_spaces(cur_text)
        if t:
            blocks.append((cur_speaker, t))
        cur_speaker = None
        cur_text = ""

    for line in raw_lines:
        s = line.strip()
        if not s:
            if is_dialogue and cur_text:
                flush()
            elif not is_dialogue and cur_text:
                # Only flush prose if previous ended with sentence punctuation and this looks new
                if re.search(r"[.?!\"']$", cur_text.strip()):
                    flush()
            continue
        sp, rest = split_speaker(s)
        if sp is not None:
            flush()
            cur_speaker = sp
            cur_text = rest
        else:
            if cur_text:
                cur_text += " " + s
            else:
                cur_text = s
    flush()

    # Build clozeLines from blocks
    cloze_lines = []
    matched_blanks = set()

    for idx, (sp, text) in enumerate(blocks):
        parts = []
        last = 0
        for m in BLANK_PATTERN.finditer(text):
            if m.start() > last:
                chunk = text[last : m.start()]
                if chunk:
                    parts.append({"type": "text", "value": chunk})
            bid = int(m.group(1))
            ans = answers.get(bid, "")
            if ans:
                matched_blanks.add(bid)
            parts.append(
                {
                    "type": "blank",
                    "blankId": bid,
                    "answer": ans,
                    "hint": f"{len(ans.split())} từ" if ans else "",
                }
            )
            last = m.end()
        if last < len(text):
            parts.append({"type": "text", "value": text[last:]})
        if parts:
            cloze_lines.append(
                {
                    "id": f"{lesson_id}-cl-{idx+1}",
                    "speaker": sp,
                    "parts": parts,
                }
            )

    # Reconstruct full text per block (with blanks filled in cleanly)
    def smart_fill(prefix: str, ans: str, suffix: str) -> str:
        if not ans:
            return "[...]"
        p = prefix.rstrip()
        # Keep uppercase if start of block or after . ? ! or quote start or "I "
        at_start = (not p) or bool(re.search(r"[.?!:]\s*[\"']?$", p)) or p.endswith('"')
        # Keep capitalization for proper nouns / I / I'm / known acronyms
        words = ans.split()
        first_w = words[0]
        preserve_upper = (
            first_w in {"I", "I'm", "I'd", "I'll", "I've"}
            or (len(first_w) >= 2 and first_w.isupper())
            or first_w in {
                "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
                "January", "February", "March", "April", "May", "June", "July", "August",
                "September", "October", "November", "December",
                "Germany", "Japan", "Brazil", "Italy", "Spain", "Egypt", "Canada", "Australia",
                "London", "Hollywood", "Bollywood", "Christmas", "English", "Vietnamese",
                "Goldilocks", "Pitbull", "World", "Cup", "American", "British", "French",
                "iPhone", "Mr", "Mrs", "Dr", "Carter", "Riverview", "Cinemas",
            }
        )
        out = ans
        if not at_start and not preserve_upper and len(first_w) > 1 and first_w[0].isupper() and not first_w[1].isupper():
            out = first_w[0].lower() + first_w[1:] + (" " + " ".join(words[1:]) if len(words) > 1 else "")
        # Remove trailing punctuation duplication if suffix starts with punctuation
        if suffix and suffix.lstrip()[:1] in ".?!," and out.endswith((".", "?", "!", ",")):
            out = out[:-1]
        return out

    sentences = []
    sent_counter = 1
    for sp, text in blocks:
        # Fill blanks
        filled_parts = []
        last = 0
        for m in BLANK_PATTERN.finditer(text):
            prefix = text[last : m.start()]
            filled_parts.append(prefix)
            bid = int(m.group(1))
            ans = answers.get(bid, "")
            before_so_far = "".join(filled_parts)
            after_slice = text[m.end() :]
            # Ensure nice spacing around filled answer
            val = smart_fill(before_so_far, ans, after_slice)
            if filled_parts and before_so_far and not before_so_far.endswith((" ", '"', "'", "(", "[")):
                filled_parts.append(" ")
            filled_parts.append(val)
            if after_slice and after_slice[0] not in (" ", ".", ",", "?", "!", ";", ":", '"', "'", ")", "]"):
                filled_parts.append(" ")
            last = m.end()
        filled_parts.append(text[last:])
        full_block = normalize_spaces("".join(filled_parts))
        full_block = re.sub(r"\s+([.,?!;:])", r"\1", full_block)
        # Clean multiple spaces before punctuation or stray " . . . "
        full_block = re.sub(r"\.\s+\.\s+\.", "...", full_block)
        full_block = re.sub(r"\s+\[", " [", full_block)

        # Split long monologues/turns into digestible listening sentences
        if len(full_block) > 135 or not sp:
            raw_sents = re.split(r'(?<=[.?!])\s+(?=[A-Z"\'\[])', full_block)
            # Merge tiny fragments (< 22 chars) with neighbors
            merged = []
            for rs in raw_sents:
                rs = rs.strip()
                if not rs:
                    continue
                if merged and len(merged[-1]) < 24 and not sp:
                    merged[-1] += " " + rs
                elif merged and len(rs) < 16:
                    merged[-1] += " " + rs
                else:
                    merged.append(rs)
        else:
            merged = [full_block]

        for s_text in merged:
            if not s_text.strip():
                continue
            # Identify any answer key phrases appearing in this sentence
            matched_kps = []
            for _bid, ans in answers.items():
                if ans and ans.lower() in s_text.lower() and ans not in matched_kps:
                    matched_kps.append(ans)
            sentences.append(
                {
                    "id": f"{lesson_id}-s-{sent_counter}",
                    "speaker": sp,
                    "text": s_text.strip(),
                    "startSec": 0.0,
                    "endSec": 3.0,
                    "keyPhrases": matched_kps[:4],
                }
            )
            sent_counter += 1

    # Also build keyPhrases array from answer key
    key_phrases = []
    for bid in sorted(answers.keys()):
        ans = answers[bid]
        # Find sentence containing it
        ex = next((s for s in sentences if ans.lower() in s["text"].lower()), None)
        key_phrases.append(
            {
                "id": f"{lesson_id}-kp-{bid}",
                "phrase": ans,
                "exampleSentence": ex["text"] if ex else "",
                "startSec": ex["startSec"] if ex else None,
                "endSec": ex["endSec"] if ex else None,
            }
        )

    return cloze_lines, sentences, key_phrases, matched_blanks


def parse_dictation_pdf(pdf_path: Path, start_page: int, track: str, audio_map: dict[int, Path]):
    doc = pymupdf.open(pdf_path)
    full_lines = []
    for p in range(start_page, len(doc)):
        text = doc[p].get_text("text")
        for line in text.splitlines():
            if strip_basic_line(line):
                continue
            full_lines.append(clean_text_unicode(line))

    joined = "\n".join(full_lines)

    if track == "basic":
        header_re = re.compile(r"^Lesson\s+(\d+)\s*:\s*(.+)$", re.MULTILINE)
    else:
        # Intermediate headers: "1 A healthy lifestyle", "12  World Cup soccer", etc.
        header_re = re.compile(r"^(\d{1,2})[ \t]+([A-Z][A-Za-z0-9:,'&\-\. ]+)$", re.MULTILINE)

    headers = []
    for m in header_re.finditer(joined):
        num = int(m.group(1))
        title = m.group(2).strip().rstrip(".")
        if track == "intermediate":
            # Filter out false matches (must be 1..24 in order and not a sentence)
            if not (1 <= num <= 24):
                continue
            if len(title.split()) > 7:
                continue
            if re.search(r"\b(answer key|anwser key|pounds|minutes|hours|am|pm)\b", title.lower()):
                continue
            expected = (headers[-1][0] + 1) if headers else 1
            if num != expected:
                continue
        else:
            if not (1 <= num <= 24):
                continue
            if headers and headers[-1][0] == num:
                continue
        headers.append((num, title, m.start(), m.end()))

    lessons = []
    for i, (num, title, _hstart, hend) in enumerate(headers):
        sec_end = headers[i + 1][2] if i + 1 < len(headers) else len(joined)
        section = joined[hend:sec_end].strip()

        # Split script vs ANSWER KEY (with typo ANWSER KEY)
        ak_match = re.search(r"\bAN[SW]{2}ER\s+KEY\b", section, re.IGNORECASE)
        if ak_match:
            body_text = section[: ak_match.start()].strip()
            ans_text = section[ak_match.end() :].strip()
        else:
            body_text = section
            ans_text = ""

        answers = parse_answer_key(ans_text)
        lesson_id = f"{track}-{num:02d}"
        is_dialogue = bool(re.search(r"^(?:A|B|Man|Woman|Young Man|Dad|Daughter|Father|Customer|Passenger|Driver|Waiter|Receptionist|Sales Associate|Pete|Markus|Scott|Stuart|Amy|Josh|Michael|Dean|Tod):", body_text, re.MULTILINE))

        cloze_lines, sentences, key_phrases, matched_blanks = build_cloze_and_sentences(
            body_text, answers, lesson_id, is_dialogue=is_dialogue
        )

        # Align audio timings
        mp3_path = audio_map.get(num)
        duration = 0.0
        audio_url = None
        if mp3_path and mp3_path.exists():
            duration = probe_duration(mp3_path)
            pauses = detect_silence_midpoints(mp3_path)
            align_sentences_to_audio(sentences, duration, pauses)
            # Backfill sentence start/end onto keyPhrases and cloze blanks
            for kp in key_phrases:
                ex = next((s for s in sentences if kp["phrase"].lower() in s["text"].lower()), None)
                if ex:
                    kp["startSec"] = ex["startSec"]
                    kp["endSec"] = ex["endSec"]
            for cl in cloze_lines:
                for pt in cl["parts"]:
                    if pt["type"] == "blank" and pt.get("answer"):
                        ex = next((s for s in sentences if pt["answer"].lower() in s["text"].lower()), None)
                        if ex:
                            pt["startSec"] = ex["startSec"]
                            pt["endSec"] = ex["endSec"]
            audio_url = f"/audio/{track}/{track}-{num:02d}.mp3"

        # Assign CEFR & tags
        if track == "basic":
            cefr = "A1" if num <= 10 else "A2"
            tags = ["MP3 Bản xứ", "Chép chính tả", "Cơ bản"]
        else:
            cefr = "A2" if num <= 8 else "B1"
            tags = ["MP3 Bản xứ", "Chép chính tả", "Giao tiếp thực tế"]

        if is_dialogue:
            tags.append("Hội thoại")
        elif any(w in title.lower() for w in ["story", "peacock", "lion", "grasshopper", "crow", "goldilocks"]):
            tags.append("Truyện kể")
        else:
            tags.append("Độc thoại")

        lessons.append(
            {
                "id": lesson_id,
                "track": track,
                "order": num,
                "title": normalize_spaces(title),
                "subtitle": f"Bài {num:02d} • {len(answers)} cụm từ nghe điền",
                "cefr": cefr,
                "audioType": "mp3",
                "audioUrl": audio_url,
                "durationSec": duration,
                "tags": tags,
                "hasCloze": len(matched_blanks) > 0,
                "clozeLines": cloze_lines,
                "sentences": sentences,
                "keyPhrases": key_phrases,
                "_debug": {
                    "answersCount": len(answers),
                    "matchedBlanks": len(matched_blanks),
                    "missingBlanks": sorted(set(answers.keys()) - matched_blanks),
                },
            }
        )

    return lessons


# =========================================================
# 3. ENGLISH FROM ZERO A1 PDF PARSING (12 UNITS)
# =========================================================

A1_UNIT_META = [
    (1, "Hello! Nice to Meet You", "The verb be: am, is, are", 3, 18),
    (2, "Where Are You From?", "be with we, you, they + not", 19, 34),
    (3, "My Family", "have got / has got + possessive 's", 35, 50),
    (4, "My Day", "Present simple: I work, she works", 51, 67),
    (5, "Food and Drink", "a / an, some and any", 68, 83),
    (6, "My Home", "There is / There are", 84, 100),
    (7, "Out and About", "can / can't", 101, 117),
    (8, "Shopping", "this, that, these, those", 118, 134),
    (9, "Free Time", "like, love, hate + -ing", 135, 151),
    (10, "Right Now", "Present continuous: I'm waiting", 152, 168),
    (11, "Yesterday", "Past simple: was, were and -ed verbs", 169, 185),
    (12, "Plans and Dreams", "going to: plans and predictions", 186, 202),
]


def parse_a1_pdf(pdf_path: Path):
    doc = pymupdf.open(pdf_path)

    # Extract listening scripts from pages 203-208 (0-indexed 202-207)
    ak_text = ""
    for p in range(202, min(208, len(doc))):
        t = doc[p].get_text("text")
        for line in t.splitlines():
            if "concordhomework.com" in line or "Dr Henry English" in line:
                continue
            ak_text += clean_text_unicode(line) + "\n"

    # Split by "Listening script:"
    script_blocks = {}
    unit_markers = list(re.finditer(r"Unit\s+(\d+):\s+([^\n]+)", ak_text))
    ls_markers = list(re.finditer(r"Listening script:\s*([^\n]+)", ak_text))

    for idx, m in enumerate(ls_markers):
        # Determine unit number by finding closest preceding Unit marker
        unit_num = idx + 1
        for um in unit_markers:
            if um.start() < m.start():
                unit_num = int(um.group(1))
        ls_title = m.group(1).strip()
        start = m.end()
        # End at next Unit marker or end of doc
        end = len(ak_text)
        for um in unit_markers:
            if um.start() > start:
                end = um.start()
                break
        if idx + 1 < len(ls_markers) and ls_markers[idx + 1].start() < end:
            end = ls_markers[idx + 1].start()
        raw = ak_text[start:end].strip()
        script_blocks[unit_num] = (ls_title, raw)

    lessons = []
    dict_entries = []

    for num, title, grammar, p_start, p_end in A1_UNIT_META:
        lesson_id = f"a1-{num:02d}"
        ls_title, raw_script = script_blocks.get(num, (title, ""))

        # Parse dialogue speaker lines
        sentences = []
        cur_sp = None
        cur_txt = ""
        sent_idx = 1

        def flush_a1():
            nonlocal cur_sp, cur_txt, sent_idx
            t = normalize_spaces(cur_txt)
            if t:
                sentences.append(
                    {
                        "id": f"{lesson_id}-s-{sent_idx}",
                        "speaker": cur_sp,
                        "text": t,
                        "startSec": round((sent_idx - 1) * 4.0, 1),
                        "endSec": round(sent_idx * 4.0, 1),
                    }
                )
                sent_idx += 1
            cur_sp = None
            cur_txt = ""

        for line in raw_script.splitlines():
            s = line.strip()
            if not s:
                continue
            sp, rest = split_speaker(s)
            if sp is not None:
                flush_a1()
                cur_sp = sp
                cur_txt = rest
            else:
                cur_txt = (cur_txt + " " + s).strip() if cur_txt else s
        flush_a1()

        # Extract A. Words vocabulary from first 4 pages of the unit
        vocab_text = ""
        for p in range(p_start - 1, min(p_start + 3, p_end)):
            vocab_text += clean_text_unicode(doc[p].get_text("text")) + "\n"
        # Grab section starting at "A. Words" and ending at "B. " or "B."
        m_words = re.search(r"A\.\s*Words(.*?)(?:\nB\.\s|\nC\.\s|\Z)", vocab_text, re.DOTALL)
        key_phrases = []
        if m_words:
            wlines = [l.strip() for l in m_words.group(1).splitlines() if l.strip()]
            skip_headers = {
                "greetings", "people", "things", "numbers", "countries", "nationalities",
                "family", "adjectives", "daily routine", "time", "food", "drinks", "meals",
                "rooms", "furniture", "places", "directions", "clothes", "colours", "colors",
                "hobbies", "sports", "weather", "seasons", "transport", "verbs", "feelings",
                "jobs", "body", "months", "days", "free time", "plans", "phrases",
            }
            seen = set()
            i = 0
            while i < len(wlines):
                cand = wlines[i]
                if "concordhomework" in cand or "Page " in cand or "©" in cand:
                    i += 1
                    continue
                if re.fullmatch(r"\d+", cand):
                    i += 1
                    continue
                if cand.lower() in skip_headers:
                    i += 1
                    continue
                # Word entries are short lowercase terms followed by a capitalized example sentence
                if (
                    1 <= len(cand.split()) <= 3
                    and len(cand) <= 24
                    and cand[0].islower()
                    and not cand.endswith((".", "?", "!"))
                    and i + 1 < len(wlines)
                ):
                    ex = wlines[i + 1]
                    # Check if next line is an example sentence
                    if ex and (ex[0].isupper() or ex.endswith((".", "!", "?"))):
                        # Sometimes example wraps onto one more line
                        if i + 2 < len(wlines) and not wlines[i + 2][0].islower() and len(ex) < 28 and not ex.endswith((".", "!", "?")):
                            ex = ex + " " + wlines[i + 2]
                            i += 1
                        if cand not in seen:
                            seen.add(cand)
                            key_phrases.append(
                                {
                                    "id": f"{lesson_id}-kp-{len(key_phrases)+1}",
                                    "phrase": cand,
                                    "exampleSentence": normalize_spaces(ex),
                                }
                            )
                            dict_entries.append(
                                {
                                    "word": cand.lower(),
                                    "pos": "A1 vocab",
                                    "definition": f"Từ vựng A1 (Unit {num}: {title})",
                                    "example": normalize_spaces(ex),
                                }
                            )
                        i += 2
                        continue
                i += 1

        dur = round(sum(max(2.5, len(s["text"]) * 0.085) for s in sentences), 1)
        # Update approximate sentence timings for scrubber
        t_cur = 0.0
        for s in sentences:
            s_dur = round(max(2.0, len(s["text"]) * 0.085), 1)
            s["startSec"] = round(t_cur, 1)
            s["endSec"] = round(t_cur + s_dur, 1)
            t_cur += s_dur

        lessons.append(
            {
                "id": lesson_id,
                "track": "a1",
                "order": num,
                "title": f"Unit {num}: {title}",
                "subtitle": f"Hội thoại: {ls_title} • {grammar}",
                "cefr": "A1",
                "audioType": "tts",
                "durationSec": round(t_cur, 1),
                "tags": ["Mất gốc A1", "AI Voice", "Hội thoại", grammar.split(":")[0].strip()],
                "goals": [grammar],
                "hasCloze": False,
                "sentences": sentences,
                "keyPhrases": key_phrases[:28],
            }
        )

    return lessons, dict_entries


# =========================================================
# 4. VOA LET'S LEARN ENGLISH LEVEL 1 (52 LESSONS)
# =========================================================

def parse_voa_pdf(pdf_path: Path):
    doc = pymupdf.open(pdf_path)

    # Extract TOC from pages 2-3 (0-indexed 1-2)
    toc_text = clean_text_unicode(doc[1].get_text("text") + "\n" + doc[2].get_text("text"))
    toc_entries = []
    # Match "Lesson N\nTitle\nPage" or "Lesson N Title Page"
    toc_flat = re.sub(r"[ \t]+", " ", toc_text)
    for m in re.finditer(r"Lesson\s+(\d{1,2})\s+([^\n]+?)\s+(\d{1,3})\s*(?:\n|$)", toc_flat):
        num = int(m.group(1))
        title = normalize_spaces(m.group(2))
        printed_page = int(m.group(3))
        if 1 <= num <= 52:
            toc_entries.append((num, title, printed_page))

    # Deduplicate and sort
    by_num = {}
    for num, title, pp in toc_entries:
        if num not in by_num:
            by_num[num] = (title, pp)
    sorted_nums = sorted(by_num.keys())

    # Printed page 4 is PDF page 7 (index 6) => offset = +3
    # Let's verify dynamically by finding "Lesson 1" and "Welcome"
    pdf_offset = 3
    for p in range(4, 10):
        t = doc[p].get_text("text")
        if "LEVEL 1" in t.upper() and "LESSON 1" in t.upper() and "WELCOME" in t.upper():
            pdf_offset = p + 1 - 4  # printed page 4 -> 1-indexed pdf page (p+1)
            break

    lessons = []
    dict_entries = []

    for idx, num in enumerate(sorted_nums):
        title, start_pp = by_num[num]
        end_pp = by_num[sorted_nums[idx + 1]][1] - 1 if idx + 1 < len(sorted_nums) else 595
        p_start = max(0, start_pp + pdf_offset - 1)
        p_end = min(len(doc), end_pp + pdf_offset + 2)

        lesson_pages = [clean_text_unicode(doc[p].get_text("text")) for p in range(p_start, p_end)]
        full_lesson = "\n".join(lesson_pages)

        # Clean header/footer lines
        def clean_voa_lines(txt: str) -> str:
            out = []
            for l in txt.splitlines():
                ls = l.strip()
                if ls.startswith("Let's Learn English") and ("Lesson" in ls or re.search(r"\d+$", ls)):
                    continue
                if re.fullmatch(r"\d{1,3}", ls):
                    continue
                out.append(l)
            return "\n".join(out)

        cleaned = clean_voa_lines(full_lesson)

        # Extract Topics, Goals, Learning Strategy from first page
        p1 = clean_voa_lines(lesson_pages[0]) if lesson_pages else ""
        learning_strategy = ""
        ms = re.search(r"Learning Strategy\s*\n(.*?)(?:\nGoals|\nPrepare|\nDay 1|\Z)", p1, re.DOTALL | re.IGNORECASE)
        if ms:
            learning_strategy = normalize_spaces(ms.group(1))
            if len(learning_strategy) > 220:
                learning_strategy = learning_strategy[:220].rsplit(" ", 1)[0] + "..."

        topics = []
        mt = re.search(r"Topics\s*\n(.*?)(?:\nPrepare|\nLearning Strategy|\nGoals|\Z)", p1, re.DOTALL | re.IGNORECASE)
        if mt:
            topics = [normalize_spaces(x) for x in mt.group(1).splitlines() if x.strip()][:4]

        # Extract Pronunciation Practice note
        pron_tip = None
        mp = re.search(
            r"Pronunciation Practice\s*\n(.*?)(?:\nDay \d|\nActivity|\nQuiz|\nResources|\Z)",
            cleaned,
            re.DOTALL | re.IGNORECASE,
        )
        if mp:
            pbody = mp.group(1)
            slow_m = re.search(r"Slow Speech:\s*\n([^\n]+)", pbody, re.IGNORECASE)
            fast_m = re.search(r"Fast Speech:\s*\n([^\n]+)", pbody, re.IGNORECASE)
            note_lines = [normalize_spaces(x) for x in pbody.splitlines() if x.strip()]
            note = " ".join(note_lines[:3])
            if len(note) > 240:
                note = note[:240].rsplit(" ", 1)[0] + "..."
            pron_tip = {
                "title": "Luyện phát âm & nối âm (VOA)",
                "slow": slow_m.group(1).strip() if slow_m else None,
                "fast": fast_m.group(1).strip() if fast_m else None,
                "note": note,
            }

        # Find the Conversation + Key Words section (usually on Resources page, or consecutive pages)
        conv_text = ""
        kw_text = ""
        # Pass 1: same page has both standalone headers
        for page_raw in reversed(lesson_pages):
            pc = clean_voa_lines(page_raw)
            if re.search(r"(?:^|\n)\s*Conversation[ \t]*\n", pc) and re.search(r"(?:^|\n)\s*Key Words[ \t]*\n", pc):
                m_conv = re.search(r"(?:^|\n)\s*Conversation[ \t]*\n(.*?)(?=(?:^|\n)\s*Key Words[ \t]*\n)", pc, re.DOTALL)
                m_kw = re.search(r"(?:^|\n)\s*Key Words[ \t]*\n(.*?)(?:\n\s*Resources|\Z)", pc, re.DOTALL)
                if m_conv:
                    conv_text = m_conv.group(1).strip()
                if m_kw:
                    kw_text = m_kw.group(1).strip()
                if len(conv_text) > 60:
                    break

        # Pass 2: separate pages (merge continuation page if conversation spans 2 pages)
        if len(conv_text) < 60:
            for pi in range(len(lesson_pages) - 1, -1, -1):
                pc = clean_voa_lines(lesson_pages[pi])
                m_conv = re.search(r"(?:^|\n)\s*Conversation[ \t]*\n(.*?)(?:\n\s*Key Words[ \t]*\n|\Z)", pc, re.DOTALL)
                if m_conv:
                    candidate = m_conv.group(1).strip()
                    if ":" in candidate and len(candidate) > 80 and "practice cards" not in candidate.lower():
                        # Append next page if it continues the dialogue (no Key Words / Quiz header at top)
                        if pi + 1 < len(lesson_pages) and "Key Words" not in pc:
                            nxt = clean_voa_lines(lesson_pages[pi + 1])
                            if not re.match(r"^\s*(?:Key Words|Quiz|Activity|Resources|Day \d)", nxt.strip()):
                                m_nxt = re.split(r"(?:^|\n)\s*(?:Key Words|Quiz|Activity)[ \t]*\n", nxt, maxsplit=1)[0]
                                if ":" in m_nxt:
                                    candidate += "\n" + m_nxt.strip()
                        conv_text = candidate
                        break
        if not kw_text:
            for page_raw in reversed(lesson_pages):
                pc = clean_voa_lines(page_raw)
                m_kw = re.search(r"(?:^|\n)\s*Key Words[ \t]*\n(.*?)(?:\n\s*Resources|\n\s*Activity|\n\s*Quiz|\Z)", pc, re.DOTALL)
                if m_kw and " - " in m_kw.group(1):
                    kw_text = m_kw.group(1).strip()
                    break

        # Parse Conversation lines
        lesson_id = f"voa-{num:02d}"
        sentences = []
        cur_sp = None
        cur_txt = ""
        sent_idx = 1

        def flush_voa():
            nonlocal cur_sp, cur_txt, sent_idx
            t = normalize_spaces(cur_txt)
            # Remove stage directions like (Anna walks in) only if entire line isn't empty
            if t and not t.lower().startswith("lesson ") and t.lower() != "resources":
                sentences.append(
                    {
                        "id": f"{lesson_id}-s-{sent_idx}",
                        "speaker": cur_sp,
                        "text": t,
                        "startSec": 0.0,
                        "endSec": 3.0,
                    }
                )
                sent_idx += 1
            cur_sp = None
            cur_txt = ""

        # Known VOA speakers sometimes omit colon (e.g., "Pete\t\tShe is Anna.")
        VOA_NAMES = r"(?:Anna|Pete|Jonathan|Marsha|Ashley|Ms\.?\s*Weaver|Dr\.?\s*[A-Z][a-z]+|Waiter|Waitress|Driver|Clerk|Man|Woman|Student|Officer|Chef|Coach|Amelia|Bryan|Kaveh|Dan|Kelly|Max|Penelope|Gene|Phil|Marge|Larry|Genie|Professor\s+[A-Z][a-z]+|Mindy|Announcer|Narrator|Receptionist|Worker|Boss|Friend|Boy|Girl|Cat|Mouse|Tourist|Visitor|Doctor|Nurse|Teacher|Guide|Reporter|Voice)"
        voa_sp_re = re.compile(rf"^({VOA_NAMES})\s*(?::|\t+)\s*(.+)$")

        for raw_line in conv_text.splitlines():
            s = raw_line.strip()
            if not s or s.lower() in {"resources", "conversation", "listen", "speak"}:
                continue
            if "Lesson" in s and re.fullmatch(r"Lesson\s+\d+", s):
                continue
            if re.match(r"^([A-Za-z][A-Za-z\s'\.]{0,18}):\s*$", s):
                # Standalone speaker label like "Anna:" — text is on the next line
                sp_only = s[:-1].strip()
                if len(sp_only.split()) <= 3:
                    flush_voa()
                    cur_sp = sp_only
                    cur_txt = ""
                    continue
            mv = voa_sp_re.match(raw_line.strip())
            if mv:
                flush_voa()
                cur_sp = mv.group(1).strip()
                cur_txt = mv.group(2).strip()
                continue
            sp, rest = split_speaker(s)
            if sp is not None:
                flush_voa()
                cur_sp = sp
                cur_txt = rest
            else:
                cur_txt = (cur_txt + " " + s).strip() if cur_txt else s
        flush_voa()

        # Assign approximate timings for TTS scrubber
        t_cur = 0.0
        for s in sentences:
            s_dur = round(max(2.0, len(s["text"]) * 0.08), 1)
            s["startSec"] = round(t_cur, 1)
            s["endSec"] = round(t_cur + s_dur, 1)
            t_cur += s_dur

        # Parse Key Words: "word - pos. definition"
        key_phrases = []
        kw_blocks = []
        cur_kw = ""
        for line in kw_text.splitlines():
            s = line.strip()
            if not s:
                continue
            if re.match(r"^[A-Za-z][A-Za-z\s'\-]{0,28}\s+-\s+(?:n|v|adj|adv|prep|pron|conj|interj|interjection|phrase|exp|expression)\b", s, re.IGNORECASE):
                if cur_kw:
                    kw_blocks.append(cur_kw)
                cur_kw = s
            else:
                cur_kw = (cur_kw + " " + s).strip() if cur_kw else s
        if cur_kw:
            kw_blocks.append(cur_kw)

        for kb in kw_blocks:
            mk = re.match(r"^([A-Za-z][A-Za-z\s'\-]{0,28}?)\s+-\s+([a-z]+\.?)\s*(.+)$", kb, re.IGNORECASE)
            if not mk:
                continue
            w = normalize_spaces(mk.group(1))
            pos = mk.group(2).strip()
            defn = normalize_spaces(mk.group(3))
            ex = next((s for s in sentences if w.lower() in s["text"].lower()), None)
            key_phrases.append(
                {
                    "id": f"{lesson_id}-kp-{len(key_phrases)+1}",
                    "phrase": w,
                    "pos": pos,
                    "definitionEn": defn,
                    "exampleSentence": ex["text"] if ex else "",
                }
            )
            dict_entries.append(
                {
                    "word": w.lower(),
                    "pos": pos,
                    "definition": defn,
                    "example": ex["text"] if ex else "",
                }
            )

        if len(sentences) >= 2:
            cefr = "A1" if num <= 26 else "A2"
            lessons.append(
                {
                    "id": lesson_id,
                    "track": "voa",
                    "order": num,
                    "title": f"Lesson {num}: {title}",
                    "subtitle": topics[0] if topics else "VOA Let's Learn English",
                    "cefr": cefr,
                    "audioType": "tts",
                    "durationSec": round(t_cur, 1),
                    "tags": ["VOA Story", "AI Voice", "Hội thoại", f"Level 1"],
                    "topics": topics,
                    "learningStrategy": learning_strategy or None,
                    "pronunciationTip": pron_tip,
                    "hasCloze": False,
                    "sentences": sentences,
                    "keyPhrases": key_phrases,
                }
            )

    return lessons, dict_entries


# =========================================================
# 5. MAIN RUNNER & INTEGRITY CHECKS
# =========================================================

def main():
    print("1/5 Extracting audio files from Drive ZIP archives...")
    basic_map, inter_map = extract_audios()
    print(f"    Extracted {len(basic_map)} Basic MP3s, {len(inter_map)} Intermediate MP3s")

    print("2/5 Parsing Basic Dictation PDF + aligning audio...")
    basic_lessons = parse_dictation_pdf(
        DRIVE_DIR / "extracted_pdfs" / "basic.pdf",
        start_page=5,
        track="basic",
        audio_map=basic_map,
    )

    print("3/5 Parsing Intermediate Dictation PDF + aligning audio...")
    inter_lessons = parse_dictation_pdf(
        DRIVE_DIR / "extracted_pdfs" / "intermediate.pdf",
        start_page=3,
        track="intermediate",
        audio_map=inter_map,
    )

    print("4/5 Parsing English From Zero A1 PDF (12 units)...")
    a1_lessons, a1_dict = parse_a1_pdf(DRIVE_DIR / "English-From-Zero-A1-Free-Book.pdf")

    print("5/5 Parsing VOA Let's Learn English Level 1 PDF (52 lessons)...")
    voa_lessons, voa_dict = parse_voa_pdf(DRIVE_DIR / "doc2.pdf")

    # Build offline dictionary (VOA definitions take priority over A1 placeholders)
    offline_dict = {}
    for entry in a1_dict:
        offline_dict[entry["word"]] = entry
    for entry in voa_dict:
        offline_dict[entry["word"]] = entry

    # Strip _debug before saving
    def strip_debug(arr):
        clean = []
        for x in arr:
            d = dict(x)
            d.pop("_debug", None)
            clean.append(d)
        return clean

    # Report diagnostics
    print("\n================ INTEGRITY REPORT ================")
    print(f"Basic Dictation:        {len(basic_lessons)} / 24 lessons")
    basic_issues = []
    for l in basic_lessons:
        dbg = l["_debug"]
        if dbg["matchedBlanks"] != dbg["answersCount"] or not l["sentences"] or not l["audioUrl"]:
            basic_issues.append((l["id"], dbg, len(l["sentences"]), bool(l["audioUrl"])))
    if basic_issues:
        print("  Basic issues:", basic_issues)
    else:
        print("  ALL 24 Basic lessons matched 100% blanks, sentences & MP3s!")

    print(f"Intermediate Dictation: {len(inter_lessons)} / 24 lessons")
    inter_issues = []
    for l in inter_lessons:
        dbg = l["_debug"]
        if dbg["matchedBlanks"] != dbg["answersCount"] or not l["sentences"] or not l["audioUrl"]:
            inter_issues.append((l["id"], dbg, len(l["sentences"]), bool(l["audioUrl"])))
    if inter_issues:
        print("  Intermediate issues:", inter_issues)
    else:
        print("  ALL 24 Intermediate lessons matched 100% blanks, sentences & MP3s!")

    print(f"A1 Starter Units:       {len(a1_lessons)} / 12 units (sentences per unit: {[len(l['sentences']) for l in a1_lessons]})")
    print(f"VOA Level 1 Lessons:    {len(voa_lessons)} / 52 lessons (avg sentences: {sum(len(l['sentences']) for l in voa_lessons) / max(1, len(voa_lessons)):.1f})")
    print(f"Offline Dictionary:     {len(offline_dict)} entries")

    # Write JSON files
    (DATA_DIR / "lessons-basic.json").write_text(
        json.dumps(strip_debug(basic_lessons), ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (DATA_DIR / "lessons-intermediate.json").write_text(
        json.dumps(strip_debug(inter_lessons), ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (DATA_DIR / "lessons-a1.json").write_text(
        json.dumps(a1_lessons, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (DATA_DIR / "lessons-voa.json").write_text(
        json.dumps(voa_lessons, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (DATA_DIR / "dictionary-offline.json").write_text(
        json.dumps(offline_dict, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print("\nSaved JSON files to src/data/ successfully!")


if __name__ == "__main__":
    main()
