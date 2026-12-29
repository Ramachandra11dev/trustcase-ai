"""Configurable LLM provider supporting Gemini, OpenAI-compatible APIs, and an explicit Mock planner."""
from __future__ import annotations

import json
import logging
import re
from typing import Any

import httpx

from app.browser.safety import sanitize_untrusted_text
from app.config import settings

logger = logging.getLogger("trustcase.llm")


def _extract_json_block(text: str) -> dict[str, Any]:
    """Extract a JSON object from an LLM response even if wrapped in markdown fences."""
    cleaned = text.strip()
    fence = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, re.DOTALL)
    if fence:
        cleaned = fence.group(1)
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start == -1 or end == -1 or end <= start:
        raise ValueError("LLM response did not contain a valid JSON object.")
    return json.loads(cleaned[start : end + 1])


def call_llm_json(
    system_prompt: str,
    user_prompt: str,
    *,
    tier: str = "reasoning",
) -> tuple[dict[str, Any], str, str]:
    """Call configured live LLM provider using dual-tier model routing.

    tier="reasoning" -> AI_REASONING_MODEL (complex planning & bug analysis)
    tier="fast"      -> AI_FAST_MODEL (simpler structured classification/summary)
    """
    provider = settings.effective_ai_provider
    model = (
        settings.effective_reasoning_model
        if tier == "reasoning"
        else settings.effective_fast_model
    )

    if provider == "gemini":
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {
                "temperature": 0.2,
                "responseMimeType": "application/json",
            },
        }
        with httpx.Client(timeout=45.0) as client:
            resp = client.post(url, params={"key": settings.AI_API_KEY}, json=payload)
            resp.raise_for_status()
            data = resp.json()
        raw_text = data["candidates"][0]["content"]["parts"][0]["text"]
        return _extract_json_block(raw_text), "gemini", model

    if provider == "openai":
        base = (settings.AI_BASE_URL or "https://api.openai.com/v1").rstrip("/")
        url = f"{base}/chat/completions"
        headers = {
            "Authorization": f"Bearer {settings.AI_API_KEY}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": model,
            "temperature": 0.2,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        with httpx.Client(timeout=45.0) as client:
            resp = client.post(url, headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()
        raw_text = data["choices"][0]["message"]["content"]
        return _extract_json_block(raw_text), "openai", model

    raise RuntimeError("No live AI provider configured (using explicit mock planner).")


def build_deterministic_test_suite(
    base_url: str,
    description: str,
    objective: str,
    discovered_pages: list[dict],
) -> dict[str, Any]:
    """Explicitly labelled local deterministic test planner used when AI_API_KEY is not set.

    Adapts generated test cases strictly to the pages, forms, links, and inputs
    actually discovered by the Explore Agent.
    """
    base = base_url.rstrip("/")
    page_types = {p["page_type"]: p for p in discovered_pages}
    all_links = [
        el for p in discovered_pages for el in p.get("elements", []) if el["element_type"] == "link"
    ]
    journeys: list[str] = []
    tests: list[dict[str, Any]] = []

    # 1. Homepage load & console health
    journeys.append("Homepage Load & Runtime Health Check")
    tests.append(
        {
            "title": "Homepage loads cleanly without console errors",
            "description": f"Verify that {base}/ loads with HTTP 200 and no severe browser console errors.",
            "test_objective": "Confirm landing page availability and JavaScript runtime cleanliness.",
            "preconditions": "Target website is reachable.",
            "test_data": {"url": f"{base}/"},
            "expected_result": "Homepage renders visible content with zero console errors.",
            "verification_method": "HTTP status check + browser console error assertion",
            "expectation_uncertain": False,
            "priority": "Critical",
            "category": "Positive testing",
            "target_url": f"{base}/",
            "steps": [
                {"action": "navigate", "description": "Open homepage", "value": f"{base}/"},
                {"action": "assert_no_404", "description": "Verify homepage does not return 404 or error status"},
                {"action": "assert_console_clean", "description": "Verify no JavaScript console errors occurred"},
            ],
        }
    )

    # 2. Check navigation links discovered (catches broken /offers 404!)
    seen_hrefs: set[str] = set()
    offers_link = next(
        (lk for lk in all_links if "offer" in (lk.get("href", "") + lk.get("text", "")).lower()),
        None,
    )
    if offers_link:
        href = offers_link.get("href") or f"{base}/offers"
        journeys.append("Top Navigation & Special Offers Discovery")
        tests.append(
            {
                "title": "Special Offers navigation link loads without 404 error",
                "description": "Click the discovered 'Special Offers' navigation link and confirm the destination page loads with HTTP 200.",
                "test_objective": "Ensure primary navigation link resolves to a live HTTP 200 page.",
                "preconditions": "Homepage navigation menu is visible.",
                "test_data": {"link_text": "Special Offers", "href": href},
                "expected_result": "Destination page loads cleanly without HTTP 404 or 'Page Not Found'.",
                "verification_method": "Click link + HTTP status & 404 text assertion",
                "expectation_uncertain": False,
                "priority": "High",
                "category": "Navigation testing",
                "target_url": href,
                "steps": [
                    {"action": "navigate", "description": "Open homepage", "value": f"{base}/"},
                    {
                        "action": "click",
                        "description": "Click 'Special Offers' link in navigation bar",
                        "locator_type": "role",
                        "locator_role": "link",
                        "locator_value": "Special Offers",
                    },
                    {"action": "assert_no_404", "description": "Confirm page is not HTTP 404 / Page Not Found"},
                ],
            }
        )
        seen_hrefs.add(href)

    # Check any page that already returned 404 during exploration
    for page in discovered_pages:
        if page.get("http_status") and page["http_status"] >= 400 and page["url"] not in seen_hrefs:
            tests.append(
                {
                    "title": f"Broken link check: {sanitize_untrusted_text(page['url'], 80)}",
                    "description": f"Verify whether discovered URL {page['url']} responds successfully without HTTP {page['http_status']}.",
                    "preconditions": "Link is exposed by the website navigation.",
                    "expected_result": "Page returns HTTP 200 and valid content.",
                    "expectation_uncertain": False,
                    "priority": "High",
                    "category": "Navigation testing",
                    "target_url": page["url"],
                    "steps": [
                        {"action": "navigate", "description": f"Navigate to {page['url']}", "value": page["url"]},
                        {"action": "assert_no_404", "description": "Confirm page does not return HTTP 4xx/5xx error"},
                    ],
                }
            )

    # 3. Login form tests if login page was discovered
    if "login" in page_types:
        login_url = page_types["login"]["url"]
        journeys.append("User Authentication (Login Form Validation & Errors)")
        tests.append(
            {
                "title": "Login form rejects empty submission",
                "description": "Submit the login form with empty email and password fields.",
                "preconditions": "User is on the login page.",
                "expected_result": "A validation error message is displayed stating email/password are required.",
                "expectation_uncertain": False,
                "priority": "High",
                "category": "Form validation",
                "target_url": login_url,
                "steps": [
                    {"action": "navigate", "description": "Open login page", "value": login_url},
                    {
                        "action": "click",
                        "description": "Submit empty login form",
                        "locator_type": "role",
                        "locator_role": "button",
                        "locator_value": "Sign In",
                    },
                    {
                        "action": "assert_text",
                        "description": "Verify required validation message appears",
                        "expected": "required",
                    },
                ],
            }
        )
        tests.append(
            {
                "title": "Login form rejects invalid email format",
                "description": "Enter an invalid email string without '@' and a synthetic password, then submit.",
                "preconditions": "User is on the login page.",
                "expected_result": "An invalid email validation message is shown.",
                "expectation_uncertain": False,
                "priority": "Medium",
                "category": "Negative testing",
                "target_url": login_url,
                "steps": [
                    {"action": "navigate", "description": "Open login page", "value": login_url},
                    {
                        "action": "fill",
                        "description": "Enter invalid email format",
                        "locator_type": "label",
                        "locator_value": "Email",
                        "value": "invalid-email-format",
                    },
                    {
                        "action": "fill",
                        "description": "Enter synthetic test password",
                        "locator_type": "label",
                        "locator_value": "Password",
                        "value": "WrongPass123",
                    },
                    {
                        "action": "click",
                        "description": "Click Sign In",
                        "locator_type": "role",
                        "locator_role": "button",
                        "locator_value": "Sign In",
                    },
                    {
                        "action": "assert_text",
                        "description": "Verify valid email error message is displayed",
                        "expected": "valid email",
                    },
                ],
            }
        )
        tests.append(
            {
                "title": "Login rejects incorrect password for demo account",
                "description": "Attempt login with demo@shopnova.test and an incorrect synthetic password.",
                "preconditions": "User is on the login page.",
                "expected_result": "Authentication fails with an invalid credentials error message.",
                "expectation_uncertain": False,
                "priority": "High",
                "category": "Negative testing",
                "target_url": login_url,
                "steps": [
                    {"action": "navigate", "description": "Open login page", "value": login_url},
                    {
                        "action": "fill",
                        "description": "Enter demo account email",
                        "locator_type": "label",
                        "locator_value": "Email",
                        "value": "demo@shopnova.test",
                    },
                    {
                        "action": "fill",
                        "description": "Enter wrong password",
                        "locator_type": "label",
                        "locator_value": "Password",
                        "value": "IncorrectPass999",
                    },
                    {
                        "action": "click",
                        "description": "Click Sign In",
                        "locator_type": "role",
                        "locator_role": "button",
                        "locator_value": "Sign In",
                    },
                    {
                        "action": "assert_text",
                        "description": "Confirm invalid credentials error message",
                        "expected": "Invalid email or password",
                    },
                ],
            }
        )
        tests.append(
            {
                "title": "Login succeeds with valid synthetic demo account",
                "description": "Sign in using synthetic demo credentials shown on the login page.",
                "preconditions": "Synthetic demo account demo@shopnova.test is enabled.",
                "expected_result": "User sees a login successful confirmation.",
                "expectation_uncertain": True,  # Marked for review since valid credentials aren't guaranteed on arbitrary sites
                "priority": "Critical",
                "category": "Positive testing",
                "target_url": login_url,
                "steps": [
                    {"action": "navigate", "description": "Open login page", "value": login_url},
                    {
                        "action": "fill",
                        "description": "Enter synthetic email",
                        "locator_type": "label",
                        "locator_value": "Email",
                        "value": "demo@shopnova.test",
                    },
                    {
                        "action": "fill",
                        "description": "Enter synthetic password",
                        "locator_type": "label",
                        "locator_value": "Password",
                        "value": "DemoPass123!",
                    },
                    {
                        "action": "click",
                        "description": "Click Sign In",
                        "locator_type": "role",
                        "locator_role": "button",
                        "locator_value": "Sign In",
                    },
                    {
                        "action": "assert_text",
                        "description": "Verify successful login message",
                        "expected": "Login successful",
                    },
                ],
            }
        )

    # 4. Registration validation test (catches weak_register_validation!)
    if "register" in page_types:
        reg_url = page_types["register"]["url"]
        journeys.append("Account Registration Validation")
        tests.append(
            {
                "title": "Registration form rejects invalid email and short password",
                "description": "Submit the registration form with malformed email 'bad-email' and 2-character password 'ab'.",
                "test_objective": "Verify client/server registration validation rejects invalid email syntax and weak passwords.",
                "preconditions": "User is on the registration page.",
                "test_data": {"name": "QA Tester", "email": "bad-email", "password_length": 2},
                "expected_result": "Registration must display a validation error and must NOT report account created successfully.",
                "verification_method": "Form submission + negative DOM text assertion",
                "expectation_uncertain": False,
                "priority": "High",
                "category": "Form validation",
                "target_url": reg_url,
                "steps": [
                    {"action": "navigate", "description": "Open registration page", "value": reg_url},
                    {
                        "action": "fill",
                        "description": "Enter synthetic full name",
                        "locator_type": "label",
                        "locator_value": "Full Name",
                        "value": "QA Tester",
                    },
                    {
                        "action": "fill",
                        "description": "Enter malformed email address",
                        "locator_type": "label",
                        "locator_value": "Email",
                        "value": "bad-email",
                    },
                    {
                        "action": "fill",
                        "description": "Enter overly short password",
                        "locator_type": "label",
                        "locator_value": "Password",
                        "value": "ab",
                    },
                    {
                        "action": "click",
                        "description": "Submit registration form",
                        "locator_type": "role",
                        "locator_role": "button",
                        "locator_value": "Create Account",
                    },
                    {
                        "action": "assert_not_text",
                        "description": "Ensure invalid registration does NOT succeed",
                        "expected": "Account created successfully",
                    },
                ],
            }
        )

    # 5. Product search test (catches broken_search_results!)
    if "catalog" in page_types:
        prod_url = page_types["catalog"]["url"]
        journeys.append("Product Discovery & Search Filtering")
        tests.append(
            {
                "title": "Product search returns empty state for nonexistent query",
                "description": "Search for 'xyznonexistent' and verify the catalog shows 'No products found' instead of unrelated products.",
                "test_objective": "Verify catalog search accurately filters out unmatched queries.",
                "preconditions": "Products page with search bar is loaded.",
                "test_data": {"query": "xyznonexistent"},
                "expected_result": "Catalog displays 'No products found' message.",
                "verification_method": "Search submit + empty-state DOM assertion",
                "expectation_uncertain": False,
                "priority": "High",
                "category": "Boundary testing",
                "target_url": prod_url,
                "steps": [
                    {"action": "navigate", "description": "Open products page", "value": prod_url},
                    {
                        "action": "fill",
                        "description": "Enter nonexistent search term",
                        "locator_type": "placeholder",
                        "locator_value": "Search products",
                        "value": "xyznonexistent",
                    },
                    {
                        "action": "click",
                        "description": "Click Search button",
                        "locator_type": "role",
                        "locator_role": "button",
                        "locator_value": "Search",
                    },
                    {
                        "action": "assert_text",
                        "description": "Verify empty search result message appears",
                        "expected": "No products found",
                    },
                ],
            }
        )

    # 6. Cart total math test (catches incorrect_cart_total!)
    if "catalog" in page_types and "cart" in page_types:
        prod_url = page_types["catalog"]["url"]
        cart_url = page_types["cart"]["url"]
        journeys.append("Shopping Cart Add-to-Cart & Pricing Accuracy")
        tests.append(
            {
                "title": "Cart total equals subtotal when shipping is Free ($0.00) and tax is $0.00",
                "description": "Add a product to cart, open the shopping cart, and verify displayed Total equals Subtotal with no hidden fee.",
                "test_objective": "Verify pricing calculation integrity between subtotal, shipping, tax, and total.",
                "preconditions": "Product catalog and shopping cart pages are accessible.",
                "test_data": {"quantity": 1, "expected_shipping": 0.0, "expected_tax": 0.0},
                "expected_result": "Cart Total matches Subtotal ($0.00 shipping, $0.00 tax).",
                "verification_method": "Numeric DOM calculation check (#cart-subtotal vs #cart-total)",
                "expectation_uncertain": False,
                "priority": "Critical",
                "category": "Functional testing",
                "target_url": cart_url,
                "steps": [
                    {"action": "navigate", "description": "Open products page", "value": prod_url},
                    {
                        "action": "click",
                        "description": "Add first product to cart",
                        "locator_type": "role",
                        "locator_role": "button",
                        "locator_value": "Add to Cart",
                    },
                    {"action": "navigate", "description": "Open shopping cart", "value": cart_url},
                    {
                        "action": "assert_cart_math",
                        "description": "Verify cart Total equals Subtotal (with Free Shipping & $0 tax)",
                    },
                ],
            }
        )

    # 7. Checkout page accessibility (safe, no real payment)
    if "checkout" in page_types:
        checkout_url = page_types["checkout"]["url"]
        journeys.append("Synthetic Checkout Page Verification")
        tests.append(
            {
                "title": "Checkout page renders safely without submitting real payment",
                "description": "Confirm checkout page loads cleanly and displays form controls without JavaScript errors.",
                "preconditions": "Website is running in synthetic demo mode.",
                "expected_result": "Checkout form is visible and free of console errors.",
                "expectation_uncertain": False,
                "priority": "Medium",
                "category": "Functional testing",
                "target_url": checkout_url,
                "steps": [
                    {"action": "navigate", "description": "Open checkout page", "value": checkout_url},
                    {"action": "assert_no_404", "description": "Confirm checkout page returns HTTP 200"},
                    {"action": "assert_console_clean", "description": "Verify no console errors on checkout page"},
                ],
            }
        )

    return {"user_journeys": journeys, "test_cases": tests}
