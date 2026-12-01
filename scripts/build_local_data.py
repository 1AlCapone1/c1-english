"""Bundles all learning content into src/data/content.json for the offline, single-user app.
IDs are deterministic (uuid5 of a natural key), so saved progress keeps pointing at the same items
when the content is rebuilt."""
import json, pathlib, uuid
root = pathlib.Path(__file__).resolve().parent.parent
seed = root / "content" / "seed"
NS = uuid.UUID("6f9c2c1e-6b1d-4c1b-9a43-2c1e0b6b1d4c")
uid = lambda *parts: str(uuid.uuid5(NS, "|".join(parts)))
T0 = "2026-11-05T00:00:00Z"
load = lambda n: json.loads((seed / n).read_text()) if (seed / n).exists() else []

vocab = []
for v in load("vocabulary.json"):
    vocab.append({"id": uid("vocab", v["term"].lower(), v["kind"]), "created_at": T0, "alternatives": [], "sentence_alternatives": [], **v})

lessons = []
for l in load("grammar_lessons.json"):
    lessons.append({"id": uid("lesson", l["slug"]), "created_at": T0, "updated_at": T0, "published": True, **l})
lesson_id = {l["slug"]: l["id"] for l in lessons}

reading = []
for r in load("reading_materials.json"):
    reading.append({"id": uid("reading", r["title"]), "created_at": T0, "published": True, "word_count": len(r["body"].split()), **r})
reading_id = {r["title"]: r["id"] for r in reading}

exercises = []
for f in sorted(seed.glob("exercises_*.json")):
    for e in json.loads(f.read_text()):
        e = dict(e)
        slug, title = e.pop("lesson_slug", None), e.pop("reading_title", None)
        key = json.dumps([e.get("module"), e.get("task_type"), e.get("prompt"), e.get("answers")], ensure_ascii=False, sort_keys=True)
        exercises.append({"id": uid("exercise", key), "created_at": T0, "grammar_lesson_id": lesson_id.get(slug) if slug else None,
                          "reading_id": reading_id.get(title) if title else None, "listening_id": None, "level": "C1", "distractor_notes": None, "position": 0, **e})

guides = [{"id": uid("guide", g["type"]), "created_at": T0, **g} for g in load("writing_guides.json")]
speaking = [{"id": uid("speaking", s["title"]), "created_at": T0, **s} for s in load("speaking_tasks.json")]
achievements = [
  ("first_session","Pierwszy krok","Ukończona pierwsza sesja nauki","flag",1), ("streak_3","3 dni z rzędu","Nauka przez 3 kolejne dni","flame",2),
  ("streak_7","Tydzień bez przerwy","Nauka przez 7 kolejnych dni","flame",3), ("streak_30","Miesiąc nawyku","Nauka przez 30 kolejnych dni","trophy",4),
  ("words_50","50 słów","50 haseł poprawnie powtórzonych","book",5), ("words_250","250 słów","250 haseł poprawnie powtórzonych","book",6),
  ("words_1000","1000 słów","1000 haseł poprawnie powtórzonych","crown",7), ("lesson_1","Pierwsza lekcja","Ukończona pierwsza lekcja gramatyki","pen",8),
  ("lessons_10","10 lekcji","Ukończonych 10 lekcji gramatyki","pen",9), ("test_1","Pierwszy test","Rozwiązany pierwszy test","check",10),
  ("tests_20","20 testów","Rozwiązanych 20 testów","check",11), ("perfect_test","Bezbłędnie","Test z co najmniej 10 pytań bez błędu","star",12),
  ("mistakes_25","Lekcja z błędów","25 błędów oznaczonych jako opanowane","repeat",13), ("exam_done","Próba generalna","Ukończony egzamin próbny","medal",14)]
out = {"version": 1, "vocabulary": vocab, "grammar_lessons": lessons, "reading_materials": reading, "exercises": exercises, "writing_guides": guides,
       "speaking_tasks": speaking, "listening_materials": [], "tests": [], "test_questions": [],
       "achievements": [dict(zip(["id", "name", "description", "icon", "sort"], a)) for a in achievements]}
dst = root / "src" / "data" / "content.json"; dst.parent.mkdir(exist_ok=True)
dst.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
print({k: len(v) for k, v in out.items() if isinstance(v, list)}, dst.stat().st_size // 1024, "KB")
assert len({v["id"] for v in vocab}) == len(vocab) and len({e["id"] for e in exercises}) == len(exercises)
