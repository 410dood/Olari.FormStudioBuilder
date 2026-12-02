/* Topaz signature pad (SigWeb) for the guided signing turn (v0.16.1).
 *
 * The same helpers as the PDF form widget (mendix.PdfTemplateDesigner,
 * PdfTemplateDesigner.tsx "walk11"), so both kinds of form use the pad the
 * same way: staff start the walk on a computer, click "Use signature pad",
 * the signer signs on the pad, staff click "Take from pad" and the ink lands
 * in the drawing box. Phones and tablets never load or probe SigWeb.
 */
import { useCallback, useEffect, useState } from "react";

/** Where the SigWeb client script is served (the PDF form pages use the same). */
export const SIGWEB_SCRIPT_URL = "/resources/SigWebTablet.js";

/** A soft notice, not an error: the form stays usable without a pad. */
export const SIGWEB_NO_PAD_MESSAGE =
  "No signature pad detected. You can still fill out this form. To capture a signature, plug in the Topaz pad, make sure SigWeb is running, and allow the browser's connection prompt if one appears.";

const SIGWEB_CAPTURE_FUNCTION_CANDIDATES = [
  "GetSigImageB64",
  "GetSigImageBase64",
  "GetSigImage"
];

type SigWebCaptureFunction = (...args: unknown[]) => unknown;

function loadExternalScript(scriptSrc: string): Promise<void> {
  if (typeof document === "undefined") {
    return Promise.reject(new Error("Document is not available."));
  }
  const existing = document.querySelector(
    `script[src="${scriptSrc}"]`
  ) as HTMLScriptElement | null;
  if (existing) {
    if (existing.dataset && existing.dataset.loaded === "true") {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const handleLoad = (): void => {
        existing.removeEventListener("load", handleLoad);
        existing.removeEventListener("error", handleError);
        resolve();
      };
      const handleError = (): void => {
        existing.removeEventListener("load", handleLoad);
        existing.removeEventListener("error", handleError);
        reject(new Error(`Failed to load script from ${scriptSrc}.`));
      };
      existing.addEventListener("load", handleLoad);
      existing.addEventListener("error", handleError);
    });
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = scriptSrc;
    script.async = true;
    script.onload = () => {
      script.dataset.loaded = "true";
      resolve();
    };
    script.onerror = () =>
      reject(new Error(`Failed to load script from ${scriptSrc}.`));
    document.head.appendChild(script);
  });
}

function resolveSigWebCaptureFunction(
  globalObject: any
): SigWebCaptureFunction | undefined {
  for (const functionName of SIGWEB_CAPTURE_FUNCTION_CANDIDATES) {
    const candidate = globalObject?.[functionName];
    if (typeof candidate === "function") {
      return candidate.bind(globalObject);
    }
  }
  return undefined;
}

function extractStringFromUnknown(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  if (!value || typeof value !== "object") {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  for (const key of ["value", "dataUrl", "imageData", "signature", "result", "data"]) {
    const extracted = extractStringFromUnknown(record[key]);
    if (extracted) {
      return extracted;
    }
  }
  return undefined;
}

function normalizeSignatureImageDataUrl(value: string): string | undefined {
  const trimmed = value.trim().replace(/^['"]|['"]$/g, "");
  if (!trimmed) {
    return undefined;
  }
  if (/^data:image\//i.test(trimmed)) {
    return trimmed;
  }
  if (/^image\/\w+;base64,/i.test(trimmed)) {
    return `data:${trimmed}`;
  }
  const commaIndex = trimmed.indexOf(",");
  const candidateBase64 =
    commaIndex >= 0 && /base64/i.test(trimmed.slice(0, commaIndex))
      ? trimmed.slice(commaIndex + 1)
      : trimmed;
  const normalizedBase64 = candidateBase64.replace(/\s+/g, "");
  if (/^[A-Za-z0-9+/=]+$/.test(normalizedBase64)) {
    return `data:image/png;base64,${normalizedBase64}`;
  }
  return undefined;
}

function getSigWebNumericValue(
  globalObject: any,
  functionName: string
): number | undefined {
  const fn = globalObject?.[functionName];
  if (typeof fn !== "function") {
    return undefined;
  }
  try {
    const value = Number(fn());
    return Number.isFinite(value) ? value : undefined;
  } catch (_error) {
    return undefined;
  }
}

function callOptionalSigWebFunction(
  globalObject: any,
  functionName: string,
  ...args: unknown[]
): void {
  const fn = globalObject?.[functionName];
  if (typeof fn !== "function") {
    return;
  }
  try {
    fn(...args);
  } catch (_error) {
    // optional SigWeb helpers vary by device and driver
  }
}

/** Phones and tablets (no hover, coarse pointer) never have a Topaz pad. */
export function isTouchOnlyDevice(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return window.matchMedia("(hover: none) and (pointer: coarse)").matches;
  } catch (_error) {
    return false;
  }
}

function activateSigWebTablet(globalObject: any): string | undefined {
  if (!resolveSigWebCaptureFunction(globalObject)) {
    return "SigWeb capture function was not found. Verify that SigWebTablet.js is loaded.";
  }
  const setTabletState = globalObject?.SetTabletState;
  if (typeof setTabletState === "function") {
    try {
      setTabletState(1);
    } catch (_error) {
      return "The signature pad software (SigWeb) is installed but could not start. Please restart the SigWeb service, or contact support if the problem continues.";
    }
  }
  const tabletState = getSigWebNumericValue(globalObject, "GetTabletState");
  if (tabletState !== undefined && tabletState !== 1) {
    return SIGWEB_NO_PAD_MESSAGE;
  }
  return undefined;
}

function deactivateSigWebTablet(globalObject: any): void {
  callOptionalSigWebFunction(globalObject, "SetTabletState", 0);
}

function clearSigWebTablet(globalObject: any): void {
  callOptionalSigWebFunction(globalObject, "ClearTablet");
  callOptionalSigWebFunction(globalObject, "ClearSigWindow", 1);
  callOptionalSigWebFunction(globalObject, "ClearSigWindow", 0);
}

function applySigWebImageDefaults(globalObject: any): void {
  callOptionalSigWebFunction(globalObject, "SetSigCompressionMode", 1);
  callOptionalSigWebFunction(globalObject, "SetImageXSize", 500);
  callOptionalSigWebFunction(globalObject, "SetImageYSize", 120);
  callOptionalSigWebFunction(globalObject, "SetImagePenWidth", 4);
}

/** Any image as a PNG whose near-white pixels are clear, so it sits on the form like a drawing. */
function padImageToInkPng(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth || 500;
        canvas.height = image.naturalHeight || 120;
        const context = canvas.getContext("2d");
        if (!context) {
          resolve(dataUrl);
          return;
        }
        context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        const data = pixels.data;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] > 235 && data[i + 1] > 235 && data[i + 2] > 235) {
            data[i + 3] = 0;
          }
        }
        context.putImageData(pixels, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      } catch (_error) {
        resolve(dataUrl);
      }
    };
    image.onerror = () => resolve(dataUrl);
    image.src = dataUrl;
  });
}

function captureSignatureFromSigWeb(
  captureFunction: SigWebCaptureFunction
): Promise<string | undefined> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result?: unknown): void => {
      if (settled) {
        return;
      }
      settled = true;
      const extracted = extractStringFromUnknown(result);
      resolve(extracted ? normalizeSignatureImageDataUrl(extracted) : undefined);
    };
    const timeoutId = setTimeout(() => finish(undefined), 2000);
    try {
      captureFunction((result: unknown) => {
        clearTimeout(timeoutId);
        finish(result);
      });
    } catch (_error) {
      clearTimeout(timeoutId);
      finish(undefined);
    }
  });
}

export type PadTarget = "" | "signature" | "initials";

export interface TurnPad {
  /** true when the pad buttons are shown (staff-started walk, not a phone or tablet) */
  offered: boolean;
  /** the box the pad is signing for; "" = pad off */
  target: PadTarget;
  note: string | null;
  /** "Use signature pad" when off, "Take from pad" while armed for this box */
  press: (target: "signature" | "initials") => void;
  /** pad off and its note gone (the drawing step closed) */
  reset: () => void;
}

/** The pad in the drawing step of the turn. `setInk` receives the pad's ink for a box. */
export function useTurnPad(
  enabled: boolean,
  setInk: (target: "signature" | "initials", ink: string) => void
): TurnPad {
  const [target, setTarget] = useState<PadTarget>("");
  const [note, setNote] = useState<string | null>(null);
  const offered = enabled && typeof window !== "undefined" && !isTouchOnlyDevice();

  const stop = useCallback((): void => {
    if (typeof window !== "undefined") {
      try {
        clearSigWebTablet(window as any);
        deactivateSigWebTablet(window as any);
      } catch (_error) {
        // the pad may already be gone
      }
    }
    setTarget("");
  }, []);

  const arm = useCallback((next: "signature" | "initials"): void => {
    const globalObject = window as any;
    const start = (): void => {
      const problem = activateSigWebTablet(globalObject);
      if (problem) {
        setTarget("");
        setNote(problem);
        return;
      }
      clearSigWebTablet(globalObject);
      setTarget(next);
      setNote(
        next === "signature"
          ? "Sign on the pad, then click Take from pad."
          : "Write your initials on the pad, then click Take from pad."
      );
    };
    if (resolveSigWebCaptureFunction(globalObject)) {
      start();
      return;
    }
    setNote("Looking for the signature pad...");
    loadExternalScript(SIGWEB_SCRIPT_URL)
      .then(() => {
        if (resolveSigWebCaptureFunction(globalObject)) {
          start();
        } else {
          setNote(SIGWEB_NO_PAD_MESSAGE);
        }
      })
      .catch(() => setNote(SIGWEB_NO_PAD_MESSAGE));
  }, []);

  const take = useCallback(async (): Promise<void> => {
    if (!target || typeof window === "undefined") {
      return;
    }
    const globalObject = window as any;
    const captureFunction = resolveSigWebCaptureFunction(globalObject);
    const points = getSigWebNumericValue(globalObject, "NumberOfTabletPoints");
    if (!captureFunction || (points !== undefined && points <= 0)) {
      setNote("Nothing on the pad yet. Sign on the pad first, then click Take from pad.");
      return;
    }
    applySigWebImageDefaults(globalObject);
    const captured = await captureSignatureFromSigWeb(captureFunction);
    if (!captured) {
      setNote("The pad returned no signature. Sign on the pad again, then click Take from pad.");
      return;
    }
    const ink = await padImageToInkPng(captured);
    setInk(target, ink);
    stop();
    setNote(null);
  }, [target, setInk, stop]);

  const press = useCallback(
    (which: "signature" | "initials"): void => {
      if (target === which) {
        void take();
      } else {
        arm(which);
      }
    },
    [target, take, arm]
  );

  const reset = useCallback((): void => {
    stop();
    setNote(null);
  }, [stop]);

  // the turn went away: switch the pad off
  useEffect(
    () => () => {
      if (typeof window !== "undefined") {
        try {
          deactivateSigWebTablet(window as any);
        } catch (_error) {
          // ignore
        }
      }
    },
    []
  );

  return { offered, target, note, press, reset };
}
