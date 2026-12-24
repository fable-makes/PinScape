# PinScape

**A living image space for your desktop.**

PinScape turns a personal collection of photographs, artwork and inspiration into a continuously moving screensaver. Images drift at different sizes and speeds, with adjustable direction, depth and visual atmosphere.

## What's included

- **Local image library** — import images with the native file picker or drag and drop.
- **Persistent storage** — PinScape keeps a private copy of imported images in its application data folder. Your originals are never modified.
- **Live canvas** — a continuously animated composition with independently moving image layers.
- **Movement controls** — choose upward, downward or diagonal movement and adjust speed.
- **Depth and scale** — control parallax depth, base image size, random size variation and scene density.
- **Appearance** — choose a midnight, charcoal or warm backdrop and enable subtle image rotation.
- **Full-screen screensaver** — launch an immersive view and use Escape to return to the studio.
- **Automatic preferences** — display settings are saved locally as you change them.

Pinterest connectivity is intentionally deferred. The visual engine and image library are separate so an authorised Pinterest source can be added later without replacing the animation system.

## Run locally

Requirements: Node.js 22.12+ (or 20.19+) and npm.

```bash
npm install
npm run dev
```

## Check and build

```bash
npm run typecheck
npm run build
```

## Build Windows installers

```bash
npm run dist:win
```

The Windows build creates an NSIS installer and a portable executable in `release/`.

A GitHub Actions workflow also builds both Windows targets on pushes to `main` and makes the files available as a downloadable workflow artifact.

## Local data

PinScape stores its image copies, library metadata and preferences in Electron's per-user application data directory. Removing an image from PinScape only deletes the managed copy; it does not delete the original file chosen during import.

## Roadmap

- [x] Native image importing
- [x] Persistent local library
- [x] Drag-and-drop importing
- [x] Continuous canvas movement
- [x] Direction, speed and parallax controls
- [x] Random image sizing and rotation
- [x] Full-screen screensaver mode
- [ ] Native Windows desktop wallpaper integration
- [ ] Traditional Windows `.scr` screensaver installer
- [ ] Official Pinterest integration, subject to API access and approval
