import { NextRequest, NextResponse } from "next/server"
import { readFile } from "fs/promises"
import { join } from "path"
import { existsSync } from "fs"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path } = await params

    if (!path || path.length === 0) {
      return NextResponse.json({ error: "Nie określono ścieżki pliku" }, { status: 400 })
    }

    // Reconstruct the file path (e.g. ["images", "file.jpg"] -> "images/file.jpg")
    const filePath = path.join("/")

    // Security: prevent directory traversal
    if (filePath.includes("..") || filePath.startsWith("/")) {
      return NextResponse.json({ error: "Niepoprawna ścieżka pliku" }, { status: 400 })
    }

    // Build the full path
    const fullPath = join(process.cwd(), ".uploads", filePath)

    // Security: ensure the file is within .uploads directory
    const uploadsDir = join(process.cwd(), ".uploads")
    if (!fullPath.startsWith(uploadsDir)) {
      return NextResponse.json({ error: "Brak uprawnień do pliku" }, { status: 403 })
    }

    // Check if file exists
    if (!existsSync(fullPath)) {
      return NextResponse.json({ error: "Plik nie istnieje" }, { status: 404 })
    }

    // Read the file
    const fileBuffer = await readFile(fullPath)

    // Determine content type based on extension
    const ext = filePath.split(".").pop()?.toLowerCase()
    let contentType = "application/octet-stream"

    const mimeTypes: Record<string, string> = {
      "jpg": "image/jpeg",
      "jpeg": "image/jpeg",
      "png": "image/png",
      "gif": "image/gif",
      "webp": "image/webp",
      "svg": "image/svg+xml",
      "pdf": "application/pdf",
      "doc": "application/msword",
      "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "xls": "application/vnd.ms-excel",
      "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "txt": "text/plain",
      "csv": "text/csv",
      "zip": "application/zip",
    }

    if (ext && mimeTypes[ext]) {
      contentType = mimeTypes[ext]
    }

    // Return the file with cache and CORS headers
    return new NextResponse(fileBuffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "Access-Control-Allow-Origin": "*",
      },
    })
  } catch (error: any) {
    console.error("Błąd podczas pobierania pliku:", error)
    return NextResponse.json(
      { error: "Nie udało się pobrać pliku" },
      { status: 500 }
    )
  }
}
