"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  Mic,
  Square,
  CheckCircle2,
  Plus,
  Printer,
  Wand2,
  Download,
  RotateCcw,
  Check,
  X,
  Bell,
} from "lucide-react";
import type { DuplicateCandidate, ExtractedGarment, ProductDTO } from "@/lib/types";
import { compressMobilePhoto, enhanceGarmentToCreamStudio } from "@/lib/clientStudio";
import { useAppPreferences } from "../AppPreferencesProvider";
import LabelPrintModal from "./LabelPrintModal";

export interface ExternalMergeEvent {
  product: ProductDTO;
  qrDataUrl: string;
}

interface CaptureTabProps {
  storeName: string;
  onInventoryUpdated: () => Promise<void>;
  onOpenInStudio: (productId: string) => void;
  onDuplicatesDetected: (payload: {
    duplicates: DuplicateCandidate[];
    quantity: number;
    incomingTitle: string;
  }) => void;
  onOpenNotifications: () => void;
  pendingDuplicateCount: number;
  externalMergeResult: ExternalMergeEvent | null;
  onClearExternalMerge: () => void;
}

const CATEGORIES = [
  "Chaquetas",
  "Abrigos",
  "Vestidos",
  "Blusas",
  "Pantalones",
  "Suéteres",
  "Carteras",
  "Calzado",
  "Accesorios",
  "Ropa",
];

type BrowserSpeechRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  onresult: (event: {
    resultIndex?: number;
    results: ArrayLike<{ isFinal?: boolean; 0: { transcript: string } }>;
  }) => void;
  onerror?: (event: { error?: string }) => void;
  onend?: () => void;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type VoiceStage = "idle" | "recording" | "recorded";

export default function CaptureTab({
  storeName,
  onInventoryUpdated,
  onOpenInStudio,
  onDuplicatesDetected,
  onOpenNotifications,
  pendingDuplicateCount,
  externalMergeResult,
  onClearExternalMerge,
}: CaptureTabProps) {
  const { t, lang } = useAppPreferences();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const speechRecRef = useRef<BrowserSpeechRecognition | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const preRecordingTextRef = useRef<string>("");
  const latestTextRef = useRef<string>("");
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [imagePreview, setImagePreview] = useState<string>("/products/chaqueta-denim-raw.jpg");
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string>("image/jpeg");
  const [textNote, setTextNote] = useState<string>("");

  // Voice state: idle -> recording -> recorded (edit directly in main textarea + Accept/Cancel)
  const [voiceStage, setVoiceStage] = useState<VoiceStage>("idle");
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedAudioBase64, setRecordedAudioBase64] = useState<string | null>(null);
  const [recordedAudioMime, setRecordedAudioMime] = useState<string>("audio/webm");
  const [transcribingFallback, setTranscribingFallback] = useState(false);
  const [audioAppliedBanner, setAudioAppliedBanner] = useState<string | null>(null);
  const [serverHasCloudAudioAI, setServerHasCloudAudioAI] = useState(false);
  const voiceModeRef = useRef<"speech" | "recorder" | null>(null);
  const finalSpeechRef = useRef<string>("");
  const userStoppedSpeechRef = useRef<boolean>(false);

  useEffect(() => {
    fetch("/api/ai/status", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.hasGroq || d.hasGemini) setServerHasCloudAudioAI(true);
      })
      .catch(() => {});
  }, []);

  const [processingAI, setProcessingAI] = useState(false);
  const [extracted, setExtracted] = useState<ExtractedGarment | null>(null);

  const [formState, setFormState] = useState({
    title: "",
    brand: "Selección USA",
    category: "Chaquetas",
    size: "M",
    color: "",
    material: "",
    description: "",
    originStore: "Outlet EE. UU.",
    costUsd: 30,
    salePriceUsd: 78,
    quantity: 1,
    status: "ACTIVO" as "ACTIVO" | "EN_TRANSITO",
  });

  const [saving, setSaving] = useState(false);
  const [savedResult, setSavedResult] = useState<{
    mode: "CREATED" | "MERGED";
    product: ProductDTO;
    qrDataUrl: string;
  } | null>(null);
  const [enhancingSaved, setEnhancingSaved] = useState(false);
  const [studioNotice, setStudioNotice] = useState<string | null>(null);
  const [showLabelModal, setShowLabelModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    latestTextRef.current = textNote;
  }, [textNote]);

  useEffect(() => {
    if (externalMergeResult) {
      setSavedResult({
        mode: "MERGED",
        product: externalMergeResult.product,
        qrDataUrl: externalMergeResult.qrDataUrl,
      });
      onClearExternalMerge();
    }
  }, [externalMergeResult, onClearExternalMerge]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      try {
        speechRecRef.current?.abort();
      } catch {
        // Ignore
      }
    };
  }, []);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressMobilePhoto(file, 1200, 0.86);
      setImagePreview(compressed.dataUrl);
      setImageBase64(compressed.base64);
      setImageMime(compressed.mimeType);
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        setImagePreview(dataUrl);
        const [meta, b64] = dataUrl.split(",");
        setImageBase64(b64 ?? null);
        setImageMime(meta.match(/data:(.*?);/)?.[1] || file.type || "image/jpeg");
      };
      reader.readAsDataURL(file);
    }
  }

  function cleanupMicHandles() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    mediaStreamRef.current = null;
    mediaRecorderRef.current = null;
    voiceModeRef.current = null;
  }

  async function finalizeRecorder(): Promise<{ base64: string | null; mimeType: string }> {
    userStoppedSpeechRef.current = true;
    try {
      speechRecRef.current?.stop();
    } catch {
      // Ignore
    }
    speechRecRef.current = null;

    if (voiceModeRef.current === "speech") {
      cleanupMicHandles();
      return { base64: null, mimeType: "audio/webm" };
    }

    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") {
      cleanupMicHandles();
      return { base64: recordedAudioBase64, mimeType: recordedAudioMime };
    }

    return new Promise((resolve) => {
      recorder.onstop = () => {
        const mimeType = recorder.mimeType || "audio/webm";
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        cleanupMicHandles();

        if (blob.size === 0) {
          resolve({ base64: null, mimeType });
          return;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || "");
          const [meta, b64] = dataUrl.split(",");
          const finalMime = meta?.match(/data:(.*?);/)?.[1] || mimeType;
          setRecordedAudioBase64(b64 ?? null);
          setRecordedAudioMime(finalMime);
          resolve({ base64: b64 ?? null, mimeType: finalMime });
        };
        reader.readAsDataURL(blob);
      };
      recorder.stop();
    });
  }

  async function startVoiceRecording() {
    setErrorMsg(null);
    setAudioAppliedBanner(null);
    setRecordedAudioBase64(null);
    preRecordingTextRef.current = textNote.trim();
    finalSpeechRef.current = "";
    userStoppedSpeechRef.current = false;

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    // IMPORTANTE EN CELULARES: solo un motor puede usar el micrófono a la vez.
    // 1) Si el navegador soporta SpeechRecognition y NO hay Groq/Gemini cloud activo (o para dictado en vivo inmediato en Android/Chrome),
    //    usamos EXCLUSIVAMENTE SpeechRecognition (sin abrir MediaRecorder que bloquea el micrófono móvil).
    if (SpeechRec && !serverHasCloudAudioAI) {
      try {
        const rec = new SpeechRec();
        rec.lang = lang === "en" ? "en-US" : "es-EC";
        rec.continuous = false; // Más estable en Chrome Android (re-inicia limpio en onend)
        rec.interimResults = true;
        rec.maxAlternatives = 1;

        rec.onresult = (event) => {
          let interim = "";
          const startIdx = event.resultIndex ?? 0;
          for (let i = startIdx; i < event.results.length; i++) {
            const resItem = event.results[i];
            const piece = resItem[0]?.transcript?.trim() || "";
            if (!piece) continue;
            if (resItem.isFinal) {
              finalSpeechRef.current = finalSpeechRef.current
                ? `${finalSpeechRef.current} ${piece}`
                : piece;
            } else {
              interim = interim ? `${interim} ${piece}` : piece;
            }
          }

          const combinedSpoken = [finalSpeechRef.current, interim].filter(Boolean).join(" ").trim();
          const prefix = preRecordingTextRef.current;
          const nextText = [prefix, combinedSpoken].filter(Boolean).join(" ").trim();
          setTextNote(nextText);
          latestTextRef.current = nextText;
        };

        rec.onerror = (ev) => {
          const code = ev?.error;
          if (code === "not-allowed" || code === "service-not-allowed") {
            userStoppedSpeechRef.current = true;
            cleanupMicHandles();
            setVoiceStage("idle");
            setErrorMsg(
              lang === "en"
                ? "Microphone permission denied. Allow microphone access in browser settings."
                : "Permiso de micrófono denegado. Habilita el micrófono en el candado de la barra del navegador."
            );
          } else if (code === "audio-capture") {
            userStoppedSpeechRef.current = true;
            cleanupMicHandles();
            setVoiceStage("idle");
            setErrorMsg(
              "No se detectó micrófono disponible. Cierra otras apps que usen el micrófono o usa el 🎤 de tu teclado."
            );
          }
        };

        rec.onend = () => {
          // En móvil continuous=false termina tras una pausa; si el usuario no pulsó Detener/Aceptar, continúa escuchando
          if (!userStoppedSpeechRef.current && voiceModeRef.current === "speech") {
            try {
              rec.start();
            } catch {
              cleanupMicHandles();
              setVoiceStage("recorded");
            }
          }
        };

        speechRecRef.current = rec;
        voiceModeRef.current = "speech";
        rec.start();
        setVoiceStage("recording");
        setRecordingSeconds(0);
        timerRef.current = setInterval(() => {
          setRecordingSeconds((s) => s + 1);
        }, 1000);
        return;
      } catch {
        // Fallback a MediaRecorder si SpeechRec falla al arrancar
      }
    }

    // 2) Modo MediaRecorder exclusivo (cuando GROQ_API_KEY/GEMINI_API_KEY está activo en el servidor o en navegadores sin SpeechRecognition)
    if (!serverHasCloudAudioAI && !SpeechRec) {
      setErrorMsg(
        lang === "en"
          ? "This mobile browser doesn't support native live dictation. Tap the 🎤 button on your phone keyboard inside the text box, or add GROQ_API_KEY on the server."
          : "Este navegador móvil no soporta dictado nativo directo. Toca el 🎤 del teclado de tu celular dentro del recuadro para dictar al instante (o configura GROQ_API_KEY en el servidor)."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      mediaRecorderRef.current = recorder;
      voiceModeRef.current = "recorder";
      recorder.start();
      setVoiceStage("recording");
      setRecordingSeconds(0);

      timerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setErrorMsg(
        lang === "en"
          ? "Could not access microphone. Allow mic permissions or type below."
          : "No se pudo acceder al micrófono. Revisa los permisos del navegador o escribe directamente en el recuadro."
      );
    }
  }

  /**
   * Detener la grabación para corregir con calma el texto en el rectángulo principal
   * antes de pulsar Aceptar.
   */
  async function handleStopRecordingToEdit() {
    const audio = await finalizeRecorder();
    setVoiceStage("recorded");

    // Si SpeechRecognition no escribió texto y hay GEMINI_API_KEY, transcribir al textarea principal
    if (!latestTextRef.current.trim() && audio.base64) {
      setTranscribingFallback(true);
      try {
        const res = await fetch("/api/ai/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            audioBase64: audio.base64,
            audioMimeType: audio.mimeType,
            transcribeOnly: true,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.transcript) {
            setTextNote(data.transcript);
            latestTextRef.current = data.transcript;
          }
        }
      } catch {
        // Ignore
      } finally {
        setTranscribingFallback(false);
      }
    }
  }

  function handleCancelAction() {
    userStoppedSpeechRef.current = true;
    try {
      speechRecRef.current?.abort();
    } catch {
      // Ignore
    }
    speechRecRef.current = null;

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.onstop = () => {
        audioChunksRef.current = [];
        cleanupMicHandles();
      };
      mediaRecorderRef.current.stop();
    } else {
      cleanupMicHandles();
    }

    setRecordedAudioBase64(null);
    setRecordingSeconds(0);
    setVoiceStage("idle");
    setTextNote("");
    latestTextRef.current = "";
    setErrorMsg(null);
    setAudioAppliedBanner(null);
  }

  async function handleAcceptAction() {
    let audioB64 = recordedAudioBase64;
    let audioMime = recordedAudioMime;
    const wasVoice = voiceStage !== "idle";

    if (voiceStage === "recording") {
      const finalized = await finalizeRecorder();
      audioB64 = finalized.base64;
      audioMime = finalized.mimeType;
    }

    const noteToProcess = latestTextRef.current.trim();
    if (!noteToProcess && !audioB64) {
      setErrorMsg(
        lang === "en"
          ? "Speak or type the garment details before accepting."
          : "Dicta o escribe los datos de la prenda antes de aceptar."
      );
      return;
    }

    setProcessingAI(true);
    setErrorMsg(null);
    setSavedResult(null);
    setStudioNotice(null);
    setAudioAppliedBanner(null);

    try {
      const res = await fetch("/api/ai/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          textNote: noteToProcess,
          audioBase64: noteToProcess ? null : audioB64,
          audioMimeType: audioMime,
          imageBase64,
          imageMimeType: imageMime,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Error al procesar los datos");
        return;
      }

      const ext: ExtractedGarment = data.extracted;
      setExtracted(ext);

      if (ext.transcript && !noteToProcess) {
        setTextNote(ext.transcript);
      }

      setFormState({
        title: ext.title,
        brand: ext.brand,
        category: ext.category,
        size: ext.size,
        color: ext.color,
        material: ext.material,
        description: ext.description,
        originStore: ext.originStore,
        costUsd: ext.costUsd,
        salePriceUsd: ext.salePriceUsd,
        quantity: ext.quantity,
        status: "ACTIVO",
      });

      setVoiceStage("idle");
      setRecordedAudioBase64(null);
      setRecordingSeconds(0);

      setAudioAppliedBanner(
        wasVoice
          ? lang === "en"
            ? "Audio accepted — garment fields filled automatically!"
            : "Audio aceptado — los campos de la prenda se llenaron automáticamente."
          : lang === "en"
            ? "Text accepted — garment fields filled automatically!"
            : "Datos aceptados — los campos de la prenda se llenaron automáticamente."
      );

      const dups: DuplicateCandidate[] = data.duplicates ?? [];
      if (dups.length > 0) {
        onDuplicatesDetected({
          duplicates: dups,
          quantity: ext.quantity,
          incomingTitle: ext.title,
        });
      }
    } catch {
      setErrorMsg("Error de red procesando los datos.");
    } finally {
      setProcessingAI(false);
    }
  }

  async function handleCreateNewProduct(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_NEW",
          ...formState,
          extraCostUsd: 0,
          originalImageUrl: imagePreview,
          rawTranscript: extracted?.transcript || textNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "No se pudo registrar la prenda");
        return;
      }
      setSavedResult({
        mode: "CREATED",
        product: data.product,
        qrDataUrl: data.qrDataUrl,
      });
      await onInventoryUpdated();
    } finally {
      setSaving(false);
    }
  }

  async function handleEnhanceSavedPhoto() {
    if (!savedResult) return;
    setEnhancingSaved(true);
    setStudioNotice("Recortando fondo y aplicando fondo crema predeterminado...");
    try {
      const clientEnhancedDataUrl = await enhanceGarmentToCreamStudio(
        savedResult.product.originalImageUrl,
        (msg) => setStudioNotice(msg)
      );

      const res = await fetch("/api/ai/enhance-photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: savedResult.product.id,
          style: "crema",
          clientEnhancedDataUrl: clientEnhancedDataUrl ?? undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.product) {
        setSavedResult((prev) => (prev ? { ...prev, product: data.product } : null));
        setStudioNotice(
          data.notes || "Foto lista sobre fondo crema uniforme (#F5EFE6) para catálogo y redes."
        );
        await onInventoryUpdated();
      }
    } finally {
      setEnhancingSaved(false);
    }
  }

  function resetWorkflow() {
    handleCancelAction();
    setExtracted(null);
    setSavedResult(null);
    setStudioNotice(null);
  }

  const estProfit = formState.salePriceUsd - formState.costUsd;
  const estMarginPct =
    formState.salePriceUsd > 0 ? ((estProfit / formState.salePriceUsd) * 100).toFixed(1) : "0";

  const formattedTimer = `${Math.floor(recordingSeconds / 60)}:${String(recordingSeconds % 60).padStart(2, "0")}`;

  // Mostrar Aceptar y Cancelar en la zona inferior cuando se grabe audio (o cuando haya texto escrito para llenar)
  const showAcceptCancelBar =
    voiceStage === "recording" || voiceStage === "recorded" || textNote.trim().length > 0;

  const cardClass =
    "bg-white/88 dark:bg-[#111625]/88 backdrop-blur-md rounded-3xl border border-white/90 dark:border-white/10 shadow-md shadow-black/5";
  const inputClass =
    "w-full px-3.5 py-2.5 rounded-xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E2DBD1] dark:border-white/15 text-sm focus:outline-none focus:border-[#141413] dark:focus:border-[#F59E0B]";

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Compact Mobile Stepper */}
      <div className="flex sm:hidden items-center justify-between gap-1.5 bg-white/85 dark:bg-[#111625]/85 backdrop-blur-md p-2 rounded-2xl border border-white/90 dark:border-white/10 text-[10px] font-semibold">
        {[
          { num: "1", title: "Foto/Voz", active: true },
          { num: "2", title: "Ficha IA", active: Boolean(extracted) },
          { num: "3", title: "QR", active: Boolean(savedResult) },
          { num: "4", title: "Redes", active: Boolean(savedResult?.product.aiEnhanced) },
        ].map((step) => (
          <div
            key={step.num}
            className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-1 rounded-xl ${
              step.active
                ? "bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12]"
                : "text-[#78716C] dark:text-[#A1A1AA]"
            }`}
          >
            <span className="font-mono">{step.num}.</span>
            <span className="truncate">{step.title}</span>
          </div>
        ))}
      </div>

      {/* Desktop Workflow Stepper */}
      <div className="hidden sm:grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { num: "01", title: "Captura EE. UU.", desc: "Foto + Voz / Texto", active: true },
          { num: "02", title: "IA & Anti-Duplicados", desc: "Alerta en campanita", active: Boolean(extracted) },
          { num: "03", title: "SKU & Etiqueta QR", desc: "Imprimir QR físico", active: Boolean(savedResult) },
          { num: "04", title: "Estudio IA & Redes", desc: "Lista para publicar", active: Boolean(savedResult?.product.aiEnhanced) },
        ].map((step) => (
          <div
            key={step.num}
            className={`p-3.5 rounded-2xl border backdrop-blur-md transition-all ${
              step.active
                ? "bg-white/90 dark:bg-[#111625]/90 border-[#141413]/25 dark:border-[#F59E0B]/40 shadow-sm"
                : "bg-white/50 dark:bg-white/5 border-[#E8E3DC] dark:border-white/10 opacity-70"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF]">
                PASO {step.num}
              </span>
              {step.active && <CheckCircle2 className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF]" />}
            </div>
            <p className="text-sm font-semibold mt-1">{step.title}</p>
            <p className="text-[11px] text-[#78716C] dark:text-[#A1A1AA]">{step.desc}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Paso 1 */}
        <div className={`lg:col-span-5 p-4 sm:p-6 space-y-4 sm:space-y-5 ${cardClass}`}>
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#0F766E] dark:text-[#2DD4BF] font-bold">
                {t("step1Tag")}
              </span>
              <h2 className="font-serif text-2xl font-semibold">{t("quickMobileCapture")}</h2>
            </div>
            {extracted && (
              <button
                type="button"
                onClick={resetWorkflow}
                className="inline-flex items-center gap-1 text-xs text-[#78716C] hover:text-[#141413] dark:hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Nueva
              </button>
            )}
          </div>

          {/* Captura de Foto */}
          <div className="space-y-2.5">
            <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#F4F1EC] dark:bg-[#181E30] border border-[#E8E3DC] dark:border-white/10">
              <img
                src={imagePreview}
                alt="Prenda capturada"
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-2.5 right-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#141413]/90 text-white text-xs font-semibold cursor-pointer hover:bg-black"
                >
                  <Camera className="w-3.5 h-3.5" />
                  {t("takePhotoBtn")}
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="text-[#78716C] dark:text-[#A1A1AA]">{t("demoPhotos")}</span>
              <button
                type="button"
                onClick={() => {
                  setImagePreview("/products/chaqueta-denim-raw.jpg");
                  setImageBase64(null);
                }}
                className="px-2.5 py-1 rounded-md bg-[#F5F2EC] dark:bg-white/10 hover:opacity-80 cursor-pointer"
              >
                Chaqueta Raw
              </button>
              <button
                type="button"
                onClick={() => {
                  setImagePreview("/products/vestido-lino.jpg");
                  setImageBase64(null);
                }}
                className="px-2.5 py-1 rounded-md bg-[#F5F2EC] dark:bg-white/10 hover:opacity-80 cursor-pointer"
              >
                Vestido Lino
              </button>
              <button
                type="button"
                onClick={() => {
                  setImagePreview("/products/bolso-cuero.jpg");
                  setImageBase64(null);
                }}
                className="px-2.5 py-1 rounded-md bg-[#F5F2EC] dark:bg-white/10 hover:opacity-80 cursor-pointer"
              >
                Bolso Cuero
              </button>
            </div>
          </div>

          {/* Audio o Texto Libre: dicta directo al rectángulo principal */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold">{t("voiceOrTextLabel")}</label>
              {voiceStage === "recording" ? (
                <button
                  type="button"
                  onClick={handleStopRecordingToEdit}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-600 text-white text-xs font-semibold shrink-0 cursor-pointer hover:bg-red-700"
                >
                  <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                  <span className="font-mono">{formattedTimer}</span>
                  <Square className="w-3 h-3 fill-current ml-0.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startVoiceRecording}
                  disabled={processingAI}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F2EDE6] dark:bg-white/10 hover:bg-[#141413] hover:text-white dark:hover:bg-[#F59E0B] dark:hover:text-[#090B12] text-xs font-semibold transition-all shrink-0 cursor-pointer disabled:opacity-40"
                >
                  <Mic className="w-3.5 h-3.5" />
                  {t("recordVoice")}
                </button>
              )}
            </div>

            {/* Rectángulo principal: aquí se escribe en vivo lo que se habla y se puede corregir */}
            <div className="relative">
              <textarea
                rows={4}
                value={textNote}
                onChange={(e) => setTextNote(e.target.value)}
                placeholder={
                  voiceStage === "recording"
                    ? lang === "en"
                      ? "Listening... speak now and your words will appear here so you can edit them..."
                      : "Escuchando... habla ahora y el texto irá apareciendo aquí para que puedas corregirlo..."
                    : 'Ej: "Chaqueta denim Levi’s azul índigo talla M material denim costo 34 dólares venta 89 cantidad 2"'
                }
                className={`${inputClass} transition-all ${
                  voiceStage === "recording"
                    ? "border-[#0F766E] ring-2 ring-[#0F766E]/20 dark:border-[#2DD4BF] dark:ring-[#2DD4BF]/20"
                    : ""
                }`}
              />
              {transcribingFallback && (
                <span className="absolute bottom-2.5 right-3 text-[11px] font-medium text-[#0F766E] dark:text-[#2DD4BF] animate-pulse">
                  Transcribiendo...
                </span>
              )}
            </div>
          </div>

          {audioAppliedBanner && (
            <div className="p-3 rounded-xl bg-[#F0FDFA] dark:bg-teal-950/60 border border-[#5EEAD4] dark:border-teal-500/40 text-xs text-[#115E59] dark:text-teal-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{audioAppliedBanner}</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400">
              {errorMsg}
            </div>
          )}

          {/* Zona inferior: Aceptar y Cancelar (reemplaza al botón Procesar con IA) */}
          {showAcceptCancelBar && (
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={handleCancelAction}
                disabled={processingAI}
                className="py-3 px-4 rounded-full border border-[#D6CFC5] dark:border-white/20 bg-white dark:bg-white/5 text-[#57534E] dark:text-[#D4D4D8] hover:border-red-400 hover:text-red-600 dark:hover:text-red-300 transition-all text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
                {t("cancelAudioBtn")}
              </button>
              <button
                type="button"
                onClick={handleAcceptAction}
                disabled={processingAI || transcribingFallback}
                className="py-3 px-4 rounded-full bg-gradient-to-r from-[#0F766E] to-[#0D9488] dark:from-[#F59E0B] dark:to-[#EA580C] text-white dark:text-[#090B12] hover:opacity-95 transition-all text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-md disabled:opacity-50 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                {processingAI ? t("processingBtn") : t("acceptAudioBtn")}
              </button>
            </div>
          )}
        </div>

        {/* Paso 2, 3, 4 */}
        <div className="lg:col-span-7 space-y-5">
          {pendingDuplicateCount > 0 && !savedResult && (
            <button
              type="button"
              onClick={onOpenNotifications}
              className="w-full p-3.5 rounded-2xl bg-[#FFFBEB] dark:bg-amber-950/50 border border-[#F59E0B] flex items-center justify-between gap-3 text-left hover:opacity-95 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#FEF3C7] dark:bg-amber-500/20 text-[#B45309] dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4 animate-bounce" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#92400E] dark:text-amber-200">
                    {t("duplicateBellHint")} ({pendingDuplicateCount})
                  </p>
                  <p className="text-[11px] text-[#78350F] dark:text-amber-200/80">
                    Haz clic aquí o en la campanita superior para sumar stock o descartar.
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#B45309] dark:bg-[#F59E0B] text-white dark:text-[#090B12] text-[11px] font-semibold shrink-0">
                Ver alerta
              </span>
            </button>
          )}

          {savedResult ? (
            <div className="space-y-5">
              <div className="bg-[#F0FDFA] dark:bg-teal-950/60 border border-[#5EEAD4] dark:border-teal-500/40 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-[#0F766E] dark:text-[#2DD4BF] shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-[#115E59] dark:text-teal-200">
                      {savedResult.mode === "MERGED"
                        ? `Stock sumado al SKU ${savedResult.product.sku} (Stock: ${savedResult.product.stock})`
                        : `Prenda registrada con código único ${savedResult.product.sku}`}
                    </p>
                    <p className="text-xs text-[#0F766E] dark:text-teal-300/80">
                      Sincronizada en tiempo real con la tienda online y el POS Ecuador.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={resetWorkflow}
                  className="px-3.5 py-2 rounded-full bg-white dark:bg-white/10 border border-[#99F6E4] dark:border-teal-500/30 text-xs font-semibold cursor-pointer shrink-0"
                >
                  Capturar Otra
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className={`p-5 flex flex-col justify-between space-y-4 ${cardClass}`}>
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#0F766E] dark:text-[#2DD4BF] font-bold">
                      Paso 3 · Etiqueta QR
                    </span>
                    <h3 className="font-serif text-xl font-semibold mt-0.5">SKU & QR Listo</h3>

                    <div className="mt-4 p-4 rounded-2xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E8E3DC] dark:border-white/10 flex items-center gap-4">
                      <img
                        src={savedResult.qrDataUrl}
                        alt={savedResult.product.sku}
                        className="w-24 h-24 rounded-lg border border-[#E8E3DC] bg-white p-1"
                      />
                      <div className="min-w-0 space-y-1">
                        <p className="font-mono text-xs font-bold text-[#0F766E] dark:text-[#2DD4BF]">
                          {savedResult.product.sku}
                        </p>
                        <p className="text-sm font-semibold line-clamp-2">
                          {savedResult.product.title}
                        </p>
                        <p className="text-xs text-[#78716C] dark:text-[#A1A1AA]">
                          {t("sizeLabel")} {savedResult.product.size} · Stock: {savedResult.product.stock}
                        </p>
                        <p className="font-mono text-sm font-bold">
                          ${savedResult.product.salePriceUsd.toFixed(2)} USD
                        </p>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowLabelModal(true)}
                    className="w-full py-3 rounded-full bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    {t("printQrBtn")}
                  </button>
                </div>

                <div className={`p-5 flex flex-col justify-between space-y-4 ${cardClass}`}>
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#0F766E] dark:text-[#2DD4BF] font-bold">
                      Paso 4 · Foto para Redes
                    </span>
                    <h3 className="font-serif text-xl font-semibold mt-0.5">Estudio IA</h3>

                    <div className="mt-4 grid grid-cols-2 gap-2.5">
                      <div className="aspect-[4/5] rounded-xl overflow-hidden bg-[#F4F1EC] dark:bg-white/5 border border-[#E8E3DC] dark:border-white/10">
                        <img
                          src={savedResult.product.originalImageUrl}
                          alt="Original"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="aspect-[4/5] rounded-xl overflow-hidden bg-[#F4F1EC] dark:bg-white/5 border border-[#E8E3DC] dark:border-white/10 flex items-center justify-center">
                        {savedResult.product.enhancedImageUrl ? (
                          <img
                            src={savedResult.product.enhancedImageUrl}
                            alt="Estudio IA"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-[11px] text-[#A8A29E] px-2 text-center">
                            Listo para mejorar
                          </span>
                        )}
                      </div>
                    </div>

                    {studioNotice && (
                      <p className="text-[11px] text-[#0F766E] dark:text-[#2DD4BF] mt-2">
                        {studioNotice}
                      </p>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={enhancingSaved}
                      onClick={handleEnhanceSavedPhoto}
                      className="flex-1 py-3 rounded-full bg-[#0F766E] text-white hover:bg-[#0D625B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      {enhancingSaved ? t("enhancingBtn") : t("enhanceBtn")}
                    </button>
                    {savedResult.product.enhancedImageUrl && (
                      <button
                        type="button"
                        onClick={() => onOpenInStudio(savedResult.product.id)}
                        className="px-3.5 py-3 rounded-full border border-[#D6CFC5] dark:border-white/20 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Redes
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCreateNewProduct} className={`p-5 sm:p-6 space-y-4 ${cardClass}`}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#78716C] dark:text-[#A1A1AA] font-semibold">
                    {t("step2Tag")}
                  </span>
                  <h3 className="font-serif text-2xl font-semibold">
                    {extracted ? t("reviewConfirmTitle") : t("garmentFormTitle")}
                  </h3>
                </div>
                {extracted && (
                  <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-[#F0FDFA] dark:bg-teal-500/20 text-[#0F766E] dark:text-teal-200 border border-[#99F6E4] dark:border-teal-500/30">
                    {extracted.aiEngine === "groq"
                      ? "Groq IA"
                      : extracted.aiEngine === "gemini"
                        ? "Gemini IA"
                        : "Parser IA"}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
                    Nombre de la Prenda *
                  </label>
                  <input
                    required
                    type="text"
                    value={formState.title}
                    onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                    placeholder="Ej. Chaqueta Denim Selvedge"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
                    Marca
                  </label>
                  <input
                    type="text"
                    value={formState.brand}
                    onChange={(e) => setFormState({ ...formState, brand: e.target.value })}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
                    Categoría
                  </label>
                  <select
                    value={formState.category}
                    onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                    className={`${inputClass} dark:bg-[#111625]`}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
                    {t("sizeLabel")} *
                  </label>
                  <input
                    required
                    type="text"
                    value={formState.size}
                    onChange={(e) => setFormState({ ...formState, size: e.target.value })}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
                    Color *
                  </label>
                  <input
                    required
                    type="text"
                    value={formState.color}
                    onChange={(e) => setFormState({ ...formState, color: e.target.value })}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
                    Material *
                  </label>
                  <input
                    required
                    type="text"
                    value={formState.material}
                    onChange={(e) => setFormState({ ...formState, material: e.target.value })}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#57534E] dark:text-[#A1A1AA] mb-1">
                    Tienda (EE. UU.)
                  </label>
                  <input
                    type="text"
                    value={formState.originStore}
                    onChange={(e) => setFormState({ ...formState, originStore: e.target.value })}
                    className={inputClass}
                  />
                </div>

                <div className="col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3 pt-3 border-t border-[#F0ECE6] dark:border-white/10">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#57534E] dark:text-[#D4D4D8] mb-1">
                      {t("buyPriceLabel")}
                    </label>
                    <input
                      required
                      type="number"
                      step="0.01"
                      min="0.5"
                      value={formState.costUsd}
                      onChange={(e) =>
                        setFormState({ ...formState, costUsd: parseFloat(e.target.value) || 0 })
                      }
                      className={`${inputClass} font-mono font-semibold`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#0F766E] dark:text-[#2DD4BF] mb-1">
                      {t("sellPriceLabel")}
                    </label>
                    <input
                      required
                      type="number"
                      step="0.01"
                      min="1"
                      value={formState.salePriceUsd}
                      onChange={(e) =>
                        setFormState({ ...formState, salePriceUsd: parseFloat(e.target.value) || 0 })
                      }
                      className={`${inputClass} font-mono font-bold`}
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="block text-[11px] font-semibold text-[#57534E] dark:text-[#D4D4D8] mb-1">
                      {t("qtyLabel")}
                    </label>
                    <input
                      required
                      type="number"
                      min="1"
                      value={formState.quantity}
                      onChange={(e) =>
                        setFormState({
                          ...formState,
                          quantity: Math.max(1, parseInt(e.target.value, 10) || 1),
                        })
                      }
                      className={`${inputClass} font-mono font-bold`}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#FBF9F6] dark:bg-white/5 border border-[#E8E3DC] dark:border-white/10">
                <div className="flex items-center gap-4 text-xs">
                  <div>
                    <span className="text-[#78716C] dark:text-[#A1A1AA] block">
                      {t("estProfitLabel")}
                    </span>
                    <span
                      className={`font-mono font-bold ${
                        estProfit >= 0
                          ? "text-[#0F766E] dark:text-[#2DD4BF]"
                          : "text-red-500"
                      }`}
                    >
                      ${estProfit.toFixed(2)} ({estMarginPct}%)
                    </span>
                  </div>
                  <div className="h-7 w-px bg-[#E2DBD1] dark:bg-white/15" />
                  <div>
                    <span className="text-[#78716C] dark:text-[#A1A1AA] block">Estado</span>
                    <select
                      value={formState.status}
                      onChange={(e) =>
                        setFormState({
                          ...formState,
                          status: e.target.value as "ACTIVO" | "EN_TRANSITO",
                        })
                      }
                      className="font-semibold bg-transparent focus:outline-none cursor-pointer dark:text-white"
                    >
                      <option className="text-black" value="ACTIVO">
                        Disponible en Tienda
                      </option>
                      <option className="text-black" value="EN_TRANSITO">
                        En Tránsito (EE. UU. → EC)
                      </option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={saving || !formState.title.trim()}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 sm:py-2.5 rounded-full bg-[#141413] dark:bg-[#F59E0B] text-white dark:text-[#090B12] active:scale-[0.98] hover:opacity-90 text-sm sm:text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {saving ? t("processingBtn") : t("registerSkuBtn")}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {showLabelModal && savedResult && (
        <LabelPrintModal
          product={savedResult.product}
          storeName={storeName}
          initialQrDataUrl={savedResult.qrDataUrl}
          onClose={() => setShowLabelModal(false)}
        />
      )}
    </div>
  );
}
