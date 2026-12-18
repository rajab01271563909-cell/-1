import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  QrCode,
  RefreshCw,
  ScanLine,
  SwitchCamera,
} from 'lucide-react';
import type { AppCopy } from '../constants/i18n';
import type { AppTransferBundle, UserSessionProfile } from '../types/chat';

interface QrTransferViewProps {
  mode: 'show' | 'scan';
  transferKind?: 'app' | 'account';
  allowModeSwitch?: boolean;
  isFullAccountTransfer?: boolean;
  copy: AppCopy;
  userProfile: UserSessionProfile;
  conversationsCount: number;
  projectsCount: number;
  onBuildBundle: (kind?: 'app' | 'account') => AppTransferBundle;
  onImportBundle: (bundle: AppTransferBundle) => Promise<void>;
  onCompleteClose?: () => void;
}

function normalizeTransferDigits(raw: string): string {
  return raw
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

export function parseTransferTarget(
  rawText: string,
): { token: string; origin?: string } | null {
  const trimmed = normalizeTransferDigits(rawText).trim();
  if (!trimmed) return null;
  if (/^[A-Za-z0-9]{7}$/.test(trimmed)) {
    return { token: trimmed.toUpperCase() };
  }
  if (/^[A-Za-z0-9_-]{20,64}$/.test(trimmed)) {
    return { token: trimmed };
  }
  try {
    const parsedUrl = new URL(trimmed);
    const token = (
      parsedUrl.searchParams.get('account_transfer') ||
      parsedUrl.searchParams.get('transfer') ||
      ''
    ).trim();
    if (/^[A-Za-z0-9_-]{20,64}$/.test(token)) {
      return { token, origin: parsedUrl.origin };
    }
  } catch {
    const match = trimmed.match(
      /[?&](?:account_transfer|transfer)=([A-Za-z0-9_-]{20,64})/,
    );
    if (match?.[1]) {
      return { token: match[1] };
    }
  }
  return null;
}

export async function fetchTransferBundleByTarget(target: {
  token: string;
  origin?: string;
}): Promise<AppTransferBundle> {
  const endpoints = [`/api/transfer/claim/${encodeURIComponent(target.token)}`];
  if (
    target.origin &&
    typeof window !== 'undefined' &&
    target.origin !== window.location.origin
  ) {
    endpoints.push(
      `${target.origin}/api/transfer/claim/${encodeURIComponent(target.token)}`,
    );
  }

  let lastError = 'تعذر العثور على بيانات النقل أو انتهت صلاحيتها.';
  for (const url of endpoints) {
    try {
      const resp = await fetch(url);
      const data = (await resp.json().catch(() => ({}))) as {
        bundle?: AppTransferBundle;
        error?: string;
      };
      if (resp.ok && data?.bundle) {
        return data.bundle;
      }
      if (data?.error) {
        lastError = data.error;
      }
    } catch {
      // Try next endpoint if available
    }
  }
  throw new Error(lastError);
}

function playTransferChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.11);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
    osc.onended = () => ctx.close().catch(() => {});
  } catch {
    // Ignore audio feedback errors
  }
}

const APP_QR_LOGO_SRC = '/assets/aistudio/1000006148_under1mb_6dedbae0.png';

function loadBrowserImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load QR center logo'));
    img.src = src;
  });
}

function buildBlackMonochromeIconCanvas(
  logoImg: HTMLImageElement,
  targetSize: number,
): HTMLCanvasElement {
  const iconCanvas = document.createElement('canvas');
  iconCanvas.width = targetSize;
  iconCanvas.height = targetSize;
  const ictx = iconCanvas.getContext('2d');
  if (!ictx) return iconCanvas;

  ictx.drawImage(logoImg, 0, 0, targetSize, targetSize);
  ictx.globalCompositeOperation = 'source-in';
  ictx.fillStyle = '#000000';
  ictx.fillRect(0, 0, targetSize, targetSize);
  ictx.globalCompositeOperation = 'source-over';
  return iconCanvas;
}

async function renderQrWithCenterLogo(
  url: string,
  transferKind: 'app' | 'account',
): Promise<string> {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;

  const isAccountQr = transferKind === 'account';

  await QRCode.toCanvas(canvas, url, {
    width: size,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: isAccountQr ? '#000000' : '#1D4ED8',
      light: '#FFFFFF',
    },
  });

  try {
    const logoImg = await loadBrowserImage(APP_QR_LOGO_SRC);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const center = size / 2;

      if (isAccountQr) {
        // Pure black icon seamlessly merged with the black QR code (no white circle/glow)
        const logoSize = Math.round(size * 0.22);
        const blackIcon = buildBlackMonochromeIconCanvas(logoImg, logoSize);
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.drawImage(
          blackIcon,
          center - logoSize / 2,
          center - logoSize / 2,
          logoSize,
          logoSize,
        );
        ctx.restore();
      } else {
        // Distinct royal-blue App QR keeps full-color crisp app icon
        const logoSize = size * 0.24;
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.shadowColor = 'rgba(255, 255, 255, 0.98)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        ctx.drawImage(
          logoImg,
          center - logoSize / 2,
          center - logoSize / 2,
          logoSize,
          logoSize,
        );
        ctx.restore();
      }
    }
  } catch {
    // Fallback cleanly to plain QR if logo asset fails to decode
  }

  return canvas.toDataURL('image/png');
}

async function openQrCameraStream(
  preferredFacing: 'environment' | 'user',
): Promise<MediaStream> {
  const mediaDevices = navigator.mediaDevices;
  if (!mediaDevices?.getUserMedia) {
    throw new Error('getUserMedia unavailable');
  }

  const alternateFacing = preferredFacing === 'environment' ? 'user' : 'environment';
  const attempts: MediaStreamConstraints[] = [
    { video: { facingMode: { ideal: preferredFacing } }, audio: false },
    { video: { facingMode: { ideal: alternateFacing } }, audio: false },
    { video: true, audio: false },
  ];

  let lastErr: unknown;
  for (const constraints of attempts) {
    try {
      return await mediaDevices.getUserMedia(constraints);
    } catch (err) {
      lastErr = err;
    }
  }

  if (typeof mediaDevices.enumerateDevices === 'function') {
    const devices = await mediaDevices.enumerateDevices().catch(() => []);
    const cameras = devices.filter((d) => d.kind === 'videoinput');
    for (const cam of cameras) {
      if (!cam.deviceId) continue;
      try {
        return await mediaDevices.getUserMedia({
          video: { deviceId: { exact: cam.deviceId } },
          audio: false,
        });
      } catch (err) {
        lastErr = err;
      }
    }
  }

  throw lastErr ?? new Error('Camera unavailable');
}

export default function QrTransferView({
  mode,
  transferKind = 'app',
  allowModeSwitch = false,
  isFullAccountTransfer = false,
  copy,
  userProfile,
  conversationsCount,
  projectsCount,
  onBuildBundle,
  onImportBundle,
  onCompleteClose,
}: QrTransferViewProps) {
  const [activeMode, setActiveMode] = useState<'show' | 'scan'>(mode);

  useEffect(() => {
    setActiveMode(mode);
  }, [mode]);

  // Sender QR state
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [transferUrl, setTransferUrl] = useState<string>('');
  const [transferToken, setTransferToken] = useState<string>('');
  const [shortCode, setShortCode] = useState<string>('');
  const [expiresAt, setExpiresAt] = useState<number>(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [generatingQr, setGeneratingQr] = useState<boolean>(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const [sentToSecondPhone, setSentToSecondPhone] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // Scanner state
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>(
    'environment',
  );
  const [cameraReady, setCameraReady] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [importing, setImporting] = useState<boolean>(false);
  const [importSuccess, setImportSuccess] = useState<boolean>(false);
  const [scanError, setScanError] = useState<string | null>(null);

  // 7-box code entry state
  const [codeBoxes, setCodeBoxes] = useState<string[]>(() =>
    Array.from({ length: 7 }, () => ''),
  );
  const codeInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanLoopRef = useRef<number | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const processingScanRef = useRef<boolean>(false);
  const scannerSessionRef = useRef<number>(0);

  const generateTransferQr = useCallback(async () => {
    setGeneratingQr(true);
    setQrError(null);
    setSentToSecondPhone(false);
    try {
      const bundle = onBuildBundle(transferKind);
      const resp = await fetch('/api/transfer/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bundle, kind: transferKind }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        token?: string;
        shortCode?: string;
        expiresAt?: number;
        error?: string;
      };
      if (!resp.ok || !data.token) {
        throw new Error(data.error || 'تعذر إنشاء رمز النقل حالياً.');
      }

      const paramName =
        transferKind === 'account' ? 'account_transfer' : 'transfer';
      const url = `${window.location.origin}/?${paramName}=${encodeURIComponent(data.token)}`;
      const qrImg = await renderQrWithCenterLogo(url, transferKind);
      const fallbackTtl =
        transferKind === 'account' ? 60 * 1000 : 15 * 60 * 1000;
      const targetExpires = data.expiresAt || Date.now() + fallbackTtl;
      setTransferToken(data.token);
      setShortCode((data.shortCode || '').toUpperCase());
      setTransferUrl(url);
      setQrDataUrl(qrImg);
      setExpiresAt(targetExpires);
      setRemainingSeconds(
        Math.max(0, Math.ceil((targetExpires - Date.now()) / 1000)),
      );
    } catch (err) {
      setQrError(
        err instanceof Error ? err.message : 'تعذر تجهيز باركود النقل.',
      );
    } finally {
      setGeneratingQr(false);
    }
  }, [onBuildBundle, transferKind]);

  // Create initial QR immediately when viewing "show" tab
  useEffect(() => {
    if (activeMode === 'show' && !qrDataUrl && !generatingQr) {
      generateTransferQr();
    }
  }, [activeMode, qrDataUrl, generatingQr, generateTransferQr]);

  // Live countdown timer for active QR
  useEffect(() => {
    if (!expiresAt) return;
    const tick = () => {
      const secs = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      setRemainingSeconds(secs);
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [expiresAt]);

  const isQrExpired = Boolean(
    expiresAt > 0 && remainingSeconds === 0 && !sentToSecondPhone,
  );

  // Poll status while QR is visible and active
  useEffect(() => {
    if (
      activeMode !== 'show' ||
      !transferToken ||
      sentToSecondPhone ||
      isQrExpired
    ) {
      return;
    }
    const timer = window.setInterval(async () => {
      try {
        const resp = await fetch(
          `/api/transfer/status/${encodeURIComponent(transferToken)}`,
        );
        if (!resp.ok) return;
        const data = (await resp.json()) as {
          claimed?: boolean;
          expired?: boolean;
        };
        if (data?.claimed) {
          setSentToSecondPhone(true);
          playTransferChime();
        } else if (data?.expired) {
          setRemainingSeconds(0);
          setExpiresAt(Date.now() - 1000);
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 2000);
    return () => window.clearInterval(timer);
  }, [activeMode, transferToken, sentToSecondPhone, isQrExpired]);

  const stopCamera = useCallback(() => {
    if (scanLoopRef.current !== null) {
      window.clearInterval(scanLoopRef.current);
      scanLoopRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const handleDecodedString = useCallback(
    async (decoded: string) => {
      if (processingScanRef.current) return;
      const target = parseTransferTarget(decoded);
      if (!target) {
        setScanError(copy.qrInvalidCodeError);
        return;
      }

      processingScanRef.current = true;
      setScanError(null);
      setImporting(true);
      playTransferChime();
      stopCamera();

      try {
        const bundle = await fetchTransferBundleByTarget(target);
        await onImportBundle(bundle);
        setImportSuccess(true);
        if (onCompleteClose) {
          window.setTimeout(() => {
            onCompleteClose();
          }, 1600);
        }
      } catch (err) {
        setScanError(
          err instanceof Error ? err.message : copy.qrInvalidCodeError,
        );
        processingScanRef.current = false;
      } finally {
        setImporting(false);
      }
    },
    [copy.qrInvalidCodeError, onCompleteClose, onImportBundle, stopCamera],
  );

  const startScanner = useCallback(async () => {
    const sessionId = ++scannerSessionRef.current;
    stopCamera();
    setCameraError(null);
    setScanError(null);
    processingScanRef.current = false;

    try {
      const stream = await openQrCameraStream(facingMode);
      if (scannerSessionRef.current !== sessionId) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;

      const video = videoRef.current;
      if (video) {
        video.setAttribute('playsinline', 'true');
        video.setAttribute('autoplay', 'true');
        video.muted = true;
        video.srcObject = stream;
        await new Promise<void>((resolve) => {
          if (video.readyState >= 1) {
            resolve();
            return;
          }
          const onMeta = () => {
            video.removeEventListener('loadedmetadata', onMeta);
            resolve();
          };
          video.addEventListener('loadedmetadata', onMeta, { once: true });
          window.setTimeout(resolve, 1200);
        });
        await video.play().catch(() => {});
        if (scannerSessionRef.current !== sessionId) return;
        setCameraReady(true);
      }

      const BarcodeDetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => {
            detect: (
              source: HTMLVideoElement | HTMLCanvasElement,
            ) => Promise<Array<{ rawValue?: string }>>;
          };
        }
      ).BarcodeDetector;
      const detector = BarcodeDetectorCtor
        ? new BarcodeDetectorCtor({ formats: ['qr_code'] })
        : null;
      let detectorBusy = false;

      scanLoopRef.current = window.setInterval(() => {
        const activeVideo = videoRef.current;
        const canvas = canvasRef.current;
        if (
          !activeVideo ||
          !canvas ||
          activeVideo.readyState < 2 ||
          activeVideo.videoWidth === 0 ||
          processingScanRef.current
        ) {
          return;
        }

        if (detector && !detectorBusy) {
          detectorBusy = true;
          detector
            .detect(activeVideo)
            .then((barcodes) => {
              const hit = barcodes.find((b) => Boolean(b.rawValue));
              if (hit?.rawValue) {
                handleDecodedString(hit.rawValue);
              }
            })
            .catch(() => {})
            .finally(() => {
              detectorBusy = false;
            });
        }

        const maxDim = 640;
        const scale = Math.min(
          1,
          maxDim / Math.max(activeVideo.videoWidth, activeVideo.videoHeight),
        );
        const w = Math.max(1, Math.round(activeVideo.videoWidth * scale));
        const h = Math.max(1, Math.round(activeVideo.videoHeight * scale));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(activeVideo, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const code = jsQR(imgData.data, w, h, {
          inversionAttempts: 'attemptBoth',
        });
        if (code?.data) {
          handleDecodedString(code.data);
        }
      }, 150);
    } catch {
      if (scannerSessionRef.current === sessionId) {
        setCameraError(copy.cameraPermError);
      }
    }
  }, [copy.cameraPermError, facingMode, handleDecodedString, stopCamera]);

  // Start / stop live camera when switching into Scan mode
  useEffect(() => {
    if (activeMode !== 'scan' || importing || importSuccess) {
      scannerSessionRef.current += 1;
      stopCamera();
      return;
    }

    startScanner();

    return () => {
      scannerSessionRef.current += 1;
      stopCamera();
    };
  }, [activeMode, importing, importSuccess, startScanner, stopCamera]);

  useEffect(() => {
    return () => {
      scannerSessionRef.current += 1;
      stopCamera();
    };
  }, [stopCamera]);

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setScanError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current || document.createElement('canvas');
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          setScanError(copy.qrInvalidImageError);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const code = jsQR(imgData.data, w, h, {
          inversionAttempts: 'attemptBoth',
        });
        if (code?.data) {
          handleDecodedString(code.data);
        } else {
          setScanError(copy.qrInvalidImageError);
        }
      };
      img.onerror = () => setScanError(copy.qrInvalidImageError);
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleBoxChange = (index: number, rawValue: string) => {
    const normalized = normalizeTransferDigits(rawValue)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');

    if (normalized.length > 1) {
      const next = [...codeBoxes];
      let cursor = index;
      for (const ch of normalized) {
        if (cursor >= 7) break;
        next[cursor] = ch;
        cursor += 1;
      }
      setCodeBoxes(next);
      setScanError(null);
      const focusIdx = Math.min(6, cursor);
      codeInputRefs.current[focusIdx]?.focus();
      const joined = next.join('');
      if (joined.length === 7 && next.every((c) => c.length === 1)) {
        handleDecodedString(joined);
      }
      return;
    }

    const char = normalized.slice(-1);
    const next = [...codeBoxes];
    next[index] = char;
    setCodeBoxes(next);
    setScanError(null);

    if (char && index < 6) {
      codeInputRefs.current[index + 1]?.focus();
    }

    const joined = next.join('');
    if (joined.length === 7 && next.every((c) => c.length === 1)) {
      handleDecodedString(joined);
    }
  };

  const handleBoxKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (codeBoxes[index]) {
        const next = [...codeBoxes];
        next[index] = '';
        setCodeBoxes(next);
        e.preventDefault();
      } else if (index > 0) {
        const next = [...codeBoxes];
        next[index - 1] = '';
        setCodeBoxes(next);
        codeInputRefs.current[index - 1]?.focus();
        e.preventDefault();
      }
      return;
    }
    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      codeInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 6) {
      e.preventDefault();
      codeInputRefs.current[index + 1]?.focus();
    } else if (e.key === 'Enter') {
      const joined = codeBoxes.join('');
      if (joined.length === 7) {
        e.preventDefault();
        handleDecodedString(joined);
      }
    }
  };

  const handleBoxPaste = (index: number, e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').trim();
    if (!pasted) return;
    e.preventDefault();

    const parsedLink = parseTransferTarget(pasted);
    if (parsedLink && pasted.length > 7) {
      handleDecodedString(pasted);
      return;
    }

    const chars = normalizeTransferDigits(pasted)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 7);
    if (!chars) return;

    const startAt = chars.length === 7 ? 0 : index;
    const next = [...codeBoxes];
    let cursor = startAt;
    for (const ch of chars) {
      if (cursor >= 7) break;
      next[cursor] = ch;
      cursor += 1;
    }
    setCodeBoxes(next);
    setScanError(null);

    const focusIdx = Math.min(6, cursor);
    codeInputRefs.current[focusIdx]?.focus();

    const joined = next.join('');
    if (joined.length === 7 && next.every((c) => c.length === 1)) {
      handleDecodedString(joined);
    }
  };

  const enteredSevenCode = codeBoxes.join('');
  const isSevenCodeComplete =
    enteredSevenCode.length === 7 && codeBoxes.every((c) => c.length === 1);

  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  const formattedCountdown = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const shortCodeChars = (shortCode || '').padEnd(7, ' ').slice(0, 7).split('');
  const isAccountMode = transferKind === 'account' || isFullAccountTransfer;

  return (
    <div className="space-y-4">
      {allowModeSwitch && (
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white dark:bg-[#202020] p-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <button
            type="button"
            onClick={() => setActiveMode('show')}
            className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-bold transition-colors min-h-[44px] ${
              activeMode === 'show'
                ? 'bg-[#2563EB] text-white shadow-sm'
                : 'text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#2A2A2A]'
            }`}
          >
            <QrCode
              className={`h-4 w-4 shrink-0 ${
                activeMode === 'show' ? 'text-white' : 'text-black dark:text-white'
              }`}
              strokeWidth={1.9}
            />
            <span>{copy.qrShowTab}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMode('scan')}
            className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-bold transition-colors min-h-[44px] ${
              activeMode === 'scan'
                ? 'bg-[#2563EB] text-white shadow-sm'
                : 'text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#2A2A2A]'
            }`}
          >
            <ScanLine
              className={`h-4 w-4 shrink-0 ${
                activeMode === 'scan' ? 'text-white' : 'text-black dark:text-white'
              }`}
              strokeWidth={1.9}
            />
            <span>{copy.qrScanTab}</span>
          </button>
        </div>
      )}

      {/* Mode 1: QR Code + 7-Character Code (Sender Phone) */}
      {activeMode === 'show' && (
        <div className="rounded-[28px] bg-white dark:bg-[#202020] p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-5">
          {/* App Brand + Sender Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {userProfile.photoUrl ? (
                <img
                  src={userProfile.photoUrl}
                  alt={userProfile.displayName || 'User'}
                  className="h-11 w-11 shrink-0 rounded-full object-cover shadow-sm"
                />
              ) : (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#2563EB] text-base font-extrabold text-white shadow-sm">
                  {(userProfile.displayName || 'U').trim().charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="font-brand text-sm font-extrabold tracking-tight text-[#2563EB]">
                  YOU &amp; ME
                </div>
                <div className="truncate text-sm font-semibold text-neutral-900 dark:text-white">
                  {userProfile.displayName || copy.defaultUserName}
                </div>
                {userProfile.email && (
                  <div className="truncate text-[11px] text-neutral-500 dark:text-neutral-400">
                    {userProfile.email}
                  </div>
                )}
              </div>
            </div>

            {!sentToSecondPhone && expiresAt > 0 && (
              <div
                className={`rounded-xl px-3 py-1.5 text-xs font-bold tabular-nums shrink-0 ${
                  isQrExpired
                    ? 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                    : isAccountMode && remainingSeconds <= 15
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                      : 'bg-neutral-100 dark:bg-[#2A2A2A] text-neutral-700 dark:text-neutral-200'
                }`}
              >
                {copy.qrExpiresIn} {formattedCountdown}
              </div>
            )}
          </div>

          {/* QR Display Frame */}
          <div className="flex flex-col items-center justify-center">
            <div
              className={`relative flex items-center justify-center rounded-[28px] p-4 sm:p-5 border ${
                isAccountMode
                  ? 'bg-neutral-100 dark:bg-neutral-900/90 border-neutral-300 dark:border-neutral-700'
                  : 'bg-gradient-to-br from-[#2563EB]/12 via-sky-500/8 to-indigo-500/12 border-[#2563EB]/20'
              }`}
            >
              <div className="relative overflow-hidden rounded-2xl bg-white p-3.5 shadow-md">
                {generatingQr ? (
                  <div className="flex h-56 w-56 items-center justify-center">
                    <Loader2 className="h-9 w-9 animate-spin text-[#2563EB]" />
                  </div>
                ) : qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="YOU & ME QR Code"
                    className={`h-56 w-56 sm:h-64 sm:w-64 object-contain select-none transition-all ${
                      isQrExpired ? 'blur-sm opacity-25' : ''
                    }`}
                    draggable={false}
                  />
                ) : (
                  <div className="flex h-56 w-56 items-center justify-center text-xs text-neutral-500">
                    {copy.qrGenerating}
                  </div>
                )}

                {isQrExpired && !generatingQr && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 p-4 text-center text-white backdrop-blur-xs space-y-3">
                    <AlertCircle className="h-10 w-10 text-amber-400" />
                    <p className="text-xs font-bold leading-relaxed max-w-[190px]">
                      {copy.qrExpiredOneMinuteMsg}
                    </p>
                    <button
                      type="button"
                      onClick={generateTransferQr}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1D4ED8] transition-colors"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{copy.qrRefreshBtn}</span>
                    </button>
                  </div>
                )}

                {sentToSecondPhone && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-emerald-600/95 p-4 text-center text-white backdrop-blur-xs animate-in fade-in duration-200">
                    <CheckCircle2 className="h-14 w-14 mb-2" />
                    <p className="text-sm font-bold leading-relaxed">
                      {copy.qrSentSuccess}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* 7-Character English Letters & Digits Code Directly Beneath QR */}
            {shortCode && !generatingQr && !isQrExpired && (
              <div className="mt-4 w-full max-w-sm rounded-2xl border border-neutral-200 dark:border-neutral-700/80 bg-neutral-50 dark:bg-[#181818] px-3.5 py-3 space-y-2.5">
                <div className="text-center text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                  {copy.qrSevenCharCodeLabel}
                </div>
                <div
                  dir="ltr"
                  className="flex items-center justify-center gap-1.5"
                >
                  {shortCodeChars.map((ch, idx) => (
                    <div
                      key={idx}
                      className="flex h-10 w-9 sm:h-11 sm:w-10 items-center justify-center rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-[#242424] font-mono text-base sm:text-lg font-extrabold tracking-wider text-neutral-900 dark:text-white shadow-2xs select-all"
                    >
                      {ch}
                    </div>
                  ))}
                </div>
                {!isAccountMode && (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(shortCode);
                          setCopiedCode(true);
                          window.setTimeout(() => setCopiedCode(false), 2000);
                        } catch {
                          // Ignore clipboard failure
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-[#262626] border border-neutral-200 dark:border-neutral-700 px-3 py-1.5 text-xs font-bold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#303030] transition-colors"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span className="text-emerald-600 dark:text-emerald-400">
                            {copy.qrCodeCopiedLabel}
                          </span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>{copy.qrCopyCodeBtn}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}

            <p className="mt-3.5 text-center text-xs sm:text-sm leading-relaxed text-neutral-600 dark:text-neutral-300 max-w-sm">
              {isAccountMode ? copy.useOnAnotherDeviceDesc : copy.qrGenerateDesc}
            </p>
          </div>

          {qrError && (
            <div className="flex items-center gap-2 rounded-2xl bg-red-50 dark:bg-red-950/35 px-4 py-3 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{qrError}</span>
            </div>
          )}

          {/* Included Transfer Summary */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-neutral-50 dark:bg-[#181818] px-3 py-2.5 text-center">
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {copy.savedChatsCount}
              </div>
              <div className="mt-0.5 text-base font-bold tabular-nums">
                {conversationsCount}
              </div>
            </div>
            <div className="rounded-2xl bg-neutral-50 dark:bg-[#181818] px-3 py-2.5 text-center">
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {copy.projectsCountLabel}
              </div>
              <div className="mt-0.5 text-base font-bold tabular-nums">
                {projectsCount}
              </div>
            </div>
            <div className="rounded-2xl bg-neutral-50 dark:bg-[#181818] px-3 py-2.5 text-center">
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                {copy.qrMemoryIncluded}
              </div>
              <div className="mt-0.5 text-sm font-bold text-[#2563EB]">
                {copy.qrReadyIncluded}
              </div>
            </div>
          </div>

          {/* Action Buttons: Refresh QR + Quick Switch to Scan (Copy button removed beside Scan in Use on Another Device) */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={generatingQr}
              onClick={generateTransferQr}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#2563EB] px-4 py-3 text-sm font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-50 transition-colors min-h-[48px]"
            >
              <RefreshCw
                className={`h-4 w-4 ${generatingQr ? 'animate-spin' : ''}`}
              />
              <span>{copy.qrRefreshBtn}</span>
            </button>

            {allowModeSwitch && (
              <button
                type="button"
                onClick={() => setActiveMode('scan')}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#262626] px-3.5 py-3 text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#303030] transition-colors min-h-[48px] shrink-0"
              >
                <ScanLine
                  className="h-4 w-4 text-black dark:text-white shrink-0"
                  strokeWidth={1.9}
                />
                <span>{copy.qrScanTab}</span>
              </button>
            )}

            {!isAccountMode && transferUrl && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(transferUrl);
                    setCopiedLink(true);
                    window.setTimeout(() => setCopiedLink(false), 2000);
                  } catch {
                    // Ignore clipboard failure
                  }
                }}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#262626] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#303030] transition-colors"
                aria-label={copy.copyLabel}
                title={copy.copyLabel}
              >
                {copiedLink ? (
                  <Check className="h-4.5 w-4.5 text-emerald-600" />
                ) : (
                  <Copy className="h-4.5 w-4.5" />
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Mode 2: Scan QR Code OR Enter 7-Box Code (Receiver Phone) */}
      {activeMode === 'scan' && (
        <div className="rounded-[28px] bg-white dark:bg-[#202020] p-5 space-y-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <p className="text-center text-xs sm:text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
            {copy.qrScanDesc}
          </p>

          <canvas ref={canvasRef} className="hidden" />
          <input
            ref={nativeCameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleImageUpload}
            className="hidden"
          />

          {/* Camera Viewfinder */}
          <div className="relative overflow-hidden rounded-3xl bg-neutral-950 aspect-square max-h-[300px] w-full mx-auto flex items-center justify-center border border-neutral-800">
            {importSuccess ? (
              <div className="flex flex-col items-center justify-center p-6 text-center text-white space-y-3">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                  <CheckCircle2 className="h-10 w-10" />
                </div>
                <div className="text-base font-bold text-emerald-300">
                  {copy.qrTransferredSuccess}
                </div>
              </div>
            ) : importing ? (
              <div className="flex flex-col items-center justify-center p-6 text-center text-white space-y-3">
                <Loader2 className="h-10 w-10 animate-spin text-[#38BDF8]" />
                <div className="text-sm font-semibold">{copy.qrImporting}</div>
              </div>
            ) : cameraError ? (
              <div className="flex flex-col items-center justify-center p-5 text-center text-neutral-300 space-y-3">
                <AlertCircle className="h-9 w-9 text-amber-400" />
                <p className="text-xs leading-relaxed max-w-xs">{cameraError}</p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => startScanner()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1D4ED8] transition-colors min-h-[38px]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{copy.retryBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => nativeCameraInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25 transition-colors min-h-[38px]"
                  >
                    <SwitchCamera className="h-3.5 w-3.5" />
                    <span>{copy.cameraLabel}</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className="h-full w-full object-cover"
                />
                {!cameraReady && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                    <Loader2 className="h-8 w-8 animate-spin text-white" />
                  </div>
                )}

                {/* Animated Scan Corner Reticle */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="relative h-52 w-52">
                    <span className="absolute top-0 start-0 h-8 w-8 border-t-4 border-s-4 border-[#38BDF8] rounded-ss-2xl" />
                    <span className="absolute top-0 end-0 h-8 w-8 border-t-4 border-e-4 border-[#38BDF8] rounded-se-2xl" />
                    <span className="absolute bottom-0 start-0 h-8 w-8 border-b-4 border-s-4 border-[#38BDF8] rounded-es-2xl" />
                    <span className="absolute bottom-0 end-0 h-8 w-8 border-b-4 border-e-4 border-[#38BDF8] rounded-ee-2xl" />
                    <div className="absolute inset-x-3 top-1/2 h-0.5 bg-gradient-to-r from-transparent via-[#38BDF8] to-transparent animate-pulse" />
                  </div>
                </div>

                {/* Switch Front/Rear Camera */}
                <button
                  type="button"
                  onClick={() =>
                    setFacingMode((prev) =>
                      prev === 'environment' ? 'user' : 'environment',
                    )
                  }
                  className="absolute bottom-3 end-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm hover:bg-black/80 transition-colors"
                  aria-label={copy.switchCameraLabel}
                  title={copy.switchCameraLabel}
                >
                  <SwitchCamera className="h-5 w-5" />
                </button>
              </>
            )}
          </div>

          {scanError && (
            <div className="flex items-center gap-2 rounded-2xl bg-red-50 dark:bg-red-950/35 px-4 py-3 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{scanError}</span>
            </div>
          )}

          {!importSuccess && (
            <div className="space-y-3 pt-1">
              {/* Bottom 7-Square-Boxes Code Entry System */}
              <div className="rounded-2xl border border-neutral-200 dark:border-neutral-700/80 bg-neutral-50 dark:bg-[#181818] p-3.5 space-y-3">
                <div className="text-center text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                  {copy.qrEnterSevenBoxesHint}
                </div>

                <div
                  dir="ltr"
                  className="flex items-center justify-center gap-1.5 sm:gap-2"
                >
                  {codeBoxes.map((char, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        codeInputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="text"
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      maxLength={7}
                      disabled={importing}
                      value={char}
                      aria-label={`Code character ${idx + 1} of 7`}
                      onChange={(e) => handleBoxChange(idx, e.target.value)}
                      onKeyDown={(e) => handleBoxKeyDown(idx, e)}
                      onPaste={(e) => handleBoxPaste(idx, e)}
                      onFocus={(e) => e.currentTarget.select()}
                      className="h-11 w-9 sm:h-12 sm:w-11 rounded-xl border-2 border-neutral-300 dark:border-neutral-600 bg-white dark:bg-[#242424] text-center font-mono text-base sm:text-lg font-extrabold uppercase text-neutral-900 dark:text-white focus:border-[#2563EB] focus:outline-none transition-colors disabled:opacity-50"
                    />
                  ))}
                </div>

                <button
                  type="button"
                  disabled={!isSevenCodeComplete || importing}
                  onClick={() => handleDecodedString(enteredSevenCode)}
                  className="flex w-full items-center justify-center rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-40 transition-colors min-h-[42px]"
                >
                  {importing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span>{copy.qrApplyManualBtn}</span>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
