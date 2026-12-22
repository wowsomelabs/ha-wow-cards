import js from "@eslint/js";
import globals from "globals";
import nounsanitized from "eslint-plugin-no-unsanitized";

/*
 * Quality and security rules.
 * - Correctness: undeclared variables, duplicate keys, unreachable code and similar errors.
 * - Security: every innerHTML / insertAdjacentHTML / outerHTML built from data is flagged.
 *   Existing sinks escape manually; scripts/security-ratchet.mjs stops new ones from appearing
 *   and requires the baseline to drop as they are removed.
 * - Never allowed: eval, new Function, string-based timers, document.write.
 */
export default [
  // Generated output and local Home Assistant data (make test-ha); keep in sync with .gitignore.
  { ignores: ["dist/**", "release-assets/**", "node_modules/**", "test-results/**", "playwright-report/**", "blob-report/**", "coverage/**", ".ha-local/**", "ha-config/**"] },
  js.configs.recommended,
  {
    files: ["src/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: { ...globals.browser },
    },
    plugins: { "no-unsanitized": nounsanitized },
    rules: {
      "no-unsanitized/method": "warn",
      "no-unsanitized/property": "warn",
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-restricted-properties": ["error", { object: "document", property: "write", message: "document.write is not allowed in cards." }],
      "no-unused-vars": ["warn", { args: "none", caughtErrors: "none" }],
      "no-empty": ["error", { allowEmptyCatch: true }],
      "no-useless-escape": "off",
      "no-cond-assign": ["error", "except-parens"],
      // Legacy-code findings: reported on every run, not blocking.
      "no-useless-assignment": "warn",
      "no-redeclare": "warn",
    },
  },
  {
    files: ["scripts/**/*.mjs", "tests/**/*.{js,mjs,ts}", "*.config.{js,mjs}", "src/cards.config.mjs"],
    languageOptions: { ecmaVersion: 2023, sourceType: "module", globals: { ...globals.node, ...globals.browser } },
  },
];
