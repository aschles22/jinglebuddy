import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import {
  SERVICE_ROLE_IMPORT_ALLOWLIST,
  SERVICE_ROLE_IMPORT_ALLOWLIST_COUNT,
} from "./eslint.service-role-allowlist.mjs";

if (SERVICE_ROLE_IMPORT_ALLOWLIST.length > SERVICE_ROLE_IMPORT_ALLOWLIST_COUNT) {
  throw new Error(
    `Service-role import allowlist grew to ${SERVICE_ROLE_IMPORT_ALLOWLIST.length}; max is ${SERVICE_ROLE_IMPORT_ALLOWLIST_COUNT}. See #170 Service-role narrowing.`,
  );
}

const serviceRoleImportMessage =
  "Import createSupabaseServiceRoleClient only from lib/server/** or lib/supabase/**, or from the temporary allowlist. See #170 Service-role narrowing.";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Apostrophes in JSX text are intentional (UI copy). Keep the rule
      // as a warning so it surfaces during review (including peer AI)
      // without failing CI.
      "react/no-unescaped-entities": "warn",
    },
  },
  {
    files: ["**/*.{ts,tsx,js,mjs}"],
    ignores: ["lib/server/**", "lib/supabase/**"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{
          regex: String.raw`(^@/|(^|/))lib/supabase/server(\.[cm]?[jt]sx?)?$`,
          importNames: ["createSupabaseServiceRoleClient"],
          message: serviceRoleImportMessage,
        }],
      }],
    },
  },
  {
    // Temporary exception list; it may only shrink. See #170 Service-role narrowing.
    files: SERVICE_ROLE_IMPORT_ALLOWLIST,
    rules: {
      "no-restricted-imports": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".open-next/**",
    ".wrangler/**",
  ]),
]);

export default eslintConfig;
