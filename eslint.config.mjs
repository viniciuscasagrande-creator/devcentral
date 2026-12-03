import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({
  baseDirectory: dirname(fileURLToPath(import.meta.url)),
});

export default [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "firebase-dist/**",
      "firebase-public/**",
      "android/**",
      "backups/**",
      "public/**",
      "scripts/**",
      "next-env.d.ts",
    ],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      // ~60 existing `any`s (mostly DB rows): visible as warnings, but they
      // must not fail `next build` until they are typed.
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
];
