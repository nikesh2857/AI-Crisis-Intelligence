"""
nlp_engine.py — AI analysis using HuggingFace transformers.

Two modes (set USE_AI_MODELS=true/false in .env):
  • AI mode   : BERT NER + BART zero-shot classification (~1.5 GB download, GPU optional)
  • Fallback  : Fast keyword/regex pipeline (no download, good enough for demo)
"""

import re
import os
import logging
from typing import Optional
from dotenv import load_dotenv

load_dotenv()
logger = logging.getLogger("crisisiq.nlp")

USE_AI = os.getenv("USE_AI_MODELS", "true").lower() == "true"
NER_MODEL = os.getenv("NER_MODEL", "dbmdz/bert-large-cased-finetuned-conll03-english")
CLASSIFIER_MODEL = os.getenv("CLASSIFIER_MODEL", "facebook/bart-large-mnli")

# ── Lazy-loaded model handles ──────────────────────────────────────────────────
_ner_pipeline = None
_clf_pipeline = None

EMERGENCY_LABELS = [
    "flood or water disaster",
    "fire or smoke emergency",
    "medical emergency or injury",
    "shelter or housing crisis",
    "food or water shortage",
    "missing person",
    "power outage or electrical failure",
    "road blockage or infrastructure damage",
]

LABEL_MAP = {
    "flood or water disaster": "flood",
    "fire or smoke emergency": "fire",
    "medical emergency or injury": "medical",
    "shelter or housing crisis": "shelter",
    "food or water shortage": "food",
    "missing person": "missing",
    "power outage or electrical failure": "power",
    "road blockage or infrastructure damage": "road",
}


def _load_models():
    global _ner_pipeline, _clf_pipeline
    if _ner_pipeline is not None:
        return
    try:
        from transformers import pipeline
        logger.info("Loading NER model: %s", NER_MODEL)
        _ner_pipeline = pipeline(
            "ner",
            model=NER_MODEL,
            aggregation_strategy="simple",
        )
        logger.info("Loading classifier model: %s", CLASSIFIER_MODEL)
        _clf_pipeline = pipeline(
            "zero-shot-classification",
            model=CLASSIFIER_MODEL,
        )
        logger.info("✅ AI models loaded successfully")
    except Exception as e:
        logger.error("Failed to load AI models: %s — falling back to keyword mode", e)
        _ner_pipeline = "failed"
        _clf_pipeline = "failed"


# ── Keyword fallback helpers ───────────────────────────────────────────────────
_KEYWORD_CATEGORIES = {
    "flood": ["flood", "water", "inundated", "submerged", "waterlogged", "river", "dam"],
    "fire": ["fire", "smoke", "burning", "blaze", "flames", "arson"],
    "medical": ["injured", "injury", "bleeding", "unconscious", "hospital", "ambulance",
                "heart", "breathe", "pain", "wound", "medical", "doctor"],
    "shelter": ["shelter", "homeless", "displaced", "roof", "house collapsed", "building"],
    "food": ["food", "hungry", "starvation", "water supply", "drinking water", "ration"],
    "missing": ["missing", "lost", "disappeared", "cannot find", "unaccounted"],
    "power": ["power", "electricity", "blackout", "outage", "transformer", "electric"],
    "road": ["road", "blocked", "bridge", "landslide", "debris", "highway", "traffic"],
}

_INJURY_KEYWORDS = {
    "critical": ["unconscious", "not breathing", "severe bleeding", "critical", "dying", "life-threatening"],
    "serious": ["serious", "fracture", "broken", "heavy bleeding", "chest pain", "stroke"],
    "minor": ["minor", "bruise", "cut", "scratch", "slight"],
    "none": ["no injury", "safe", "unhurt", "no wound"],
}

_NEED_KEYWORDS = {
    "Rescue": ["rescue", "trapped", "stuck", "stranded", "help", "save"],
    "Medical": ["medical", "doctor", "ambulance", "hospital", "medicine", "injured"],
    "Food/Water": ["food", "water", "hungry", "thirsty", "ration", "drink"],
    "Shelter": ["shelter", "roof", "house", "accommodation", "place to stay"],
    "Evacuation": ["evacuate", "evacuation", "move", "transport", "leave"],
}


def _keyword_classify(text: str) -> tuple[str, float]:
    lower = text.lower()
    scores = {}
    for cat, keywords in _KEYWORD_CATEGORIES.items():
        scores[cat] = sum(1 for kw in keywords if kw in lower)
    best = max(scores, key=scores.get)
    total = sum(scores.values()) or 1
    confidence = round((scores[best] / total) * 100, 1)
    return best, max(confidence, 45.0)


def _extract_phones(text: str) -> list[str]:
    patterns = [
        r"\+91[\s\-]?\d{5}[\s\-]?\d{5}",
        r"\b[6-9]\d{9}\b",
        r"\b\d{3}[\s\-]\d{3}[\s\-]\d{4}\b",
    ]
    found = []
    for p in patterns:
        found.extend(re.findall(p, text))
    return list(set(found))


def _extract_numbers(text: str) -> Optional[int]:
    """Try to find a person count mentioned in the text."""
    patterns = [
        r"(\d+)\s+(?:people|persons|individuals|families|victims|survivors|children|elderly)",
        r"(?:about|around|approximately)\s+(\d+)",
        r"(\d+)\s+of\s+us",
    ]
    for p in patterns:
        m = re.search(p, text, re.IGNORECASE)
        if m:
            return int(m.group(1))
    return None


def _keyword_ner(text: str) -> dict:
    """Lightweight location / person / need extraction without a model."""
    # Detect needs
    lower = text.lower()
    needs = [need for need, kws in _NEED_KEYWORDS.items() if any(kw in lower for kw in kws)]

    # Detect injury severity
    injury = None
    for level, kws in _INJURY_KEYWORDS.items():
        if any(kw in lower for kw in kws):
            injury = level
            break

    # Simple location heuristic: capitalized phrases after location prepositions
    loc_pattern = r"(?:at|near|in|from|located at)\s+([A-Z][^,.!?]{3,40})"
    locations = re.findall(loc_pattern, text)
    locations = [l.strip() for l in locations][:3]

    return {
        "locations": locations,
        "persons": [],
        "phones": _extract_phones(text),
        "needs": needs,
        "injury": injury,
        "person_count": _extract_numbers(text),
    }


# ── Public API ─────────────────────────────────────────────────────────────────

def analyze(text: str, declared_type: str = "", declared_severity: str = "") -> dict:
    """
    Main entry point. Returns a dict with:
      category, confidence, locations, persons, phones,
      needs, injury, person_count, severity
    """
    if not text or not text.strip():
        return _empty_result(declared_type, declared_severity)

    if USE_AI:
        _load_models()

    use_ai = USE_AI and _ner_pipeline not in (None, "failed")

    # ── Classification ────────────────────────────────────────────────────────
    if use_ai:
        try:
            clf_result = _clf_pipeline(text[:512], EMERGENCY_LABELS)
            raw_label = clf_result["labels"][0]
            category = LABEL_MAP.get(raw_label, declared_type or "other")
            confidence = round(clf_result["scores"][0] * 100, 1)
        except Exception as e:
            logger.warning("Classifier failed: %s", e)
            category, confidence = _keyword_classify(text)
    else:
        category, confidence = _keyword_classify(text)

    # Use declared type if AI is not confident
    if confidence < 40 and declared_type:
        category = declared_type

    # ── NER ───────────────────────────────────────────────────────────────────
    if use_ai:
        try:
            entities = _ner_pipeline(text[:512])
            locations = [e["word"] for e in entities if e["entity_group"] == "LOC"][:4]
            persons   = [e["word"] for e in entities if e["entity_group"] == "PER"][:4]
            phones    = _extract_phones(text)
            needs     = _keyword_ner(text)["needs"]
            injury    = _keyword_ner(text)["injury"]
            person_count = _extract_numbers(text)
        except Exception as e:
            logger.warning("NER failed: %s", e)
            kw = _keyword_ner(text)
            locations, persons, phones = kw["locations"], kw["persons"], kw["phones"]
            needs, injury, person_count = kw["needs"], kw["injury"], kw["person_count"]
    else:
        kw = _keyword_ner(text)
        locations, persons, phones = kw["locations"], kw["persons"], kw["phones"]
        needs, injury, person_count = kw["needs"], kw["injury"], kw["person_count"]

    # ── Severity override ─────────────────────────────────────────────────────
    severity = declared_severity
    if not severity:
        if injury in ("critical",):
            severity = "critical"
        elif injury in ("serious",):
            severity = "high"
        elif injury in ("minor",):
            severity = "medium"
        else:
            severity = "low"

    return {
        "category": category,
        "confidence": confidence,
        "locations": locations,
        "persons": persons,
        "phones": phones,
        "needs": needs,
        "injury": injury,
        "person_count": person_count,
        "severity": severity,
    }


def _empty_result(declared_type: str, declared_severity: str) -> dict:
    return {
        "category": declared_type or "other",
        "confidence": 0.0,
        "locations": [],
        "persons": [],
        "phones": [],
        "needs": [],
        "injury": None,
        "person_count": None,
        "severity": declared_severity or "medium",
    }


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract plain text from a PDF using PyMuPDF."""
    try:
        import fitz  # PyMuPDF
        doc = fitz.open(stream=file_bytes, filetype="pdf")
        text = "\n".join(page.get_text() for page in doc)
        doc.close()
        return text.strip()
    except Exception as e:
        logger.error("PDF extraction failed: %s", e)
        return ""