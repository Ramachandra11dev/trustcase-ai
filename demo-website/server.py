"""ShopNova - Standalone Demo E-Commerce Website for TRUSTCASE AI hackathon demos.

Runs on http://127.0.0.1:3000 with zero external dependencies (Python standard library).
Intentional defects are controlled via bug_config.json so you can fix any defect
and verify it live using TRUSTCASE AI's Retest Agent.
"""
from __future__ import annotations

import json
import mimetypes
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
CONFIG_PATH = BASE_DIR / "bug_config.json"

PRODUCTS = [
    {
        "id": 1,
        "name": "AeroBeat Wireless Headphones",
        "category": "Audio",
        "price": 79.99,
        "rating": 4.7,
        "stock": 18,
        "badge": "Best Seller",
        "description": "Over-ear Bluetooth 5.3 headphones with active noise cancellation and 32-hour battery life.",
        "color": "#38bdf8",
        "icon": "HP",
    },
    {
        "id": 2,
        "name": "NovaBook Pro 14 Laptop",
        "category": "Computers",
        "price": 899.00,
        "rating": 4.9,
        "stock": 7,
        "badge": "New",
        "description": "Lightweight 14-inch aluminum laptop with 16GB RAM, 512GB NVMe SSD, and vivid OLED display.",
        "color": "#818cf8",
        "icon": "NB",
    },
    {
        "id": 3,
        "name": "PulseFit Smart Watch",
        "category": "Wearables",
        "price": 149.50,
        "rating": 4.5,
        "stock": 25,
        "badge": "Popular",
        "description": "Water-resistant fitness smartwatch featuring heart-rate tracking, GPS, and 7-day battery.",
        "color": "#34d399",
        "icon": "SW",
    },
    {
        "id": 4,
        "name": "Orbit Ceramic Coffee Mug",
        "category": "Lifestyle",
        "price": 18.00,
        "rating": 4.4,
        "stock": 42,
        "badge": "Everyday",
        "description": "Matte insulated ceramic mug designed to keep your morning coffee warm for hours.",
        "color": "#f59e0b",
        "icon": "CM",
    },
    {
        "id": 5,
        "name": "KeyCraft Mechanical Keyboard",
        "category": "Accessories",
        "price": 112.00,
        "rating": 4.8,
        "stock": 14,
        "badge": "Hot",
        "description": "Compact 75% tactile mechanical keyboard with hot-swappable switches and USB-C connectivity.",
        "color": "#a78bfa",
        "icon": "KB",
    },
    {
        "id": 6,
        "name": "Summit Minimal Leather Wallet",
        "category": "Lifestyle",
        "price": 45.00,
        "rating": 4.6,
        "stock": 30,
        "badge": "Classic",
        "description": "Slim RFID-blocking leather bifold wallet crafted for everyday carry.",
        "color": "#fb7185",
        "icon": "LW",
    },
]

# Synthetic demo user (no real credentials or personal data)
DEMO_USERS = [
    {"name": "Alex Demo", "email": "demo@shopnova.test", "password": "DemoPass123!"}
]

VALID_SPA_ROUTES = {"/", "/products", "/cart", "/checkout", "/login", "/register", "/offers"}


def load_bug_config() -> dict:
    try:
        return json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {
            "broken_offers_link": True,
            "incorrect_cart_total": True,
            "broken_search_results": True,
            "weak_register_validation": True,
        }


class ShopNovaHandler(BaseHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:  # noqa: A002
        # Keep logs compact and readable
        print(f"[ShopNova] {self.address_string()} - {format % args}")

    def _send_json(self, data: dict | list, status: int = 200) -> None:
        raw = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def _send_file(self, file_path: Path, status: int = 200) -> None:
        if not file_path.exists() or not file_path.is_file():
            self.send_error(404, "File not found")
            return
        mime, _ = mimetypes.guess_type(str(file_path))
        content = file_path.read_bytes()
        self.send_response(status)
        self.send_header("Content-Type", f"{mime or 'application/octet-stream'}; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)

    def do_GET(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/favicon.ico":
            self.send_response(204)
            self.end_headers()
            return

        if path == "/api/products":
            self._send_json(PRODUCTS)
            return

        if path == "/api/config":
            self._send_json(load_bug_config())
            return

        if path == "/api/health":
            self._send_json({"status": "ok", "app": "ShopNova Demo Store"})
            return

        if path.startswith("/static/"):
            rel = path[len("/static/"):].lstrip("/")
            safe = (STATIC_DIR / rel).resolve()
            if str(safe).startswith(str(STATIC_DIR.resolve())) and safe.is_file():
                self._send_file(safe)
                return
            self.send_error(404, "Static asset not found")
            return

        # Check intentional Bug 4: Broken /offers navigation link
        bugs = load_bug_config()
        if path == "/offers" and bugs.get("broken_offers_link", True):
            html = (
                "<!DOCTYPE html><html lang='en'><head><meta charset='UTF-8'>"
                "<title>404 - Page Not Found | ShopNova</title>"
                "<link rel='stylesheet' href='/static/styles.css'></head>"
                "<body class='error-page'><main class='error-card'>"
                "<h1>404 - Page Not Found</h1>"
                "<p>Sorry, the Special Offers page (/offers) could not be found on this server.</p>"
                "<a href='/' class='btn btn-primary'>Back to Home</a>"
                "</main></body></html>"
            ).encode("utf-8")
            self.send_response(404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(html)))
            self.end_headers()
            self.wfile.write(html)
            return

        # Product detail route or known SPA route
        if path in VALID_SPA_ROUTES or path.startswith("/products/"):
            self._send_file(STATIC_DIR / "index.html")
            return

        # Any other unknown path returns real 404
        html = (
            "<!DOCTYPE html><html lang='en'><head><meta charset='UTF-8'>"
            "<title>404 - Not Found | ShopNova</title></head>"
            "<body><h1>404 - Page Not Found</h1><a href='/'>Go Home</a></body></html>"
        ).encode("utf-8")
        self.send_response(404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(html)))
        self.end_headers()
        self.wfile.write(html)

    def do_POST(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length) if length > 0 else b"{}"
        try:
            payload = json.loads(body.decode("utf-8"))
        except Exception:
            self._send_json({"error": "Invalid JSON"}, 400)
            return

        if parsed.path == "/api/login":
            email = (payload.get("email") or "").strip().lower()
            password = payload.get("password") or ""
            for user in DEMO_USERS:
                if user["email"].lower() == email and user["password"] == password:
                    self._send_json({"ok": True, "user": {"name": user["name"], "email": user["email"]}})
                    return
            self._send_json({"ok": False, "error": "Invalid email or password."}, 401)
            return

        if parsed.path == "/api/register":
            bugs = load_bug_config()
            name = (payload.get("name") or "").strip()
            email = (payload.get("email") or "").strip().lower()
            password = payload.get("password") or ""

            if not bugs.get("weak_register_validation", True):
                if not name:
                    self._send_json({"ok": False, "error": "Full name is required."}, 400)
                    return
                if "@" not in email or "." not in email.split("@")[-1]:
                    self._send_json({"ok": False, "error": "Please enter a valid email address."}, 400)
                    return
                if len(password) < 6:
                    self._send_json({"ok": False, "error": "Password must be at least 6 characters."}, 400)
                    return

            if not any(u["email"].lower() == email for u in DEMO_USERS) and email:
                DEMO_USERS.append({"name": name or "Shopper", "email": email, "password": password})
            self._send_json({"ok": True, "user": {"name": name or "Shopper", "email": email}})
            return

        self._send_json({"error": "Unknown endpoint"}, 404)


def run() -> None:
    port = int(os.getenv("PORT", "3000"))
    server = ThreadingHTTPServer(("127.0.0.1", port), ShopNovaHandler)
    print(f"ShopNova Demo Store running at http://127.0.0.1:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down ShopNova.")
        server.server_close()


if __name__ == "__main__":
    run()
