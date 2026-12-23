"use client";

import { useEffect, useRef, useState } from "react";
import { X, ZoomIn, ZoomOut, Check } from "lucide-react";
import { Spinner } from "./Spinner";

interface ImageCropperModalProps {
  imageSrc: string;
  lang: "bn" | "en";
  saving: boolean;
  onCancel: () => void;
  onConfirm: (croppedDataUrl: string) => void;
}

const PREVIEW_SIZE = 240;
const OUTPUT_SIZE = 256;

export function ImageCropperModal({
  imageSrc,
  lang,
  saving,
  onCancel,
  onConfirm,
}: ImageCropperModalProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      setNatural({ w: img.width, h: img.height });
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      imgRef.current = img;
    };
    img.src = imageSrc;
  }, [imageSrc]);

  const baseScale =
    natural.w > 0 && natural.h > 0
      ? Math.max(PREVIEW_SIZE / natural.w, PREVIEW_SIZE / natural.h)
      : 1;
  const totalScale = baseScale * zoom;
  const dispW = natural.w * totalScale;
  const dispH = natural.h * totalScale;

  const clampOffset = (x: number, y: number) => {
    const maxX = Math.max(0, (dispW - PREVIEW_SIZE) / 2);
    const maxY = Math.max(0, (dispH - PREVIEW_SIZE) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: offset.x,
      oy: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset(clampOffset(dragStartRef.current.ox + dx, dragStartRef.current.oy + dy));
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const handleZoomChange = (nextZoom: number) => {
    setZoom(nextZoom);
    // Re-clamp offset smoothly when zooming out
    const nextScale = baseScale * nextZoom;
    const maxX = Math.max(0, (natural.w * nextScale - PREVIEW_SIZE) / 2);
    const maxY = Math.max(0, (natural.h * nextScale - PREVIEW_SIZE) / 2);
    setOffset((prev) => ({
      x: Math.max(-maxX, Math.min(maxX, prev.x)),
      y: Math.max(-maxY, Math.min(maxY, prev.y)),
    }));
  };

  const handleConfirm = () => {
    const img = imgRef.current;
    if (!img || natural.w === 0) return;

    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const ratio = OUTPUT_SIZE / PREVIEW_SIZE;
    const drawW = dispW * ratio;
    const drawH = dispH * ratio;
    const drawX = (OUTPUT_SIZE - drawW) / 2 + offset.x * ratio;
    const drawY = (OUTPUT_SIZE - drawH) / 2 + offset.y * ratio;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    onConfirm(canvas.toDataURL("image/jpeg", 0.86));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 no-print">
      <div className="card-surface w-full max-w-sm p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#14271e]">
            {lang === "bn" ? "ছবি ক্রপ করুন" : "Crop Profile Photo"}
          </h3>
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="rounded p-1 text-[#5b665f] hover:bg-[#f1f4f0] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-[#5b665f]">
          {lang === "bn"
            ? "ছবিটি টেনে সঠিক স্থানে আনুন এবং জুম স্লাইডার ব্যবহার করুন।"
            : "Drag the photo to position it and use the slider to zoom."}
        </p>

        {/* Crop Viewport */}
        <div className="flex justify-center">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ width: PREVIEW_SIZE, height: PREVIEW_SIZE }}
            className="relative overflow-hidden rounded-full border-2 border-[#14452f] bg-[#111915] touch-none select-none cursor-grab active:cursor-grabbing"
          >
            {natural.w > 0 && (
              <img
                src={imageSrc}
                alt="Crop preview"
                draggable={false}
                style={{
                  width: dispW,
                  height: dispH,
                  left: (PREVIEW_SIZE - dispW) / 2 + offset.x,
                  top: (PREVIEW_SIZE - dispH) / 2 + offset.y,
                }}
                className="pointer-events-none absolute max-w-none"
              />
            )}
          </div>
        </div>

        {/* Zoom Slider */}
        <div className="flex items-center gap-2.5 px-2">
          <ZoomOut className="h-4 w-4 text-[#5b665f] shrink-0" />
          <input
            type="range"
            min="1"
            max="3"
            step="0.05"
            value={zoom}
            onChange={(e) => handleZoomChange(Number(e.target.value))}
            className="w-full accent-[#14452f] cursor-pointer"
          />
          <ZoomIn className="h-4 w-4 text-[#5b665f] shrink-0" />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="btn-outline px-4 py-2 text-xs cursor-pointer"
          >
            {lang === "bn" ? "বাতিল" : "Cancel"}
          </button>
          <button
            type="button"
            disabled={saving || natural.w === 0}
            onClick={handleConfirm}
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-60 cursor-pointer"
          >
            {saving ? <Spinner className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
            {saving
              ? lang === "bn"
                ? "আপলোড হচ্ছে..."
                : "Saving..."
              : lang === "bn"
              ? "সংরক্ষণ করুন"
              : "Save Photo"}
          </button>
        </div>
      </div>
    </div>
  );
}
