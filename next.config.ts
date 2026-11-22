import type { NextConfig } from "next";

/**
 * The app is exported as plain static files (HTML/CSS/JS in `out/`).
 * There is no server of our own: all data comes from Open-Meteo in the
 * browser, which is what the project charter asks for.
 *
 * Set NEXT_PUBLIC_BASE_PATH (e.g. "/weather") only when hosting under a
 * sub-path such as GitHub Pages project sites. Leave it empty for Vercel/Netlify.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  basePath: basePath || undefined,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
