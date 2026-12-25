import { build } from "esbuild";
import { mkdir, copyFile, writeFile, readFile } from "node:fs/promises";
const client = await build({
  entryPoints: ["src/app.jsx"],
  outfile: "dist/bundle.js",
  format: "esm",
  write: false,
  bundle: true,
  jsx: "automatic",
  minify: true,
  loader: { ".woff2": "dataurl", ".woff": "dataurl" },
  define: {
    "process.env.NODE_ENV": '"production"',
    RELAY_SITE_KEY: JSON.stringify(process.env.TENSORPASS_SITE_KEY || ""),
  },
});
const assets = {
  "/": ["text/html; charset=utf-8", await readFile("src/index.html", "utf8")],
};
for (const f of client.outputFiles)
  assets["/" + f.path.split(/[\\/]/).pop()] = [
    f.path.endsWith("css") ? "text/css" : "text/javascript",
    f.text,
  ];
await mkdir("dist/.openai", { recursive: true });
await copyFile(".openai/hosting.json", "dist/.openai/hosting.json");
await build({
  entryPoints: ["src/worker.mjs"],
  bundle: true,
  platform: "neutral",
  format: "esm",
  outfile: "dist/server/index.js",
  plugins: [
    {
      name: "assets",
      setup(b) {
        b.onResolve({ filter: /^relay:assets$/ }, () => ({
          path: "assets",
          namespace: "inline",
        }));
        b.onLoad({ filter: /.*/, namespace: "inline" }, () => ({
          contents: "export const assets=" + JSON.stringify(assets),
        }));
      },
    },
  ],
});
