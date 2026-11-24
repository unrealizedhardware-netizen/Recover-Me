import firebaseRulesPlugin from "@firebase/eslint-plugin-security-rules";
import expoConfig from "eslint-config-expo/flat.js";

export default [
  {
    ignores: [
      "dist",
      "dev-dist",
      "backend",
      "node_modules",
      "__tests__",
      "jest.config.js",
    ],
  },
  ...expoConfig,
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "import/no-unresolved": ["error", { ignore: ["^virtual:"] }],
    },
  },
  firebaseRulesPlugin.configs["flat/recommended"],
];
