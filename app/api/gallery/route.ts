import { NextResponse } from "next/server";
import { readdir, readFile } from "fs/promises";
import path from "path";

export async function GET() {
  try {
    const galleryDir = path.join(process.cwd(), "gallery");

    let files: string[];
    try {
      files = await readdir(galleryDir);
    } catch {
      return NextResponse.json({ images: [] });
    }

    const jsonFiles = files
      .filter((f) => f.endsWith(".json"))
      .sort()
      .reverse();

    const images = await Promise.all(
      jsonFiles.map(async (jsonFile) => {
        const metaPath = path.join(galleryDir, jsonFile);
        const meta = JSON.parse(await readFile(metaPath, "utf-8"));
        const imagePath = path.join(galleryDir, meta.filename);
        const imageBuffer = await readFile(imagePath);
        const base64 = imageBuffer.toString("base64");

        return {
          url: `data:image/png;base64,${base64}`,
          filepath: imagePath,
          prompt: meta.prompt,
          createdAt: meta.createdAt,
          filename: meta.filename,
        };
      })
    );

    return NextResponse.json({ images });
  } catch (error) {
    console.error("Gallery error:", error);
    return NextResponse.json({ images: [] });
  }
}
