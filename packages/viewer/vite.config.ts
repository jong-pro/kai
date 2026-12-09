import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

// base "./" so the build works at kai.jong.pro, under a path (the old triplehelix.org/kai) and from disk.
export default defineConfig({
  base: "./",
  plugins: [preact()],
  build: { assetsInlineLimit: 100_000, target: "es2022" },
  server: { fs: { allow: ["../.."] } },
});
