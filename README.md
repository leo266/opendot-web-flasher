# opendot Web Flasher

Live site: https://leo266.github.io/opendot-web-flasher/
Tutorials: https://esp32-s3-all-in-one-shield.readthedocs.io/en/latest/

A reusable browser installer with a device-picture picker, firmware selector, version selector and shared device actions. Its arrangement follows the user-selected [reference installer](https://lafvintech.github.io/Lafvin_Web_Flasher/). The opendot interface is independently implemented; the flashing engine is Espressif esptool-js 0.7.1 (Apache-2.0).

## Develop and publish

Use Node.js 22.12+ or 24. Run npm ci, npm run check, npm test, npm run licenses and npm run build. npm run dev starts a local preview. GitHub Actions validates and deploys dist to GitHub Pages.

Desktop Chrome or Edge, HTTPS (or localhost), a USB data cable and the device driver are required for Web Serial.

## Customer flow

Kits 4, 7 and 11 ship with firmware preinstalled. Customers should start with their own tutorial's hardware connections and function tests. This installer is for restoration, updates or development. Device selection defaults to the kit's matched application, and both tutorial/support links stay within the selected kit's complete four-step tutorial.

1. Select device: choose a product/kit by its real package image.
2. Select firmware, then version. Wait for the file's size and SHA-256 check.
3. Connect: select the actual serial port. Connection alone does not erase or write.
4. Flash: review the selected release, wiring and erase choice, acknowledge, then Install.
5. Wait for write verification. A 100% byte transfer does not precede the completion check.
6. Follow the selected tutorial after reset. Console shows loader output; Serial Monitor provides application output for compatible firmware.

The ESP32-S3 kit images require the detected chip and 16 MB flash to match before any erase/write. Header parameters are preserved. The selected verified bytes are used directly for writing, with device-side MD5 comparison. Changing selection invalidates unfinished download checks. During flashing, selection, disconnect and serial transmission are disabled. A failed write never produces a completed status.

Merged images overwrite every sector in their written range, including padded settings regions, even without full Erase Flash. The 11-item kit lists five firmware projects: Project 1 RGB strip only (DIN48); Project 2 servo only (signal14); Project 3 camera conversation plus servo (camera on the S3 CAM, external servo14); Project 4 ultrasonic only (TRIG48/ECHO46); and Project 5 integrated factory firmware (RGB DIN48 + servo14 + DHT11 DATA3 + camera + standard XiaoZhi conversation). Project 5 is the preinstalled choice. The Step 2 factory wiring uses strip, servo and DHT11; the Step 3 project sections show each focused wiring setup. GPIO48 carries RGB in Projects 1 and 5, ultrasonic TRIG in Project 4, and is unused by Projects 2 and 3. GPIO0 stays BOOT click-to-talk, and UART0 Serial Monitor is enabled in the XiaoZhi projects.

## Add an opendot product or release

1. Put its merged image under public/firmware/, with matching source and license notices.
2. Add a manifest under public/manifests/. Current validation accepts one merged image at offset 0.
3. Add a product and kits to public/catalog.json, with package images, allowed demo IDs, tutorial links and an installation guide. Optional defaultDemo selects the kit's intended initial application; factoryFirmware indicates a preinstalled application.
4. Each demo has an ID, firmware name, version, chip, optional flashSize (defaults to 16MB for the current S3 board), requirements, manifest, exact byte length and SHA-256.
5. For multiple versions, create unique demo IDs with a common firmware family field; include each allowed release ID in the kit's demos list. The UI groups these releases under one firmware and lists their versions.
6. Check, test, build and push to main. Direct links use ?product=<id>&kit=<id>&demo=<release-id>.

The 3-item kit offers a standalone Wi-Fi AP Camera program: join **ESP32S3 CAM**, with **no password**, and open **http://192.168.4.1**. Version 1.4.0 uses 320 × 240 color MJPEG from the GC0308 YUV422 sensor path, with the AP on channel 9 at 19.5 dBm. Its board-side capture/encode and local TCP measurements are not phone Wi-Fi benchmarks; the tutorial records the owner's wireless retest separately. It requires no LCD or audio modules. The 4-, 7- and 11-item choices retain their matching lessons.

## Verification scope

Node tests cover incompatible deep links, kit-specific AP Camera selection, version isolation, chip/capacity mismatch before write, failed verification, reset recovery, idle reader cancellation and concurrent operation guards. These software tests complement physical device checks; release notes distinguish serial checks from device and operator observations.

## Licenses

The opendot source is Apache-2.0. Runtime dependencies retain their license texts in public/licenses/THIRD_PARTY.txt; regenerate with npm run licenses. Firmware source releases preserve their own notices.

## Current factory releases

Kit3: 1.4.0-apcam; Kit4: 1.2.0; Kit7: 2.5.4-factory; Kit11 Project5: 2.5.3-aiot11.5. Complete source archives and matching firmware are provided in each kit’s Step 4 tutorial and through the selected firmware’s Complete firmware source link. Projects1–4 retain their focused releases.

After Wi-Fi is ready, the onboard RGB slowly blinks blue if no usable camera is detected, or purple after the camera captures a valid frame. Both colors use 50% brightness, 1 second on / 1 second off. After the application starts, the onboard RGB slowly blinks blue if no usable camera is detected, or purple after the camera captures a valid frame. Both colors use 50% brightness, 1 second on / 1 second off. This offline preview application does not need Wi-Fi. The onboard RGB and the strip’s first pixel share GPIO48 and blink together. Your first RGB strip command takes priority and stops the status blink until the next restart.
