# ShopNova Demo E-Commerce Website

A standalone demo shopping website used to demonstrate **TRUSTCASE AI** reliably during hackathons without relying on unpredictable external sites.

## Start ShopNova
```bash
python demo-website/server.py
```
Runs at `http://127.0.0.1:3000`.

## Synthetic Test Credentials
- **Email:** `demo@shopnova.test`
- **Password:** `DemoPass123!`

## Planted Intentional Defects (in `bug_config.json`)

Set any key to `false` in `demo-website/bug_config.json` (and reload — no server restart required!) to simulate a developer fixing the bug, then run **Retest** inside TRUSTCASE AI:

| Key | Defect | Expected Behaviour | Actual Behaviour (when `true`) |
|---|---|---|---|
| `broken_offers_link` | Broken navigation link | Clicking **Special Offers** loads `/offers` (HTTP 200) | Returns HTTP **404 Page Not Found** |
| `incorrect_cart_total` | Incorrect cart total | With **Free Shipping ($0.00)** and Tax `$0.00`, `Total == Subtotal` | Adds a phantom **$15.00** surcharge to the cart total |
| `broken_search_results` | Broken product search | Searching `"xyznonexistent"` shows `"No products found"` | Returns unrelated Lifestyle products instead |
| `weak_register_validation` | Missing form validation | Invalid email (e.g. `bad-email`) and short password show an error | Accepts invalid registration and displays success |
