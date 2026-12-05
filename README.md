# Shanto's portfolio

Static Astro portfolio for Md. Mine Uddin, hosted at https://mr-shantoo.github.io.

Use Node.js 24 and npm:

```sh
npm ci
npm run dev
```

Build and preview:

```sh
npm run build
npm run preview
```

- `src/content/site.json`: portfolio text, links, and project data.
- `src/components/`, `src/layouts/`, `src/pages/`: the site and project detail pages.
- `src/styles/`, `src/scripts/`: styling, themes, navigation, and email copying.
- `src/assets/projects/`: project images, optimized by Astro during builds.
- `public/`: CV, hero artwork, self-hosted fonts and their licenses.
- `.github/workflows/deploy.yml`: deployment to GitHub Pages on pushes to `main`.

In GitHub Settings → Pages, select **GitHub Actions** as the deployment source.
Content containing `TODO(shanto)` is withheld from the published pages until completed.
