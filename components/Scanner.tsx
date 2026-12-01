"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Dict } from "@/lib/i18n/de";
import type { Locale } from "@/lib/i18n/config";
import { consentStore, pending, profileStore, scanCache } from "@/lib/client/store";
import { prepareImage } from "@/lib/client/image";
import { scanSign, ScanError, type ScanErrorCode } from "@/lib/client/api";
import { track } from "@/lib/client/track";
import { geohash } from "@/lib/client/geo";
import { evaluate } from "@/lib/rules/evaluate";
import { Icon } from "./Icon";

type Phase = "camera" | "preview" | "analyzing" | "error";

interface Props {
  lang: Locale;
  t: Pick<Dict, "scan" | "errors" | "common">;
}

/** Location is only attached when the user consented AND already granted permission (never prompts here). */
async function quietGeohash(): Promise<string | undefined> {
  if (!consentStore.read()?.location || !navigator.permissions) return;
  try {
    const p = await navigator.permissions.query({ name: "geolocation" });
    if (p.state !== "granted") return;
    const pos = await new Promise<GeolocationPosition>((res, rej) =>
      navigator.geolocation.getCurrentPosition(res, rej, { timeout: 3000, maximumAge: 60_000 }),
    );
    return geohash(pos.coords.latitude, pos.coords.longitude, 7);
  } catch {
    return;
  }
}

export function Scanner({ lang, t }: Props) {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  // A photo picked on Home is handed over in memory; peek during init, clear after mount.
  const [initial] = useState<Blob | null>(() => (typeof window === "undefined" ? null : pending.peek()));
  const [phase, setPhase] = useState<Phase>(initial ? "preview" : "camera");
  const [camError, setCamError] = useState(false);
  const [blob, setBlob] = useState<Blob | null>(initial);
  const [rotation, setRotation] = useState(0);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<ScanErrorCode | null>(null);
  const source = useRef<"camera" | "upload">(initial ? "upload" : "camera");
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);

  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  const stopCamera = useCallback(() => {
    stream.current?.getTracks().forEach((tr) => tr.stop());
    stream.current = null;
  }, []);

  const startCamera = useCallback(() => {
    const md = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
    const request = md?.getUserMedia
      ? md.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        })
      : Promise.reject(new Error("unsupported"));
    return request.then(
      (s) => {
        stream.current = s;
        if (video.current) {
          video.current.srcObject = s;
          return video.current.play().catch(() => {});
        }
      },
      () => setCamError(true),
    );
  }, []);

  const takePhoto = useCallback(
    (b: Blob, from: "camera" | "upload") => {
      stopCamera();
      source.current = from;
      setBlob(b);
      setRotation(0);
      setPhase("preview");
    },
    [stopCamera],
  );

  useEffect(() => {
    pending.take();
    if (!initial) void startCamera();
    return stopCamera;
  }, [initial, startCamera, stopCamera]);

  const capture = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return fileInput.current?.click();
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    c.toBlob((b) => b && takePhoto(b, "camera"), "image/jpeg", 0.92);
  };

  const retake = () => {
    setCamError(false);
    setBlob(null);
    setError(null);
    setPhase("camera");
    void startCamera();
  };

  const analyze = async () => {
    if (!blob) return;
    setPhase("analyzing");
    setError(null);
    setStep(0);
    const timers = [setTimeout(() => setStep(1), 700), setTimeout(() => setStep(2), 1800)];
    track("scan_started", { source: source.current });
    try {
      const [{ dataUrl, preview }, gh] = await Promise.all([prepareImage(blob, rotation), quietGeohash()]);
      const res = await scanSign(dataUrl, lang, gh);
      const v = evaluate(res.reading, new Date(), profileStore.read());
      track(
        "scan_completed",
        {
          status: v.status,
          kind: res.reading.kind,
          signCodes: res.reading.signs.map((s) => s.code).filter((c): c is string => !!c).slice(0, 10),
          confidence: res.reading.confidence,
          personalised: v.personalised,
          latencyMs: res.latencyMs,
        },
        gh,
      );
      scanCache.set({ id: res.id, reading: res.reading, createdAt: new Date().toISOString(), image: preview });
      router.replace(`/${lang}/result/${res.id}`);
    } catch (e) {
      const code: ScanErrorCode = e instanceof ScanError ? e.code : "invalid_image";
      track("scan_failed", { code });
      setError(code);
      setPhase("error");
    } finally {
      timers.forEach(clearTimeout);
    }
  };

  return (
    <div className="cam">
      {phase === "camera" && (
        <>
          <video ref={video} playsInline muted autoPlay />
          {!camError && <div className="frame" aria-hidden />}
        </>
      )}
      {phase !== "camera" && url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="still" style={{ transform: `rotate(${rotation}deg)`, transition: "transform .2s" }} />
      )}
      {phase === "analyzing" && <div className="scanline" aria-hidden />}

      <div className="bar">
        <Link href={`/${lang}`} className="btn btn--icon btn--light" aria-label={t.common.close} onClick={stopCamera}>
          <Icon.Close size={18} />
        </Link>
        {phase === "camera" && <span className="small" style={{ color: "#fff" }}>{camError ? "" : t.scan.hint}</span>}
        <span style={{ width: 40 }} />
      </div>

      <div className="bottom">
        {phase === "camera" && (
          <>
            {camError && (
              <p className="center" style={{ margin: 0, maxWidth: 300 }}>
                {t.scan.noCamera}
              </p>
            )}
            <div className="row" style={{ width: "100%", justifyContent: "space-between", maxWidth: 360 }}>
              <button className="btn btn--icon btn--light" aria-label={t.scan.upload} onClick={() => fileInput.current?.click()}>
                <Icon.Upload size={18} />
              </button>
              <button className="shutter" aria-label={t.scan.capture} onClick={capture} />
              <span style={{ width: 40 }} />
            </div>
          </>
        )}

        {phase === "preview" && (
          <div className="stack" style={{ width: "100%", maxWidth: 420 }}>
            <div className="row" style={{ justifyContent: "center", gap: 10 }}>
              <button className="btn btn--soft btn--light" onClick={retake}>
                <Icon.Camera size={18} /> {t.scan.retake}
              </button>
              <button className="btn btn--soft btn--light" onClick={() => setRotation((r) => (r + 90) % 360)}>
                <Icon.Rotate size={18} /> {t.scan.rotate}
              </button>
            </div>
            <button className="btn btn--primary" style={{ background: "#fff", color: "var(--ink)" }} onClick={analyze}>
              <Icon.Sparkle size={16} /> {t.scan.analyze}
            </button>
          </div>
        )}

        {phase === "analyzing" && (
          <ul className="steps" aria-live="polite">
            {t.scan.steps.map((s, i) => (
              <li key={s} data-on={i <= step}>
                <span className="dot" /> {s}
              </li>
            ))}
          </ul>
        )}

        {phase === "error" && error && (
          <div className="stack center" style={{ width: "100%", maxWidth: 420 }}>
            <strong style={{ fontSize: 18 }}>{t.errors.title}</strong>
            <p style={{ margin: 0 }}>{t.errors[error] ?? t.errors.server_error}</p>
            <div className="row" style={{ gap: 10 }}>
              <button className="btn btn--soft btn--light grow" onClick={retake}>{t.scan.retake}</button>
              {error !== "rate_limited" && error !== "capacity" && (
                <button className="btn btn--primary grow" style={{ background: "#fff", color: "var(--ink)", width: "auto" }} onClick={analyze}>
                  {t.errors.retry}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) takePhoto(f, "upload");
          e.target.value = "";
        }}
      />
    </div>
  );
}
