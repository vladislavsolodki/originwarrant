import { ESLint } from "eslint";

const rule = "sonarjs/cognitive-complexity";
const scanner = new ESLint({ overrideConfig: { rules: { [rule]: ["error", 0] } } });
const files = await scanner.lintFiles(["src/**/*.ts", "lab/**/*.{js,mjs,cjs}"]);
const scores = files.flatMap((file) =>
  file.messages.map((message) => {
    const score = message.ruleId === rule && /from (\d+) to the 0 allowed/u.exec(message.message);
    if (!score) throw new Error(`Unexpected lint result in ${file.filePath}: ${message.message}`);
    return { file: file.filePath, line: message.line, score: Number(score[1]) };
  }),
);
scores.sort((left, right) => right.score - left.score || left.file.localeCompare(right.file));
const max = scores[0]?.score ?? 0;
process.stdout.write(
  JSON.stringify({ maximum: max, limit: 15, files: files.length, functions: scores }, null, 2) +
    "\n",
);
process.exitCode = max <= 15 ? 0 : 1;
