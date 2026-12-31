# Casa Pindal - Project Instructions

This project is a static website for **Casa Pindal**, an educational project with a Waldorf orientation located in Chabelita, Valdivia.

## Project Overview

- **Type:** Multilingual static website (Spanish and English).
- **Technologies:** HTML5, CSS3 (internal styles), Vanilla JavaScript.
- **Key Features:**
  - Internationalization (i18n) support.
  - SEO optimized with meta tags and JSON-LD schema.
  - Mobile-friendly responsive design.

## Architecture and Structure

- `index.html`: Main entry point (Spanish version).
- `en/index.html`: English version entry point.
- `privacidad.html` / `en/privacy.html`: Privacy policy pages.
- `js/i18n.js`: Core internationalization logic and translation strings.
- `img/`: Directory for images and assets.

### Internationalization (i18n) System

The project uses a custom Vanilla JS i18n system defined in `js/i18n.js`.

- **How it works:**
  - Translation strings are stored in the `STRINGS` object within `js/i18n.js`.
  - The active locale is determined by the `data-locale` attribute on the `<html>` tag (e.g., `<html lang="es" data-locale="es">`).
  - Elements in HTML are marked with `data-i18n` (for text content), `data-i18n-content` (for meta tags), `data-i18n-aria`, `data-i18n-title`, and `data-i18n-alt` attributes.
  - The script automatically replaces the content of these elements with the corresponding translation on page load.

## Development Conventions

### Content Updates
- **DO NOT** edit text directly in the HTML files if it is managed by the i18n system.
- **ALWAYS** update translations in `js/i18n.js`.
- Ensure that every new translation key is added to both `es` and `en` objects in `js/i18n.js`.

### HTML Synchronization
- The structure of `index.html` and `en/index.html` should be kept in sync. If you add a new section or element to one, you must add it to the other.
- Use the same `data-i18n-*` attributes in both files to ensure consistent translation.

### Styling
- Styles are currently embedded in the `<style>` block within `index.html`.
- When adding new styles, ensure they are copied to both `index.html` and `en/index.html` (or consider refactoring to an external CSS file if the project grows).

## Building and Running

### Development
Since this is a pure static site, you can run it by simply opening `index.html` in a browser or using any local development server:

```bash
# Using Python
python3 -m http.server 8000

# Using Node.js (serve)
npx serve .
```

### Deployment
The site is ready for deployment to any static hosting service (GitHub Pages, Netlify, Vercel, etc.). Just upload the root directory contents.

## TODOs / Future Improvements
- [ ] Refactor internal CSS to an external `css/style.css` file to improve maintainability and avoid duplication between language versions.
- [ ] Optimize images in the `img/` directory for better performance.
- [ ] Add more automated tests for the i18n system to ensure all keys are present in both languages.
