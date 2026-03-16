# Kids Printer — Voice AI Agent Design

## Overview
Web-based voice AI agent that lets users (primarily kids) have a voice conversation to generate images and print them. Runs as a Next.js app accessible from any device on the network.

## Architecture
Next.js full-stack app with:
- React frontend (single page)
- API routes for Realtime API relay, image generation, and printing
- Runs on local machine with printer access

## Core Flow
1. User presses "Start Conversation" button
2. Microphone opens, audio streams to OpenAI Realtime API via WebSocket relay
3. Agent understands request and responds with voice
4. If image needed — agent calls `generate_image` function (gpt-image-1)
5. Generated image displayed on screen
6. User says "print" or presses print button
7. Server sends image to default printer via `lp` command

## Technical Components

### Frontend (Single Page)
- Large "Start Conversation" button (center screen)
- Image display area (shows generated images)
- Print button per image
- Visual indicator for listening/speaking state

### OpenAI Realtime API (WebSocket Relay)
- Next.js API route acts as WebSocket relay between client and OpenAI
- Configured with function tools: `generate_image`, `print_image`
- Multi-language support (automatic, including Hebrew)
- System prompt instructs agent about its capabilities

### Image Generation
- Model: `gpt-image-1` (latest as of March 2026)
- Called via function calling from Realtime API
- Images stored temporarily on server for printing

### Printing
- `lp` command on macOS to default printer (Xerox Phaser 3320)
- Server-side only — triggered via API route
- Prints image at full page size

## Not Included (v1)
- Wake word detection (button only)
- Web search
- Multiple image selection (single image per request)
- ElevenLabs integration (using OpenAI Realtime voices)

## Environment
- API keys: `OPENAI_API_KEY` stored in `.env.local`
- Default printer must be configured on host machine
- Accessible via local network (e.g., `http://<machine-ip>:3000`)
