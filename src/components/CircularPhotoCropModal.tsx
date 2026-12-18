import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Check, Loader2, Move, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { AppCopy } from '../constants/i18n';
import type { CircularCropSelection } from '../firebase';

interface CircularPhotoCropModalProps {
  file: File | null;
  copy: AppCopy;
  dir?: 'rtl' | 'ltr';
  saving?: boolean;
  onConfirm: (selection: CircularCropSelection) => Promise<void> | void;
  onCancel: () => void;
}

const STAGE_BOX_SIZE = 300;

export default function CircularPhotoCropModal({
  file,
  copy,
  dir,
  saving = false,
  onConfirm,
  onCancel,
}: CircularPhotoCropModalProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(
    null,
  );
  const [centerX, setCenterX] = useState<number>(0.5);
  const [centerY, setCenterY] = useState<number>(0.5);
  const [radiusRatio, setRadiusRatio] = useState<number>(0.42);
  const draggingRef = useRef<{
    active: boolean;
    offsetX: number;
    offsetY: number;
  }>({ active: false, offsetX: 0, offsetY: 0 });
  const stageRef = useRef<HTMLDivElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!file) {
      setImageUrl(null);
      setNaturalSize(null);
      loadedImageRef.current = null;
      return;
    }

    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setNaturalSize(null);
    setCenterX(0.5);
    setCenterY(0.5);
    setRadiusRatio(0.42);

    const img = new Image();
    img.onload = () => {
      loadedImageRef.current = img;
      setNaturalSize({ w: img.width || 1, h: img.height || 1 });
    };
    img.src = url;

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const displayBox = useMemo(() => {
    if (!naturalSize) {
      return { w: STAGE_BOX_SIZE, h: STAGE_BOX_SIZE };
    }
    const aspect = naturalSize.w / Math.max(1, naturalSize.h);
    if (aspect >= 1) {
      return {
        w: STAGE_BOX_SIZE,
        h: Math.max(96, Math.round(STAGE_BOX_SIZE / aspect)),
      };
    }
    return {
      w: Math.max(96, Math.round(STAGE_BOX_SIZE * aspect)),
      h: STAGE_BOX_SIZE,
    };
  }, [naturalSize]);

  const minDisplaySide = Math.min(displayBox.w, displayBox.h);
  const radiusPx = Math.max(
    18,
    Math.min(minDisplaySide / 2, radiusRatio * minDisplaySide),
  );

  const clampedCenterPx = useMemo(() => {
    const rawX = centerX * displayBox.w;
    const rawY = centerY * displayBox.h;
    return {
      x: Math.max(radiusPx, Math.min(displayBox.w - radiusPx, rawX)),
      y: Math.max(radiusPx, Math.min(displayBox.h - radiusPx, rawY)),
    };
  }, [centerX, centerY, displayBox.h, displayBox.w, radiusPx]);

  // Keep live circular preview canvas updated
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    const img = loadedImageRef.current;
    if (!canvas || !img || !naturalSize) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const minNatSide = Math.max(1, Math.min(naturalSize.w, naturalSize.h));
    const natRadius = Math.max(
      12,
      Math.min(minNatSide / 2, radiusRatio * minNatSide),
    );
    const normCx = clampedCenterPx.x / Math.max(1, displayBox.w);
    const normCy = clampedCenterPx.y / Math.max(1, displayBox.h);
    const natCx = Math.max(
      natRadius,
      Math.min(naturalSize.w - natRadius, normCx * naturalSize.w),
    );
    const natCy = Math.max(
      natRadius,
      Math.min(naturalSize.h - natRadius, normCy * naturalSize.h),
    );
    const sSize = Math.max(24, Math.round(natRadius * 2));
    const sx = Math.max(
      0,
      Math.min(naturalSize.w - sSize, Math.round(natCx - natRadius)),
    );
    const sy = Math.max(
      0,
      Math.min(naturalSize.h - sSize, Math.round(natCy - natRadius)),
    );

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, canvas.width, canvas.height);
  }, [
    clampedCenterPx.x,
    clampedCenterPx.y,
    displayBox.h,
    displayBox.w,
    naturalSize,
    radiusRatio,
  ]);

  if (!file || !imageUrl) return null;

  const updateCenterFromLocalCoords = (localX: number, localY: number) => {
    const clampedX = Math.max(radiusPx, Math.min(displayBox.w - radiusPx, localX));
    const clampedY = Math.max(radiusPx, Math.min(displayBox.h - radiusPx, localY));
    setCenterX(clampedX / Math.max(1, displayBox.w));
    setCenterY(clampedY / Math.max(1, displayBox.h));
  };

  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!stageRef.current || saving) return;
    const rect = stageRef.current.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    const dx = localX - clampedCenterPx.x;
    const dy = localY - clampedCenterPx.y;
    const dist = Math.hypot(dx, dy);

    if (dist <= radiusPx) {
      draggingRef.current = {
        active: true,
        offsetX: dx,
        offsetY: dy,
      };
    } else {
      draggingRef.current = {
        active: true,
        offsetX: 0,
        offsetY: 0,
      };
      updateCenterFromLocalCoords(localX, localY);
    }

    try {
      stageRef.current.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
  };

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current.active || !stageRef.current || saving) return;
    const rect = stageRef.current.getBoundingClientRect();
    const localX = e.clientX - rect.left - draggingRef.current.offsetX;
    const localY = e.clientY - rect.top - draggingRef.current.offsetY;
    updateCenterFromLocalCoords(localX, localY);
  };

  const handleStagePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current.active) return;
    draggingRef.current.active = false;
    try {
      stageRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handleConfirm = () => {
    const normX = clampedCenterPx.x / Math.max(1, displayBox.w);
    const normY = clampedCenterPx.y / Math.max(1, displayBox.h);
    onConfirm({
      centerX: normX,
      centerY: normY,
      radiusRatio,
    });
  };

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={copy.cropPhotoTitle}
    >
      <div className="w-full max-w-sm rounded-[28px] bg-white dark:bg-[#202020] text-neutral-900 dark:text-neutral-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-3">
            <canvas
              ref={previewCanvasRef}
              width={88}
              height={88}
              className="h-10 w-10 rounded-full object-cover ring-2 ring-[#2563EB]/40 bg-neutral-200 dark:bg-neutral-800 shrink-0"
            />
            <h3 className="text-base font-bold">{copy.cropPhotoTitle}</h3>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50"
            aria-label={copy.closeBtn}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-center text-neutral-500 dark:text-neutral-400">
            {copy.cropDragHint}
          </p>

          {/* Interactive Photo Stage */}
          <div className="flex items-center justify-center rounded-2xl bg-neutral-950 p-3 select-none">
            <div
              ref={stageRef}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
              style={{ width: displayBox.w, height: displayBox.h }}
              className="relative overflow-hidden touch-none cursor-grab active:cursor-grabbing rounded-lg"
            >
              <img
                src={imageUrl}
                alt={copy.cropPhotoTitle}
                draggable={false}
                className="h-full w-full object-fill pointer-events-none select-none"
              />

              {/* Circular Selection Overlay */}
              <div
                style={{
                  width: radiusPx * 2,
                  height: radiusPx * 2,
                  left: clampedCenterPx.x - radiusPx,
                  top: clampedCenterPx.y - radiusPx,
                  boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.62)',
                }}
                className="pointer-events-none absolute rounded-full ring-2 ring-white shadow-inner flex items-center justify-center"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-black/35 text-white/90">
                  <Move className="h-3.5 w-3.5" />
                </div>
              </div>
            </div>
          </div>

          {/* Circle Size Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-neutral-600 dark:text-neutral-300">
              <span>{copy.cropCircleSizeLabel}</span>
              <span className="tabular-nums">
                {Math.round(radiusRatio * 200)}%
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <ZoomOut className="h-4 w-4 text-neutral-400 shrink-0" />
              <input
                type="range"
                min={0.16}
                max={0.5}
                step={0.01}
                value={radiusRatio}
                onChange={(e) => setRadiusRatio(parseFloat(e.target.value))}
                className="w-full accent-[#2563EB] cursor-pointer"
              />
              <ZoomIn className="h-4 w-4 text-neutral-400 shrink-0" />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={onCancel}
              className="flex-1 rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#2A2A2A] py-3 text-sm font-bold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#333333] disabled:opacity-50 min-h-[46px]"
            >
              {copy.cancel}
            </button>
            <button
              type="button"
              disabled={saving || !naturalSize}
              onClick={handleConfirm}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#2563EB] py-3 text-sm font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-50 min-h-[46px]"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              <span>{copy.saveBtn}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
