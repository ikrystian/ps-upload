import { type PixelCrop } from "react-image-crop"

/**
 * Zwraca canvas z wykadrowanym i opcjonalnie przeskalowanym obrazkiem.
 */
export function getCroppedCanvas(
  image: HTMLImageElement,
  pixelCrop: PixelCrop,
  maxWidth?: number,
  maxHeight?: number
): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d")

  if (!ctx) {
    console.error("Nie udało się uzyskać kontekstu 2D")
    return null
  }

  // Wymiary wykadrowanego obszaru na obrazku źródłowym
  const scaleX = image.naturalWidth / image.width
  const scaleY = image.naturalHeight / image.height

  const sourceX = pixelCrop.x * scaleX
  const sourceY = pixelCrop.y * scaleY
  const sourceWidth = pixelCrop.width * scaleX
  const sourceHeight = pixelCrop.height * scaleY

  // Wymiary docelowe
  let targetWidth = sourceWidth
  let targetHeight = sourceHeight

  // Jeśli określono limit szerokości i obrazek go przekracza, skalujemy proporcjonalnie
  if (maxWidth && targetWidth > maxWidth) {
    const ratio = maxWidth / targetWidth
    targetWidth = maxWidth
    targetHeight = targetHeight * ratio
  }

  // Jeśli określono limit wysokości i obrazek go przekracza, skalujemy proporcjonalnie
  if (maxHeight && targetHeight > maxHeight) {
    const ratio = maxHeight / targetHeight
    targetHeight = maxHeight
    targetWidth = targetWidth * ratio
  }

  // Ustawiamy wymiary canvasu
  canvas.width = Math.floor(targetWidth)
  canvas.height = Math.floor(targetHeight)

  // Włączamy wygładzanie krawędzi (high quality interpolation)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = "high"

  // Rysujemy wykadrowany obraz z oryginalnego zdjęcia na canvas
  ctx.drawImage(
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    0,
    0,
    canvas.width,
    canvas.height
  )

  return canvas
}

/**
 * Konwertuje canvas na plik typu File o wybranej jakości i formacie.
 */
export function canvasToFile(
  canvas: HTMLCanvasElement,
  filename: string,
  mimeType: string = "image/jpeg",
  quality: number = 0.85
): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Nie udało się wygenerować bloba z canvasu"))
          return
        }
        const file = new File([blob], filename, { type: mimeType })
        resolve(file)
      },
      mimeType,
      quality
    )
  })
}

/**
 * Wczytuje plik graficzny jako element HTMLImageElement do kadrowania.
 */
export function fileToImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.src = e.target?.result as string
      img.onload = () => resolve(img)
      img.onerror = (err) => reject(err)
    }
    reader.onerror = (err) => reject(err)
    reader.readAsDataURL(file)
  })
}

/**
 * Formatuje rozmiar pliku w bajtach na czytelny format (np. KB, MB).
 */
export function formatBytes(bytes: number, decimals: number = 2): string {
  if (bytes === 0) return "0 Bytes"

  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ["Bytes", "KB", "MB", "GB"]

  const i = Math.floor(Math.log(bytes) / Math.log(k))

  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i]
}
