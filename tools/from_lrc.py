#!/usr/bin/env python3
"""Convert tools/lyrics.lrc (line-level timestamps) into tools/score.json.

LRC only carries line start times. For each line we:
- keep the LRC start time exactly;
- estimate the line end from a per-character pace, capped by the next line start;
- distribute the line duration across its characters by phrase/final-note weights.
The final line's end is anchored to the audible outro (vocal/accompaniment similarity
returns to ~1 around 251 s), because it has no following timestamp.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LRC = os.path.join(ROOT, "tools", "lyrics.lrc")
SCORE = os.path.join(ROOT, "tools", "score.json")
RHYTHM = os.path.join(ROOT, "tools", "rhythm.json")
PUNCT_RE = re.compile(r"[，。、；：！？,.;:!?·—…“”‘’（）()《》]")
TIME_RE = re.compile(r"\[(\d+):(\d+(?:\.\d+)?)\](.*)")

LAST_LINE_END = 251.00

# 0-based LRC line ranges -> section labels
SECTIONS = [
    (0, 7, "主歌 A"),
    (8, 11, "副歌 1"),
    (12, 15, "副歌 2"),
    (16, 19, "副歌 3"),
    (20, 23, "主歌 B"),
    (24, 27, "副歌 4"),
    (28, 31, "副歌 5"),
    (32, 35, "副歌 6"),
    (36, 39, "桥段"),
    (40, 43, "副歌 7"),
    (44, 47, "副歌 8"),
    (48, 50, "尾声"),
]


def section_for(index):
    for lo, hi, name in SECTIONS:
        if lo <= index <= hi:
            return name
    return ""


def round2(n):
    return round(n + 1e-9, 2)


def parse_lrc(path):
    entries = []
    with open(path, encoding="utf-8-sig") as fh:
        for raw in fh:
            m = TIME_RE.match(raw.strip())
            if not m:
                continue
            t = int(m.group(1)) * 60 + float(m.group(2))
            text = m.group(3).strip()
            if text:
                entries.append((t, text))
    return entries


def build_score(entries, rhythm=None):
    lines = []
    for i, (start, raw_text) in enumerate(entries):
        phrases = [p for p in re.split(r"\s+", raw_text) if p]
        display = "".join(phrases)
        timed = [ch for ch in display if not PUNCT_RE.match(ch)]

        weights = [1.0] * len(timed)
        counts = [len([ch for ch in p if not PUNCT_RE.match(ch)]) for p in phrases]
        is_last = (i == len(entries) - 1)
        phrase_end_weight = 1.5 if is_last else 1.2
        final_weight = 3.0 if is_last else 1.5
        cursor = 0
        for phrase_chars in counts:
            if phrase_chars > 0:
                cursor += phrase_chars
                if cursor - 1 < len(weights):
                    weights[cursor - 1] = phrase_end_weight
        if weights:
            weights[-1] = final_weight

        line_id = i + 1
        if rhythm and str(line_id) in rhythm:
            sheet_weights = rhythm[str(line_id)]
            if len(sheet_weights) != len(timed):
                raise ValueError("rhythm.json line %d has %d weights, expected %d" % (
                    line_id, len(sheet_weights), len(timed)))
            weights = sheet_weights

        start = round2(start)
        if is_last:
            end = LAST_LINE_END
        else:
            next_start = entries[i + 1][0]
            estimate = len(timed) * 0.40 + max(0, len(phrases) - 1) * 0.15 + 0.35
            if rhythm and str(line_id) in rhythm:
                # 简谱拍数按 ♩=120 折算；长音/连音跨小节时用它避免句末被提前截断
                estimate = max(estimate, sum(weights) * 0.5)
            end = round2(min(next_start - 0.20, start + estimate))
            if end < start + 1.2:
                end = round2(start + 1.2)

        lines.append({
            "id": i + 1,
            "section": section_for(i),
            "text": display,
            "start": start,
            "end": end,
            "weights": weights,
        })

    return {
        "title": "旗帜上的中国",
        "duration": 257.4,
        "source": "句起点来自 tools/lyrics.lrc；句内拍数来自 tools/rhythm.json（按简谱转写，1=四分音符）；句末时间按字数与下一句起点估算，可用 calibrate.html 听校",
        "lines": lines,
    }


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else LRC
    entries = parse_lrc(src)
    if not entries:
        print("No timed lyrics found in", src)
        sys.exit(1)
    rhythm = None
    if os.path.exists(RHYTHM):
        with open(RHYTHM, encoding="utf-8") as fh:
            rhythm = json.load(fh)
    data = build_score(entries, rhythm)
    with open(SCORE, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
    print("Wrote %s: %d lines, %d timed chars" % (
        SCORE, len(data["lines"]), sum(len(l["weights"]) for l in data["lines"])))


if __name__ == "__main__":
    main()
