"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Camera, CameraOff, AlertCircle } from "lucide-react";

interface QrScannerProps {
  onScan: (decodedText: string) => void;
}

export function QrScanner({ onScan }: QrScannerProps) {
  const reactId = useId().replace(/:/g, "");
  const elementId = `sen-qr-reader-${reactId}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [active, setActive] = useState(false);
  const [error, setError] = useState("");
  const lastScanRef = useRef<string>("");

  const stopScanner = async () => {
    const inst = scannerRef.current;
    scannerRef.current = null;
    if (inst) {
      try {
        if (inst.isScanning) {
          await inst.stop();
        }
        inst.clear();
      } catch {
        // ignore teardown errors
      }
    }
    setActive(false);
  };

  const startScanner = async () => {
    setError("");
    lastScanRef.current = "";
    try {
      await stopScanner();
      const instance = new Html5Qrcode(elementId);
      scannerRef.current = instance;
      setActive(true);
      await instance.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          if (decodedText && decodedText !== lastScanRef.current) {
            lastScanRef.current = decodedText;
            onScan(decodedText);
          }
        },
        () => {
          // ignore per-frame decode misses
        }
      );
    } catch (err) {
      setActive(false);
      setError(
        err instanceof Error
          ? err.message
          : "Camera permission denied or no camera detected. Use HTTPS or paste the Ticket ID below."
      );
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
      <div className="flex flex-wrap items-center gap-3">
        {!active ? (
          <button
            type="button"
            onClick={startScanner}
            className="inline-flex items-center gap-2 bg-arena-orange px-5 py-3 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-carbon-950 hover:bg-arena-orange-hot cut-btn-sm cursor-pointer"
          >
            <Camera className="h-4 w-4" strokeWidth={2} />
            Start Camera QR Scanner
          </button>
        ) : (
          <button
            type="button"
            onClick={stopScanner}
            className="inline-flex items-center gap-2 border border-rose-500/45 bg-rose-500/12 px-5 py-3 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-rose-200 hover:bg-rose-500/20 cut-btn-sm cursor-pointer"
          >
            <CameraOff className="h-4 w-4" strokeWidth={2} />
            Stop Camera
          </button>
        )}
        <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink-muted">
          Point at student&apos;s ticket QR code
        </span>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div
        id={elementId}
        className={`w-full max-w-md overflow-hidden border border-white/15 bg-carbon-950 ${
          active ? "min-h-[260px]" : "hidden"
        }`}
      />
    </div>
  );
}
