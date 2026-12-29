"""Playwright Chromium browser lifecycle, accessibility + DOM inspection, and screenshot utilities."""
from __future__ import annotations

import logging
import re
import uuid
from contextlib import contextmanager
from typing import Iterator
from urllib.parse import urlparse

from playwright.sync_api import Browser, BrowserContext, Page, sync_playwright

from app.config import SCREENSHOTS_DIR, settings

logger = logging.getLogger("trustcase.browser")


def _launch_chromium(p) -> tuple[Browser, str]:
    """Try Playwright bundled Chromium first, then fall back to system Chrome or Edge."""
    launch_args = {"headless": settings.BROWSER_HEADLESS}
    candidates = [
        ("bundled-chromium", launch_args),
        ("system-chrome", {**launch_args, "channel": "chrome"}),
        ("system-edge", {**launch_args, "channel": "msedge"}),
    ]
    errors = []
    for name, kwargs in candidates:
        try:
            browser = p.chromium.launch(**kwargs)
            logger.info("Launched browser via %s", name)
            return browser, name
        except Exception as exc:  # noqa: BLE001
            errors.append(f"{name}: {exc}")
    raise RuntimeError(
        "Unable to launch Chromium/Chrome/Edge via Playwright. "
        "Run 'playwright install chromium' in backend/.venv. Details: "
        + " | ".join(errors)
    )


@contextmanager
def browser_session() -> Iterator[tuple[BrowserContext, Page, str]]:
    """Provide an isolated Playwright browser context and page in a sync worker thread."""
    with sync_playwright() as p:
        browser, engine_name = _launch_chromium(p)
        context = browser.new_context(
            viewport={"width": 1280, "height": 800},
            ignore_https_errors=False,
            accept_downloads=False,
        )
        context.set_default_timeout(settings.BROWSER_TIMEOUT_MS)
        page = context.new_page()
        # Safety: automatically close unexpected popup tabs spawned by untrusted sites
        context.on("page", lambda extra: extra.close() if extra != page else None)
        try:
            yield context, page, engine_name
        finally:
            try:
                context.close()
            finally:
                browser.close()


def save_screenshot(page: Page, run_id: int, label: str = "shot") -> str:
    """Capture a viewport PNG screenshot and return its public /screenshots URL path."""
    safe_label = re.sub(r"[^a-zA-Z0-9_-]", "_", label)[:40]
    filename = f"run{run_id}_{safe_label}_{uuid.uuid4().hex[:8]}.png"
    target = SCREENSHOTS_DIR / filename
    try:
        page.screenshot(path=str(target), full_page=False, timeout=8000)
    except Exception as exc:  # noqa: BLE001
        logger.warning("Screenshot capture failed (%s): %s", filename, exc)
        return ""
    return f"/screenshots/{filename}"


def capture_aria_snapshot(page: Page, max_len: int = 2500) -> str:
    """Capture Playwright's semantic accessibility tree snapshot (ARIA YAML) safely."""
    try:
        snap = page.locator("body").aria_snapshot(timeout=4000)
        return (snap or "")[:max_len]
    except Exception as exc:  # noqa: BLE001
        logger.debug("ARIA snapshot unavailable: %s", exc)
        return ""


def inspect_dom_elements(page: Page) -> dict:
    """Extract visible interactive elements, stable selectors, disabled state, and accessibility tree."""
    script = """
    () => {
      const isVisible = (el) => {
        const rect = el.getBoundingClientRect();
        const style = window.getComputedStyle(el);
        return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
      };

      const isDisabled = (el) => {
        return Boolean(el.disabled) || el.getAttribute('aria-disabled') === 'true';
      };

      const getTestId = (el) => {
        return el.getAttribute('data-testid') || el.getAttribute('data-test') || el.getAttribute('data-cy') || '';
      };

      const labelFor = (el) => {
        if (el.getAttribute('aria-label')) return el.getAttribute('aria-label').trim();
        const labelledBy = el.getAttribute('aria-labelledby');
        if (labelledBy) {
          const target = document.getElementById(labelledBy);
          if (target && target.innerText) return target.innerText.trim();
        }
        if (el.id) {
          const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
          if (lbl && lbl.innerText) return lbl.innerText.trim();
        }
        const wrapped = el.closest('label');
        if (wrapped && wrapped.innerText) return wrapped.innerText.trim();
        if (el.getAttribute('placeholder')) return el.getAttribute('placeholder').trim();
        return '';
      };

      // Stable locator preference: data-testid -> #id -> name -> aria-label -> tag
      const buildSelector = (el) => {
        const tid = getTestId(el);
        if (tid) return `[data-testid="${tid}"]`;
        if (el.id) return `#${el.id}`;
        if (el.getAttribute('name')) return `${el.tagName.toLowerCase()}[name="${el.getAttribute('name')}"]`;
        if (el.getAttribute('aria-label')) return `${el.tagName.toLowerCase()}[aria-label="${el.getAttribute('aria-label')}"]`;
        return el.tagName.toLowerCase();
      };

      const links = Array.from(document.querySelectorAll('a[href]')).filter(isVisible).map(el => ({
        element_type: 'link',
        role: el.getAttribute('role') || 'link',
        label: labelFor(el),
        text: (el.innerText || '').trim().slice(0, 120),
        input_type: '',
        name_attr: el.getAttribute('name') || '',
        href: el.href || el.getAttribute('href') || '',
        selector: buildSelector(el),
        test_id: getTestId(el),
        is_visible: true,
        is_required: false,
        is_disabled: isDisabled(el)
      }));

      const buttons = Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"], [role="button"]'))
        .filter(isVisible).map(el => ({
          element_type: 'button',
          role: 'button',
          label: labelFor(el),
          text: (el.innerText || el.value || '').trim().slice(0, 120),
          input_type: el.getAttribute('type') || '',
          name_attr: el.getAttribute('name') || '',
          href: '',
          selector: buildSelector(el),
          test_id: getTestId(el),
          is_visible: true,
          is_required: false,
          is_disabled: isDisabled(el)
        }));

      const inputs = Array.from(document.querySelectorAll('input, textarea, select'))
        .filter(el => el.getAttribute('type') !== 'hidden' && el.getAttribute('type') !== 'submit' && el.getAttribute('type') !== 'button')
        .filter(isVisible).map(el => ({
          element_type: el.tagName.toLowerCase() === 'select' ? 'select' : 'input',
          role: el.getAttribute('role') || (el.tagName.toLowerCase() === 'select' ? 'combobox' : 'textbox'),
          label: labelFor(el),
          text: (el.getAttribute('placeholder') || '').trim().slice(0, 120),
          input_type: el.getAttribute('type') || el.tagName.toLowerCase(),
          name_attr: el.getAttribute('name') || '',
          href: '',
          selector: buildSelector(el),
          test_id: getTestId(el),
          is_visible: true,
          is_required: el.hasAttribute('required'),
          is_disabled: isDisabled(el)
        }));

      const headings = Array.from(document.querySelectorAll('h1, h2, h3'))
        .filter(isVisible).slice(0, 10).map(el => (el.innerText || '').trim().slice(0, 140));

      const forms = document.querySelectorAll('form').length;
      const bodyText = (document.body?.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 1000);

      return {
        title: document.title || '',
        headings,
        forms_count: forms,
        links: links.slice(0, 40),
        buttons: buttons.slice(0, 30),
        inputs: inputs.slice(0, 30),
        body_summary: bodyText
      };
    }
    """
    snapshot = page.evaluate(script)
    snapshot["aria_snapshot"] = capture_aria_snapshot(page)
    return snapshot


def classify_page_type(url: str, title: str, snapshot: dict) -> str:
    """Heuristically classify a discovered page for cleaner reporting and test planning."""
    path = urlparse(url).path.rstrip("/") or "/"
    blob = f"{path} {title} {' '.join(snapshot.get('headings', []))}".lower()
    if path == "/":
        return "homepage"
    if any(k in blob for k in ("login", "sign in", "signin")):
        return "login"
    if any(k in blob for k in ("register", "sign up", "signup", "create account")):
        return "register"
    if any(k in blob for k in ("checkout", "order total", "place order")):
        return "checkout"
    if "/cart" in path or "shopping cart" in blob:
        return "cart"
    if path.startswith("/products/"):
        return "product_detail"
    if "product" in blob or "search" in blob:
        return "catalog"
    if "404" in blob or "page not found" in blob:
        return "error_404"
    if "offer" in blob or "deal" in blob:
        return "offers"
    return "general"
