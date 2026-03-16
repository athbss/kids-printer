"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useRealtime } from "@/hooks/use-realtime";
import {
  Mic,
  MicOff,
  Palette,
  Printer,
  Image as ImageIcon,
  ArrowRight,
  PhoneOff,
  Loader2,
  Pencil,
  Calendar,
  Clock,
  Search,
  Sparkles,
  Camera,
  CameraOff,
  Video,
} from "lucide-react";

type GalleryImage = {
  url: string;
  filepath: string;
  prompt: string;
  createdAt?: string;
  filename?: string;
};

function LiveClock() {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const dateStr = now.toLocaleDateString("he-IL", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const timeStr = now.toLocaleTimeString("he-IL", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="flex items-center gap-4 text-purple-400/70 text-sm">
      <span className="flex items-center gap-1.5">
        <Calendar size={14} />
        {dateStr}
      </span>
      <span className="flex items-center gap-1.5">
        <Clock size={14} />
        {timeStr}
      </span>
    </div>
  );
}

export default function Home() {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [isPrinting, setIsPrinting] = useState(false);
  const [status, setStatus] = useState("");
  const [showGallery, setShowGallery] = useState(false);
  const [galleryImages, setGalleryImages] = useState<GalleryImage[]>([]);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    fetch("/api/gallery")
      .then((r) => r.json())
      .then((data) => {
        if (data.images) setGalleryImages(data.images);
      })
      .catch(() => {});
  }, []);

  const startCountdown = useCallback(() => {
    setCountdown(20);
    countdownRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          if (countdownRef.current) clearInterval(countdownRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  const stopCountdown = useCallback(() => {
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
    setCountdown(0);
  }, []);

  const openBrowserPrint = useCallback((imageUrl: string) => {
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`
      <html><head><title>הדפסת דף צביעה</title>
      <style>
        @page { margin: 0; }
        body { margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; }
        img { max-width: 100%; max-height: 100vh; object-fit: contain; }
      </style></head>
      <body><img src="${imageUrl}" onload="window.print();window.close();" /></body></html>
    `);
    win.document.close();
  }, []);

  const handleFunctionCall = useCallback(
    async (
      name: string,
      args: Record<string, unknown>,
      _callId: string
    ): Promise<string> => {
      if (name === "generate_image") {
        setIsGenerating(true);
        setStatus("מכין דף צביעה...");
        muteMicRef.current();
        startCountdown();
        try {
          const res = await fetch("/api/generate-image", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt: args.prompt }),
          });
          const data = await res.json();
          stopCountdown();
          if (data.error) {
            setStatus("שגיאה ביצירת התמונה");
            unmuteMicRef.current();
            return JSON.stringify({ error: data.error });
          }
          const newImage: GalleryImage = {
            url: data.image,
            filepath: data.filepath,
            prompt: args.prompt as string,
            filename: data.filename,
          };
          setImages((prev) => [newImage, ...prev]);
          setGalleryImages((prev) => [newImage, ...prev]);
          setStatus("");
          unmuteMicRef.current();
          return JSON.stringify({
            success: true,
            message:
              "Image generated and displayed on screen. Ask the user if they like it or want changes.",
          });
        } catch {
          stopCountdown();
          setStatus("שגיאה ביצירת התמונה");
          unmuteMicRef.current();
          return JSON.stringify({ error: "Failed to generate image" });
        } finally {
          setIsGenerating(false);
        }
      }

      if (name === "search_coloring") {
        setIsSearching(true);
        setStatus("מחפש דפי צביעה...");
        muteMicRef.current();
        try {
          const res = await fetch("/api/search-coloring", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ query: args.query }),
          });
          const data = await res.json();
          if (data.error) {
            setStatus("לא נמצאו תוצאות");
            unmuteMicRef.current();
            return JSON.stringify({ error: data.error });
          }
          const newImages: GalleryImage[] = data.images.map(
            (img: { url: string; filepath: string; title: string }) => ({
              url: img.url,
              filepath: img.filepath,
              prompt: `[חיפוש] ${args.query}`,
            })
          );
          setImages((prev) => [...newImages, ...prev]);
          setGalleryImages((prev) => [...newImages, ...prev]);
          setStatus("");
          unmuteMicRef.current();
          return JSON.stringify({
            success: true,
            count: newImages.length,
            message: `Found ${newImages.length} coloring pages. They are displayed on screen. Ask the user which one they like. They can say "the first", "the second", etc. or ask to generate a new one with AI instead.`,
          });
        } catch {
          setStatus("שגיאה בחיפוש");
          unmuteMicRef.current();
          return JSON.stringify({ error: "Search failed" });
        } finally {
          setIsSearching(false);
        }
      }

      if (name === "print_image") {
        const idx = typeof args.index === "number" ? args.index : 0;
        if (images.length === 0) {
          return JSON.stringify({ error: "No image to print" });
        }
        const targetImage = images[Math.min(idx, images.length - 1)];
        setIsPrinting(true);
        setStatus("מדפיס...");
        try {
          const res = await fetch("/api/print", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ filepath: targetImage.filepath }),
          });
          const data = await res.json();
          if (data.success && data.method === "browser") {
            openBrowserPrintRef.current(targetImage.url);
            setStatus("נפתח חלון הדפסה");
          } else {
            setStatus(data.success ? "נשלח למדפסת!" : "שגיאה בהדפסה");
          }
          setTimeout(() => setStatus(""), 3000);
          return JSON.stringify(data);
        } catch {
          setStatus("שגיאה בהדפסה");
          return JSON.stringify({ error: "Failed to print" });
        } finally {
          setIsPrinting(false);
        }
      }

      return JSON.stringify({ error: "Unknown function" });
    },
    [images, startCountdown, stopCountdown, openBrowserPrint]
  );

  const { isConnected, isSpeaking, isCameraOn, connect, disconnect, muteMic, unmuteMic, toggleCamera, getVideoStream } =
    useRealtime(handleFunctionCall);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (isConnected && videoRef.current) {
      const stream = getVideoStream();
      if (stream) {
        videoRef.current.srcObject = stream;
      }
    } else if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, [isConnected, getVideoStream]);

  const muteMicRef = useRef(muteMic);
  const unmuteMicRef = useRef(unmuteMic);
  const openBrowserPrintRef = useRef(openBrowserPrint);
  useEffect(() => {
    muteMicRef.current = muteMic;
    unmuteMicRef.current = unmuteMic;
    openBrowserPrintRef.current = openBrowserPrint;
  }, [muteMic, unmuteMic, openBrowserPrint]);

  const handleToggle = async () => {
    if (isConnected) {
      disconnect();
    } else {
      try {
        setStatus("מתחבר...");
        await connect();
        setStatus("");
      } catch (err) {
        setStatus("ההתחברות נכשלה");
        console.error(err);
      }
    }
  };

  const handlePrint = async (filepath: string, imageUrl?: string) => {
    setIsPrinting(true);
    setStatus("מדפיס...");
    try {
      const res = await fetch("/api/print", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filepath }),
      });
      const data = await res.json();
      if (data.success && data.method === "browser" && imageUrl) {
        openBrowserPrint(imageUrl);
        setStatus("נפתח חלון הדפסה");
      } else {
        setStatus(data.success ? "נשלח למדפסת!" : "שגיאה בהדפסה");
      }
      setTimeout(() => setStatus(""), 3000);
    } catch {
      setStatus("שגיאה בהדפסה");
    } finally {
      setIsPrinting(false);
    }
  };

  const isBusy = isGenerating || isSearching;

  return (
    <main className="min-h-screen bg-animated flex flex-col items-center px-6 py-10 relative">
      {/* תצוגת מצלמה */}
      {isConnected && isCameraOn && (
        <div className="fixed bottom-6 left-6 z-50 glass-strong rounded-2xl overflow-hidden shadow-lg">
          <div className="relative">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-40 h-30 object-cover rounded-2xl"
              style={{ transform: "scaleX(-1)" }}
            />
            <div className="absolute top-2 right-2 flex items-center gap-1 bg-black/40 text-white text-xs px-2 py-0.5 rounded-full">
              <Video size={10} />
              LIVE
            </div>
          </div>
        </div>
      )}
      {/* כפתור גלריה - קבוע בפינה */}
      <div className="fixed top-6 left-6 z-50">
        <button
          onClick={() => setShowGallery(!showGallery)}
          className="relative px-5 py-2.5 glass-strong rounded-2xl font-semibold cursor-pointer transition-all hover:scale-105 text-purple-700 flex items-center gap-2"
        >
          {showGallery ? (
            <>
              <ArrowRight size={18} />
              חזרה
            </>
          ) : (
            <>
              <ImageIcon size={18} />
              גלריה ({galleryImages.length})
            </>
          )}
        </button>
      </div>

      {/* כותרת + ברכה + שעון - ממורכזים */}
      <div className="flex flex-col items-center text-center mb-8">
        <h1 className="text-5xl font-extrabold bg-gradient-to-l from-purple-600 via-pink-500 to-indigo-500 bg-clip-text text-transparent flex items-center gap-3">
          <Palette className="w-10 h-10 text-purple-500 float" />
          דפי צביעה
        </h1>
        <p className="text-sm text-purple-400/60 mt-2 font-light flex items-center gap-1.5">
          <Pencil size={14} />
          ספרו לי מה לצייר ואני אכין לכם דף צביעה!
        </p>
        <div className="mt-4 glass rounded-2xl px-6 py-3 relative overflow-hidden flex flex-col items-center gap-2">
          <p className="text-lg font-medium text-purple-700 flex items-center gap-2">
            <Sparkles size={20} className="text-pink-400" />
            ברוכים הבאים! מוכנים ליצור דפי צביעה מדהימים?
          </p>
          <LiveClock />
        </div>
      </div>

      {showGallery ? (
        /* תצוגת גלריה */
        <div className="w-full max-w-5xl">
          <h2 className="text-2xl font-bold text-purple-600 mb-6 flex items-center gap-2">
            <ImageIcon size={24} />
            דפי הצביעה שלי
          </h2>
          {galleryImages.length === 0 ? (
            <div className="glass-strong rounded-3xl p-12 text-center relative overflow-hidden">
              <Palette className="w-16 h-16 text-purple-300 mx-auto mb-4 float" />
              <p className="text-gray-500 text-lg">
                אין עדיין דפי צביעה. התחילו שיחה כדי ליצור!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-5">
              {galleryImages.map((img, i) => (
                <div
                  key={i}
                  className="glass-strong rounded-3xl p-4 flex flex-col items-center card-hover relative overflow-hidden"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.prompt}
                    className="rounded-2xl w-full aspect-square object-contain bg-white/80"
                  />
                  <p className="mt-3 text-xs text-gray-500 text-center line-clamp-2 leading-relaxed">
                    {img.prompt}
                  </p>
                  {img.createdAt && (
                    <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                      <Calendar size={10} />
                      {new Date(img.createdAt).toLocaleDateString("he-IL")}
                    </p>
                  )}
                  <button
                    onClick={() => handlePrint(img.filepath, img.url)}
                    disabled={isPrinting}
                    className="mt-3 w-full px-4 py-2.5 bg-gradient-to-l from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white rounded-xl text-sm font-bold disabled:opacity-50 cursor-pointer transition-all shadow-sm hover:shadow-md flex items-center justify-center gap-2"
                  >
                    <Printer size={16} />
                    הדפסה
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* תצוגת שיחה */
        <div className={`flex flex-col items-center w-full max-w-5xl ${images.length === 0 && !isBusy ? "flex-1 justify-center" : ""}`}>
          {/* כפתור דיבור */}
          <div className="relative mt-4 mb-6">
            {isConnected && !isBusy && (
              <div className="absolute inset-0 rounded-full pulse-ring text-purple-400" />
            )}
            <button
              onClick={handleToggle}
              disabled={isBusy}
              className={`relative w-48 h-48 rounded-full text-white text-xl font-bold cursor-pointer disabled:cursor-not-allowed transition-all duration-300 flex flex-col items-center justify-center gap-2 ${
                isConnected
                  ? isBusy
                    ? "bg-gradient-to-br from-yellow-400 to-amber-500 btn-glow-yellow"
                    : isSpeaking
                      ? "bg-gradient-to-br from-orange-400 to-red-500 scale-110 btn-glow-orange"
                      : "bg-gradient-to-br from-red-400 to-rose-600 btn-glow-red"
                  : "bg-gradient-to-br from-purple-500 to-indigo-600 btn-glow"
              }`}
            >
              {isConnected ? (
                isBusy ? (
                  <>
                    <Loader2 className="w-10 h-10 animate-spin" />
                    <span className="drop-shadow-md">
                      {isSearching ? "מחפש..." : "יוצר..."}
                    </span>
                  </>
                ) : isSpeaking ? (
                  <>
                    <Mic className="w-10 h-10 animate-pulse" />
                    <span className="drop-shadow-md">מדבר...</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-10 h-10" />
                    <span className="drop-shadow-md">מקשיב...</span>
                  </>
                )
              ) : (
                <>
                  <Mic className="w-12 h-12" />
                  <span className="drop-shadow-md text-2xl">דברו אליי</span>
                </>
              )}
            </button>
          </div>

          {isConnected && !isBusy && (
            <div className="flex items-center gap-3 mb-4">
              <button
                onClick={toggleCamera}
                className={`px-5 py-2 text-sm cursor-pointer transition-colors rounded-xl glass-subtle flex items-center gap-2 ${
                  isCameraOn ? "text-purple-600 hover:text-purple-800" : "text-gray-400 hover:text-purple-500"
                }`}
              >
                {isCameraOn ? <Camera size={16} /> : <CameraOff size={16} />}
                {isCameraOn ? "מצלמה פעילה" : "מצלמה כבויה"}
              </button>
              <button
                onClick={disconnect}
                className="px-5 py-2 text-sm text-gray-400 hover:text-red-500 cursor-pointer transition-colors rounded-xl glass-subtle flex items-center gap-2"
              >
                <PhoneOff size={16} />
                סיום שיחה
              </button>
            </div>
          )}

          {/* סטטוס */}
          {status && (
            <div className="mb-4 px-6 py-3 glass rounded-2xl relative overflow-hidden">
              <p className="text-lg text-purple-700 animate-pulse font-medium flex items-center gap-2">
                {isSearching && <Search size={18} />}
                {status}
              </p>
            </div>
          )}

          {/* טיימר ספירה לאחור */}
          {isGenerating && (
            <div className="mt-4 flex flex-col items-center glass-strong rounded-3xl p-8 relative overflow-hidden">
              <div className="relative w-28 h-28">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  <circle
                    cx="50"
                    cy="50"
                    r="45"
                    fill="none"
                    stroke="rgba(233, 213, 255, 0.5)"
                    strokeWidth="6"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="45"
                    fill="none"
                    stroke="url(#gradient)"
                    strokeWidth="6"
                    strokeDasharray={`${(countdown / 20) * 283} 283`}
                    strokeLinecap="round"
                    transform="rotate(-90 50 50)"
                    className="progress-ring"
                  />
                  <defs>
                    <linearGradient
                      id="gradient"
                      x1="0%"
                      y1="0%"
                      x2="100%"
                      y2="0%"
                    >
                      <stop offset="0%" stopColor="#8b5cf6" />
                      <stop offset="100%" stopColor="#ec4899" />
                    </linearGradient>
                  </defs>
                  <text
                    x="50"
                    y="56"
                    textAnchor="middle"
                    fontSize="28"
                    fontWeight="bold"
                    fill="#7c3aed"
                  >
                    {countdown}
                  </text>
                </svg>
              </div>
              <p className="mt-4 text-purple-700 font-bold text-lg flex items-center gap-2">
                <Sparkles size={20} className="text-pink-400" />
                מכין את דף הצביעה שלך...
              </p>
              <p className="text-sm text-gray-400 mt-1 flex items-center gap-1.5">
                <MicOff size={14} />
                המיקרופון מושהה
              </p>
            </div>
          )}

          {/* אנימציית חיפוש */}
          {isSearching && (
            <div className="mt-4 flex flex-col items-center glass-strong rounded-3xl p-8 relative overflow-hidden">
              <Search className="w-12 h-12 text-purple-500 animate-bounce" />
              <p className="mt-4 text-purple-700 font-bold text-lg">
                מחפש דפי צביעה ברשת...
              </p>
              <p className="text-sm text-gray-400 mt-1 flex items-center gap-1.5">
                <MicOff size={14} />
                המיקרופון מושהה
              </p>
            </div>
          )}

          {/* תמונות מהשיחה הנוכחית */}
          {images.length > 0 && (
            <div className="mt-8 grid gap-6 w-full">
              {images.map((img, i) => (
                <div
                  key={i}
                  className="glass-strong rounded-3xl p-6 flex flex-col items-center card-hover relative overflow-hidden"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.prompt}
                    className="rounded-2xl max-w-full max-h-[500px] object-contain bg-white/80 shadow-sm"
                  />
                  <p className="mt-3 text-sm text-gray-500 leading-relaxed flex items-center gap-1.5">
                    {img.prompt.startsWith("[חיפוש]") ? (
                      <Search size={14} className="text-blue-400" />
                    ) : (
                      <Sparkles size={14} className="text-pink-400" />
                    )}
                    {img.prompt}
                  </p>
                  <button
                    onClick={() => handlePrint(img.filepath, img.url)}
                    disabled={isPrinting}
                    className="mt-4 px-8 py-3.5 bg-gradient-to-l from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white rounded-2xl text-lg font-bold disabled:opacity-50 cursor-pointer transition-all shadow-md hover:shadow-lg flex items-center gap-2"
                  >
                    <Printer size={22} />
                    {isPrinting ? "מדפיס..." : "הדפסה"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
