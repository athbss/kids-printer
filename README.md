# Kids Coloring Page Printer

Voice-powered AI agent that helps kids create and print coloring pages through natural conversation.

## What it does

Kids talk to the AI assistant (in Hebrew or any language) and ask for coloring pages. The AI can:

- **Generate** original coloring pages using AI (gpt-image-1)
- **Search** the web for existing coloring pages (faster, free)
- **Print** directly to a connected printer or open the browser print dialog
- **See** through the camera — kids can show objects and get coloring pages based on them

All images are saved to a persistent gallery.

## Quick Start

```bash
# 1. Clone and install
git clone <repo-url>
cd kids-printer
npm install

# 2. Set up environment
cp .env.local.example .env.local
# Edit .env.local and add your OpenAI API key

# 3. Run
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `OPENAI_API_KEY` | Yes | OpenAI API key (needs access to Realtime API and gpt-image-1) |
| `GOOGLE_SEARCH_API_KEY` | No | Google Custom Search API key (for coloring page search) |
| `GOOGLE_SEARCH_CX` | No | Google Custom Search Engine ID |

If Google Search keys are not provided, the search feature falls back to Bing image scraping.

## Tech Stack

- **Next.js 16** (App Router, TypeScript)
- **OpenAI Realtime API** — voice conversation via WebRTC
- **OpenAI gpt-image-1** — AI image generation
- **Tailwind CSS 4** — styling with liquid glass effects
- **Lucide React** — icons

## Project Structure

```
app/
  page.tsx              # Main UI — voice button, gallery, camera preview
  layout.tsx            # RTL Hebrew layout with Noto Sans Hebrew font
  globals.css           # Liquid glass CSS, animations, themes
  api/
    session/route.ts    # Creates ephemeral Realtime API token with system prompt + tools
    generate-image/     # Generates coloring pages with gpt-image-1
    search-coloring/    # Searches web for existing coloring pages
    print/route.ts      # Prints via macOS lp or falls back to browser dialog
    gallery/route.ts    # Returns all saved images from gallery/
hooks/
  use-realtime.ts       # WebRTC hook — audio, video, data channel, function calling
gallery/                # Saved images + metadata (gitignored)
docs/
  PRD.md                # Product Requirements Document
```

## How It Works

1. User clicks the talk button — establishes WebRTC connection to OpenAI Realtime API
2. AI greets the child, asks their name, and starts a conversation
3. When the child asks for a coloring page, the AI offers to generate or search
4. Generated/found images appear on screen with print buttons
5. Camera feed is sent to the AI so it can see what the child shows it

## Printing

- If a default printer is configured (`lpstat -d`), images print directly via `lp`
- If no printer is found, the browser print dialog opens instead

## License

Private project.
