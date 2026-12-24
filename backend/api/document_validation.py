from pathlib import Path
from zipfile import BadZipFile, ZipFile

from pypdf import PdfReader
from pypdf.errors import PdfReadError


MAX_CV_SIZE = 5 * 1024 * 1024
ALLOWED_CV_EXTENSIONS = {".pdf", ".docx", ".txt"}
def _has_cv_content(text: str) -> bool:
    normalized = " ".join(text.lower().split())
    cv_label = any(marker in normalized for marker in ("curriculum vitae", "resume"))
    section_markers = sum(
        marker in normalized
        for marker in (
            "education",
            "experience",
            "employment",
            "skills",
            "work history",
            "professional summary",
            "career objective",
            "qualifications",
        )
    )
    return cv_label or section_markers >= 2


def _extract_docx(file_obj) -> str:
    with ZipFile(file_obj) as archive:
        document_xml = archive.read("word/document.xml").decode("utf-8", errors="ignore")
    return document_xml.replace("<w:tab/>", " ").replace("<w:br/>", "\n")


def validate_cv(uploaded_file):
    filename = uploaded_file.name or "document"
    extension = Path(filename).suffix.lower()
    size = getattr(uploaded_file, "size", 0) or 0

    if size == 0:
        return {"valid": False, "message": "The file is empty."}
    if size > MAX_CV_SIZE:
        return {"valid": False, "message": "The CV is larger than the 5 MB limit."}
    if extension not in ALLOWED_CV_EXTENSIONS:
        return {
            "valid": False,
            "message": "Upload a PDF, DOCX or TXT file.",
        }

    try:
        uploaded_file.seek(0)
        if extension == ".pdf":
            reader = PdfReader(uploaded_file)
            text = "\n".join(page.extract_text() or "" for page in reader.pages)
        elif extension == ".docx":
            text = _extract_docx(uploaded_file)
        else:
            text = uploaded_file.read().decode("utf-8", errors="ignore")
    except (BadZipFile, OSError, PdfReadError, ValueError):
        return {"valid": False, "message": "The file could not be read. It may be damaged."}

    uploaded_file.seek(0)
    if not _has_cv_content(text):
        return {
            "valid": False,
            "message": "This does not look like a CV. Include education, experience or skills sections.",
        }
    return {"valid": True, "message": "CV content looks valid."}
