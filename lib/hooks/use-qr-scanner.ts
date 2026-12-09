"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Detector = { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> };
type DetectorClass = new (options: { formats: string[] }) => Detector;

export type ScannerState = "off" | "starting" | "on" | "denied" | "unsupported";

/**
 * TIX-2: reads a QR code from the back camera. It uses the browser's own BarcodeDetector, which
 * costs no bundle size. Where that is missing (older iPhones), `unsupported` tells the screen to
 * lean on typing the code; a small decoder is added for those phones in step 4.
 */
export function useQrScanner(onCode: (value: string) => void) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const handler = useRef(onCode);
  const [state, setState] = useState<ScannerState>("off");

  useEffect(() => {
    handler.current = onCode;
  });

  const stop = useCallback(() => {
    clearInterval(timer.current);
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    setState("off");
  }, []);

  const start = useCallback(async () => {
    const Detector = (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      setState("unsupported");
      return;
    }
    setState("starting");
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      stream.current = media;
      const element = video.current;
      if (!element) return stop();
      element.srcObject = media;
      await element.play();
      const detector = new Detector({ formats: ["qr_code"] });
      let busy = false;
      timer.current = setInterval(async () => {
        if (busy || element.readyState < 2) return;
        busy = true;
        try {
          const [code] = await detector.detect(element);
          if (code) handler.current(code.rawValue);
        } catch {
          // A frame that cannot be read is skipped.
        } finally {
          busy = false;
        }
      }, 250);
      setState("on");
    } catch {
      setState("denied");
    }
  }, [stop]);

  useEffect(() => stop, [stop]);

  // The ref goes in a tuple of its own so reading `state` is not mistaken for reading the ref.
  return [state, start, video] as const;
}
