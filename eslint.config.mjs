import babelParser from "@babel/eslint-parser";
import sonarjs from "eslint-plugin-sonarjs";

export default [
  {
    files: ["**/*.ts"],
    languageOptions: {
      parser: babelParser,
      parserOptions: {
        requireConfigFile: false,
        babelOptions: { plugins: ["@babel/plugin-syntax-typescript"] },
      },
    },
  },
  {
    files: ["**/*.{ts,js,mjs,cjs}"],
    plugins: { sonarjs },
    rules: {
      "no-constant-binary-expression": "error",
      "no-unreachable": "error",
      "sonarjs/cognitive-complexity": ["error", 15],
    },
  },
  {
    files: ["src/{authorization,counter,index,run,schema,verify}.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            "electron",
            "playwright",
            "node:*",
            "./command.js",
            "./demo.js",
            "./report.js",
          ],
        },
      ],
    },
  },
];
