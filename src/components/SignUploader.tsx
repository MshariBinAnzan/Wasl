import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Delete,
  Sparkles,
  AlertCircle,
  Loader2,
  X,
  Aperture,
} from 'lucide-react';
import { RecognitionResult, drawHandLandmarks } from '../ml/signRecognizer';
import { ArabicSign } from '../data/arabicSigns';
import { UILang } from './Header';

interface SignUploaderProps {
  lang: UILang;
  isProcessing: boolean;
  uploadedImage: HTMLImageElement | null;
  recognitionResult: RecognitionResult | null;
  selectedPredictionIndex: number;
  errorMsg: string | null;
  hasCurrentLetters: boolean;
  hasAnything: boolean;
  onImageSelected: (fileOrUrl: File | string, label?: string) => void;
  onSelectAlternative: (sign: ArabicSign, index: number) => void;
  onFormWord: () => void;
  onDeleteLastLetter: () => void;
  onClearAll: () => void;
}

export const SignUploader: React.FC<SignUploaderProps> = ({
  lang,
  isProcessing,
  uploadedImage,
  recognitionResult,
  selectedPredictionIndex,
  errorMsg,
  hasCurrentLetters,
  hasAnything,
  onImageSelected,
  onSelectAlternative,
  onFormWord,
  onDeleteLastLetter,
  onClearAll,
}) => {
  const isAr = lang === 'ar';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  useEffect(() => {
    if (canvasRef.current && uploadedImage) {
      drawHandLandmarks(canvasRef.current, uploadedImage, recognitionResult?.landmarks ?? null);
    }
  }, [uploadedImage, recognitionResult]);

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const openCamera = async () => {
    setCameraError(null);
    setCameraOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setCameraError(
        isAr
          ? 'تعذر فتح الكاميرا من المتصفح. يمكنك استخدام زر «ارفع الصورة» لاختيار صورة من جهازك.'
          : 'Could not access the camera. Please use "Upload Image" instead.'
      );
    }
  };

  const closeCamera = () => {
    stopCameraStream();
    setCameraOpen(false);
  };

  const captureFromCamera = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const snap = document.createElement('canvas');
    snap.width = video.videoWidth;
    snap.height = video.videoHeight;
    const ctx = snap.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    const dataUrl = snap.toDataURL('image/jpeg', 0.92);
    closeCamera();
    onImageSelected(dataUrl, 'camera-capture.jpg');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImageSelected(file, file.name);
    }
    // Reset so uploading the exact same file twice still triggers onChange
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onImageSelected(file, file.name);
    }
  };

  const activePrediction =
    recognitionResult?.predictions[selectedPredictionIndex] ?? recognitionResult?.predictions[0];

  const alternativeOptions = (recognitionResult?.predictions ?? [])
    .map((pred, idx) => ({ pred, idx }))
    .filter(({ idx }) => idx !== selectedPredictionIndex)
    .slice(0, 2);

  const engineLabel = () => {
    if (!recognitionResult) return '';
    if (recognitionResult.engine === 'mediapipe-3d') {
      return isAr ? 'تحليل مفاصل اليد 3D محلياً (MediaPipe)' : '3D Hand Landmarks (MediaPipe)';
    }
    if (recognitionResult.engine === 'reference-match') {
      return isAr ? 'مطابقة دقيقة مع دليل الإشارة' : 'Reference Sign Match';
    }
    return isAr ? 'مطابقة بصرية محلية' : 'Local Visual Match';
  };

  return (
    <section
      aria-label={isAr ? 'التحكم ورفع صورة الإشارة' : 'Action Controls & Sign Upload'}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`rounded-[16px] border p-5 transition sm:p-6 ${
        isDragging
          ? 'border-[#38B2AC] bg-[#122020] ring-2 ring-[#38B2AC]/30'
          : 'border-[#203434] bg-[#122020]'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        data-testid="file-upload-input"
      />

      {/* Row 1: Full-width vibrant teal primary CTA ("ارفع الصورة") */}
      <button
        type="button"
        disabled={isProcessing}
        onClick={() => fileInputRef.current?.click()}
        data-testid="btn-upload-image"
        className="flex w-full items-center justify-center gap-2.5 rounded-[12px] bg-[#38B2AC] px-5 py-3.5 text-base font-extrabold text-[#071414] transition hover:bg-[#2FA19B] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
      >
        {isProcessing ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <Camera className="h-5 w-5" />
        )}
        <span>
          {isProcessing
            ? isAr
              ? 'جارٍ تحليل الإشارة...'
              : 'Analyzing sign...'
            : isAr
              ? 'ارفع الصورة'
              : 'Upload Image'}
        </span>
      </button>

      {/* Error message */}
      {errorMsg && (
        <div
          data-testid="recognition-error"
          className="mt-3 flex items-center gap-2 rounded-[12px] border border-[#E06C65]/40 bg-[#E06C65]/10 px-4 py-3 text-sm text-[#E06C65]"
        >
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Row 2: 2-column equal-width row ("+ كوّن كلمة" | "احذف الحرف") */}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onFormWord}
          disabled={!hasCurrentLetters}
          data-testid="btn-form-word"
          className="flex items-center justify-center gap-1.5 rounded-[12px] border border-[#263B3B] bg-[#0D1919] px-4 py-3 text-sm font-bold text-[#F0F5F5] transition hover:border-[#38B2AC] hover:text-[#38B2AC] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 sm:text-base"
        >
          <span>{isAr ? '+ كوّن كلمة' : '+ Form Word'}</span>
        </button>

        <button
          type="button"
          onClick={onDeleteLastLetter}
          disabled={!hasAnything}
          data-testid="btn-delete-letter"
          className="flex items-center justify-center gap-2 rounded-[12px] border border-[#263B3B] bg-[#0D1919] px-4 py-3 text-sm font-bold text-[#E06C65] transition hover:border-[#E06C65]/60 hover:bg-[#E06C65]/10 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 sm:text-base"
        >
          <Delete className="h-4 w-4 sm:h-5 sm:w-5" />
          <span>{isAr ? 'احذف الحرف' : 'Delete Letter'}</span>
        </button>
      </div>

      {/* Row 3: Full-width dark outlined Clear All ("مسح الكل") */}
      <button
        type="button"
        onClick={onClearAll}
        disabled={!hasAnything}
        data-testid="btn-clear-all"
        className="mt-3 flex w-full items-center justify-center rounded-[12px] border border-[#263B3B] bg-[#0D1919] px-4 py-3 text-sm font-bold text-[#E06C65] transition hover:border-[#E06C65]/60 hover:bg-[#E06C65]/10 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 sm:text-base"
      >
        <span>{isAr ? 'مسح الكل' : 'Clear All'}</span>
      </button>

      {/* Subtle secondary camera capture link */}
      <div className="mt-3 flex items-center justify-between text-xs text-[#8A9E9E]">
        <span>
          {isAr
            ? 'أو اسحب صورة الإشارة وأفلتها هنا'
            : 'Or drag and drop a hand-sign image onto this card'}
        </span>
        <button
          type="button"
          disabled={isProcessing}
          onClick={openCamera}
          data-testid="btn-open-camera"
          className="inline-flex items-center gap-1.5 font-semibold text-[#38B2AC] transition hover:underline disabled:opacity-45"
        >
          <Aperture className="h-3.5 w-3.5" />
          <span>{isAr ? 'التقاط مباشر بالكاميرا' : 'Use Live Camera'}</span>
        </button>
      </div>

      {/* Recognition Result Card */}
      {uploadedImage && activePrediction && (
        <div
          data-testid="recognition-result-card"
          className="mt-4 space-y-3 rounded-[12px] border border-[#203434] bg-[#0D1919] p-4"
        >
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] sm:items-center">
            {/* Uploaded photo + 21-point hand skeleton overlay */}
            <div className="flex flex-col items-center justify-center overflow-hidden rounded-[12px] border border-[#1D3030] bg-[#0B1616] p-2">
              <canvas
                ref={canvasRef}
                className="max-h-52 w-auto rounded-lg object-contain"
              />
              <span className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#8A9E9E]">
                <Sparkles className="h-3.5 w-3.5 text-[#38B2AC]" />
                <span>{engineLabel()}</span>
              </span>
            </div>

            {/* Predicted Arabic letter & standard reference tile */}
            <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[#203434] bg-[#122020] p-3.5">
              <div className="flex items-center gap-3">
                <div
                  dir="rtl"
                  data-testid="recognized-letter-badge"
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[12px] bg-[#38B2AC] text-3xl font-extrabold text-[#071414]"
                >
                  {activePrediction.sign.displayLabel}
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#8A9E9E]">
                    {isAr ? 'الحرف المتعرّف عليه' : 'Recognized Letter'}
                  </div>
                  <div className="text-base font-extrabold text-[#F0F5F5]">
                    {activePrediction.sign.nameAr}{' '}
                    <span className="text-xs font-medium text-[#8A9E9E]">
                      ({activePrediction.sign.nameEn})
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-2 w-24 overflow-hidden rounded-full bg-[#0B1616]">
                      <div
                        className="h-full rounded-full bg-[#38B2AC] transition-all"
                        style={{ width: `${Math.round(activePrediction.confidence * 100)}%` }}
                      />
                    </div>
                    <span className="text-xs font-bold text-[#38B2AC]">
                      {Math.round(activePrediction.confidence * 100)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Official chart illustration comparison */}
              <div className="hidden shrink-0 flex-col items-center sm:flex">
                <div className="flex h-14 w-14 items-center justify-center rounded-[10px] bg-white p-1">
                  <img
                    src={activePrediction.sign.image}
                    alt={activePrediction.sign.nameAr}
                    className="h-full w-full object-contain"
                  />
                </div>
                <span className="mt-1 text-[10px] font-semibold text-[#8A9E9E]">
                  {isAr ? 'الإشارة القياسية' : 'Standard sign'}
                </span>
              </div>
            </div>
          </div>

          {recognitionResult?.usedFallbackNotice && (
            <p className="flex items-start gap-2 rounded-[10px] border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                {isAr
                  ? 'لم يتم رصد نقاط يد واضحة؛ استُخدمت المطابقة البصرية المحلية. يمكنك اختيار الحرف الصحيح من البدائل أدناه.'
                  : 'No clear hand landmarks detected; local visual match used. Pick an alternative below if needed.'}
              </span>
            </p>
          )}

          {/* Smart Top-3 Quick-Correct Confirmation Pill */}
          <div
            dir="rtl"
            data-testid="quick-correct-bar"
            className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#203434] bg-[#122020] px-3.5 py-2.5"
          >
            <span className="text-xs font-semibold text-[#8A9E9E] sm:text-sm">
              {isAr
                ? `تم التعرف على: ${activePrediction.sign.displayLabel} — هل تقصد حرفاً آخر؟`
                : `Recognized: ${activePrediction.sign.displayLabel} — Did you mean another letter?`}
            </span>

            {alternativeOptions.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {alternativeOptions.map(({ pred, idx }) => (
                  <button
                    key={pred.sign.id}
                    type="button"
                    data-testid={`quick-correct-alt-${idx}`}
                    onClick={() => onSelectAlternative(pred.sign, idx)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#263B3B] bg-[#0D1919] px-3.5 py-1 text-sm font-extrabold text-[#F0F5F5] transition hover:border-[#38B2AC] hover:bg-[#38B2AC]/15 hover:text-[#38B2AC] active:scale-[0.97]"
                  >
                    <span>{pred.sign.displayLabel}</span>
                    <span className="text-[11px] font-medium text-[#8A9E9E]">
                      ({pred.sign.nameAr})
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Camera Capture Modal */}
      {cameraOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={closeCamera}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-[16px] border border-[#203434] bg-[#122020] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#203434] px-5 py-3.5">
              <h3 className="text-base font-bold text-[#F0F5F5]">
                {isAr ? 'التقاط صورة إشارة اليد' : 'Capture Hand Sign Photo'}
              </h3>
              <button
                type="button"
                onClick={closeCamera}
                className="rounded-lg p-1.5 text-[#8A9E9E] transition hover:bg-[#0D1919] hover:text-[#F0F5F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5">
              {cameraError ? (
                <div className="rounded-[12px] border border-[#E06C65]/40 bg-[#E06C65]/10 p-4 text-sm text-[#E06C65]">
                  {cameraError}
                </div>
              ) : (
                <div className="overflow-hidden rounded-[12px] bg-[#0B1616]">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              )}

              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeCamera}
                  className="rounded-[12px] border border-[#263B3B] bg-[#0D1919] px-4 py-2 text-sm font-semibold text-[#8A9E9E] transition hover:text-[#F0F5F5]"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                {!cameraError && (
                  <button
                    type="button"
                    onClick={captureFromCamera}
                    className="inline-flex items-center gap-2 rounded-[12px] bg-[#38B2AC] px-5 py-2 text-sm font-extrabold text-[#071414] transition hover:bg-[#2FA19B]"
                  >
                    <Aperture className="h-4 w-4" />
                    <span>{isAr ? 'التقاط وتحليل' : 'Capture & Recognize'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
