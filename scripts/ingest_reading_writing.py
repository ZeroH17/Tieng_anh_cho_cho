import json
import re
from pathlib import Path

import pymupdf

PDF_PATH = Path(
    r"C:\Users\G14\.gemini\antigravity\brain\8143cacf-78e9-4166-a64f-0f7687280833\scratch\drive_materials\English-From-Zero-A1-Free-Book.pdf"
)
OUT_PATH = Path(r"d:\English\Tieng_anh_cho_cho\src\data\reading-writing-a1.json")

UNIT_META = [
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


def clean_unicode(s: str) -> str:
    s = s.replace("\u00a0", " ").replace("\u200b", "").replace("\ufeff", "").replace("\u00ad", "")
    s = s.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"')
    s = s.replace("–", "-").replace("—", " - ")
    return s


def norm_space(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip()


def strip_page_chrome(text: str) -> str:
    lines = []
    for raw in text.splitlines():
        l = raw.strip()
        if not l:
            continue
        if "concordhomework.com" in l or "Dr Henry English" in l:
            continue
        if l == "T / F":
            continue
        if l.startswith("🎧") or l.startswith("✅"):
            continue
        lines.append(clean_unicode(raw).rstrip())
    return "\n".join(lines)


def parse_answer_keys(doc) -> dict[int, dict[str, str]]:
    ak_raw = ""
    for p in range(202, min(208, len(doc))):
        ak_raw += strip_page_chrome(doc[p].get_text("text")) + "\n"

    keys: dict[int, dict[str, str]] = {}
    unit_splits = list(re.finditer(r"^Unit\s+(\d+):\s+[^\n]+$", ak_raw, re.MULTILINE))
    for i, m in enumerate(unit_splits):
        unum = int(m.group(1))
        end = unit_splits[i + 1].start() if i + 1 < len(unit_splits) else len(ak_raw)
        sec = ak_raw[m.end() : end]
        # Drop listening script
        sec = re.split(r"Listening script:", sec, maxsplit=1)[0]
        # Join wrapped lines into label: value blocks
        label_re = re.compile(
            r"^(Reading 1|Reading 2|Listening|Story|Practice 1|Practice 2|Practice 3|Quiz|[^:]+):\s*(.*)$"
        )
        cur_label = None
        cur_val = ""
        unit_dict: dict[str, str] = {}
        for line in sec.splitlines():
            ls = line.strip()
            if not ls:
                continue
            lm = label_re.match(ls)
            if lm and not re.match(r"^\d+[a-c]", ls):
                if cur_label:
                    unit_dict[cur_label] = norm_space(cur_val)
                cur_label = lm.group(1).strip()
                cur_val = lm.group(2).strip()
            else:
                cur_val = (cur_val + " " + ls).strip()
        if cur_label:
            unit_dict[cur_label] = norm_space(cur_val)
        keys[unum] = unit_dict
    return keys


def parse_letter_answers(s: str) -> list[str]:
    if not s:
        return []
    return [tok.strip().upper() for tok in s.split(",") if tok.strip()]


def parse_slash_answers(s: str) -> list[str]:
    if not s:
        return []
    # Remove trailing parenthetical note like "(2. also correct: ...)"
    s = re.sub(r"\(\d+\.\s*also correct:.*?\)", "", s, flags=re.IGNORECASE).strip()
    return [norm_space(tok) for tok in s.split("/") if norm_space(tok)]


def parse_paragraphs(raw_passage: str) -> list[str]:
    lines = [l.strip() for l in raw_passage.splitlines() if l.strip()]
    paras: list[str] = []
    cur = ""
    for l in lines:
        # Start new paragraph on dialogue quote line or short subtitle end
        if cur and (
            l.startswith('"')
            or l.startswith("Episode ")
            or (re.search(r'[.?!"]$', cur) and len(cur) > 130)
        ):
            paras.append(norm_space(cur))
            cur = l
        else:
            cur = (cur + " " + l).strip() if cur else l
    if cur:
        paras.append(norm_space(cur))
    return paras


def parse_mcq_block(text: str, ans_letters: list[str], prefix_id: str) -> list[dict]:
    questions = []
    # Split on numbered questions "1. ..."
    q_matches = list(re.finditer(r"(?:^|\n)(\d+)\.\s+", text))
    for i, m in enumerate(q_matches):
        qnum = int(m.group(1))
        end = q_matches[i + 1].start() if i + 1 < len(q_matches) else len(text)
        block = norm_space(text[m.end() : end])
        # Extract options a) ... b) ... c) ...
        opt_match = re.search(r"\ba\)\s*(.*?)\s*\bb\)\s*(.*?)\s*\bc\)\s*(.+)$", block)
        if not opt_match:
            continue
        prompt = block[: opt_match.start()].strip()
        opts = [
            norm_space(opt_match.group(1)),
            norm_space(opt_match.group(2)),
            norm_space(opt_match.group(3)),
        ]
        letter = ans_letters[qnum - 1].lower() if qnum - 1 < len(ans_letters) else "a"
        ans_idx = {"a": 0, "b": 1, "c": 2}.get(letter, 0)
        questions.append(
            {
                "id": f"{prefix_id}-q{qnum}",
                "type": "mcq",
                "prompt": prompt,
                "options": opts,
                "answerIndex": ans_idx,
            }
        )
    return questions


def parse_tf_block(text: str, ans_tf: list[str], prefix_id: str) -> list[dict]:
    questions = []
    q_matches = list(re.finditer(r"(?:^|\n)(\d+)\.\s+", text))
    for i, m in enumerate(q_matches):
        qnum = int(m.group(1))
        end = q_matches[i + 1].start() if i + 1 < len(q_matches) else len(text)
        prompt = norm_space(text[m.end() : end])
        if not prompt:
            continue
        letter = ans_tf[qnum - 1].upper() if qnum - 1 < len(ans_tf) else "T"
        questions.append(
            {
                "id": f"{prefix_id}-tf{qnum}",
                "type": "tf",
                "prompt": prompt,
                "options": ["Đúng (T)", "Sai (F)"],
                "answerIndex": 0 if letter == "T" else 1,
            }
        )
    return questions


def parse_main_reading(unit_text: str, unit_num: int, r1_ans: list[str], r2_ans: list[str]) -> dict | None:
    m = re.search(
        r"C\.\s*Reading:\s*([^\n]+)\n(.*?)(?=\nD\.\s*Listening:|\Z)",
        unit_text,
        re.DOTALL,
    )
    if not m:
        return None
    title = norm_space(m.group(1))
    body = m.group(2).strip()

    # Split passage vs Q1 (True/false) vs Q2 (Choose)
    m_q1 = re.search(r"\n1\.\s*True or false\?[^\n]*\n", body, re.IGNORECASE)
    if not m_q1:
        # fallback: look for "\n1. " followed by lines
        m_q1 = re.search(r"\n1\.\s*Choose|\n1\.\s+[A-Z]", body)
    passage_raw = body[: m_q1.start()].strip() if m_q1 else body
    rest = body[m_q1.end() :].strip() if m_q1 else ""

    m_q2 = re.search(r"\n2\.\s*Choose[^\n]*\n", rest, re.IGNORECASE)
    tf_raw = rest[: m_q2.start()].strip() if m_q2 else rest
    mcq_raw = rest[m_q2.end() :].strip() if m_q2 else ""

    tf_qs = parse_tf_block(tf_raw, r1_ans, f"a1-r{unit_num:02d}")
    mcq_qs = parse_mcq_block(mcq_raw, r2_ans, f"a1-r{unit_num:02d}")

    return {
        "id": f"read-a1-{unit_num:02d}",
        "kind": "reading",
        "unit": unit_num,
        "lessonId": f"a1-{unit_num:02d}",
        "title": title,
        "subtitle": f"Unit {unit_num} • Đọc hiểu & Đúng/Sai + Trắc nghiệm",
        "cefr": "A1",
        "paragraphs": parse_paragraphs(passage_raw),
        "questions": tf_qs + mcq_qs,
    }


def parse_story(unit_text: str, unit_num: int, story_ans: list[str]) -> dict | None:
    m = re.search(
        r"F\.\s*The story:\s*([^\n]+)\n(.*?)(?=\nG\.\s*Practice|\Z)",
        unit_text,
        re.DOTALL,
    )
    if not m:
        return None
    title = norm_space(m.group(1))
    body = m.group(2).strip()

    # Drop intro italic line like "A new story in every unit..." or "The story continues..."
    body_lines = body.splitlines()
    if body_lines and (
        "story" in body_lines[0].lower() or "episode" in body_lines[0].lower()
    ):
        body_lines = body_lines[1:]
    body = "\n".join(body_lines).strip()

    # Split passage vs numbered MCQ questions
    m_q = re.search(r"\n1\.\s+", body)
    passage_raw = body[: m_q.start()].strip() if m_q else body
    q_raw = body[m_q.start() :].strip() if m_q else ""
    # Remove trailing "Episode X is in Unit Y..." teaser from passage
    passage_paras = [
        p
        for p in parse_paragraphs(passage_raw)
        if not re.match(r"^Episode\s+\d+\s+is\s+in\s+Unit", p, re.IGNORECASE)
    ]

    qs = parse_mcq_block(q_raw, story_ans, f"a1-st{unit_num:02d}")
    return {
        "id": f"story-a1-{unit_num:02d}",
        "kind": "story",
        "unit": unit_num,
        "lessonId": f"a1-{unit_num:02d}",
        "title": title,
        "subtitle": f"Tập {unit_num}/12 • Truyện dài kỳ Room 7",
        "cefr": "A1",
        "paragraphs": passage_paras,
        "questions": qs,
    }


def parse_grammar_summary(unit_text: str, default_grammar: str) -> dict:
    m = re.search(
        r"B\.\s*Grammar:\s*([^\n]+)\n(.*?)(?=\nC\.\s*Reading:|\Z)",
        unit_text,
        re.DOTALL,
    )
    if not m:
        return {"title": default_grammar, "points": []}
    title = norm_space(m.group(1))
    lines = [norm_space(l) for l in m.group(2).splitlines() if norm_space(l)]
    # Keep concise rule/example bullets (max 8)
    points = []
    for l in lines:
        if l.lower().startswith(("the most important verb", "read, listen", "person ")):
            continue
        if len(l) < 8:
            continue
        points.append(l)
        if len(points) >= 8:
            break
    return {"title": title, "points": points}


def parse_practice(
    unit_text: str,
    p1_ans: list[str],
    p2_ans: list[str],
    p3_ans: list[str],
    unit_num: int,
) -> dict:
    m = re.search(
        r"G\.\s*Practice\s*\n(.*?)(?=\nH\.\s*Pronunciation:|\Z)",
        unit_text,
        re.DOTALL,
    )
    if not m:
        return {"fillGrammar": [], "wordOrder": [], "errorCorrection": []}
    body = m.group(1).strip()

    s1_m = re.search(r"1\.\s*Choose[^\n]*\n(.*?)(?=\n2\.\s*Put the words|\Z)", body, re.DOTALL | re.IGNORECASE)
    s2_m = re.search(r"2\.\s*Put the words[^\n]*\n(.*?)(?=\n3\.\s*Find the mistake|\Z)", body, re.DOTALL | re.IGNORECASE)
    s3_m = re.search(r"3\.\s*Find the mistake[^\n]*\n(.*?)(?=\Z)", body, re.DOTALL | re.IGNORECASE)

    # 1. Grammar fill-in-the-blank
    fill_items = []
    if s1_m:
        # Join wrapped lines per numbered item
        raw1 = s1_m.group(1)
        items = list(re.finditer(r"(?:^|\n)(\d+)\.\s+", raw1))
        for i, im in enumerate(items):
            qnum = int(im.group(1))
            end = items[i + 1].start() if i + 1 < len(items) else len(raw1)
            line = norm_space(raw1[im.end() : end])
            # Extract trailing parenthetical options (a / b / c)
            om = re.search(r"\(([^)]+/[^)]+)\)\s*$", line)
            if not om:
                continue
            opts = [norm_space(o) for o in om.group(1).split("/") if norm_space(o)]
            sentence_part = line[: om.start()].strip()
            # Ensure blank placeholder exists
            if "___" not in sentence_part:
                # Replace double space or insert ___ cleanly after subject/verb gap
                sentence_part = re.sub(r"  +", " ___ ", sentence_part)
                if "___" not in sentence_part:
                    sentence_part = sentence_part.replace(" .", " ___.")
            ans = p1_ans[qnum - 1] if qnum - 1 < len(p1_ans) else opts[0]
            # If answer has exact match in options keep it, otherwise keep answer
            fill_items.append(
                {
                    "id": f"u{unit_num:02d}-g{qnum}",
                    "sentence": norm_space(sentence_part),
                    "options": opts,
                    "answer": ans,
                }
            )

    # 2. Word order builder
    order_items = []
    if s2_m:
        raw2 = s2_m.group(1)
        items = list(re.finditer(r"(?:^|\n)(\d+)\.\s+", raw2))
        for i, im in enumerate(items):
            qnum = int(im.group(1))
            end = items[i + 1].start() if i + 1 < len(items) else len(raw2)
            line = norm_space(raw2[im.end() : end])
            tokens = [norm_space(t) for t in line.split("/") if norm_space(t)]
            ans = p2_ans[qnum - 1] if qnum - 1 < len(p2_ans) else ""
            if len(tokens) >= 2 and ans:
                order_items.append(
                    {
                        "id": f"u{unit_num:02d}-wo{qnum}",
                        "tokens": tokens,
                        "answer": ans,
                    }
                )

    # 3. Error correction
    fix_items = []
    if s3_m:
        raw3 = s3_m.group(1)
        items = list(re.finditer(r"(?:^|\n)(\d+)\.\s+", raw3))
        for i, im in enumerate(items):
            qnum = int(im.group(1))
            end = items[i + 1].start() if i + 1 < len(items) else len(raw3)
            wrong = norm_space(raw3[im.end() : end])
            ans = p3_ans[qnum - 1] if qnum - 1 < len(p3_ans) else ""
            if wrong and ans:
                fix_items.append(
                    {
                        "id": f"u{unit_num:02d}-ef{qnum}",
                        "wrongSentence": wrong,
                        "answer": ans,
                    }
                )

    return {
        "fillGrammar": fill_items,
        "wordOrder": order_items,
        "errorCorrection": fix_items,
    }


def parse_writing_prompt(unit_text: str, unit_num: int, unit_title: str) -> dict:
    m = re.search(
        r"I\.\s*Writing:\s*([^\n]+)\n(.*?)(?=\nJ\.\s*Unit|\Z)",
        unit_text,
        re.DOTALL,
    )
    if not m:
        return {
            "id": f"write-a1-{unit_num:02d}",
            "unit": unit_num,
            "lessonId": f"a1-{unit_num:02d}",
            "title": unit_title,
            "modelParagraph": "",
            "sentenceFrames": [],
            "checklist": [],
            "minWords": 30,
        }
    title = norm_space(m.group(1))
    body = m.group(2).strip()

    # Extract checklist lines (☐ ...)
    checklist = []
    main_lines = []
    for line in body.splitlines():
        ls = line.strip()
        if ls.startswith(("☐", "□", "- [ ]")):
            checklist.append(norm_space(re.sub(r"^[☐□]\s*", "", ls)))
        else:
            main_lines.append(ls)
    main_text = "\n".join(main_lines)

    model_m = re.search(r"Model:\s*(.*?)(?=Use these sentences:|Useful|Write|$)", main_text, re.DOTALL | re.IGNORECASE)
    model_p = norm_space(model_m.group(1)) if model_m else ""

    frames_m = re.search(r"Use these sentences:\s*(.*?)$", main_text, re.DOTALL | re.IGNORECASE)
    frames = []
    if frames_m:
        frames = [
            norm_space(re.sub(r"\([^)]*\)", "", f))
            for f in frames_m.group(1).split("·")
            if norm_space(f)
        ]

    if not checklist:
        checklist = [
            "Viết ít nhất 4–5 câu hoàn chỉnh",
            "Mỗi câu bắt đầu bằng chữ viết hoa",
            "Mỗi câu kết thúc bằng dấu chấm (.) hoặc hỏi (?)",
        ]

    return {
        "id": f"write-a1-{unit_num:02d}",
        "unit": unit_num,
        "lessonId": f"a1-{unit_num:02d}",
        "title": title,
        "modelParagraph": model_p,
        "sentenceFrames": frames,
        "checklist": checklist,
        "minWords": 25,
    }


def extract_text_with_blanks(page) -> str:
    """Extract PDF text while restoring '___' wherever a wide horizontal blank gap exists."""
    words = page.get_text("words")
    if not words:
        return ""
    # Group by visual line (y0 tolerance ~3.5pt)
    words_sorted = sorted(words, key=lambda w: (round(w[1] / 4.0), w[0]))
    lines: list[list[tuple]] = []
    for w in words_sorted:
        if not lines or abs(w[1] - lines[-1][0][1]) > 4.5:
            lines.append([w])
        else:
            lines[-1].append(w)
    out_lines = []
    for line in lines:
        line.sort(key=lambda w: w[0])
        parts = [line[0][4]]
        for prev, cur in zip(line, line[1:]):
            gap = cur[0] - prev[2]
            if gap > 18.0:
                parts.append("___")
            parts.append(cur[4])
        # Handle blank at very start of line after number e.g. "6. [blank] name is Tom."
        joined = " ".join(parts)
        # Skip footer line
        if "concordhomework.com" in joined or "Dr Henry English" in joined:
            continue
        out_lines.append(joined)
    return "\n".join(out_lines)


def main():
    doc = pymupdf.open(PDF_PATH)
    ak = parse_answer_keys(doc)
    units_out = []

    for num, utitle, grammar_hint, p_start, p_end in UNIT_META:
        unit_text = "\n".join(
            strip_page_chrome(doc[p].get_text("text")) for p in range(p_start - 1, p_end)
        )
        # Build blank-aware text specifically for G. Practice pages
        practice_pages = [
            extract_text_with_blanks(doc[p])
            for p in range(p_start - 1, p_end)
            if "G. Practice" in doc[p].get_text("text") or "1. Choose the correct word" in doc[p].get_text("text")
        ]
        practice_text = "\n".join(practice_pages) if practice_pages else unit_text
        uak = ak.get(num, {})
        r1 = parse_letter_answers(uak.get("Reading 1", ""))
        r2 = parse_letter_answers(uak.get("Reading 2", ""))
        st_ans = parse_letter_answers(uak.get("Story", ""))
        p1 = [norm_space(x) for x in uak.get("Practice 1", "").split(",") if norm_space(x)]
        p2 = parse_slash_answers(uak.get("Practice 2", ""))
        p3 = parse_slash_answers(uak.get("Practice 3", ""))

        main_r = parse_main_reading(unit_text, num, r1, r2)
        story_r = parse_story(unit_text, num, st_ans)
        grammar = parse_grammar_summary(unit_text, grammar_hint)
        practice = parse_practice(practice_text, p1, p2, p3, num)
        writing = parse_writing_prompt(unit_text, num, utitle)

        units_out.append(
            {
                "unit": num,
                "lessonId": f"a1-{num:02d}",
                "title": utitle,
                "grammarSummary": grammar,
                "mainReading": main_r,
                "story": story_r,
                "practice": practice,
                "writingPrompt": writing,
            }
        )

    OUT_PATH.write_text(json.dumps(units_out, ensure_ascii=False, indent=2), encoding="utf-8")

    # Integrity Report
    print("================ READING & WRITING INTEGRITY REPORT ================")
    print(f"Total A1 units extracted: {len(units_out)} / 12")
    for u in units_out:
        mr = u["mainReading"]
        st = u["story"]
        pr = u["practice"]
        wp = u["writingPrompt"]
        mr_q = len(mr["questions"]) if mr else 0
        st_q = len(st["questions"]) if st else 0
        print(
            f"  Unit {u['unit']:2d}: read_q={mr_q} | story_q={st_q} | "
            f"grammar={len(pr['fillGrammar']):2d} | order={len(pr['wordOrder'])} | "
            f"fix={len(pr['errorCorrection'])} | write_model={'OK' if wp['modelParagraph'] else 'MISSING'} | chk={len(wp['checklist'])}"
        )


if __name__ == "__main__":
    main()
