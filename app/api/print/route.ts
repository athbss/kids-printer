import { NextRequest, NextResponse } from "next/server";
import { exec } from "child_process";
import { access } from "fs/promises";
import { promisify } from "util";

const execAsync = promisify(exec);

async function hasDefaultPrinter(): Promise<boolean> {
  try {
    const { stdout } = await execAsync("lpstat -d 2>&1");
    return !stdout.includes("no system default") && stdout.includes("system default destination:");
  } catch {
    return false;
  }
}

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

    // Validate filepath to prevent command injection
    if (filepath.includes('"') || filepath.includes("$") || filepath.includes("`") || filepath.includes(";")) {
      return NextResponse.json(
        { error: "Invalid filepath" },
        { status: 400 }
      );
    }

    // Check if a printer is available
    const printerAvailable = await hasDefaultPrinter();

    if (!printerAvailable) {
      // No printer — tell client to open browser print dialog
      return NextResponse.json({
        success: true,
        method: "browser",
        message: "No printer found, opening print dialog",
      });
    }

    // Print using macOS lp command to default printer
    const { stdout, stderr } = await execAsync(
      `lp -o fit-to-page "${filepath}"`
    );

    return NextResponse.json({
      success: true,
      method: "direct",
      message: "נשלח למדפסת",
      output: stdout || stderr,
    });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("Print error:", errMsg);

    return NextResponse.json(
      { error: `Print failed: ${errMsg}` },
      { status: 500 }
    );
  }
}
