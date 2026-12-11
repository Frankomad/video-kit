import json

from vk.recut import Cutter
from vk.voice import _words, chunk, narration_text
from vk.words import CueRules, cues, load_words, segments_from_words, to_srt, to_vtt, transcript_doc


def W(text, s, e):
    return {"text": text, "start": s, "end": e}


def test_load_formats(tmp_path):
    whisper = {"segments": [{"start": 0, "end": 1, "text": " Hi there.",
                             "words": [{"word": " Hi", "start": 0.0, "end": 0.3}, {"word": " there.", "start": 0.35, "end": 0.9}]}]}
    scribe = {"words": [{"text": "Hi", "start": 0.0, "end": 0.3, "type": "word"},
                        {"text": " ", "start": 0.3, "end": 0.35, "type": "spacing"},
                        {"text": "there.", "start": 0.35, "end": 0.9, "type": "word"}]}
    ms = [{"text": "Hi", "startMs": 0, "endMs": 300}, {"text": "there.", "startMs": 350, "endMs": 900}]
    for i, d in enumerate((whisper, scribe, ms)):
        p = tmp_path / f"{i}.json"
        p.write_text(json.dumps(d))
        assert load_words(p) == [W("Hi", 0.0, 0.3), W("there.", 0.35, 0.9)]


def test_cues_respect_limits():
    words = [W(f"word{i}", i * 0.3, i * 0.3 + 0.25) for i in range(60)]
    cs = cues(words, CueRules(max_chars=20, max_lines=2, max_dur=6))
    assert sum(len(" ".join(c["lines"]).split()) for c in cs) == 60
    for c in cs:
        assert len(c["lines"]) <= 2
        assert all(len(line) <= 20 for line in c["lines"])
        assert c["end"] - c["start"] <= 6.3


def test_cues_break_on_sentence_and_pause():
    words = [W("One.", 0, 0.4), W("Two", 0.5, 0.8), W("three", 2.0, 2.3)]
    cs = cues(words)
    assert [c["lines"] for c in cs] == [["One."], ["Two"], ["three"]]
    assert all(cs[i]["end"] <= cs[i + 1]["start"] for i in range(len(cs) - 1))


def test_srt_vtt_format():
    cs = [{"start": 3661.5, "end": 3662.25, "lines": ["Hello", "world"]}]
    assert to_srt(cs) == "1\n01:01:01,500 --> 01:01:02,250\nHello\nworld\n\n"
    assert to_vtt(cs).startswith("WEBVTT\n\n01:01:01.500 --> 01:01:02.250\nHello\nworld\n")


def test_transcript_doc_and_segments():
    words = [W("A", 0, 0.2), W("b.", 0.3, 0.5), W("C", 2.0, 2.2)]
    segs = segments_from_words(words)
    assert [s["text"] for s in segs] == ["A b.", "C"]
    doc = transcript_doc(segs, language="en", engine="x", model="m", duration=3)
    assert doc["words"] == words and doc["segments"][1]["start"] == 2.0


def test_voice_text_helpers():
    t = "# Heading\n<!-- note -->Hello *there* [[cut to b-roll]] [pause] friend.\n\n\n\nNext."
    assert narration_text(t) == "Hello there  [pause] friend.\n\nNext."
    parts = chunk("A. " * 1000, limit=100)
    assert all(len(p) <= 100 for p in parts) and "".join(parts).count("A.") == 1000
    al = {"characters": list("Hi [pause] you"), "character_start_times_seconds": [i * 0.1 for i in range(14)],
          "character_end_times_seconds": [i * 0.1 + 0.05 for i in range(14)]}
    ws = _words(al, 10.0)
    assert [w["text"] for w in ws] == ["Hi", "you"] and ws[0]["start"] == 10.0


def test_cutter_snaps_to_pauses():
    words = [W("a", 1.0, 1.5), W("b", 1.6, 2.0), W("c", 3.0, 3.5), W("d", 3.6, 4.0)]
    sil = [(0.0, 0.95), (2.05, 2.9), (4.1, 5.0)]
    c = Cutter(words, sil)
    assert 2.4 <= c.cut_in(3.0) <= 2.9       # inside the pause before "c", at most 0.45 s of air
    assert 4.05 <= c.cut_out(4.0) <= 4.6     # after "d", inside the following pause


def test_no_orphan_last_word():
    ws = [W(t, i * 0.3, i * 0.3 + 0.25) for i, t in enumerate("Welcome to the video kit test.".split())]
    cs = cues(ws, CueRules(max_chars=24, max_lines=1))
    assert all(len(c["lines"][0].split()) >= 2 for c in cs)
    assert " ".join(c["lines"][0] for c in cs) == "Welcome to the video kit test."


def test_frame_pick():
    from vk.frames import pick
    t = pick([7.0, 7.5, 14.0], 60.0, every=20, min_gap=2, max_frames=60)
    assert t[0] == 0.5 and 8.0 in t and 14.5 in t and 7.5 not in t      # 7.5 and 8.0 merged, later kept
    assert all(b - a >= 2 for a, b in zip(t, t[1:]))
    assert any(t_ > 30 for t_ in t)                                    # regular sample in the long static tail
    assert len(pick([float(i) for i in range(0, 600, 3)], 600, every=30, min_gap=2, max_frames=10)) == 10
