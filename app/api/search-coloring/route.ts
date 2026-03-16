import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

export async function POST(request: NextRequest) {
  try {
    const { query } = await request.json();

    if (!query) {
      return NextResponse.json(
        { error: "Query is required" },
        { status: 400 }
      );
    }

    // Search Google Images for coloring pages
    const searchQuery = `${query} coloring page black and white outline`;
    const apiKey = process.env.GOOGLE_SEARCH_API_KEY;
    const cx = process.env.GOOGLE_SEARCH_CX;

    let images: { url: string; title: string; filepath: string }[] = [];

    if (apiKey && cx) {
      // Use Google Custom Search API if keys available
      const params = new URLSearchParams({
        key: apiKey,
        cx,
        q: searchQuery,
        searchType: "image",
        num: "4",
        imgType: "lineart",
        imgColorType: "gray",
        safe: "active",
      });

      const res = await fetch(
        `https://www.googleapis.com/customsearch/v1?${params}`
      );
      const data = await res.json();

      if (data.items) {
        const galleryDir = path.join(process.cwd(), "gallery");
        await mkdir(galleryDir, { recursive: true });

        images = await Promise.all(
          data.items.slice(0, 4).map(
            async (
              item: { link: string; title: string },
              idx: number
            ) => {
              try {
                const imgRes = await fetch(item.link, {
                  signal: AbortSignal.timeout(8000),
                });
                if (!imgRes.ok) throw new Error("fetch failed");
                const buffer = Buffer.from(await imgRes.arrayBuffer());
                const timestamp = Date.now();
                const filename = `search-${timestamp}-${idx}.png`;
                const filepath = path.join(galleryDir, filename);
                await writeFile(filepath, buffer);

                const base64 = buffer.toString("base64");
                const contentType =
                  imgRes.headers.get("content-type") || "image/png";

                // Save metadata
                await writeFile(
                  path.join(galleryDir, `search-${timestamp}-${idx}.json`),
                  JSON.stringify({
                    prompt: `[חיפוש] ${query}`,
                    filename,
                    createdAt: new Date().toISOString(),
                    source: item.link,
                  })
                );

                return {
                  url: `data:${contentType};base64,${base64}`,
                  title: item.title,
                  filepath,
                };
              } catch {
                return null;
              }
            }
          )
        );
        images = images.filter(Boolean) as typeof images;
      }
    } else {
      // Fallback: use Bing image search (no API key needed, scraping)
      const bingUrl = `https://www.bing.com/images/search?q=${encodeURIComponent(searchQuery)}&qft=+filterui:imagesize-large+filterui:color2-bw&form=IRFLTR&first=1`;

      const res = await fetch(bingUrl, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        },
      });
      const html = await res.text();

      // Extract image URLs from Bing results
      const imgRegex = /murl&quot;:&quot;(https?:\/\/[^&]+?)&quot;/g;
      const urls: string[] = [];
      let match;
      while ((match = imgRegex.exec(html)) !== null && urls.length < 4) {
        urls.push(match[1]);
      }

      const galleryDir = path.join(process.cwd(), "gallery");
      await mkdir(galleryDir, { recursive: true });

      images = (
        await Promise.all(
          urls.map(async (imgUrl, idx) => {
            try {
              const imgRes = await fetch(imgUrl, {
                signal: AbortSignal.timeout(8000),
              });
              if (!imgRes.ok) throw new Error("fetch failed");
              const buffer = Buffer.from(await imgRes.arrayBuffer());
              const timestamp = Date.now();
              const filename = `search-${timestamp}-${idx}.png`;
              const filepath = path.join(galleryDir, filename);
              await writeFile(filepath, buffer);

              const base64 = buffer.toString("base64");
              const contentType =
                imgRes.headers.get("content-type") || "image/png";

              await writeFile(
                path.join(galleryDir, `search-${timestamp}-${idx}.json`),
                JSON.stringify({
                  prompt: `[חיפוש] ${query}`,
                  filename,
                  createdAt: new Date().toISOString(),
                  source: imgUrl,
                })
              );

              return {
                url: `data:${contentType};base64,${base64}`,
                title: query,
                filepath,
              };
            } catch {
              return null;
            }
          })
        )
      ).filter(Boolean) as typeof images;
    }

    if (images.length === 0) {
      return NextResponse.json(
        { error: "No coloring pages found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ images });
  } catch (error) {
    console.error("Search error:", error);
    return NextResponse.json(
      { error: "Search failed" },
      { status: 500 }
    );
  }
}
