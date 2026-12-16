from __future__ import annotations

import base64
import binascii
import os
import re
from pathlib import Path
from urllib.parse import quote

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, HTMLResponse, RedirectResponse
from pydantic import BaseModel, Field, field_validator


BACKEND_DIR = Path(__file__).resolve().parent
load_dotenv(BACKEND_DIR.parent / ".env")
FRONTEND_DIR = BACKEND_DIR.parent / "frontend"
WEB_ADAPTER_PATH = BACKEND_DIR / "static" / "ai-web-bridge.js"
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_IMAGE_BASE64_CHARS = 7_000_000
STATIC_EXTENSIONS = {".css", ".js", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".ico", ".json", ".woff", ".woff2"}
SYSTEM_INSTRUCTION = """
You are AgriCare, a careful agricultural information assistant for farmers. Reply in the language used by the user, preferably Bengali when the user writes in Bengali. Be concise and practical. Do not claim certainty from an image; describe visible symptoms and plausible causes, and state when image quality limits confidence. Never invent or prescribe pesticide products, chemical dosages, or application intervals. Encourage checking any treatment with a local agricultural extension officer and the product label. For urgent, uncertain, or severe crop problems, recommend contacting Bangladesh's agricultural call centre at 16123. Do not request personal or sensitive information.
""".strip()

app = FastAPI(title="AgriCare Gemini API", version="1.0.0")


class AssistantRequest(BaseModel):
    question: str = Field(min_length=1, max_length=4000)

    @field_validator("question")
    @classmethod
    def question_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Question must not be blank.")
        return value


class DiagnoseRequest(BaseModel):
    crop: str = Field(min_length=1, max_length=60)
    mimeType: str = Field(min_length=1, max_length=20)
    imageBase64: str = Field(min_length=1, max_length=MAX_IMAGE_BASE64_CHARS)

    @field_validator("crop")
    @classmethod
    def crop_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Crop must not be blank.")
        return value


async def generate_content(parts: list[dict[str, object]]) -> str:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(status_code=503, detail="Gemini service is not configured.")

    model = os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite").strip() or "gemini-3.1-flash-lite"
    model_path = quote(model, safe="-_.")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_path}:generateContent"
    payload = {
        "systemInstruction": {"parts": [{"text": SYSTEM_INSTRUCTION}]},
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {"temperature": 0.3, "maxOutputTokens": 900},
    }

    try:
        timeout = httpx.Timeout(60.0, connect=10.0)
        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(
                url,
                headers={"x-goog-api-key": api_key},
                json=payload,
            )
            response.raise_for_status()
            data = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(status_code=502, detail="The AI service is temporarily unavailable.") from exc

    candidates = data.get("candidates", []) if isinstance(data, dict) else []
    if not isinstance(candidates, list) or not candidates or not isinstance(candidates[0], dict):
        raise HTTPException(status_code=502, detail="Gemini returned no answer.")
    content = candidates[0].get("content", {})
    answer_parts = content.get("parts", []) if isinstance(content, dict) else []
    if not isinstance(answer_parts, list):
        raise HTTPException(status_code=502, detail="Gemini returned no answer.")
    visible_text = [
        part["text"]
        for part in answer_parts
        if isinstance(part, dict)
        and isinstance(part.get("text"), str)
        and not part.get("thought", False)
    ]
    answer = "\n".join(text for text in visible_text if text.strip()).strip()
    if not answer:
        raise HTTPException(status_code=502, detail="Gemini returned no answer.")
    return answer


@app.get("/", include_in_schema=False)
async def home() -> RedirectResponse:
    return RedirectResponse(url="/frontend/index.html")


@app.get("/frontend/{asset_path:path}", include_in_schema=False)
async def frontend_asset(asset_path: str):
    relative_path = Path(asset_path)
    if relative_path.is_absolute() or ".." in relative_path.parts or not relative_path.parts:
        raise HTTPException(status_code=404, detail="Not found.")
    if relative_path.parts[0].lower() == "server":
        raise HTTPException(status_code=404, detail="Not found.")

    frontend_root = FRONTEND_DIR.resolve()
    file_path = (frontend_root / relative_path).resolve()
    if frontend_root not in file_path.parents or not file_path.is_file():
        raise HTTPException(status_code=404, detail="Not found.")

    if file_path.suffix.lower() == ".html":
        if len(relative_path.parts) != 1:
            raise HTTPException(status_code=404, detail="Not found.")
        html = file_path.read_text(encoding="utf-8")
        adapter_tag = '<script src="/ai-web-bridge.js" defer></script>'
        body_end = html.lower().rfind("</body>")
        if body_end >= 0:
            html = html[:body_end] + adapter_tag + html[body_end:]
        else:
            html += adapter_tag
        return HTMLResponse(content=html, headers={"Cache-Control": "no-cache"})

    if file_path.suffix.lower() not in STATIC_EXTENSIONS:
        raise HTTPException(status_code=404, detail="Not found.")
    return FileResponse(file_path)


@app.get("/ai-web-bridge.js", include_in_schema=False)
async def browser_adapter() -> FileResponse:
    if not WEB_ADAPTER_PATH.is_file():
        raise HTTPException(status_code=404, detail="Not found.")
    return FileResponse(WEB_ADAPTER_PATH, media_type="application/javascript")


@app.post("/api/ai/assistant")
async def assistant(request: AssistantRequest) -> dict[str, str]:
    answer = await generate_content([{"text": request.question}])
    return {"text": answer}


@app.post("/api/ai/diagnose")
async def diagnose(request: DiagnoseRequest) -> dict[str, str]:
    if not re.fullmatch(r"image/(jpeg|png|webp)", request.mimeType):
        raise HTTPException(status_code=400, detail="Only JPEG, PNG, and WebP images are supported.")

    try:
        image_bytes = base64.b64decode(request.imageBase64, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise HTTPException(status_code=400, detail="The image data is invalid.") from exc
    if not image_bytes or len(image_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="The image must be smaller than 5 MB.")

    prompt = (
        f"Assess this {request.crop} crop/plant image. Describe visible symptoms, give at most a few plausible causes "
        "without claiming certainty, suggest safe non-chemical first steps, and say when to contact an agricultural "
        "extension officer. Do not recommend pesticide names, doses, or application schedules. Reply in Bengali."
    )
    answer = await generate_content([
        {"text": prompt},
        {"inlineData": {"mimeType": request.mimeType, "data": request.imageBase64}},
    ])
    return {"text": answer}


if __name__ == "__main__":
    import uvicorn

    host = os.getenv("HOST", "127.0.0.1").strip() or "127.0.0.1"
    port = int(os.getenv("PORT", "8081"))
    uvicorn.run(app, host=host, port=port)