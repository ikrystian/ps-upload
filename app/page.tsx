"use client"

import { useState, useRef, useEffect } from "react"
import ReactCrop, { centerCrop, makeAspectCrop, type Crop, type PixelCrop } from "react-image-crop"
import { 
  Upload, 
  FileText, 
  Check, 
  Copy, 
  Image as ImageIcon, 
  Settings, 
  Sparkles, 
  RefreshCw, 
  X, 
  File, 
  ExternalLink,
  ChevronRight
} from "lucide-react"
import { getCroppedCanvas, canvasToFile, fileToImage, formatBytes } from "@/lib/image-helpers"

interface UploadedFile {
  id: string
  url: string
  relativeUrl: string
  filename: string
  originalName: string
  size: number
  mimetype: string
  uploadedAt: string
}

export default function Home() {
  // Stan wrzucania plików
  const [dragActive, setDragActive] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewSrc, setPreviewSrc] = useState<string | null>(null)
  
  // Stan przetwarzania obrazu
  const [isImage, setIsImage] = useState(false)
  const imgRef = useRef<HTMLImageElement | null>(null)
  
  // Konfiguracja Kadrowania
  const [crop, setCrop] = useState<Crop>()
  const [completedCrop, setCompletedCrop] = useState<PixelCrop | null>(null)
  const [aspect, setAspect] = useState<number | undefined>(undefined) // Free-form domyślnie
  
  // Konfiguracja Skalowania i Kompresji
  const [maxWidth, setMaxWidth] = useState<number>(1200)
  const [maxHeight, setMaxHeight] = useState<number>(1200)
  const [quality, setQuality] = useState<number>(0.85)
  const [format, setFormat] = useState<string>("image/jpeg")

  // Stan wysyłania do API
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null)

  // Historia uploadów
  const [history, setHistory] = useState<UploadedFile[]>([])
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Inicjalizacja historii z localStorage
  useEffect(() => {
    const saved = localStorage.getItem("ps_upload_history")
    if (saved) {
      try {
        setHistory(JSON.parse(saved))
      } catch (e) {
        console.error("Nie udało się odczytać historii", e)
      }
    }
  }, [])

  // Zapisz historię w localStorage
  const saveToHistory = (newFile: UploadedFile) => {
    const updated = [newFile, ...history].slice(0, 20) // Trzymaj ostatnie 20
    setHistory(updated)
    localStorage.setItem("ps_upload_history", JSON.stringify(updated))
  }

  // Obsługa Drag & Drop
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelection(e.dataTransfer.files[0])
    }
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelection(e.target.files[0])
    }
  }

  // Przygotowanie pliku do edycji / wysłania
  const handleFileSelection = async (file: File) => {
    setSelectedFile(file)
    setUploadError(null)
    setUploadSuccess(null)

    const isImg = file.type.startsWith("image/")
    setIsImage(isImg)

    if (isImg) {
      const src = URL.createObjectURL(file)
      setPreviewSrc(src)
      setFormat(file.type === "image/png" ? "image/png" : "image/jpeg") // Zachowaj PNG, reszta to JPEG/WebP
      // Zresetuj kadrowanie
      setCrop(undefined)
      setCompletedCrop(null)
    } else {
      setPreviewSrc(null)
    }
  }

  // Inicjalizacja kadrowania po wczytaniu zdjęcia
  function onImageLoad(e: React.SyntheticEvent<HTMLImageElement>) {
    const { width, height } = e.currentTarget
    imgRef.current = e.currentTarget
    
    // Ustaw początkowy crop na 80% środka
    const initialCrop = centerCrop(
      makeAspectCrop(
        {
          unit: "%",
          width: 80,
        },
        aspect || 1,
        width,
        height
      ),
      width,
      height
    )
    setCrop(initialCrop)
    // Zapisz pikselowy crop
    setCompletedCrop({
      unit: "px",
      x: (width - width * 0.8) / 2,
      y: (height - height * 0.8) / 2,
      width: width * 0.8,
      height: height * 0.8
    })
  }

  // Zmiana proporcji kadrowania
  const handleAspectChange = (newAspect: number | undefined) => {
    setAspect(newAspect)
    if (imgRef.current && newAspect) {
      const { width, height } = imgRef.current
      const newCrop = centerCrop(
        makeAspectCrop(
          {
            unit: "%",
            width: 80,
          },
          newAspect,
          width,
          height
        ),
        width,
        height
      )
      setCrop(newCrop)
      // Oblicz pixelCrop
      const w = width * 0.8
      const h = w / newAspect
      setCompletedCrop({
        unit: "px",
        x: (width - w) / 2,
        y: (height - h) / 2,
        width: w,
        height: h
      })
    } else {
      setCrop(undefined)
    }
  }

  // Wysyłanie dokumentu
  const uploadDocument = async () => {
    if (!selectedFile) return
    setIsUploading(true)
    setUploadError(null)

    try {
      const formData = new FormData()
      formData.append("file", selectedFile)

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      })

      if (!res.ok) {
        const errorData = await res.json()
        throw new Error(errorData.error || "Wystąpił błąd podczas przesyłania")
      }

      const data = await res.json()
      
      const newUploaded: UploadedFile = {
        id: data.filename,
        url: data.url,
        relativeUrl: data.relativeUrl,
        filename: data.filename,
        originalName: data.originalName,
        size: data.size,
        mimetype: data.mimetype,
        uploadedAt: new Date().toLocaleTimeString(),
      }
      
      saveToHistory(newUploaded)
      setUploadSuccess("Dokument został przesłany pomyślnie!")
      resetSelection()
    } catch (err: any) {
      setUploadError(err.message || "Błąd sieci")
    } finally {
      setIsUploading(false)
    }
  }

  // Przetwarzanie i wysyłanie obrazu
  const processAndUploadImage = async (useRaw: boolean = false) => {
    if (!selectedFile) return
    setIsUploading(true)
    setUploadError(null)

    try {
      let fileToUpload = selectedFile

      if (!useRaw && imgRef.current && completedCrop) {
        // 1. Wykadruj i zmień rozmiar na canvasie
        const canvas = getCroppedCanvas(
          imgRef.current,
          completedCrop,
          maxWidth,
          maxHeight
        )

        if (!canvas) {
          throw new Error("Nie udało się wykadrować obrazka. Spróbuj ponownie.")
        }

        // 2. Skonwertuj canvas na plik File
        const nameWithoutExt = selectedFile.name.substring(0, selectedFile.name.lastIndexOf(".")) || selectedFile.name
        const outputExt = format === "image/png" ? ".png" : ".jpg"
        const filename = `${nameWithoutExt}-edited${outputExt}`
        
        fileToUpload = await canvasToFile(canvas, filename, format, quality)
      } else if (useRaw) {
        // Jeśli wysyłamy surowy, możemy go opcjonalnie tylko skompresować/skalować na canvasie (lub po prostu wrzucić tak jak jest)
        // Dla pewności wysyłamy surowy plik
        fileToUpload = selectedFile
      }

      // 3. Wyślij plik do serwisu
      const formData = new FormData()
      formData.append("file", fileToUpload)

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      })

      if (!res.ok) {
        const errorData = await res.json()
        throw new Error(errorData.error || "Wystąpił błąd podczas przesyłania")
      }

      const data = await res.json()
      
      const newUploaded: UploadedFile = {
        id: data.filename,
        url: data.url,
        relativeUrl: data.relativeUrl,
        filename: data.filename,
        originalName: data.originalName,
        size: data.size,
        mimetype: data.mimetype,
        uploadedAt: new Date().toLocaleTimeString(),
      }

      saveToHistory(newUploaded)
      setUploadSuccess(useRaw ? "Oryginalny obraz został przesłany!" : "Wykadrowany obraz został przesłany!")
      resetSelection()
    } catch (err: any) {
      setUploadError(err.message || "Błąd sieci")
    } finally {
      setIsUploading(false)
    }
  }

  // Kopiowanie adresu URL do schowka
  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  // Usuwanie pliku z historii lokalnej
  const removeFromHistory = (id: string) => {
    const updated = history.filter(item => item.id !== id)
    setHistory(updated)
    localStorage.setItem("ps_upload_history", JSON.stringify(updated))
  }

  const resetSelection = () => {
    setSelectedFile(null)
    setPreviewSrc(null)
    setCrop(undefined)
    setCompletedCrop(null)
    setAspect(undefined)
    imgRef.current = null
  }

  return (
    <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-12 flex flex-col lg:flex-row gap-8">
      {/* Kolumna lewa: Obszar roboczy Uploadu */}
      <div className="flex-1 flex flex-col gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="bg-violet-500/20 text-violet-300 text-xs px-2.5 py-1 rounded-full font-medium border border-violet-500/30 flex items-center gap-1">
              <Sparkles className="h-3 w-3" /> Microservice
            </span>
            <span className="text-gray-500 text-xs">Port 3005</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white via-gray-200 to-gray-500 bg-clip-text text-transparent">
            Serwis Przesyłania Plików
          </h1>
          <p className="text-gray-400 text-sm">
            Wydzielona usługa do przesyłania plików z natywnym kadrowaniem, skalowaniem oraz kompresją.
          </p>
        </div>

        {/* Informacje o błędach/sukcesach */}
        {uploadError && (
          <div className="p-4 rounded-lg bg-red-950/40 border border-red-500/30 text-red-300 text-sm flex items-center justify-between">
            <span>{uploadError}</span>
            <button onClick={() => setUploadError(null)} className="text-red-400 hover:text-red-200">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {uploadSuccess && (
          <div className="p-4 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-sm flex items-center justify-between">
            <span>{uploadSuccess}</span>
            <button onClick={() => setUploadSuccess(null)} className="text-emerald-400 hover:text-emerald-200">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* 1. KROK: Drag & Drop Pliku */}
        {!selectedFile ? (
          <div 
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            className={`glass-panel border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-300 flex flex-col items-center justify-center min-h-[300px] cursor-pointer group
              ${dragActive ? "border-violet-500 bg-violet-950/10 scale-[1.01]" : "border-gray-800 hover:border-gray-700 bg-gray-900/20"}`}
          >
            <input 
              type="file" 
              id="file-upload" 
              multiple={false} 
              onChange={handleFileInput} 
              className="hidden" 
              accept="image/*,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/plain"
            />
            <label htmlFor="file-upload" className="cursor-pointer flex flex-col items-center">
              <div className="h-16 w-16 rounded-2xl bg-gray-900/60 border border-gray-800 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300 shadow-lg">
                <Upload className="h-8 w-8 text-violet-400 group-hover:text-violet-300 animate-pulse" />
              </div>
              <h3 className="text-lg font-semibold text-gray-200 mb-1">Przeciągnij plik tutaj</h3>
              <p className="text-sm text-gray-400 mb-3">lub kliknij, aby przeglądać dysk</p>
              <div className="flex flex-wrap gap-2 justify-center text-xs text-gray-500">
                <span className="bg-gray-950/60 px-2 py-1 rounded">Obrazy (PNG, JPG, WEBP)</span>
                <span className="bg-gray-950/60 px-2 py-1 rounded">Dokumenty (PDF, DOCX, XLSX, TXT)</span>
              </div>
            </label>
          </div>
        ) : (
          /* 2. KROK: Podgląd i Przetwarzanie wybranego pliku */
          <div className="glass-panel rounded-2xl overflow-hidden border border-gray-800/80 bg-gray-950/30 flex flex-col">
            {/* Header sekcji pliku */}
            <div className="p-4 border-b border-gray-900 bg-gray-900/40 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-violet-500/10 rounded-lg text-violet-400 border border-violet-500/20">
                  {isImage ? <ImageIcon className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-gray-200 truncate max-w-[250px] sm:max-w-[400px]">
                    {selectedFile.name}
                  </h4>
                  <p className="text-xs text-gray-400">{formatBytes(selectedFile.size)}</p>
                </div>
              </div>
              <button 
                onClick={resetSelection}
                className="p-1.5 rounded-lg hover:bg-gray-800 text-gray-400 hover:text-white transition-colors"
                title="Wyczyść wybór"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Główny obszar edycyjny */}
            <div className="p-6 flex flex-col gap-6">
              {isImage && previewSrc ? (
                /* PODGLĄD DLA ZDJĘĆ Z KADROWANIEM */
                <div className="flex flex-col xl:flex-row gap-6">
                  {/* Edytor kadrowania */}
                  <div className="flex-1 flex flex-col items-center justify-center bg-gray-950/70 rounded-xl p-4 border border-gray-900 min-h-[350px]">
                    <ReactCrop
                      crop={crop}
                      onChange={(c) => setCrop(c)}
                      onComplete={(c) => setCompletedCrop(c)}
                      aspect={aspect}
                      className="max-h-[500px] object-contain"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewSrc}
                        alt="Crop source"
                        onLoad={onImageLoad}
                        className="max-w-full max-h-[500px]"
                      />
                    </ReactCrop>
                    <p className="text-xs text-gray-500 mt-2">
                      Zaznacz myszką obszar na obrazku, aby go wykadrować.
                    </p>
                  </div>

                  {/* Narzędzia konfiguracji skalowania / kadrowania */}
                  <div className="w-full xl:w-72 flex flex-col gap-4">
                    <div className="space-y-1">
                      <h5 className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Settings className="h-3.5 w-3.5" /> Kadrowanie
                      </h5>
                      <p className="text-xs text-gray-500">Wybierz proporcje kadru:</p>
                    </div>

                    {/* Przyciski proporcji */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => handleAspectChange(undefined)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all ${!aspect ? "bg-violet-600 border-violet-500 text-white" : "bg-gray-900 border-gray-800 text-gray-400 hover:border-gray-700"}`}
                      >
                        Dowolny kadr
                      </button>
                      <button
                        onClick={() => handleAspectChange(1)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all ${aspect === 1 ? "bg-violet-600 border-violet-500 text-white" : "bg-gray-900 border-gray-800 text-gray-400 hover:border-gray-700"}`}
                      >
                        Kwadrat (1:1)
                      </button>
                      <button
                        onClick={() => handleAspectChange(16 / 9)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all ${aspect === 16 / 9 ? "bg-violet-600 border-violet-500 text-white" : "bg-gray-900 border-gray-800 text-gray-400 hover:border-gray-700"}`}
                      >
                        Panoramiczny (16:9)
                      </button>
                      <button
                        onClick={() => handleAspectChange(4 / 3)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all ${aspect === 4 / 3 ? "bg-violet-600 border-violet-500 text-white" : "bg-gray-900 border-gray-800 text-gray-400 hover:border-gray-700"}`}
                      >
                        Klasyczny (4:3)
                      </button>
                    </div>

                    <div className="border-t border-gray-900 my-2"></div>

                    {/* Parametry kompresji i rozmiaru */}
                    <div className="space-y-3">
                      <h5 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                        Rozmiar i Jakość
                      </h5>

                      {/* Maksymalna Szerokość */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-gray-400">Max szerokość (px):</span>
                          <span className="font-semibold text-violet-400">{maxWidth}px</span>
                        </div>
                        <input
                          type="range"
                          min="200"
                          max="4000"
                          step="50"
                          value={maxWidth}
                          onChange={(e) => setMaxWidth(parseInt(e.target.value))}
                          className="w-full h-1 bg-gray-900 rounded-lg appearance-none cursor-pointer accent-violet-500"
                        />
                      </div>

                      {/* Maksymalna Wysokość */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-gray-400">Max wysokość (px):</span>
                          <span className="font-semibold text-violet-400">{maxHeight}px</span>
                        </div>
                        <input
                          type="range"
                          min="200"
                          max="4000"
                          step="50"
                          value={maxHeight}
                          onChange={(e) => setMaxHeight(parseInt(e.target.value))}
                          className="w-full h-1 bg-gray-900 rounded-lg appearance-none cursor-pointer accent-violet-500"
                        />
                      </div>

                      {/* Jakość JPEG/WebP */}
                      {format !== "image/png" && (
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-gray-400">Jakość kompresji:</span>
                            <span className="font-semibold text-violet-400">{Math.round(quality * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min="0.4"
                            max="1.0"
                            step="0.05"
                            value={quality}
                            onChange={(e) => setQuality(parseFloat(e.target.value))}
                            className="w-full h-1 bg-gray-900 rounded-lg appearance-none cursor-pointer accent-violet-500"
                          />
                        </div>
                      )}

                      {/* Wybór formatu wyjściowego */}
                      <div className="space-y-1">
                        <span className="text-xs text-gray-400">Format wyjściowy:</span>
                        <div className="grid grid-cols-3 gap-1">
                          {["image/jpeg", "image/png", "image/webp"].map((f) => (
                            <button
                              key={f}
                              onClick={() => setFormat(f)}
                              className={`py-1 text-[10px] font-semibold rounded transition-colors ${format === f ? "bg-gray-800 text-white border border-gray-700" : "bg-gray-900/50 text-gray-500 hover:text-gray-300"}`}
                            >
                              {f.split("/")[1].toUpperCase()}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Akcje wysyłania */}
                    <div className="flex flex-col gap-2 mt-4">
                      <button
                        onClick={() => processAndUploadImage(false)}
                        disabled={isUploading}
                        className="w-full bg-violet-600 hover:bg-violet-500 disabled:bg-violet-800 text-white font-medium text-sm py-2 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-violet-950/20 active:scale-95 transition-all"
                      >
                        {isUploading ? (
                          <>
                            <RefreshCw className="h-4 w-4 animate-spin" />
                            Przetwarzanie i upload...
                          </>
                        ) : (
                          <>
                            <Check className="h-4 w-4" />
                            Przytnij i wyślij plik
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => processAndUploadImage(true)}
                        disabled={isUploading}
                        className="w-full bg-gray-900 hover:bg-gray-800 border border-gray-800 hover:border-gray-700 text-gray-300 font-medium text-xs py-2 px-4 rounded-xl flex items-center justify-center gap-2 transition-all"
                      >
                        Wyślij oryginalny obraz
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                /* PODGLĄD DLA DOKUMENTÓW (Bez kadrowania) */
                <div className="flex flex-col items-center justify-center p-8 bg-gray-950/50 border border-gray-900 rounded-xl">
                  <div className="h-20 w-20 rounded-full bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400 mb-4 shadow-inner">
                    <File className="h-10 w-10" />
                  </div>
                  <h4 className="text-gray-200 font-medium mb-1">{selectedFile.name}</h4>
                  <p className="text-xs text-gray-500 mb-6">Rozmiar pliku: {formatBytes(selectedFile.size)}</p>

                  <button
                    onClick={uploadDocument}
                    disabled={isUploading}
                    className="bg-violet-600 hover:bg-violet-500 disabled:bg-violet-800 text-white font-semibold text-sm py-2.5 px-6 rounded-xl flex items-center justify-center gap-2 shadow-lg transition-all"
                  >
                    {isUploading ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        Przesyłanie dokumentu...
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4" />
                        Wyślij dokument bezpośrednio
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Kolumna prawa: Historia ostatnio wgranych plików */}
      <div className="w-full lg:w-96 flex flex-col gap-6">
        <div className="glass-panel rounded-2xl border border-gray-800/80 bg-gray-950/10 flex flex-col min-h-[450px]">
          {/* Header sekcji historii */}
          <div className="p-5 border-b border-gray-900 flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-200 tracking-wide uppercase">
              Ostatnio Przesłane Pliki
            </h3>
            <span className="bg-gray-800 text-gray-400 text-xs px-2 py-0.5 rounded-full">
              {history.length}
            </span>
          </div>

          {/* Lista plików */}
          <div className="flex-1 p-5 overflow-y-auto max-h-[500px] flex flex-col gap-4">
            {history.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center text-gray-500 py-12">
                <FileText className="h-12 w-12 text-gray-800 mb-3" />
                <p className="text-sm">Brak przesłanych plików</p>
                <p className="text-xs text-gray-600 mt-1">Użyj panelu po lewej, aby przesłać pierwszy plik.</p>
              </div>
            ) : (
              history.map((file) => {
                const isImg = file.mimetype.startsWith("image/")
                return (
                  <div 
                    key={file.id} 
                    className="p-3 bg-gray-900/30 border border-gray-900 hover:border-gray-800 rounded-xl flex flex-col gap-2.5 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      {/* Miniaturka lub ikona pliku */}
                      <div className="relative h-10 w-10 rounded-lg overflow-hidden border border-gray-800 bg-gray-950/80 flex items-center justify-center text-gray-400 shrink-0">
                        {isImg ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img 
                            src={file.url} 
                            alt="Uploaded" 
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <FileText className="h-5 w-5 text-gray-400" />
                        )}
                      </div>

                      {/* Szczegóły pliku */}
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-semibold text-gray-200 truncate" title={file.originalName}>
                          {file.originalName}
                        </h4>
                        <div className="flex items-center gap-1.5 text-[10px] text-gray-500 mt-0.5">
                          <span>{formatBytes(file.size)}</span>
                          <span>•</span>
                          <span>{file.uploadedAt}</span>
                        </div>
                      </div>

                      {/* Usuwanie z lokalnego widoku */}
                      <button 
                        onClick={() => removeFromHistory(file.id)}
                        className="text-gray-600 hover:text-red-400 p-1 rounded hover:bg-gray-850 shrink-0 md:opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Usuń z historii"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Pole z linkiem */}
                    <div className="flex items-center gap-1.5">
                      <div className="flex-1 bg-gray-950 border border-gray-900 rounded-lg py-1 px-2.5 flex items-center justify-between min-w-0">
                        <span className="text-[10px] font-mono text-violet-300 truncate select-all select-none">
                          {file.url}
                        </span>
                        <a 
                          href={file.url} 
                          target="_blank" 
                          rel="noreferrer" 
                          className="text-gray-500 hover:text-white p-0.5 rounded transition-colors shrink-0 ml-1.5"
                          title="Otwórz link"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                      
                      {/* Przycisk kopiowania */}
                      <button
                        onClick={() => copyToClipboard(file.url, file.id)}
                        className={`h-7 w-7 rounded-lg border flex items-center justify-center transition-all shrink-0
                          ${copiedId === file.id 
                            ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-400" 
                            : "bg-gray-900 hover:bg-gray-850 border-gray-800 text-gray-400 hover:text-white"}`}
                        title="Kopiuj link do schowka"
                      >
                        {copiedId === file.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>
    </main>
  )
}
