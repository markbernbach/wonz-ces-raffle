# WONZ CES Raffle

Two standalone staff PWAs for the WONZ CES booth (Jan 6–9). Visitors smash a golden egg / open a mystery blind box to reveal the booth offer.

- `/` staff launcher
- `/intl/` International Edition, English, WONZ® ta-VNS Massage Device, Shopify codes `WONZCES40` / `WONZCES50` / `WONZCES70`
- `/cn/` Domestic China Edition, 简体中文, 温致安睡仪 / 温致解压仪 / merch

Each edition has its own Home Screen install, prize pool, and `localStorage`. Staff admin: long-press the WONZ logo or tap Staff, then enter the PIN.

International coupon wins show a large offline QR for `https://shop.wonz.ai/discount/CODE`. Visitors can scan it, photograph it, or save the QR image.

## GitHub Pages

The production build uses relative asset URLs, so the same `dist/` folder works locally and at:

- `https://markbernbach.github.io/wonz-ces-raffle/`
- `https://markbernbach.github.io/wonz-ces-raffle/intl/`
- `https://markbernbach.github.io/wonz-ces-raffle/cn/`

Push to `main` to build and deploy with GitHub Actions.
