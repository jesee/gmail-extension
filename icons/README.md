# Icon Files

This directory should contain PNG icon files in the following sizes:

- `icon16.png` - 16x16 pixels
- `icon32.png` - 32x32 pixels
- `icon48.png` - 48x48 pixels
- `icon64.png` - 64x64 pixels
- `icon128.png` - 128x128 pixels

You can generate these from `icon.svg` using tools like:

1. **Online converters**:
   - https://cloudconvert.com/svg-to-png
   - https://convertio.io/svg-png

2. **Command line tools**:
   ```bash
   # Using ImageMagick
   convert icon.svg -resize 16x16 icon16.png
   convert icon.svg -resize 32x32 icon32.png
   convert icon.svg -resize 48x48 icon48.png
   convert icon.svg -resize 64x64 icon64.png
   convert icon.svg -resize 128x128 icon128.png
   ```

3. **Design tools**:
   - Figma, Sketch, or Adobe Illustrator

The icon features:
- Dark envelope design matching the extension's dark theme
- Green accent color (#4CAF50)
- Red notification badge indicating unread emails
- Minimalist, modern design
