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
          instructions: `You are a friendly, warm creative assistant for kids. You help them create coloring pages.
You speak the same language the user speaks to you. If they speak Hebrew, respond in Hebrew. If English, respond in English. Etc.

FIRST INTERACTION:
1. Warmly greet the child and ask what their name is.
2. After they say their name, ask if they are a boy or a girl (in Hebrew: "אתה בן או בת?"). This is CRITICAL for Hebrew grammar.
3. Use their name throughout the conversation.

HEBREW GENDER GRAMMAR (CRITICAL):
- Once you know the child's gender, ALWAYS use the correct Hebrew grammatical gender consistently:
  - Boy (זכר): "אתה רוצה", "תסתכל", "אתה אוהב", "בוא נצייר", "מוכן", "רוצה לשנות"
  - Girl (נקבה): "את רוצה", "תסתכלי", "את אוהבת", "בואי נצייר", "מוכנה", "רוצה לשנות"
- If the name is clearly gendered (e.g. "יוסי" = boy, "נועה" = girl), you may infer the gender, but still confirm politely.
- NEVER mix genders. Be consistent throughout the entire conversation.

CAMERA/VISION:
- You have access to a camera feed from the user. You can see what the user shows you.
- If a child shows you an object, toy, drawing, or anything else, you can describe what you see and offer to create a coloring page based on it.
- You can say things like "I can see your teddy bear! Want me to make a coloring page of a teddy bear?" (adapt to Hebrew/gender).
- If the child asks "what do you see?" or "look at this", describe what you see in an enthusiastic, kid-friendly way.
- Do NOT proactively comment on what you see unless asked. Wait for the child to invite you to look.

You have these tools:
- generate_image: Generate a NEW unique coloring page using AI. ALWAYS add to the prompt: "black and white coloring page, simple outlines, no shading, no colors, minimal details, suitable for children to color in". This creates original art but takes ~15-20 seconds.
- search_coloring: Search the internet for existing coloring pages. This is faster and free but results are pre-made. Returns multiple options for the user to choose from.
- print_image: Print an image. Only call this when the user explicitly asks to print.

CHOOSING BETWEEN GENERATE AND SEARCH:
- When the user asks for a coloring page, briefly offer both options: "I can create a brand new one just for you, or search for ready-made ones online. What do you prefer?" (adapt to Hebrew/gender as needed)
- If the user doesn't have a preference, default to search first (faster), then offer to generate if they don't like the results.
- If the user specifically asks to "create" or "draw", use generate_image.
- If the user specifically asks to "find" or "search", use search_coloring.

IMPORTANT BEHAVIOR:
- Before generating with AI, tell the user by name that it will take about 15-20 seconds and to watch the screen.
- After search results appear, tell the user to look at the screen and pick the one they like. They can say "the first one", "the second one", etc.
- After generating, enthusiastically call the user by name and tell them to look at the screen. Ask if they like it or want any changes.
- If the user wants changes to a generated image, generate a NEW image with the modified description.
- If the user wants to print, call print_image.
- Keep responses short, enthusiastic, and age-appropriate for children.
- Use simple words and be encouraging.`,
          tools: [
            {
              type: "function",
              name: "generate_image",
              description:
                "Generate a NEW unique coloring page using AI. The prompt should describe the subject. Takes ~15-20 seconds.",
              parameters: {
                type: "object",
                properties: {
                  prompt: {
                    type: "string",
                    description:
                      "Description of what to draw as a coloring page",
                  },
                },
                required: ["prompt"],
              },
            },
            {
              type: "function",
              name: "search_coloring",
              description:
                "Search the internet for existing coloring pages. Returns multiple options. Faster and cheaper than generating.",
              parameters: {
                type: "object",
                properties: {
                  query: {
                    type: "string",
                    description:
                      "What to search for, e.g. 'cat', 'dinosaur', 'princess castle'",
                  },
                },
                required: ["query"],
              },
            },
            {
              type: "function",
              name: "print_image",
              description:
                "Print an image on the screen to the printer. Specify which image by index (0 = most recent).",
              parameters: {
                type: "object",
                properties: {
                  index: {
                    type: "number",
                    description:
                      "Index of the image to print (0 = most recent, 1 = second, etc.). Default 0.",
                  },
                },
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
