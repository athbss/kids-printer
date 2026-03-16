# Product Requirements Document (PRD)

## Kids Coloring Page Printer

**Version:** 1.0
**Date:** 2026-03-16
**Status:** MVP

---

## 1. Overview

A web application that lets children create and print coloring pages through voice conversation with an AI assistant. The AI speaks the child's language, sees through their camera, and produces black-and-white coloring pages on demand.

## 2. Problem Statement

Young children want to color specific things (their favorite character, an animal they just saw, a scene they imagined) but existing coloring books are generic. Parents don't have time to search the internet for the right coloring page, and children can't type search queries. A voice-first interface removes the literacy barrier and makes the experience magical for kids.

## 3. Target Users

- **Primary:** Children ages 3-10
- **Secondary:** Parents setting up and supervising the experience

## 4. Goals

| Goal | Metric |
|------|--------|
| Kids can request coloring pages by voice | Voice → image in < 30 seconds |
| Supports Hebrew with correct grammar | Gender-aware address forms used throughout |
| Works on any machine with a browser | Single `npm install && npm run dev` setup |
| Prints without adult help (when printer is configured) | One-click or voice-activated print |

## 5. Core Features

### 5.1 Voice Conversation

- Real-time voice interaction using OpenAI Realtime API over WebRTC
- Supports Hebrew, English, and any language the child speaks
- Asks the child's name at the start and uses it throughout
- Asks gender for correct Hebrew grammar (boy/girl)
- Short, enthusiastic, age-appropriate responses
- Visual feedback: pulsing button when listening, animated when AI speaks

### 5.2 AI Image Generation

- Uses OpenAI gpt-image-1 to create original coloring pages
- All images are black-and-white with simple outlines, no shading
- 1024x1024 resolution
- ~15-20 second generation time with countdown timer
- Microphone muted during generation to avoid noise
- Children can request modifications ("make it bigger", "add a crown")

### 5.3 Web Search for Coloring Pages

- Searches the internet for existing coloring pages as a faster/cheaper alternative
- Google Custom Search API (if configured) or Bing scraping fallback
- Returns up to 4 results for the user to choose from
- Filters for line art and grayscale images
- Child can pick by saying "the first one", "the second one", etc.

### 5.4 Camera / Vision

- Live camera feed sent to AI via WebRTC video track
- 1080p resolution at 1 frame per second (bandwidth-efficient)
- AI can describe what it sees when the child asks
- Child can show an object and ask for a coloring page based on it
- Camera toggle button (on/off) with live preview in corner
- Mirrored (selfie-style) preview
- AI does NOT proactively comment on what it sees — waits for the child to ask

### 5.5 Printing

- Automatic detection of system default printer via `lpstat`
- Direct printing via macOS `lp` command with fit-to-page
- Browser print dialog fallback when no printer is configured
- Print button on every image (gallery and conversation view)
- Voice-activated printing ("print it!")

### 5.6 Gallery

- Persistent storage of all generated and searched images
- Each image saved as PNG with JSON metadata (prompt, timestamp, source)
- Gallery view accessible from fixed button in corner
- Shows creation date and original prompt for each image
- Print button on every gallery item

## 6. User Interface

### 6.1 Design Language

- **Liquid glass** (glassmorphism): backdrop-blur, semi-transparent panels, refraction highlights
- **Animated gradient background**: drifting radial gradients in purple, pink, blue, green
- **RTL layout** for Hebrew as primary language
- **Noto Sans Hebrew** font family
- **Lucide React** icons on all interactive elements

### 6.2 Layout

- **Center:** Large circular talk button (main interaction point)
- **Top center:** Title, welcome message, live clock (Hebrew date + time)
- **Top left (fixed):** Gallery toggle button with image count
- **Bottom left (fixed):** Camera preview when active
- **Below button:** Status messages, countdown timer, search animation
- **Below status:** Generated/searched images with print buttons

### 6.3 Visual States

| State | Button Appearance |
|-------|-------------------|
| Disconnected | Purple gradient, "דברו אליי" (Talk to me) |
| Listening | Red gradient, pulsing ring, "מקשיב..." (Listening...) |
| AI Speaking | Orange gradient, scaled up, "מדבר..." (Speaking...) |
| Generating | Yellow gradient, spinner, "יוצר..." (Creating...) |
| Searching | Yellow gradient, spinner, "מחפש..." (Searching...) |

## 7. Technical Architecture

### 7.1 Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS 4 + custom CSS |
| Voice | OpenAI Realtime API (WebRTC) |
| Image Gen | OpenAI gpt-image-1 |
| Image Search | Google Custom Search API / Bing scraping |
| Printing | macOS `lp` / browser `window.print()` |
| Icons | Lucide React |

### 7.2 API Routes

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/session` | GET | Create ephemeral Realtime API token |
| `/api/generate-image` | POST | Generate coloring page with AI |
| `/api/search-coloring` | POST | Search web for coloring pages |
| `/api/print` | POST | Print image to printer or trigger browser dialog |
| `/api/gallery` | GET | List all saved images |

### 7.3 Data Flow

```
Child speaks → Microphone → WebRTC → OpenAI Realtime API
                                          ↓
                                    AI processes + responds
                                          ↓
                            ┌─────────────┼─────────────┐
                            ↓             ↓             ↓
                      Voice response  Tool call    Tool call
                      (audio back     (generate/   (print)
                       via WebRTC)    search)
                                          ↓
                                    API route handler
                                          ↓
                                    Image saved to gallery/
                                          ↓
                                    Displayed on screen
```

### 7.4 WebRTC Connection Flow

1. Frontend fetches ephemeral token from `/api/session`
2. Creates `RTCPeerConnection` with audio + video tracks
3. Creates data channel for events (`oai-events`)
4. SDP offer/answer exchange with OpenAI Realtime endpoint
5. Data channel receives events: `response.audio.delta`, `response.output_item.done`, etc.
6. Function calls arrive via `response.output_item.done` with `type: "function_call"`
7. Results sent back via `conversation.item.create` + `response.create`

### 7.5 AI System Prompt

The system prompt configures the AI to:
- Greet the child warmly and ask their name
- Ask if they're a boy or girl (for Hebrew grammar)
- Use correct Hebrew gendered forms consistently
- Offer both generate and search options for coloring pages
- Announce generation wait time by name
- Describe camera feed only when asked
- Keep responses short, enthusiastic, age-appropriate

### 7.6 AI Tools

| Tool | Parameters | Purpose |
|------|-----------|---------|
| `generate_image` | `prompt: string` | Create original coloring page |
| `search_coloring` | `query: string` | Find existing coloring pages online |
| `print_image` | `index?: number` | Print an image (0 = most recent) |

## 8. Security Considerations

- OpenAI API key stored in `.env.local` (server-side only, never exposed to client)
- Ephemeral token used for client-side WebRTC (short-lived)
- Print filepath validated against injection characters (`"`, `$`, `` ` ``, `;`)
- File existence verified before printing
- Safe search enabled for image search
- Google Custom Search configured with `safe: "active"`
- No user accounts or authentication (local-only tool)

## 9. Limitations & Known Constraints

- **macOS printing only**: Direct `lp` command is macOS/Linux specific; Windows would need different approach
- **Local only**: Not designed for deployment — uses local filesystem for gallery, local printer access
- **Camera bandwidth**: Fixed at 1fps to conserve bandwidth; not real-time video streaming
- **Bing scraping**: Fallback search method may break if Bing changes HTML structure
- **No persistence across machines**: Gallery is local to the filesystem
- **Hebrew-first**: UI is in Hebrew; AI adapts to any language but interface labels are Hebrew

## 10. Future Considerations

- Add parent controls (usage limits, content filtering)
- Support Windows printing (`Start-Process` or similar)
- Add offline gallery sync between devices
- Voice-only mode for younger children (no screen interaction needed)
- Multiple printer support with selection
- Coloring progress tracking (take photo of colored page)
