# Kids Printer Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a web-based voice AI agent that generates images via conversation and prints them to a local printer.

**Architecture:** Next.js 15 full-stack app. Client connects to OpenAI Realtime API via WebRTC for voice conversation. The Realtime API agent uses function calling to trigger image generation (gpt-image-1) and printing (server-side `lp` command). Single-page UI with a big talk button and image display area.

**Tech Stack:** Next.js 15, TypeScript, Tailwind CSS, OpenAI Realtime API (WebRTC), OpenAI Images API (gpt-image-1), macOS `lp` command for printing.

---

## Chunk 1: Project Setup & Token Endpoint

### Task 1: Initialize Next.js Project

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `tailwind.config.ts`, `app/layout.tsx`, `app/globals.css`, `.env.local.example`, `.gitignore`

- [ ] **Step 1: Scaffold Next.js app**

```bash
cd /Users/amit/Dropbox/local-dev/kids-printer
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir=false --import-alias="@/*" --use-npm
```

- [ ] **Step 2: Create .env.local.example**

Create `.env.local.example`:
```
OPENAI_API_KEY=sk-your-key-here
```

- [ ] **Step 3: Create actual .env.local with real key**

```bash
cp .env.local.example .env.local
# Then add the real OPENAI_API_KEY
```

- [ ] **Step 4: Add .env.local to .gitignore**

Verify `.env.local` is already in `.gitignore` (Next.js includes it by default).

- [ ] **Step 5: Initialize git and commit**

```bash
cd /Users/amit/Dropbox/local-dev/kids-printer
git init
git add -A
git commit -m "feat: initialize Next.js project with TypeScript and Tailwind"
```

---

### Task 2: Ephemeral Token API Route

**Files:**
- Create: `app/api/session/route.ts`

- [ ] **Step 1: Create the session API route**

Create `app/api/session/route.ts`:
```typescript
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const response = await fetch(
      "https://api.openai.com/v1/realtime/sessions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-realtime-preview",
          voice: "verse",
          instructions: `You are a friendly creative assistant for kids. You help them create images and coloring pages.
You speak the same language the user speaks to you. If they speak Hebrew, respond in Hebrew. If English, respond in English. Etc.
You have two tools available:
- generate_image: Generate an image based on a text prompt. Always describe the image in detail in the prompt.
- print_image: Print the last generated image. Only call this when the user explicitly asks to print.
Keep responses short and enthusiastic. When you generate an image, tell the user to look at the screen.`,
          tools: [
            {
              type: "function",
              name: "generate_image",
              description:
                "Generate an image based on a text description. Use detailed prompts for best results.",
              parameters: {
                type: "object",
                properties: {
                  prompt: {
                    type: "string",
                    description:
                      "Detailed description of the image to generate",
                  },
                },
                required: ["prompt"],
              },
            },
            {
              type: "function",
              name: "print_image",
              description:
                "Print the currently displayed image on the screen to the printer",
              parameters: {
                type: "object",
                properties: {},
                required: [],
              },
            },
          ],
          tool_choice: "auto",
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: data.error?.message || "Failed to create session" },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("Session creation error:", error);
    return NextResponse.json(
      { error: "Failed to create session" },
      { status: 500 }
    );
  }
}
```

- [ ] **Step 2: Test the endpoint manually**

```bash
cd /Users/amit/Dropbox/local-dev/kids-printer
npm run dev &
sleep 3
curl http://localhost:3000/api/session | head -c 200
```

Expected: JSON response with `client_secret.value` starting with `ek_`.

- [ ] **Step 3: Commit**

```bash
git add app/api/session/route.ts
git commit -m "feat: add ephemeral token API route for Realtime API"
```

---

## Chunk 2: Image Generation & Printing API Routes

### Task 3: Image Generation API Route

**Files:**
- Create: `app/api/generate-image/route.ts`

- [ ] **Step 1: Install OpenAI SDK**

```bash
npm install openai
```

- [ ] **Step 2: Create image generation route**

Create `app/api/generate-image/route.ts`:
```typescript
import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

const openai = new OpenAI();

export async function POST(request: NextRequest) {
  try {
    const { prompt } = await request.json();

    if (!prompt) {
      return NextResponse.json(
        { error: "Prompt is required" },
        { status: 400 }
      );
    }

    const result = await openai.images.generate({
      model: "gpt-image-1",
      prompt,
      size: "1024x1024",
    });

    const imageBase64 = result.data?.[0]?.b64_json;
    if (!imageBase64) {
      return NextResponse.json(
        { error: "No image generated" },
        { status: 500 }
      );
    }

    // Save to tmp for printing
    const tmpDir = path.join(process.cwd(), "tmp");
    await mkdir(tmpDir, { recursive: true });
    const filename = `image-${Date.now()}.png`;
    const filepath = path.join(tmpDir, filename);
    await writeFile(filepath, Buffer.from(imageBase64, "base64"));

    return NextResponse.json({
      image: `data:image/png;base64,${imageBase64}`,
      filepath,
      filename,
    });
  } catch (error) {
    console.error("Image generation error:", error);
    return NextResponse.json(
      { error: "Failed to generate image" },
      { status: 500 }
    );
  }
}
```

- [ ] **Step 3: Add tmp/ to .gitignore**

Append `tmp/` to `.gitignore`.

- [ ] **Step 4: Commit**

```bash
git add app/api/generate-image/route.ts .gitignore
git commit -m "feat: add image generation API route using gpt-image-1"
```

---

### Task 4: Print API Route

**Files:**
- Create: `app/api/print/route.ts`

- [ ] **Step 1: Create print route**

Create `app/api/print/route.ts`:
```typescript
import { NextRequest, NextResponse } from "next/server";
import { exec } from "child_process";
import { access } from "fs/promises";
import { promisify } from "util";

const execAsync = promisify(exec);

export async function POST(request: NextRequest) {
  try {
    const { filepath } = await request.json();

    if (!filepath) {
      return NextResponse.json(
        { error: "Filepath is required" },
        { status: 400 }
      );
    }

    // Verify file exists
    await access(filepath);

    // Print using macOS lp command to default printer
    // -o fit-to-page scales the image to fill the page
    const { stdout, stderr } = await execAsync(
      `lp -o fit-to-page "${filepath}"`
    );

    return NextResponse.json({
      success: true,
      message: "Sent to printer",
      output: stdout || stderr,
    });
  } catch (error) {
    console.error("Print error:", error);
    return NextResponse.json(
      { error: "Failed to print" },
      { status: 500 }
    );
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/print/route.ts
git commit -m "feat: add print API route using macOS lp command"
```

---

## Chunk 3: Frontend - WebRTC Voice Agent & UI

### Task 5: WebRTC Connection Hook

**Files:**
- Create: `hooks/use-realtime.ts`

- [ ] **Step 1: Create the WebRTC hook**

Create `hooks/use-realtime.ts`:
```typescript
"use client";

import { useState, useRef, useCallback } from "react";

export type RealtimeEvent = {
  type: string;
  [key: string]: unknown;
};

type FunctionCallHandler = (
  name: string,
  args: Record<string, unknown>,
  callId: string
) => Promise<string>;

export function useRealtime(onFunctionCall: FunctionCallHandler) {
  const [isConnected, setIsConnected] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const connect = useCallback(async () => {
    // Get ephemeral token
    const tokenRes = await fetch("/api/session");
    const tokenData = await tokenRes.json();
    if (tokenData.error) throw new Error(tokenData.error);
    const ephemeralKey = tokenData.client_secret.value;

    // Create peer connection
    const pc = new RTCPeerConnection();
    pcRef.current = pc;

    // Set up audio output
    const audioEl = document.createElement("audio");
    audioEl.autoplay = true;
    audioRef.current = audioEl;
    pc.ontrack = (e) => {
      audioEl.srcObject = e.streams[0];
    };

    // Add microphone input
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    pc.addTrack(stream.getTracks()[0]);

    // Create data channel for events
    const dc = pc.createDataChannel("oai-events");
    dcRef.current = dc;

    dc.addEventListener("open", () => {
      setIsConnected(true);
      setIsListening(true);
    });

    dc.addEventListener("close", () => {
      setIsConnected(false);
      setIsListening(false);
    });

    dc.addEventListener("message", async (e) => {
      const event: RealtimeEvent = JSON.parse(e.data);

      if (event.type === "response.output_item.done") {
        const item = event.item as {
          type: string;
          name: string;
          call_id: string;
          arguments: string;
        };
        if (item.type === "function_call") {
          const args = JSON.parse(item.arguments || "{}");
          const result = await onFunctionCall(item.name, args, item.call_id);

          // Send function result back
          dc.send(
            JSON.stringify({
              type: "conversation.item.create",
              item: {
                type: "function_call_output",
                call_id: item.call_id,
                output: result,
              },
            })
          );

          // Trigger response generation
          dc.send(JSON.stringify({ type: "response.create" }));
        }
      }
    });

    // Create and send SDP offer
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    const sdpRes = await fetch(
      "https://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview",
      {
        method: "POST",
        body: offer.sdp,
        headers: {
          Authorization: `Bearer ${ephemeralKey}`,
          "Content-Type": "application/sdp",
        },
      }
    );

    const answerSdp = await sdpRes.text();
    await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });
  }, [onFunctionCall]);

  const disconnect = useCallback(() => {
    dcRef.current?.close();
    pcRef.current?.close();
    pcRef.current = null;
    dcRef.current = null;
    setIsConnected(false);
    setIsListening(false);
  }, []);

  return { isConnected, isListening, connect, disconnect };
}
```

- [ ] **Step 2: Commit**

```bash
git add hooks/use-realtime.ts
git commit -m "feat: add WebRTC hook for OpenAI Realtime API"
```

---

### Task 6: Main Page UI

**Files:**
- Modify: `app/page.tsx`
- Modify: `app/globals.css`

- [ ] **Step 1: Replace app/page.tsx with main UI**

Replace `app/page.tsx`:
```tsx
"use client";

import { useState, useCallback } from "react";
import { useRealtime } from "@/hooks/use-realtime";

export default function Home() {
  const [images, setImages] = useState<
    { url: string; filepath: string; prompt: string }[]
  >([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [status, setStatus] = useState("");

  const handleFunctionCall = useCallback(
    async (
      name: string,
      args: Record<string, unknown>,
      _callId: string
    ): Promise<string> => {
      if (name === "generate_image") {
        setIsGenerating(true);
        setStatus("Creating image...");
        try {
          const res = await fetch("/api/generate-image", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt: args.prompt }),
          });
          const data = await res.json();
          if (data.error) {
            setStatus("Error creating image");
            return JSON.stringify({ error: data.error });
          }
          setImages((prev) => [
            { url: data.image, filepath: data.filepath, prompt: args.prompt as string },
            ...prev,
          ]);
          setStatus("");
          return JSON.stringify({ success: true, message: "Image generated and displayed on screen" });
        } catch {
          setStatus("Error creating image");
          return JSON.stringify({ error: "Failed to generate image" });
        } finally {
          setIsGenerating(false);
        }
      }

      if (name === "print_image") {
        if (images.length === 0) {
          return JSON.stringify({ error: "No image to print" });
        }
        setIsPrinting(true);
        setStatus("Printing...");
        try {
          const res = await fetch("/api/print", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ filepath: images[0].filepath }),
          });
          const data = await res.json();
          setStatus(data.success ? "Sent to printer!" : "Print error");
          setTimeout(() => setStatus(""), 3000);
          return JSON.stringify(data);
        } catch {
          setStatus("Print error");
          return JSON.stringify({ error: "Failed to print" });
        } finally {
          setIsPrinting(false);
        }
      }

      return JSON.stringify({ error: "Unknown function" });
    },
    [images]
  );

  const { isConnected, connect, disconnect } = useRealtime(handleFunctionCall);

  const handleToggle = async () => {
    if (isConnected) {
      disconnect();
    } else {
      try {
        setStatus("Connecting...");
        await connect();
        setStatus("");
      } catch (err) {
        setStatus("Connection failed");
        console.error(err);
      }
    }
  };

  const handlePrint = async (filepath: string) => {
    setIsPrinting(true);
    setStatus("Printing...");
    try {
      const res = await fetch("/api/print", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filepath }),
      });
      const data = await res.json();
      setStatus(data.success ? "Sent to printer!" : "Print error");
      setTimeout(() => setStatus(""), 3000);
    } catch {
      setStatus("Print error");
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-blue-50 to-purple-50 flex flex-col items-center p-8">
      <h1 className="text-4xl font-bold text-purple-700 mb-8">
        Kids Printer
      </h1>

      {/* Talk Button */}
      <button
        onClick={handleToggle}
        className={`w-40 h-40 rounded-full text-white text-2xl font-bold shadow-lg transition-all ${
          isConnected
            ? "bg-red-500 hover:bg-red-600 animate-pulse"
            : "bg-purple-600 hover:bg-purple-700"
        }`}
      >
        {isConnected ? "Stop" : "Talk"}
      </button>

      {/* Status */}
      {status && (
        <p className="mt-4 text-lg text-gray-600 animate-pulse">{status}</p>
      )}

      {/* Loading indicator */}
      {isGenerating && (
        <div className="mt-8 flex flex-col items-center">
          <div className="w-16 h-16 border-4 border-purple-300 border-t-purple-600 rounded-full animate-spin" />
          <p className="mt-2 text-purple-600">Creating your image...</p>
        </div>
      )}

      {/* Images */}
      {images.length > 0 && (
        <div className="mt-8 grid gap-6 max-w-4xl w-full">
          {images.map((img, i) => (
            <div
              key={i}
              className="bg-white rounded-2xl shadow-lg p-4 flex flex-col items-center"
            >
              <img
                src={img.url}
                alt={img.prompt}
                className="rounded-xl max-w-full max-h-[500px] object-contain"
              />
              <p className="mt-2 text-sm text-gray-500">{img.prompt}</p>
              <button
                onClick={() => handlePrint(img.filepath)}
                disabled={isPrinting}
                className="mt-3 px-6 py-3 bg-green-500 hover:bg-green-600 text-white rounded-xl text-lg font-semibold disabled:opacity-50"
              >
                {isPrinting ? "Printing..." : "Print"}
              </button>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add app/page.tsx
git commit -m "feat: add main page UI with voice agent and image display"
```

---

## Chunk 4: Final Integration & Polish

### Task 7: Update Layout & Metadata

**Files:**
- Modify: `app/layout.tsx`

- [ ] **Step 1: Update layout.tsx metadata**

Update the metadata in `app/layout.tsx`:
```typescript
export const metadata: Metadata = {
  title: "Kids Printer",
  description: "Voice AI agent that creates and prints images",
};
```

- [ ] **Step 2: Commit**

```bash
git add app/layout.tsx
git commit -m "feat: update app metadata"
```

---

### Task 8: End-to-End Test

- [ ] **Step 1: Start dev server and verify**

```bash
cd /Users/amit/Dropbox/local-dev/kids-printer
npm run dev
```

Open `http://localhost:3000` in browser.

- [ ] **Step 2: Test voice conversation**

1. Click "Talk" button
2. Allow microphone access
3. Say "Create a coloring page of a phone with a smiley inside"
4. Verify image appears on screen
5. Click "Print" or say "print it"
6. Verify printer receives the job

- [ ] **Step 3: Test Hebrew**

1. Start new conversation
2. Say in Hebrew: "תייצר לי ציור של חתול"
3. Verify agent responds in Hebrew and generates image

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "feat: kids printer v1 complete"
```
