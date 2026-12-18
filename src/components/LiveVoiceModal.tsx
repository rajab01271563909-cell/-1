import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Loader2,
  Menu,
  Mic,
  MicOff,
  PictureInPicture2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  SwitchCamera,
  Video,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import { getAppCopy } from '../constants/i18n';
import { getLanguageByCode } from '../constants/languages';
import {
  VOICE_OPTIONS,
  getVoiceById,
  getLocalizedVoiceName,
  type VoiceOption,
} from '../constants/voices';
import {
  claimAudioChannel,
  registerAudioChannel,
  releaseAudioChannel,
} from '../utils/audioLock';
import type {
  AssistantTone,
  UserSessionProfile,
  VoiceName,
} from '../types/chat';

type LiveStatus = 'connecting' | 'listening' | 'speaking' | 'muted' | 'error';
type CameraFacing = 'user' | 'environment';

interface LiveVoiceModalProps {
  open: boolean;
  minimized: boolean;
  appLanguage?: string;
  tone: AssistantTone;
  voiceName: VoiceName;
  volumeBoost: number;
  customInstruction: string;
  historyContext: string;
  memoryContext?: string;
  appContextSummary?: string;
  userProfile: UserSessionProfile;
  onMinimizeChange: (minimized: boolean) => void;
  onOpenDrawer: () => void;
  onChangeVoice: (voice: VoiceName) => void;
  onClose: () => void;
  onTurnRecorded: (userText: string, assistantText: string) => void;
}

function downsampleTo16k(
  input: Float32Array,
  inputSampleRate: number,
): Int16Array {
  if (inputSampleRate === 16000) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  const ratio = inputSampleRate / 16000;
  const newLength = Math.floor(input.length / ratio);
  const out = new Int16Array(newLength);
  for (let i = 0; i < newLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += input[j];
      count++;
    }
    const sample = count > 0 ? sum / count : 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return out;
}

function int16ToBase64(int16: Int16Array): string {
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64PcmToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  return float32;
}

interface FluidBlob {
  baseX: number;
  baseY: number;
  radius: number;
  speedX: number;
  speedY: number;
  phase: number;
  color: [number, number, number];
  alpha: number;
}

const PRIMARY_ORB_IMAGE = '/assets/aistudio/1797409991165_fba5a5a8.png';
const FEMALE_KISS_AUDIO_URL = '/assets/aistudio/1000007758_audio_db138535.mp3';

const ORB_IMAGE_PATHS = [PRIMARY_ORB_IMAGE];

function getKissVoiceGender(voiceId: VoiceName): 'female' | 'male' {
  return getVoiceById(voiceId).gender;
}

function playSynthesizedFallbackKiss(
  ctx: AudioContext,
  dest: AudioNode,
  gender: 'female' | 'male',
) {
  const now = ctx.currentTime;
  const performSmack = (offset: number, ampScale: number) => {
    const start = now + offset;
    const bufSize = Math.floor(ctx.sampleRate * 0.11);
    const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.022));
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(gender === 'male' ? 1350 : 2350, start);
    bp.Q.value = 2.6;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.001, start);
    noiseGain.gain.linearRampToValueAtTime((gender === 'male' ? 0.65 : 0.45) * ampScale, start + 0.008);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, start + 0.1);
    noiseSrc.connect(bp);
    bp.connect(noiseGain);
    noiseGain.connect(dest);
    noiseSrc.start(start);
    noiseSrc.stop(start + 0.11);

    const dur = 0.28;
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    const startFreq = gender === 'male' ? 235 : 380;
    const endFreq = gender === 'male' ? 98 : 175;
    osc.frequency.setValueAtTime(startFreq, start);
    osc.frequency.exponentialRampToValueAtTime(endFreq, start + 0.08);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 0.72, start + dur);

    oscGain.gain.setValueAtTime(0.001, start);
    oscGain.gain.linearRampToValueAtTime((gender === 'male' ? 0.38 : 0.25) * ampScale, start + 0.018);
    oscGain.gain.exponentialRampToValueAtTime(0.001, start + dur);

    osc.connect(oscGain);
    oscGain.connect(dest);
    osc.start(start);
    osc.stop(start + dur);
  };

  performSmack(0, 1);
  if (gender === 'male') {
    performSmack(0.24, 0.72);
  }
}

function isKissRequestText(text: string): boolean {
  const normalized = text
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .trim();
  if (!normalized) return false;
  return /(?:^|[\s،.؟!])(بوسه|بوس|بوصه|بوسني|تبوسني|بوسيني|تبوسيني|بوستي|بواس|بوسه\s+حلوه|هات\s+بوسه|هاتي\s+بوسه|اديني\s+بوسه|اعطيني\s+بوسه|عاوز\s+بوسه|عايز\s+بوسه|ابغى\s+بوسه|ابي\s+بوسه|ممكن\s+بوسه|حط\s+بوسه|هحطيك\s+بوسه|قبله|اموا+ه|موا+ه|موا+ح|kiss)(?:$|[\s،.؟!])/i.test(
    normalized,
  );
}

const ORB_STORAGE_KEY = 'you_and_me_orb_state_v1';

function getStoredOrbImage(): string {
  return PRIMARY_ORB_IMAGE;
}

function rotateStoredOrbImage(): string {
  try {
    localStorage.setItem(ORB_STORAGE_KEY, JSON.stringify({ idx: 0, time: Date.now() }));
  } catch {}
  return PRIMARY_ORB_IMAGE;
}

const orbImageCache = new Map<string, HTMLImageElement>();
const orbCropBoundsCache = new Map<
  string,
  { sx: number; sy: number; sw: number; sh: number }
>();

function computeOrbCropBounds(
  src: string,
  img: HTMLImageElement,
): { sx: number; sy: number; sw: number; sh: number } {
  const cached = orbCropBoundsCache.get(src);
  if (cached) return cached;
  try {
    const off = document.createElement('canvas');
    off.width = img.naturalWidth;
    off.height = img.naturalHeight;
    const octx = off.getContext('2d');
    if (octx) {
      octx.drawImage(img, 0, 0);
      const { data, width, height } = octx.getImageData(0, 0, off.width, off.height);
      let minX = width;
      let minY = height;
      let maxX = 0;
      let maxY = 0;
      for (let y = 0; y < height; y += 2) {
        for (let x = 0; x < width; x += 2) {
          const idx = (y * width + x) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const a = data[idx + 3];
          if (a > 20 && (r < 248 || g < 248 || b < 248)) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX > minX && maxY > minY) {
        // Inset by 3px so no white anti-aliased edge bleeds inside the clipped circle
        const inset = 3;
        const bounds = {
          sx: Math.min(width - 2, minX + inset),
          sy: Math.min(height - 2, minY + inset),
          sw: Math.max(10, maxX - minX - inset * 2),
          sh: Math.max(10, maxY - minY - inset * 2),
        };
        orbCropBoundsCache.set(src, bounds);
        return bounds;
      }
    }
  } catch {}
  return { sx: 0, sy: 0, sw: img.naturalWidth, sh: img.naturalHeight };
}

function getPreloadedImage(src: string): HTMLImageElement {
  let img = orbImageCache.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    img.onload = () => {
      computeOrbCropBounds(src, img!);
    };
    orbImageCache.set(src, img);
  }
  return img;
}

function playBeepSound(freq = 520, duration = 0.25) {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {}
}

function drawElasticOrb(
  canvas: HTMLCanvasElement,
  t: number,
  lvl: number,
  stretchX: number,
  stretchY: number,
  isMini = false,
  anchorCenter?: { cx: number; cy: number; baseR: number },
  _imageSrc?: string,
) {
  const ctx2d = canvas.getContext('2d');
  if (!ctx2d) return;

  const w = canvas.width;
  const h = canvas.height;
  const cx = (anchorCenter ? anchorCenter.cx : w / 2) + stretchX;
  const cy =
    (isMini
      ? h * 0.5
      : anchorCenter
        ? anchorCenter.cy * 0.78
        : h * 0.36) + stretchY;
  const baseScale = isMini
    ? Math.min(w, h) * 0.38
    : Math.min(w, h) * 0.255;
  const baseR = baseScale * (1 + lvl * 0.14);

  ctx2d.clearRect(0, 0, w, h);

  const floatX = isMini ? 0 : Math.sin(t * 1.8) * lvl * 8;
  const floatY = isMini ? 0 : Math.cos(t * 1.5) * lvl * 8;
  const drawCx = cx + floatX;
  const drawCy = cy + floatY;

  // Outer transparent glass circle enclosing the main orb
  const outerR = baseR * (isMini ? 1.16 : 1.24 + lvl * 0.08);
  ctx2d.save();
  const outerGrad = ctx2d.createRadialGradient(
    drawCx,
    drawCy,
    baseR * 0.92,
    drawCx,
    drawCy,
    outerR,
  );
  outerGrad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
  outerGrad.addColorStop(0.65, 'rgba(147, 197, 253, 0.14)');
  outerGrad.addColorStop(1, 'rgba(191, 219, 254, 0.08)');
  ctx2d.fillStyle = outerGrad;
  ctx2d.beginPath();
  ctx2d.arc(drawCx, drawCy, outerR, 0, Math.PI * 2);
  ctx2d.fill();

  ctx2d.strokeStyle = 'rgba(147, 197, 253, 0.42)';
  ctx2d.lineWidth = Math.max(1.5, baseR * 0.018);
  ctx2d.beginPath();
  ctx2d.arc(drawCx, drawCy, outerR, 0, Math.PI * 2);
  ctx2d.stroke();
  ctx2d.restore();

  ctx2d.save();
  ctx2d.beginPath();
  ctx2d.arc(drawCx, drawCy, baseR, 0, Math.PI * 2);
  ctx2d.closePath();
  ctx2d.clip();

  const imgObj = getPreloadedImage(PRIMARY_ORB_IMAGE);
  if (imgObj.complete && imgObj.naturalWidth > 0) {
    const crop = computeOrbCropBounds(PRIMARY_ORB_IMAGE, imgObj);
    const diam = baseR * 2.02;
    ctx2d.translate(drawCx, drawCy);
    ctx2d.rotate(Math.sin(t * 0.7) * (0.04 + lvl * 0.08));
    ctx2d.drawImage(
      imgObj,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      -diam / 2,
      -diam / 2,
      diam,
      diam,
    );
  } else {
    const gradient = ctx2d.createRadialGradient(
      drawCx,
      drawCy - baseR * 0.3,
      baseR * 0.1,
      drawCx,
      drawCy,
      baseR * 1.1,
    );
    gradient.addColorStop(0, '#38BDF8');
    gradient.addColorStop(0.5, '#93C5FD');
    gradient.addColorStop(1, '#FFFFFF');
    ctx2d.fillStyle = gradient;
    ctx2d.fillRect(0, 0, w, h);
  }

  ctx2d.restore();
}

export default function LiveVoiceModal({
  open,
  minimized,
  appLanguage = 'ar',
  tone,
  voiceName,
  volumeBoost,
  customInstruction,
  historyContext,
  memoryContext = '',
  appContextSummary = '',
  userProfile,
  onMinimizeChange,
  onOpenDrawer,
  onChangeVoice,
  onClose,
  onTurnRecorded,
}: LiveVoiceModalProps) {
  const copy = getAppCopy(appLanguage);
  const [status, setStatus] = useState<LiveStatus>('connecting');
  const [isMuted, setIsMuted] = useState(false);
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);
  const [introPhase, setIntroPhase] = useState(true);

  useEffect(() => {
    if (open) {
      setIntroPhase(true);
      playBeepSound(520, 0.3);
      const timer = window.setTimeout(() => {
        setIntroPhase(false);
      }, 1000);
      return () => window.clearTimeout(timer);
    }
  }, [open]);
  const [previewLoadingId, setPreviewLoadingId] = useState<VoiceName | null>(
    null,
  );
  const [previewPlayingId, setPreviewPlayingId] = useState<VoiceName | null>(
    null,
  );
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  // Camera state & mini docked orb position
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<CameraFacing>('user');
  const [miniPos, setMiniPos] = useState<{ x: number; y: number } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const orbAnchorRef = useRef<HTMLDivElement | null>(null);
  const miniCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [currentOrbImage, setCurrentOrbImage] = useState<string>(() => {
    return ORB_IMAGE_PATHS[Math.floor(Math.random() * ORB_IMAGE_PATHS.length)];
  });

  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoIntervalRef = useRef<number | null>(null);

  const miniDragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  const isDraggingOrbRef = useRef(false);
  const dragStartPointerRef = useRef<{ x: number; y: number } | null>(null);
  const rawDragDeltaRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragTargetOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const springPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const springVelRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });

  const externalPipWindowRef = useRef<Window | null>(null);
  const externalPipCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pipVideoRef = useRef<HTMLVideoElement | null>(null);
  const externalPipActiveRef = useRef(false);

  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewAbortRef = useRef<AbortController | null>(null);
  const previewCacheRef = useRef<Map<VoiceName, string>>(new Map());
  const previewTokenRef = useRef(0);
  const sessionTokenRef = useRef(0);

  const isMutedRef = useRef(false);
  const statusRef = useRef<LiveStatus>('connecting');
  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const outputGainRef = useRef<GainNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const inputAnalyserRef = useRef<AnalyserNode | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const speakingCountRef = useRef(0);
  const lastAiAudioAtRef = useRef(0);
  const bargeInFramesRef = useRef(0);

  const smoothLevelRef = useRef(0);
  const phaseTimeRef = useRef(0);

  const userTurnBufRef = useRef('');
  const aiTurnBufRef = useRef('');
  const userRequestedKissRef = useRef(false);
  const aiSaidKissPhraseRef = useRef(false);
  const turnDoneRef = useRef(false);
  const kissPlayedThisTurnRef = useRef(false);
  const kissTimerRef = useRef<number | null>(null);
  const kissBuffersRef = useRef<Map<string, AudioBuffer>>(new Map());
  const [isSongPlaying, setIsSongPlaying] = useState(false);
  const isSongPlayingRef = useRef(false);
  const songAudioRef = useRef<HTMLAudioElement | null>(null);
  const voiceNameRef = useRef(voiceName);
  voiceNameRef.current = voiceName;
  const sessionTurnsRef = useRef<string[]>([]);
  const onTurnRecordedRef = useRef(onTurnRecorded);
  onTurnRecordedRef.current = onTurnRecorded;
  const toneRef = useRef(tone);
  toneRef.current = tone;
  const appLanguageRef = useRef(appLanguage);
  appLanguageRef.current = appLanguage;
  const customInstructionRef = useRef(customInstruction);
  customInstructionRef.current = customInstruction;
  const historyContextRef = useRef(historyContext);
  historyContextRef.current = historyContext;
  const memoryContextRef = useRef(memoryContext);
  memoryContextRef.current = memoryContext;
  const appContextRef = useRef(appContextSummary);
  appContextRef.current = appContextSummary;
  const userProfileRef = useRef(userProfile);
  userProfileRef.current = userProfile;
  const volumeBoostRef = useRef(volumeBoost);
  volumeBoostRef.current = volumeBoost;
  const cameraActiveRef = useRef(cameraActive);
  cameraActiveRef.current = cameraActive;

  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const handleUploadImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 10);
    if (files.length === 0) return;
    const uploadedImages: string[] = [];
    for (const file of files) {
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
          reader.readAsDataURL(file);
        });

        const jpegBase64 = await new Promise<string>((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            const maxDim = 1024;
            const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(64, Math.round(img.width * scale));
            canvas.height = Math.max(64, Math.round(img.height * scale));
            const cctx = canvas.getContext('2d');
            if (!cctx) {
              const comma = dataUrl.indexOf(',');
              resolve(comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl);
              return;
            }
            cctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const encoded = canvas.toDataURL('image/jpeg', 0.88);
            const idx = encoded.indexOf(',');
            resolve(idx >= 0 ? encoded.slice(idx + 1) : encoded);
          };
          img.onerror = () => reject(new Error('تعذر معالجة الصورة'));
          img.src = dataUrl;
        });

        if (jpegBase64) {
          uploadedImages.push(jpegBase64);
        }
      } catch {
        // Ignore single failure
      }
    }
    if (uploadedImages.length > 0 && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'image_upload',
          images: uploadedImages,
        }),
      );
      setNoticeMessage(copy.uploadDoneNotice);
      window.setTimeout(() => setNoticeMessage(null), 2600);
    }
    if (imageInputRef.current) {
      imageInputRef.current.value = '';
    }
  };

  const randomizeOrbColors = useCallback(() => {
    // Classic Gemini Live orb colors remain active
  }, []);

  useEffect(() => {
    if (outputGainRef.current && outputCtxRef.current) {
      try {
        outputGainRef.current.gain.setTargetAtTime(
          volumeBoost,
          outputCtxRef.current.currentTime,
          0.04,
        );
      } catch {
        outputGainRef.current.gain.value = volumeBoost;
      }
    }
  }, [volumeBoost]);

  const updateStatus = (next: LiveStatus) => {
    statusRef.current = next;
    setStatus(next);
  };

  const stopQueuedOutput = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // Already stopped
      }
    });
    activeSourcesRef.current.clear();
    speakingCountRef.current = 0;
    nextStartTimeRef.current = 0;
  }, []);

  const stopCamera = useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    if (cameraVideoRef.current) {
      cameraVideoRef.current.srcObject = null;
    }
    setCameraActive(false);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'video_state', active: false, source: 'camera' }),
      );
    }
  }, []);

  const stopPreviewAudio = useCallback(() => {
    previewTokenRef.current += 1;
    if (previewAbortRef.current) {
      previewAbortRef.current.abort();
      previewAbortRef.current = null;
    }
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.onended = null;
      previewAudioRef.current.onerror = null;
      previewAudioRef.current = null;
    }
    setPreviewLoadingId(null);
    setPreviewPlayingId(null);
    releaseAudioChannel('voice-preview');
  }, []);

  const closeExternalPip = useCallback(() => {
    externalPipActiveRef.current = false;
    if (externalPipWindowRef.current) {
      try {
        externalPipWindowRef.current.close();
      } catch {
        // Ignore
      }
      externalPipWindowRef.current = null;
    }
    externalPipCanvasRef.current = null;
    if (document.pictureInPictureElement) {
      document.exitPictureInPicture().catch(() => {});
    }
    if (pipVideoRef.current) {
      const vid = pipVideoRef.current;
      const mediaStream = vid.srcObject as MediaStream | null;
      if (mediaStream) {
        mediaStream.getTracks().forEach((t) => t.stop());
      }
      vid.srcObject = null;
      vid.remove();
      pipVideoRef.current = null;
    }
  }, []);

  const stopSongPlayback = useCallback(() => {
    if (songAudioRef.current) {
      songAudioRef.current.pause();
      songAudioRef.current.onended = null;
      songAudioRef.current.onerror = null;
      songAudioRef.current.src = '';
      songAudioRef.current = null;
    }
    if (isSongPlayingRef.current) {
      isSongPlayingRef.current = false;
      setIsSongPlaying(false);
      speakingCountRef.current = 0;
      nextStartTimeRef.current = 0;
      bargeInFramesRef.current = 0;
      userTurnBufRef.current = '';
      aiTurnBufRef.current = '';
      if (inputCtxRef.current && inputCtxRef.current.state === 'suspended') {
        inputCtxRef.current.resume().catch(() => {});
      }
      if (outputCtxRef.current && outputCtxRef.current.state === 'suspended') {
        outputCtxRef.current.resume().catch(() => {});
      }
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({ type: 'song_state', playing: false }),
        );
      }
      if (statusRef.current !== 'error' && statusRef.current !== 'connecting') {
        updateStatus(isMutedRef.current ? 'muted' : 'listening');
      }
    }
  }, []);

  const cleanupSession = useCallback(() => {
    sessionTokenRef.current += 1;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (videoIntervalRef.current !== null) {
      window.clearInterval(videoIntervalRef.current);
      videoIntervalRef.current = null;
    }
    if (kissTimerRef.current !== null) {
      window.clearTimeout(kissTimerRef.current);
      kissTimerRef.current = null;
    }
    userRequestedKissRef.current = false;
    aiSaidKissPhraseRef.current = false;
    turnDoneRef.current = false;
    kissPlayedThisTurnRef.current = false;

    stopSongPlayback();
    stopQueuedOutput();
    stopCamera();
    closeExternalPip();

    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    outputGainRef.current = null;

    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'stop' }));
        }
        wsRef.current.close();
      } catch {
        // Ignore
      }
      wsRef.current = null;
    }

    inputAnalyserRef.current = null;
    outputAnalyserRef.current = null;
    releaseAudioChannel('live-voice');
  }, [closeExternalPip, stopCamera, stopQueuedOutput, stopSongPlayback]);

  useEffect(() => {
    const unregisterLive = registerAudioChannel('live-voice', cleanupSession);
    const unregisterPreview = registerAudioChannel(
      'voice-preview',
      stopPreviewAudio,
    );
    return () => {
      unregisterLive();
      unregisterPreview();
    };
  }, [cleanupSession, stopPreviewAudio]);

  const fetchKissBufferForVoice = useCallback(
    async (
      targetVoice: VoiceName,
      ctx: AudioContext,
    ): Promise<AudioBuffer | null> => {
      const gender = getKissVoiceGender(targetVoice);
      const cacheKey =
        gender === 'female' ? '__female_recorded_kiss__' : `male:${targetVoice}`;
      const existing = kissBuffersRef.current.get(cacheKey);
      if (existing) return existing;

      try {
        if (gender === 'female') {
          const resp = await fetch(FEMALE_KISS_AUDIO_URL);
          if (!resp.ok) return null;
          const arrayBuf = await resp.arrayBuffer();
          const decoded = await ctx.decodeAudioData(arrayBuf);
          kissBuffersRef.current.set(cacheKey, decoded);
          return decoded;
        }

        const resp = await fetch('/api/kiss-audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ voiceName: targetVoice }),
        });
        if (!resp.ok) return null;
        const data = await resp.json();
        if (!data?.audioBase64) return null;
        const bin = atob(data.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) {
          bytes[i] = bin.charCodeAt(i);
        }
        const decoded = await ctx.decodeAudioData(bytes.buffer);
        kissBuffersRef.current.set(cacheKey, decoded);
        return decoded;
      } catch {
        return null;
      }
    },
    [],
  );

  const playSilentRandomKissSound = useCallback(async () => {
    const activeVoice = voiceNameRef.current;
    const gender = getKissVoiceGender(activeVoice);
    const ctx = outputCtxRef.current;
    if (ctx && ctx.state !== 'closed') {
      try {
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }
        const decoded = await fetchKissBufferForVoice(activeVoice, ctx);
        const dest = outputGainRef.current ?? ctx.destination;
        if (decoded) {
          const src = ctx.createBufferSource();
          src.buffer = decoded;
          src.connect(dest);
          src.start();
          return;
        }
        if (gender === 'female') {
          const fallbackEl = new Audio(FEMALE_KISS_AUDIO_URL);
          fallbackEl.volume = Math.min(1, Math.max(0.4, volumeBoostRef.current));
          fallbackEl.play().catch(() => {
            playSynthesizedFallbackKiss(ctx, dest, 'female');
          });
          return;
        }
        playSynthesizedFallbackKiss(ctx, dest, 'male');
      } catch {
        if (gender === 'female') {
          const fallbackEl = new Audio(FEMALE_KISS_AUDIO_URL);
          fallbackEl.volume = Math.min(1, Math.max(0.4, volumeBoostRef.current));
          fallbackEl.play().catch(() => {});
          return;
        }
        try {
          const dest = outputGainRef.current ?? ctx.destination;
          playSynthesizedFallbackKiss(ctx, dest, 'male');
        } catch {}
      }
    }
  }, [fetchKissBufferForVoice]);

  const resetKissTurnState = useCallback(() => {
    userRequestedKissRef.current = false;
    aiSaidKissPhraseRef.current = false;
    turnDoneRef.current = false;
    kissPlayedThisTurnRef.current = false;
  }, []);

  const startSongPlayback = useCallback(
    (url: string) => {
      if (!url) return;
      // Guard against duplicate play_song triggers while a song is already playing
      if (isSongPlayingRef.current && songAudioRef.current) {
        return;
      }
      stopQueuedOutput();
      if (kissTimerRef.current !== null) {
        window.clearTimeout(kissTimerRef.current);
        kissTimerRef.current = null;
      }
      resetKissTurnState();
      aiTurnBufRef.current = '';
      userTurnBufRef.current = '';

      if (songAudioRef.current) {
        songAudioRef.current.pause();
        songAudioRef.current.onended = null;
        songAudioRef.current.onerror = null;
        songAudioRef.current.src = '';
        songAudioRef.current = null;
      }

      isSongPlayingRef.current = true;
      setIsSongPlaying(true);
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({ type: 'song_state', playing: true }),
        );
      }

      const audio = new Audio(url);
      audio.volume = Math.min(1, Math.max(0.25, volumeBoostRef.current * 0.7));
      songAudioRef.current = audio;

      audio.onended = () => {
        if (songAudioRef.current === audio) {
          stopSongPlayback();
        }
      };
      audio.onerror = () => {
        if (songAudioRef.current === audio) {
          stopSongPlayback();
        }
      };
      audio.play().catch(() => {
        if (songAudioRef.current === audio) {
          stopSongPlayback();
        }
      });
    },
    [resetKissTurnState, stopQueuedOutput, stopSongPlayback],
  );

  const maybePlayKissAfterSilence = useCallback(() => {
    if (speakingCountRef.current > 0) return;
    if (!turnDoneRef.current) return;

    const shouldPlay =
      !kissPlayedThisTurnRef.current &&
      (userRequestedKissRef.current || aiSaidKissPhraseRef.current);

    if (shouldPlay) {
      kissPlayedThisTurnRef.current = true;
      if (kissTimerRef.current !== null) {
        window.clearTimeout(kissTimerRef.current);
      }
      kissTimerRef.current = window.setTimeout(() => {
        kissTimerRef.current = null;
        playSilentRandomKissSound();
      }, 90);
    }

    resetKissTurnState();
  }, [playSilentRandomKissSound, resetKissTurnState]);

  const flushTurnIfAny = useCallback(() => {
    const u = userTurnBufRef.current.trim();
    const a = aiTurnBufRef.current.trim();
    if (u || a) {
      const turnLines: string[] = [];
      if (u) turnLines.push(`المستخدم: ${u}`);
      if (a) turnLines.push(`YOU & ME: ${a}`);
      sessionTurnsRef.current = [
        ...sessionTurnsRef.current.slice(-14),
        turnLines.join('\n'),
      ];
      onTurnRecordedRef.current(u, a);
      randomizeOrbColors();
    }
    userTurnBufRef.current = '';
    aiTurnBufRef.current = '';
  }, [randomizeOrbColors]);

  const sendFrameFromVideo = useCallback(
    (videoEl: HTMLVideoElement | null) => {
      if (
        !videoEl ||
        videoEl.readyState < 2 ||
        !wsRef.current ||
        wsRef.current.readyState !== WebSocket.OPEN
      ) {
        return;
      }
      if (!captureCanvasRef.current) {
        captureCanvasRef.current = document.createElement('canvas');
      }
      const canvas = captureCanvasRef.current;
      const vw = videoEl.videoWidth || 640;
      const vh = videoEl.videoHeight || 480;
      const maxDim = 640;
      const scale = Math.min(1, maxDim / Math.max(vw, vh));
      canvas.width = Math.max(160, Math.round(vw * scale));
      canvas.height = Math.max(120, Math.round(vh * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      const base64 = dataUrl.split(',')[1];
      if (base64) {
        wsRef.current.send(
          JSON.stringify({ type: 'video', data: base64, source: 'camera' }),
        );
      }
    },
    [],
  );

  useEffect(() => {
    if (!open) return;

    const interval = window.setInterval(() => {
      if (cameraActiveRef.current) {
        sendFrameFromVideo(cameraVideoRef.current);
      }
    }, 1000);
    videoIntervalRef.current = interval;
    return () => window.clearInterval(interval);
  }, [open, sendFrameFromVideo]);

  const startCameraStream = useCallback(async (facing: CameraFacing) => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      cameraStreamRef.current = stream;
      setCameraFacing(facing);
      setCameraActive(true);
      setNoticeMessage(null);
      if (cameraVideoRef.current) {
        cameraVideoRef.current.srcObject = stream;
        await cameraVideoRef.current.play().catch(() => {});
      }
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'video_state',
            active: true,
            source: 'camera',
          }),
        );
      }
    } catch {
      setCameraActive(false);
      setNoticeMessage(copy.cameraPermError);
    }
  }, [copy.cameraPermError]);

  useEffect(() => {
    if (!cameraActive || !cameraVideoRef.current || !cameraStreamRef.current) {
      return;
    }
    const video = cameraVideoRef.current;
    video.srcObject = cameraStreamRef.current;
    const onLoaded = () => {
      sendFrameFromVideo(video);
    };
    video.addEventListener('loadeddata', onLoaded);
    video.play().catch(() => {});
    if (video.readyState >= 2) {
      sendFrameFromVideo(video);
    }
    return () => {
      video.removeEventListener('loadeddata', onLoaded);
    };
  }, [cameraActive, minimized, sendFrameFromVideo]);

  const handleToggleCamera = async () => {
    if (cameraActive) {
      stopCamera();
    } else {
      await startCameraStream(cameraFacing);
    }
  };

  const handleSwitchCamera = async () => {
    const nextFacing: CameraFacing =
      cameraFacing === 'user' ? 'environment' : 'user';
    await startCameraStream(nextFacing);
  };

  const handleToggleFloatingOrb = async () => {
    setNoticeMessage(null);
    closeExternalPip();

    const docPip = (
      window as unknown as {
        documentPictureInPicture?: {
          requestWindow: (opts: {
            width: number;
            height: number;
          }) => Promise<Window>;
        };
      }
    ).documentPictureInPicture;

    if (docPip?.requestWindow) {
      try {
        const pipWin = await docPip.requestWindow({
          width: 132,
          height: 132,
        });
        externalPipWindowRef.current = pipWin;

        const isDark = document.documentElement.classList.contains('dark');
        const pipDoc = pipWin.document;
        pipDoc.body.style.margin = '0';
        pipDoc.body.style.width = '100vw';
        pipDoc.body.style.height = '100vh';
        pipDoc.body.style.display = 'flex';
        pipDoc.body.style.alignItems = 'center';
        pipDoc.body.style.justifyContent = 'center';
        pipDoc.body.style.overflow = 'hidden';
        pipDoc.body.style.background = isDark ? '#191919' : '#ffffff';
        pipDoc.body.style.cursor = 'pointer';
        pipDoc.title = 'YOU & ME';

        const pipCanvas = pipDoc.createElement('canvas');
        pipCanvas.width = 180;
        pipCanvas.height = 180;
        pipCanvas.style.width = '96px';
        pipCanvas.style.height = '96px';
        pipCanvas.style.borderRadius = '9999px';
        pipCanvas.style.display = 'block';
        pipDoc.body.appendChild(pipCanvas);

        pipDoc.body.addEventListener('click', () => {
          try {
            window.focus();
          } catch {
            // Ignore
          }
          onMinimizeChange(false);
          closeExternalPip();
        });

        pipWin.addEventListener('pagehide', () => {
          externalPipWindowRef.current = null;
          externalPipCanvasRef.current = null;
          externalPipActiveRef.current = false;
        });

        externalPipCanvasRef.current = pipCanvas;
        externalPipActiveRef.current = true;
        onMinimizeChange(true);
        return;
      } catch {
        // Fall through
      }
    }

    try {
      const offscreenCanvas = document.createElement('canvas');
      offscreenCanvas.width = 240;
      offscreenCanvas.height = 240;
      drawElasticOrb(offscreenCanvas, phaseTimeRef.current, smoothLevelRef.current, 0, 0, true);

      const streamCanvas = offscreenCanvas as HTMLCanvasElement & {
        captureStream?: (fps?: number) => MediaStream;
      };
      if (typeof streamCanvas.captureStream === 'function') {
        const mediaStream = streamCanvas.captureStream(30);
        const vid = document.createElement('video');
        vid.muted = true;
        vid.playsInline = true;
        vid.autoplay = true;
        vid.srcObject = mediaStream;
        vid.style.position = 'fixed';
        vid.style.width = '1px';
        vid.style.height = '1px';
        vid.style.opacity = '0.001';
        vid.style.pointerEvents = 'none';
        document.body.appendChild(vid);

        externalPipCanvasRef.current = offscreenCanvas;
        pipVideoRef.current = vid;
        externalPipActiveRef.current = true;

        await new Promise<void>((resolve) => {
          if (vid.readyState >= 2) {
            resolve();
            return;
          }
          const done = () => resolve();
          vid.addEventListener('loadeddata', done, { once: true });
          window.setTimeout(done, 350);
        });

        await vid.play();

        if (typeof vid.requestPictureInPicture === 'function') {
          await vid.requestPictureInPicture();
          vid.addEventListener(
            'leavepictureinpicture',
            () => {
              closeExternalPip();
            },
            { once: true },
          );
          onMinimizeChange(true);
          return;
        }
      }
    } catch {
      closeExternalPip();
    }

    onMinimizeChange(true);
  };

  const startSession = useCallback(async () => {
    cleanupSession();
    const token = ++sessionTokenRef.current;
    claimAudioChannel('live-voice');
    updateStatus('connecting');
    setErrorMessage(null);
    setNoticeMessage(null);
    setIsMuted(false);
    isMutedRef.current = false;
    userTurnBufRef.current = '';
    aiTurnBufRef.current = '';
    bargeInFramesRef.current = 0;
    randomizeOrbColors();
    const storedImg = getStoredOrbImage();
    setCurrentOrbImage(storedImg);

    if (!navigator.mediaDevices?.getUserMedia) {
      updateStatus('error');
      setErrorMessage('المتصفح الحالي لا يدعم الوصول إلى الميكروفون.');
      releaseAudioChannel('live-voice');
      return;
    }

    let micStream: MediaStream;
    try {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (token !== sessionTokenRef.current) {
        micStream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = micStream;
    } catch {
      if (token === sessionTokenRef.current) {
        updateStatus('error');
        setErrorMessage('يرجى السماح بالوصول إلى الميكروفون.');
        releaseAudioChannel('live-voice');
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const inputCtx = new AudioCtx({ sampleRate: 16000 });
    const outputCtx = new AudioCtx({ sampleRate: 24000 });
    inputCtxRef.current = inputCtx;
    outputCtxRef.current = outputCtx;

    if (inputCtx.state === 'suspended') {
      await inputCtx.resume().catch(() => {});
    }
    if (outputCtx.state === 'suspended') {
      await outputCtx.resume().catch(() => {});
    }
    if (token !== sessionTokenRef.current) {
      inputCtx.close().catch(() => {});
      outputCtx.close().catch(() => {});
      micStream.getTracks().forEach((t) => t.stop());
      return;
    }

    const inputAnalyser = inputCtx.createAnalyser();
    inputAnalyser.fftSize = 64;
    inputAnalyserRef.current = inputAnalyser;

    const outputAnalyser = outputCtx.createAnalyser();
    outputAnalyser.fftSize = 64;

    const compressor = outputCtx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;

    const gainNode = outputCtx.createGain();
    gainNode.gain.value = volumeBoostRef.current;
    outputGainRef.current = gainNode;

    outputAnalyser.connect(gainNode);
    gainNode.connect(compressor);
    compressor.connect(outputCtx.destination);
    outputAnalyserRef.current = outputAnalyser;

    // Quietly preload gender-specific kiss audio into Web Audio buffer
    fetchKissBufferForVoice(voiceName, outputCtx).catch(() => {});

    const source = inputCtx.createMediaStreamSource(micStream);
    const processor = inputCtx.createScriptProcessor(4096, 1, 1);
    processorRef.current = processor;
    source.connect(inputAnalyser);
    inputAnalyser.connect(processor);
    processor.connect(inputCtx.destination);

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/live`);
    wsRef.current = ws;

    const inputBins = new Uint8Array(inputAnalyser.frequencyBinCount);
    const outputBins = new Uint8Array(outputAnalyser.frequencyBinCount);
    let lastTs = performance.now();

    const drawOrbFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      let micLevel = 0;
      if (!isMutedRef.current && inputAnalyserRef.current) {
        inputAnalyserRef.current.getByteFrequencyData(inputBins);
        let sum = 0;
        for (let i = 0; i < inputBins.length; i++) sum += inputBins[i];
        micLevel = Math.min(1, (sum / (inputBins.length * 255)) * 2.4);
      }

      let rawLevel = micLevel;
      if (speakingCountRef.current > 0 && outputAnalyserRef.current) {
        outputAnalyserRef.current.getByteFrequencyData(outputBins);
        let sum = 0;
        for (let i = 0; i < outputBins.length; i++) sum += outputBins[i];
        rawLevel = Math.min(1, (sum / (outputBins.length * 255)) * 2.4);

        if (
          !isMutedRef.current &&
          now - lastAiAudioAtRef.current > 260 &&
          micLevel > 0.24
        ) {
          bargeInFramesRef.current += 1;
          if (bargeInFramesRef.current >= 2) {
            bargeInFramesRef.current = 0;
            stopQueuedOutput();
            aiTurnBufRef.current = '';
            updateStatus('listening');
          }
        } else {
          bargeInFramesRef.current = 0;
        }
      } else {
        bargeInFramesRef.current = 0;
      }

      smoothLevelRef.current += (rawLevel - smoothLevelRef.current) * 0.2;
      const lvl = smoothLevelRef.current;
      phaseTimeRef.current += dt * (0.65 + lvl * 2.4);
      const t = phaseTimeRef.current;

      const sp = springPosRef.current;
      const sv = springVelRef.current;
      if (isDraggingOrbRef.current) {
        sp.x += (dragTargetOffsetRef.current.x - sp.x) * 0.45;
        sp.y += (dragTargetOffsetRef.current.y - sp.y) * 0.45;
        sv.vx = 0;
        sv.vy = 0;
      } else {
        const stiffness = 210;
        const damping = 13;
        const ax = -stiffness * sp.x - damping * sv.vx;
        const ay = -stiffness * sp.y - damping * sv.vy;
        sv.vx += ax * dt;
        sv.vy += ay * dt;
        sp.x += sv.vx * dt;
        sp.y += sv.vy * dt;
      }

      if (canvasRef.current) {
        const c = canvasRef.current;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.round(window.innerWidth * dpr);
        const targetH = Math.round(window.innerHeight * dpr);
        if (c.width !== targetW || c.height !== targetH) {
          c.width = targetW;
          c.height = targetH;
        }
        const rect = orbAnchorRef.current?.getBoundingClientRect();
        const anchorCenter = rect
          ? {
              cx: (rect.left + rect.width / 2) * dpr,
              cy: (rect.top + rect.height / 2) * dpr,
              baseR: Math.min(rect.width, rect.height) * 0.35 * dpr,
            }
          : {
              cx: targetW / 2,
              cy: targetH / 2,
              baseR: Math.min(targetW, targetH) * 0.15,
            };
        drawElasticOrb(
          c,
          t,
          lvl,
          sp.x * dpr,
          sp.y * dpr,
          false,
          anchorCenter,
          currentOrbImage,
        );
      }
      if (miniCanvasRef.current) {
        drawElasticOrb(
          miniCanvasRef.current,
          t,
          lvl,
          sp.x * 0.35,
          sp.y * 0.35,
          true,
          undefined,
          currentOrbImage,
        );
      }
      if (externalPipActiveRef.current && externalPipCanvasRef.current) {
        drawElasticOrb(
          externalPipCanvasRef.current,
          t,
          lvl,
          0,
          0,
          true,
          undefined,
          currentOrbImage,
        );
      }

      rafRef.current = requestAnimationFrame(drawOrbFrame);
    };

    rafRef.current = requestAnimationFrame(drawOrbFrame);

    ws.onopen = () => {
      if (token !== sessionTokenRef.current) return;
      const mergedContext = [
        historyContextRef.current,
        sessionTurnsRef.current.length > 0
          ? `[من نفس هذه المكالمة الصوتية:]\n${sessionTurnsRef.current.join('\n')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      ws.send(
        JSON.stringify({
          type: 'start',
          tone: toneRef.current,
          voiceName,
          appLanguage: appLanguageRef.current,
          customInstruction: customInstructionRef.current,
          historyContext: mergedContext,
          memoryContext: memoryContextRef.current,
          appContext: appContextRef.current,
          userProfile: userProfileRef.current,
        }),
      );
    };

    processor.onaudioprocess = (e) => {
      if (
        token !== sessionTokenRef.current ||
        isMutedRef.current ||
        isSongPlayingRef.current
      ) {
        return;
      }
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
      const channelData = e.inputBuffer.getChannelData(0);
      const pcm16 = downsampleTo16k(channelData, inputCtx.sampleRate);
      const base64 = int16ToBase64(pcm16);
      wsRef.current.send(JSON.stringify({ type: 'audio', audio: base64 }));
    };

    ws.onmessage = (event) => {
      if (token !== sessionTokenRef.current) return;
      let msg: {
        type?: string;
        data?: string;
        text?: string;
        message?: string;
        url?: string;
        songId?: string;
      };
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }

      if (msg.type === 'play_song' && msg.url) {
        startSongPlayback(msg.url);
        return;
      }

      if (msg.type === 'ready') {
        updateStatus(isMutedRef.current ? 'muted' : 'listening');
        if (outputCtxRef.current && outputCtxRef.current.state !== 'closed') {
          fetchKissBufferForVoice(voiceNameRef.current, outputCtxRef.current).catch(
            () => {},
          );
        }
        return;
      }

      if (msg.type === 'input_transcript' && msg.text) {
        if (turnDoneRef.current && speakingCountRef.current === 0) {
          resetKissTurnState();
        }
        userTurnBufRef.current += msg.text;
        if (isKissRequestText(userTurnBufRef.current)) {
          userRequestedKissRef.current = true;
        }
        return;
      }

      if (msg.type === 'output_transcript' && msg.text) {
        if (isSongPlayingRef.current) return;
        aiTurnBufRef.current += msg.text;
        const normalizedAi = aiTurnBufRef.current
          .replace(/[\u064B-\u065F\u0670]/g, '')
          .replace(/[أإآ]/g, 'ا')
          .replace(/ة/g, 'ه');
        if (
          /(بوسه|بوس|بوصه|قبله|اموا+ه|موا+ه|موا+ح|kiss|mm+wah)/i.test(
            normalizedAi,
          )
        ) {
          aiSaidKissPhraseRef.current = true;
        }
        return;
      }

      if (msg.type === 'audio' && msg.data && outputCtxRef.current) {
        if (isSongPlayingRef.current) return;
        const ctx = outputCtxRef.current;
        const float32 = base64PcmToFloat32(msg.data);
        const audioBuffer = ctx.createBuffer(1, float32.length, 24000);
        audioBuffer.copyToChannel(new Float32Array(float32), 0);

        const bufSource = ctx.createBufferSource();
        bufSource.buffer = audioBuffer;
        if (outputAnalyserRef.current) {
          bufSource.connect(outputAnalyserRef.current);
        } else {
          bufSource.connect(ctx.destination);
        }

        const now = ctx.currentTime;
        const startTime = Math.max(now, nextStartTimeRef.current);
        nextStartTimeRef.current = startTime + audioBuffer.duration;

        if (speakingCountRef.current === 0) {
          lastAiAudioAtRef.current = performance.now();
        }
        speakingCountRef.current += 1;
        updateStatus('speaking');
        activeSourcesRef.current.add(bufSource);

        bufSource.onended = () => {
          activeSourcesRef.current.delete(bufSource);
          speakingCountRef.current = Math.max(0, speakingCountRef.current - 1);
          if (speakingCountRef.current === 0) {
            updateStatus(isMutedRef.current ? 'muted' : 'listening');
            maybePlayKissAfterSilence();
          }
        };

        bufSource.start(startTime);
        return;
      }

      if (msg.type === 'interrupted') {
        stopQueuedOutput();
        aiTurnBufRef.current = '';
        resetKissTurnState();
        if (kissTimerRef.current !== null) {
          window.clearTimeout(kissTimerRef.current);
          kissTimerRef.current = null;
        }
        updateStatus(isMutedRef.current ? 'muted' : 'listening');
        return;
      }

      if (msg.type === 'turn_complete') {
        turnDoneRef.current = true;
        flushTurnIfAny();
        maybePlayKissAfterSilence();
        return;
      }

      if (msg.type === 'error' || msg.type === 'closed') {
        updateStatus('error');
        setErrorMessage(
          msg.message ||
            'انتهى اتصال المحادثة الصوتية. اضغط إعادة المحاولة للمتابعة.',
        );
        cleanupSession();
      }
    };

    ws.onerror = () => {
      if (token !== sessionTokenRef.current) return;
      updateStatus('error');
      setErrorMessage('تعذر الاتصال بخادم المحادثة الصوتية.');
      cleanupSession();
    };
  }, [cleanupSession, fetchKissBufferForVoice, flushTurnIfAny, maybePlayKissAfterSilence, randomizeOrbColors, resetKissTurnState, startSongPlayback, stopQueuedOutput, voiceName]);

  useEffect(() => {
    if (open && !voiceMenuOpen) {
      startSession();
    } else if (open && voiceMenuOpen) {
      cleanupSession();
    } else {
      stopPreviewAudio();
      flushTurnIfAny();
      cleanupSession();
      setVoiceMenuOpen(false);
    }
    return () => {
      cleanupSession();
    };
  }, [
    open,
    voiceMenuOpen,
    voiceName,
    startSession,
    flushTurnIfAny,
    cleanupSession,
    stopPreviewAudio,
  ]);

  useEffect(() => {
    if (!open || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return;
    }
    wsRef.current.send(
      JSON.stringify({
        type: 'context_sync',
        tone,
        voiceName,
        appLanguage,
        customInstruction,
        memoryContext,
        appContext: appContextSummary,
        userProfile,
      }),
    );
  }, [open, userProfile, tone, voiceName, appLanguage, customInstruction, memoryContext, appContextSummary]);

  if (!open) return null;

  const playLiveMicTone = (unmuting: boolean) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(unmuting ? 520 : 660, now);
      osc.frequency.exponentialRampToValueAtTime(
        unmuting ? 780 : 420,
        now + 0.09,
      );
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
      osc.onended = () => {
        ctx.close().catch(() => {});
      };
    } catch {
      // Ignore audio tone failures
    }
  };

  const toggleMute = () => {
    const next = !isMuted;
    playLiveMicTone(!next);
    setIsMuted(next);
    isMutedRef.current = next;
    if (
      speakingCountRef.current === 0 &&
      statusRef.current !== 'error' &&
      statusRef.current !== 'connecting'
    ) {
      updateStatus(next ? 'muted' : 'listening');
    }
  };

  const handleEndCall = () => {
    rotateStoredOrbImage();
    stopPreviewAudio();
    flushTurnIfAny();
    cleanupSession();
    onClose();
  };

  const handleOrbPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingOrbRef.current = true;
    dragStartPointerRef.current = { x: e.clientX, y: e.clientY };
    rawDragDeltaRef.current = { x: 0, y: 0 };
    dragTargetOffsetRef.current = { x: 0, y: 0 };
  };

  const handleOrbPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingOrbRef.current || !dragStartPointerRef.current) return;
    const rawDx = e.clientX - dragStartPointerRef.current.x;
    const rawDy = e.clientY - dragStartPointerRef.current.y;
    rawDragDeltaRef.current = { x: rawDx, y: rawDy };

    const elastic = (v: number) =>
      Math.sign(v) * ((Math.abs(v) * 200) / (Math.abs(v) + 240));
    dragTargetOffsetRef.current = {
      x: elastic(rawDx),
      y: elastic(rawDy),
    };
  };

  const handleOrbPointerUp = () => {
    if (!isDraggingOrbRef.current) return;
    const pulledDownIntoChat = rawDragDeltaRef.current.y > 90;
    isDraggingOrbRef.current = false;
    dragStartPointerRef.current = null;
    rawDragDeltaRef.current = { x: 0, y: 0 };
    dragTargetOffsetRef.current = { x: 0, y: 0 };

    if (pulledDownIntoChat) {
      springPosRef.current = { x: 0, y: 0 };
      springVelRef.current = { vx: 0, vy: 0 };
      onMinimizeChange(true);
    }
  };

  const handleOpenVoiceMenu = () => {
    setPreviewError(null);
    setVoiceMenuOpen(true);
  };

  const handleCloseVoiceMenu = () => {
    stopPreviewAudio();
    setPreviewError(null);
    setVoiceMenuOpen(false);
  };

  const handleSelectAndPlayVoice = async (voice: VoiceOption) => {
    onChangeVoice(voice.id);
    stopPreviewAudio();
    claimAudioChannel('voice-preview');
    const token = ++previewTokenRef.current;
    setPreviewError(null);

    const playDataUrl = async (dataUrl: string) => {
      if (token !== previewTokenRef.current) return;
      const audio = new Audio(dataUrl);
      previewAudioRef.current = audio;
      setPreviewPlayingId(voice.id);
      audio.onended = () => {
        if (previewAudioRef.current === audio) {
          previewAudioRef.current = null;
          setPreviewPlayingId(null);
          releaseAudioChannel('voice-preview');
        }
      };
      audio.onerror = () => {
        if (previewAudioRef.current === audio) {
          previewAudioRef.current = null;
          setPreviewPlayingId(null);
          releaseAudioChannel('voice-preview');
        }
      };
      await audio.play();
    };

    const cached = previewCacheRef.current.get(voice.id);
    if (cached) {
      try {
        await playDataUrl(cached);
      } catch {
        if (token === previewTokenRef.current) {
          setPreviewPlayingId(null);
          releaseAudioChannel('voice-preview');
        }
      }
      return;
    }

    const controller = new AbortController();
    previewAbortRef.current = controller;
    setPreviewLoadingId(voice.id);

    try {
      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: voice.sampleText,
          voiceName: voice.id,
        }),
        signal: controller.signal,
      });
      const data = await resp.json();
      if (token !== previewTokenRef.current) return;
      if (!resp.ok || !data?.audioBase64) {
        throw new Error(data?.error || 'تعذر تشغيل عينة الصوت.');
      }
      const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      previewCacheRef.current.set(voice.id, dataUrl);
      if (previewAbortRef.current === controller) {
        setPreviewLoadingId(null);
        await playDataUrl(dataUrl);
      }
    } catch (err) {
      if (
        (err as Error).name !== 'AbortError' &&
        token === previewTokenRef.current
      ) {
        setPreviewLoadingId(null);
        setPreviewPlayingId(null);
        releaseAudioChannel('voice-preview');
        setPreviewError(
          err instanceof Error ? err.message : 'تعذر تشغيل عينة الصوت.',
        );
      }
    }
  };

  if (minimized) {
    const posStyle = miniPos
      ? { left: `${miniPos.x}px`, top: `${miniPos.y}px` }
      : { left: 'calc(50% - 22px)', bottom: '14px' };

    return (
      <>
        {cameraActive && (
          <div className="fixed bottom-24 end-4 z-40 overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-black shadow-xl">
            <video
              ref={cameraVideoRef}
              autoPlay
              muted
              playsInline
              className={`h-32 w-24 object-cover ${cameraFacing === 'user' ? '-scale-x-100' : ''}`}
            />
            <button
              type="button"
              onClick={handleSwitchCamera}
              className="absolute bottom-1.5 start-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black/85"
              aria-label={copy.switchCameraLabel}
              title={copy.switchCameraLabel}
            >
              <SwitchCamera className="h-4 w-4" />
            </button>
          </div>
        )}

        <button
          type="button"
          style={posStyle}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const rect = e.currentTarget.getBoundingClientRect();
            miniDragRef.current = {
              active: true,
              moved: false,
              startX: e.clientX,
              startY: e.clientY,
              originX: rect.left,
              originY: rect.top,
            };
          }}
          onPointerMove={(e) => {
            if (!miniDragRef.current.active) return;
            const dx = e.clientX - miniDragRef.current.startX;
            const dy = e.clientY - miniDragRef.current.startY;
            if (Math.hypot(dx, dy) > 6) {
              miniDragRef.current.moved = true;
            }
            if (miniDragRef.current.moved) {
              const clampedX = Math.max(
                8,
                Math.min(
                  window.innerWidth - 52,
                  miniDragRef.current.originX + dx,
                ),
              );
              const clampedY = Math.max(
                8,
                Math.min(
                  window.innerHeight - 52,
                  miniDragRef.current.originY + dy,
                ),
              );
              setMiniPos({ x: clampedX, y: clampedY });
            }
          }}
          onPointerUp={() => {
            const wasMoved = miniDragRef.current.moved;
            miniDragRef.current.active = false;
            if (!wasMoved) {
              onMinimizeChange(false);
            }
          }}
          onPointerCancel={() => {
            miniDragRef.current.active = false;
          }}
          className="fixed z-40 flex h-10 w-10 items-center justify-center rounded-full overflow-hidden touch-none cursor-grab active:cursor-grabbing focus:outline-none shadow-lg"
          aria-label={copy.expandVoiceLabel}
          title={copy.expandVoiceLabel}
        >
          <canvas
            ref={miniCanvasRef}
            width={100}
            height={100}
            className="h-10 w-10 rounded-full block pointer-events-none"
          />
        </button>
      </>
    );
  }

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col bg-white/95 dark:bg-[#181818]/95 backdrop-blur-xl text-neutral-900 dark:text-neutral-100"
      role="dialog"
      aria-modal="true"
    >
      {introPhase ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="h-3.5 w-3.5 rounded-full bg-[#2563EB] shadow-md animate-pulse" />
        </div>
      ) : (
        <>
          <header className="relative z-10 flex h-16 shrink-0 items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenDrawer}
            className="flex items-center justify-center rounded-full h-11 w-11 text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            aria-label={copy.openMenu}
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleOpenVoiceMenu}
            className="flex items-center justify-center rounded-full h-11 w-11 bg-white dark:bg-neutral-100 text-neutral-950 hover:bg-neutral-100 transition-colors shadow-md border border-neutral-200"
            aria-label={copy.chooseVoice}
            title={copy.chooseVoice}
          >
            <SlidersHorizontal className="h-5 w-5 text-neutral-950" />
          </button>
        </div>
      </header>

      <main
        ref={orbAnchorRef}
        className="relative flex flex-1 items-center justify-center overflow-hidden touch-none select-none"
        onPointerDown={handleOrbPointerDown}
        onPointerMove={handleOrbPointerMove}
        onPointerUp={handleOrbPointerUp}
        onPointerCancel={handleOrbPointerUp}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full block pointer-events-none"
        />

        {cameraActive && (
          <div className="absolute top-4 end-4 z-20 overflow-hidden rounded-3xl border-2 border-[#2563EB]/40 bg-black shadow-2xl">
            <video
              ref={cameraVideoRef}
              autoPlay
              muted
              playsInline
              className={`h-48 w-36 object-cover ${cameraFacing === 'user' ? '-scale-x-100' : ''}`}
            />
            <button
              type="button"
              onClick={handleSwitchCamera}
              className="absolute bottom-2 start-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black/90"
              aria-label={copy.switchCameraLabel}
              title={copy.switchCameraLabel}
            >
              <SwitchCamera className="h-4.5 w-4.5" />
            </button>
          </div>
        )}

        {isSongPlaying && (
          <div className="absolute bottom-26 z-30 flex items-center justify-center">
            <button
              type="button"
              onClick={stopSongPlayback}
              className="flex items-center justify-center gap-1.5 rounded-full bg-black px-4 py-1.5 text-xs font-bold text-white shadow-xl border border-neutral-800 hover:bg-neutral-900 active:scale-95 transition-all min-h-[34px]"
              aria-label={copy.closeBtn}
              title={copy.closeBtn}
            >
              <X className="h-3.5 w-3.5 text-white" />
              <span>{copy.closeBtn}</span>
            </button>
          </div>
        )}

        <div className="absolute bottom-8 z-20 flex items-center gap-4">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleUploadImages}
          />
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="flex items-center justify-center rounded-full h-14 w-14 bg-white dark:bg-neutral-100 text-neutral-950 hover:scale-105 transition-all shadow-lg border border-neutral-200"
            aria-label={copy.uploadImageLiveLabel}
            title={copy.uploadImageLiveLabel}
          >
            <ImageIcon className="h-6 w-6 text-neutral-950" />
          </button>

          <button
            type="button"
            onClick={toggleMute}
            className={`flex items-center justify-center rounded-full h-14 w-14 transition-all shadow-lg ${
              isMuted
                ? 'bg-red-600 text-white'
                : 'bg-white dark:bg-[#2A2A2A] text-neutral-800 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-700 hover:scale-105'
            }`}
            aria-label={isMuted ? copy.unmuteMicLabel : copy.muteMicLabel}
            title={isMuted ? copy.unmuteMicLabel : copy.muteMicLabel}
          >
            {isMuted ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
          </button>



          <button
            type="button"
            onClick={handleEndCall}
            className="flex items-center justify-center rounded-full h-14 w-14 bg-white dark:bg-neutral-100 text-neutral-950 hover:scale-105 transition-all shadow-lg border border-neutral-200"
            aria-label={copy.endCallLabel}
            title={copy.endCallLabel}
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {errorMessage && (
          <div className="absolute inset-x-6 top-12 z-30 mx-auto max-w-sm rounded-2xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/90 p-4 text-center text-xs text-red-700 dark:text-red-200 shadow-2xl space-y-3">
            <div>{errorMessage}</div>
            <button
              type="button"
              onClick={startSession}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 font-bold text-white hover:bg-[#1D4ED8] transition-colors"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{copy.retryBtn}</span>
            </button>
          </div>
        )}

        {noticeMessage && (
          <div className="absolute inset-x-6 top-12 z-30 mx-auto max-w-sm rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/90 p-3 text-center text-xs text-amber-800 dark:text-amber-200 shadow-xl">
            {noticeMessage}
          </div>
        )}
      </main>

      {voiceMenuOpen && (
        <div
          dir={getLanguageByCode(appLanguage).dir}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={handleCloseVoiceMenu}
            aria-hidden="true"
          />

          <div className="relative z-10 flex w-full max-w-md max-h-[85vh] flex-col rounded-t-3xl sm:rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#202020] p-5 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3 mb-3">
              <h2 className="text-base font-bold">{copy.chooseVoice}</h2>
              <button
                type="button"
                onClick={handleCloseVoiceMenu}
                className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                aria-label={copy.closeBtn}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {VOICE_OPTIONS.map((voice) => {
                const isSelected = voice.id === voiceName;
                const isLoading = previewLoadingId === voice.id;
                const isPlaying = previewPlayingId === voice.id;

                return (
                  <div
                    key={voice.id}
                    onClick={() => handleSelectAndPlayVoice(voice)}
                    className={`flex items-center justify-between rounded-2xl border p-3.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#2563EB] bg-[#2563EB]/10'
                        : 'border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#282828] hover:bg-neutral-100 dark:hover:bg-[#323232]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2563EB] text-white font-bold text-sm">
                        {voice.name.charAt(0)}
                      </div>
                      <div>
                        <div className="text-sm font-bold">
                          <span>{getLocalizedVoiceName(voice, appLanguage)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {isLoading ? (
                        <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" />
                      ) : isPlaying ? (
                        <Volume2 className="h-5 w-5 text-[#2563EB] animate-pulse" />
                      ) : (
                        <Volume2 className="h-5 w-5 text-neutral-400" />
                      )}
                      {isSelected && <Check className="h-5 w-5 text-[#2563EB]" />}
                    </div>
                  </div>
                );
              })}
            </div>
            {previewError && (
              <div className="mt-3 rounded-xl bg-red-50 dark:bg-red-950/40 p-2 text-xs text-red-600 dark:text-red-300">
                {previewError}
              </div>
            )}
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
