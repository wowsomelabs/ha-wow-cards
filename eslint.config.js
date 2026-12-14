import js from "@eslint/js";
import globals from "globals";
import nounsanitized from "eslint-plugin-no-unsanitized";

/*
 * Reglas de calidad y seguridad.
 * - Errores que rompen: variables sin declarar, claves duplicadas, código inalcanzable...
 * - Seguridad: todo innerHTML / insertAdjacentHTML / outerHTML con datos se marca.
 *   Hoy hay muchos (con escapado a mano); scripts/security-ratchet.mjs impide que
 *   aumenten y obliga a bajar el listón cuando se arreglan.
 * - Prohibido para siempre: eval, new Function, setTimeout con texto, document.write.
 */
export default [
  { ignores: ["dist/**", "node_modules/**", "test-results/**", "playwright-report/**", "coverage/**"] },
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
      "no-restricted-properties": ["error", { object: "document", property: "write", message: "document.write no se usa en tarjetas." }],
      "no-unused-vars": ["warn", { args: "none", caughtErrors: "none" }],
      "no-empty": ["error", { allowEmptyCatch: true }],
      "no-useless-escape": "off",
      "no-cond-assign": ["error", "except-parens"],
      // Avisos de estilo en el código heredado: se ven en cada revisión, no bloquean.
      "no-useless-assignment": "warn",
      "no-redeclare": "warn",
    },
  },
  {
    files: ["scripts/**/*.mjs", "tests/**/*.{js,mjs,ts}", "*.config.{js,mjs}", "src/cards.config.mjs"],
    languageOptions: { ecmaVersion: 2023, sourceType: "module", globals: { ...globals.node, ...globals.browser } },
  },
];
