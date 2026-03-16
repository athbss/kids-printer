import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

const COLORING_PAGE_SUFFIX =
  "Black and white coloring page for children. Simple clean outlines only. No shading, no gradients, no colors, no gray areas. Minimal details. Large areas to color in. White background.";

export async function POST(request: NextRequest) {
  try {
    const openai = new OpenAI();
    const { prompt } = await request.json();

    if (!prompt) {
      return NextResponse.json(
        { error: "Prompt is required" },
        { status: 400 }
      );
    }

    const fullPrompt = `${prompt}. ${COLORING_PAGE_SUFFIX}`;

    const result = await openai.images.generate({
      model: "gpt-image-1",
      prompt: fullPrompt,
      size: "1024x1024",
    });

    const imageBase64 = result.data?.[0]?.b64_json;
    if (!imageBase64) {
      return NextResponse.json(
        { error: "No image generated" },
        { status: 500 }
      );
    }

    // Save to persistent gallery folder
    const galleryDir = path.join(process.cwd(), "gallery");
    await mkdir(galleryDir, { recursive: true });
    const timestamp = Date.now();
    const filename = `coloring-${timestamp}.png`;
    const filepath = path.join(galleryDir, filename);
    await writeFile(filepath, Buffer.from(imageBase64, "base64"));

    // Save metadata
    const metaPath = path.join(galleryDir, `coloring-${timestamp}.json`);
    await writeFile(
      metaPath,
      JSON.stringify({
        prompt,
        fullPrompt,
        filename,
        createdAt: new Date().toISOString(),
      })
    );

    return NextResponse.json({
      image: `data:image/png;base64,${imageBase64}`,
      filepath,
      filename,
      prompt,
    });
  } catch (error) {
    console.error("Image generation error:", error);
    return NextResponse.json(
      { error: "Failed to generate image" },
      { status: 500 }
    );
  }
}
