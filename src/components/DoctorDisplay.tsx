import React, { useState } from 'react';
import { Volume2, Maximize2, Copy, Check, X } from 'lucide-react';
import { joinArabicLetters, QUICK_MEDICAL_PHRASES_AR } from '../data/arabicSigns';
import { UILang } from './Header';

interface DoctorDisplayProps {
  lang: UILang;
  formedWords: string[];
  currentLetters: string[];
  onDeleteLetterAt: (index: number) => void;
  onInsertQuickPhrase: (word: string) => void;
}

export const DoctorDisplay: React.FC<DoctorDisplayProps> = ({
  lang,
  formedWords,
  currentLetters,
  onDeleteLetterAt,
  onInsertQuickPhrase,
}) => {
  const [copied, setCopied] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const isAr = lang === 'ar';
  const activeWord = joinArabicLetters(currentLetters);
  const fullSentence = [...formedWords, ...(activeWord ? [activeWord] : [])].join(' ');
  const hasAnything = formedWords.length > 0 || currentLetters.length > 0;

  const handleCopy = async () => {
    if (!fullSentence) return;
    try {
      await navigator.clipboard.writeText(fullSentence);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSpeak = () => {
    if (!fullSentence || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(fullSentence);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  };

  return (
    <>
      <section
        aria-label={isAr ? 'النص للطبيب' : 'Doctor Text Card'}
        className="rounded-[16px] border border-[#203434] bg-[#122020] p-5 sm:p-6"
      >
        {/* Top bar: Title at top-right, compact utilities on left */}
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#F0F5F5]">
            {isAr ? 'النص للطبيب' : 'Text for the Doctor'}
          </h2>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleSpeak}
              disabled={!hasAnything}
              className="inline-flex items-center gap-1 rounded-xl border border-[#263B3B] bg-[#0D1919] px-2.5 py-1.5 text-xs font-semibold text-[#8A9E9E] transition hover:border-[#38B2AC] hover:text-[#F0F5F5] disabled:cursor-not-allowed disabled:opacity-40"
              title={isAr ? 'نطق النص صوتياً للطبيب' : 'Speak aloud'}
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isAr ? 'نطق' : 'Speak'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              disabled={!hasAnything}
              className="inline-flex items-center gap-1 rounded-xl border border-[#263B3B] bg-[#0D1919] px-2.5 py-1.5 text-xs font-semibold text-[#8A9E9E] transition hover:border-[#38B2AC] hover:text-[#F0F5F5] disabled:cursor-not-allowed disabled:opacity-40"
              title={isAr ? 'نسخ الرسالة' : 'Copy text'}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[#38B2AC]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {copied ? (isAr ? 'نُسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              disabled={!hasAnything}
              className="inline-flex items-center gap-1 rounded-xl border border-[#263B3B] bg-[#0D1919] px-2.5 py-1.5 text-xs font-semibold text-[#8A9E9E] transition hover:border-[#38B2AC] hover:text-[#F0F5F5] disabled:cursor-not-allowed disabled:opacity-40"
              title={isAr ? 'عرض مكبّر للطبيب' : 'Fullscreen Doctor View'}
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isAr ? 'تكبير' : 'Enlarge'}</span>
            </button>
          </div>
        </div>

        {/* Main Arabic Text Area */}
        <div
          dir="rtl"
          data-testid="doctor-text-line"
          className="flex min-h-[120px] items-center rounded-[12px] border border-[#1D3030] bg-[#0D1919] px-4 py-4 sm:px-5"
        >
          {!hasAnything ? (
            <p className="w-full text-center text-base font-medium text-[#8A9E9E]">
              {isAr ? 'لا يوجد نص بعد' : 'No text yet'}
            </p>
          ) : (
            <div className="flex w-full flex-wrap items-baseline gap-x-3 gap-y-2 text-right leading-relaxed">
              {formedWords.map((word, idx) => (
                <span
                  key={`${word}-${idx}`}
                  className="rounded-xl border border-[#203434] bg-[#122020] px-3 py-1 text-3xl font-bold text-[#F0F5F5] sm:text-4xl"
                >
                  {word}
                </span>
              ))}
              {activeWord && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[#38B2AC]/70 bg-[#122020] px-3 py-1 text-3xl font-extrabold text-[#38B2AC] sm:text-4xl">
                  <span>{activeWord}</span>
                  <span className="inline-block h-7 w-0.5 animate-pulse bg-[#38B2AC]" />
                </span>
              )}
            </div>
          )}
        </div>

        {/* Removable Letter Chips for Active Word */}
        {currentLetters.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-[12px] border border-[#1D3030] bg-[#0D1919] px-3.5 py-2.5">
            <span className="text-xs font-semibold text-[#8A9E9E]">
              {isAr ? 'حروف الكلمة الحالية:' : 'Active word letters:'}
            </span>
            <div dir="rtl" className="flex flex-wrap items-center gap-1.5">
              {currentLetters.map((letter, idx) => (
                <button
                  key={`${letter}-${idx}`}
                  type="button"
                  onClick={() => onDeleteLetterAt(idx)}
                  className="group inline-flex items-center gap-1 rounded-lg border border-[#263B3B] bg-[#122020] px-2.5 py-1 text-base font-bold text-[#F0F5F5] transition hover:border-[#E06C65]/70 hover:text-[#E06C65]"
                  title={isAr ? `حذف الحرف ${letter}` : `Remove ${letter}`}
                >
                  <span>{letter}</span>
                  <X className="h-3.5 w-3.5 text-[#8A9E9E] group-hover:text-[#E06C65]" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quick medical words helper */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[#203434] pt-3">
          <span className="text-xs font-semibold text-[#8A9E9E]">
            {isAr ? 'كلمات طبية سريعة:' : 'Quick medical words:'}
          </span>
          <div dir="rtl" className="flex flex-wrap gap-1.5">
            {QUICK_MEDICAL_PHRASES_AR.map((phrase) => (
              <button
                key={phrase.label}
                type="button"
                onClick={() => onInsertQuickPhrase(phrase.label)}
                className="rounded-full border border-[#263B3B] bg-[#0D1919] px-3 py-1 text-xs font-bold text-[#8A9E9E] transition hover:border-[#38B2AC] hover:text-[#38B2AC]"
              >
                + {phrase.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Fullscreen Doctor View Modal */}
      {fullscreen && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0B1616]/95 p-6 text-[#F0F5F5] backdrop-blur-xs"
          onClick={() => setFullscreen(false)}
        >
          <button
            type="button"
            onClick={() => setFullscreen(false)}
            className="absolute top-5 left-5 inline-flex items-center gap-2 rounded-xl border border-[#203434] bg-[#122020] px-4 py-2 text-sm font-semibold text-[#F0F5F5] transition hover:border-[#38B2AC]"
          >
            <X className="h-5 w-5" />
            <span>{isAr ? 'إغلاق' : 'Close'}</span>
          </button>

          <p className="mb-4 text-sm font-semibold tracking-wide text-[#38B2AC]">
            {isAr ? 'النص للطبيب' : 'Patient Message for the Doctor'}
          </p>
          <div
            dir="rtl"
            className="max-w-4xl text-center text-5xl font-extrabold leading-snug text-[#F0F5F5] sm:text-7xl"
          >
            {fullSentence}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleSpeak();
            }}
            className="mt-10 inline-flex items-center gap-2 rounded-[12px] bg-[#38B2AC] px-6 py-3 text-base font-extrabold text-[#071414] transition hover:bg-[#2FA19B]"
          >
            <Volume2 className="h-5 w-5" />
            <span>{isAr ? 'نطق الرسالة صوتياً' : 'Speak Aloud'}</span>
          </button>
        </div>
      )}
    </>
  );
};
