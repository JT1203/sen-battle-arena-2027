"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Camera, CameraOff, AlertCircle, ImageUp, RefreshCw } from "lucide-react";

interface QrScannerProps {
  onScan: (decodedText: string) => void;
}

interface CameraDevice {
  id: string;
  label: string;
}

export function QrScanner({ onScan }: QrScannerProps) {
  const reactId = useId().replace(/:/g, "");
  const elementId = `sen-qr-reader-${reactId}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastScanRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const [active, setActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");

  const stopScanner = async () => {
    const inst = scannerRef.current;
    scannerRef.current = null;
    if (inst) {
      try {
        if (inst.isScanning) {
          await inst.stop();
        }
      } catch {
        // ignore stop errors
      }
      try {
        inst.clear();
      } catch {
        // ignore clear errors
      }
    }
    setActive(false);
    setStarting(false);
  };

  const handleDecoded = (decodedText: string) => {
    const text = decodedText.trim();
    if (!text) return;
    const now = Date.now();
    // 2.5s cooldown so the same QR can be scanned again later without double-firing
    if (lastScanRef.current.text === text && now - lastScanRef.current.at < 2500) {
      return;
    }
    lastScanRef.current = { text, at: now };
    onScanRef.current(text);
  };

  const startScanner = async (cameraIdOverride?: string) => {
    setError("");
    setStarting(true);
    try {
      await stopScanner();
      setStarting(true);

      // Wait one frame so the container div is visible and has real dimensions
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

      let devices: CameraDevice[] = cameras;
      try {
        const found = await Html5Qrcode.getCameras();
        if (Array.isArray(found) && found.length > 0) {
          devices = found.map((d, i) => ({
            id: d.id,
            label: d.label || `Camera ${i + 1}`,
          }));
          setCameras(devices);
        }
      } catch {
        // getCameras may fail before permission; fall back to facingMode constraint
      }

      // Prefer explicit selection, then back/environment camera, then first available camera
      let targetCamera: string | { facingMode: string } = { facingMode: "environment" };
      if (cameraIdOverride) {
        targetCamera = cameraIdOverride;
        setSelectedCameraId(cameraIdOverride);
      } else if (selectedCameraId && devices.some((d) => d.id === selectedCameraId)) {
        targetCamera = selectedCameraId;
      } else if (devices.length > 0) {
        const rear = devices.find((d) => /back|rear|environment/i.test(d.label));
        const chosen = rear ?? devices[0];
        targetCamera = chosen.id;
        setSelectedCameraId(chosen.id);
      }

      const instance = new Html5Qrcode(elementId);
      scannerRef.current = instance;

      await instance.start(
        targetCamera,
        {
          fps: 12,
          aspectRatio: 1.0,
          qrbox: (viewfinderWidth, viewfinderHeight) => {
            const minEdge = Math.max(140, Math.min(viewfinderWidth, viewfinderHeight));
            const size = Math.floor(minEdge * 0.72);
            return { width: size, height: size };
          },
        },
        handleDecoded,
        () => {
          // ignore per-frame decode misses
        }
      );

      setActive(true);
    } catch (err) {
      await stopScanner();
      const rawMsg = err instanceof Error ? err.message : String(err || "");
      const friendly = /NotAllowedError|Permission/i.test(rawMsg)
        ? "Camera permission was blocked. Allow camera access in your browser bar, or use 'Scan QR Image' below."
        : /NotFoundError|no camera|Overconstrained/i.test(rawMsg)
        ? "No compatible camera found on this device. Use 'Scan QR Image' or paste the Ticket ID below."
        : rawMsg || "Could not start camera scanner. Allow camera permission or use 'Scan QR Image'.";
      setError(friendly);
    } finally {
      setStarting(false);
    }
  };

  const handleFileScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      await stopScanner();
      const instance = new Html5Qrcode(elementId);
      const decoded = await instance.scanFile(file, false);
      try {
        instance.clear();
      } catch {
        // ignore clear
      }
      handleDecoded(decoded);
    } catch {
      setError("No readable QR code found in that image. Try a clearer screenshot of the entry ticket.");
    }
  };

  useEffect(() => {
    return () => {
      void stopScanner();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        {!active ? (
          <button
            type="button"
            disabled={starting}
            onClick={() => void startScanner()}
            className="inline-flex items-center gap-2 bg-arena-orange px-5 py-3 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-carbon-950 hover:bg-arena-orange-hot disabled:opacity-60 cut-btn-sm cursor-pointer"
          >
            <Camera className="h-4 w-4" strokeWidth={2} />
            {starting ? "Starting Camera..." : "Start Camera QR Scanner"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void stopScanner()}
            className="inline-flex items-center gap-2 border border-rose-500/45 bg-rose-500/12 px-5 py-3 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-rose-200 hover:bg-rose-500/20 cut-btn-sm cursor-pointer"
          >
            <CameraOff className="h-4 w-4" strokeWidth={2} />
            Stop Camera
          </button>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileScan}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-2 border border-white/20 bg-carbon-950 px-4 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-primary hover:border-arena-orange hover:text-arena-orange cut-btn-sm cursor-pointer"
        >
          <ImageUp className="h-4 w-4 text-arena-orange" strokeWidth={1.75} />
          Scan QR Image
        </button>

        {cameras.length > 1 && (
          <div className="inline-flex items-center gap-1.5">
            <RefreshCw className="h-3.5 w-3.5 text-ink-muted" />
            <select
              aria-label="Select camera"
              value={selectedCameraId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedCameraId(nextId);
                if (active) void startScanner(nextId);
              }}
              className="border border-white/15 bg-carbon-950 px-2.5 py-2.5 font-mono text-[11px] text-ink-primary focus:border-arena-orange focus:outline-none max-w-[200px]"
            >
              {cameras.map((cam) => (
                <option key={cam.id} value={cam.id}>
                  {cam.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2.5 border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Always mounted with real layout width so html5-qrcode never measures 0x0 */}
      <div
        className={`w-full max-w-md overflow-hidden border border-white/15 bg-carbon-950 ${
          active || starting ? "block" : "h-0 overflow-hidden border-0"
        }`}
      >
        <div id={elementId} className="w-full min-h-[280px]" />
      </div>
    </div>
  );
}
