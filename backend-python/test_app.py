import base64
import unittest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from app import app


class BackendApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)

    def test_assistant_keeps_expected_android_api_contract(self) -> None:
        with patch("app.generate_content", new_callable=AsyncMock, return_value="Gemini reply"):
            response = self.client.post(
                "/api/ai/assistant",
                json={"question": "How can I care for rice plants?"},
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"text": "Gemini reply"})

    def test_diagnose_keeps_expected_android_api_contract(self) -> None:
        image_data = base64.b64encode(b"small test image").decode("ascii")
        with patch("app.generate_content", new_callable=AsyncMock, return_value="Possible symptoms"):
            response = self.client.post(
                "/api/ai/diagnose",
                json={"crop": "rice", "mimeType": "image/jpeg", "imageBase64": image_data},
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"text": "Possible symptoms"})

    def test_rejects_unsupported_image_mime_type(self) -> None:
        image_data = base64.b64encode(b"test").decode("ascii")
        response = self.client.post(
            "/api/ai/diagnose",
            json={"crop": "rice", "mimeType": "image/gif", "imageBase64": image_data},
        )
        self.assertEqual(response.status_code, 400)

    def test_frontend_html_is_served_with_runtime_adapter(self) -> None:
        response = self.client.get("/frontend/voice.html")
        self.assertEqual(response.status_code, 200)
        self.assertIn('/ai-web-bridge.js', response.text)
        self.assertIn('id="voiceAskBtn"', response.text)

    def test_frontend_server_source_is_not_public(self) -> None:
        response = self.client.get("/frontend/server/dam-proxy.js")
        self.assertEqual(response.status_code, 404)


if __name__ == "__main__":
    unittest.main()