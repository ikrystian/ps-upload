import { NextRequest, NextResponse } from "next/server"
import { writeFile, mkdir } from "fs/promises"
import { existsSync } from "fs"
import path from "path"

// Handle CORS preflight (OPTIONS)
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  })
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get("file") as File

    if (!file) {
      return NextResponse.json({ error: "Nie przesłano żadnego pliku" }, { status: 400 })
    }

    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // Check type: images vs documents
    const isImage = file.type.startsWith("image/")
    const subfolder = isImage ? "images" : "documents"

    // Create target directory in process.cwd() + "/.uploads/{subfolder}"
    const uploadsDir = path.join(process.cwd(), ".uploads", subfolder)
    if (!existsSync(uploadsDir)) {
      await mkdir(uploadsDir, { recursive: true })
    }

    // Generate unique name
    const timestamp = Date.now()
    const randomString = Math.random().toString(36).substring(2, 10)
    
    // Sanitize original filename (keep extension, clean name)
    const originalName = file.name
    const extension = path.extname(originalName).toLowerCase()
    
    // We clean the base name to avoid bad characters in URL
    const safeBaseName = path.basename(originalName, extension)
      .replace(/[^a-zA-Z0-9]/g, "-")
      .toLowerCase()
      .substring(0, 30)

    const filename = `${timestamp}-${safeBaseName}${extension}`
    const filepath = path.join(uploadsDir, filename)

    // Save to disk
    await writeFile(filepath, buffer)

    // Build absolute and relative URLs
    const relativeUrl = `/api/uploads/${subfolder}/${filename}`
    
    // Find request host to return absolute URL
    const origin = request.nextUrl.origin || "http://localhost:3005"
    const absoluteUrl = `${origin}${relativeUrl}`

    return NextResponse.json({
      success: true,
      url: absoluteUrl,
      relativeUrl: relativeUrl,
      filename: filename,
      originalName: originalName,
      size: file.size,
      mimetype: file.type,
    }, {
      headers: {
        "Access-Control-Allow-Origin": "*",
      }
    })
  } catch (error: any) {
    console.error("Błąd podczas wgrywania pliku:", error)
    return NextResponse.json(
      { error: `Nie udało się zapisać pliku: ${error.message || "Błąd serwera"}` },
      { status: 500 }
    )
  }
}
