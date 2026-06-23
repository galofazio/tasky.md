import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export async function readUtf8File(filePath: string): Promise<string> {
  return readFile(filePath, "utf8");
}

export async function writeUtf8FileWithBackup(filePath: string, content: string): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });

  try {
    const currentContent = await readFile(filePath, "utf8");
    await writeFile(`${filePath}.bak`, currentContent, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }

  await writeFile(filePath, content, "utf8");
}
