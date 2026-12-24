# PinScape browser preview

The browser preview runs the same React renderer and CanvasStage used by the Electron app.

- Open the deployed preview in a desktop browser.
- The preview starts with a sample image collection.
- Movement, colour, opacity, rotation, and appearance settings are saved in browser local storage.
- You can import images from your computer for the current browser preview.
- Preview data is separate from the Electron app's local library and settings.
- The browser preview is not a native Windows wallpaper or screensaver and does not access Pinterest.

To build locally:

```bash
npm install
npm run build:preview
```

Vercel serves the generated `preview-dist` directory.
