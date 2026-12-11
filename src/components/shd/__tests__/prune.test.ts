import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// The needle is assembled so this test file does not match itself.
const REUI_IMPORT = "@/components/" + "reui";

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(path));
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(path);
  }
  return files;
}

it("has no ReUI imports left", () => {
  const hits: string[] = [];
  for (const file of sourceFiles(join(process.cwd(), "src"))) {
    if (readFileSync(file, "utf8").includes(REUI_IMPORT)) hits.push(file);
  }
  expect(hits).toEqual([]);
});
