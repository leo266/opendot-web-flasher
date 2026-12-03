# opendot Web Flasher

Reusable, browser-based firmware installation built with ESP Web Tools (Apache-2.0).

Live site: https://leo266.github.io/opendot-web-flasher/
Tutorial: https://esp32-s3-all-in-one-shield.readthedocs.io/en/latest/

## Develop and build

Use Node.js 22.12+ or 24. Run `npm ci`, `npm run check`, then `npm run dev` or `npm run build`. GitHub Actions builds and deploys `dist` to GitHub Pages. HTTPS or localhost and a Web Serial capable desktop browser are required.

## Add another opendot product

1. Add its merged firmware under `public/firmware/`, retaining the matching source and licenses.
2. Add an ESP Web Tools manifest under `public/manifests/` with the correct chip family and flash offsets. The current catalog validator accepts a single merged image at offset 0.
3. Add a product entry to `public/catalog.json`, with kit pictures, demonstration IDs, required hardware, instructions and tutorial links.
4. Set each demo's exact byte length and SHA-256. The browser checks both before enabling installation. Run `npm run check`.
5. Push to `main`; the Pages workflow deploys the update. Share a direct link using `?product=<id>&kit=<id>&demo=<id>`.

The installer selects a chip-specific build through ESP Web Tools. It never calls a generic chip's image safe for a different product. Switching kit/demo invalidates pending download checks and clears installation acknowledgement. Firmware and manifest files are same-origin to avoid cross-origin download failures.

The current 3-item kit starts with hardware identification and does not offer an application requiring absent LCD/audio hardware. The 4-, 7- and 11-item profiles offer their matched demonstrations. AIoT11 remains an engineering firmware until physical module acceptance is completed.

## Licensing

ESP Web Tools and bundled dependencies retain their own licenses. See `public/licenses` and `public/licenses.html`. Firmware source archives preserve upstream notices. opendot is the product-facing brand; third-party names identify technology without implying endorsement.
