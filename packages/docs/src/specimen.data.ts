import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createSession, cssforge, tokensGenerate, toJsonSchema } from "@hebilicious/cssforge/capabilities";
import { defineLoader, type LoadedData } from "vaporpress/data";
import { highlight } from "./highlight.ts";

const config = join(import.meta.dirname, "specimen.ts");
const loader = defineLoader({
  watch: [config],
  async load() {
    await using session = createSession(cssforge, {
      target: "library",
      context: { cwd: import.meta.dirname },
      toJsonSchema,
    });
    const formats = [
      ["css", "CSS"],
      ["ts", "TypeScript"],
      ["json", "JSON"],
      ["style-dictionary", "Style Dictionary"],
    ] as const;
    const outputs = [];
    for (const [format, label] of formats) {
      const result = await session.call(tokensGenerate, { config, format });
      if (!result.ok) throw new Error(result.error.message);
      const lang = format === "style-dictionary" ? "json" : format;
      outputs.push({ label, html: highlight(result.value.content, lang) });
    }
    return { input: highlight(await readFile(config, "utf8"), "ts"), outputs };
  },
});

export default loader;
export declare const data: LoadedData<typeof loader>;
