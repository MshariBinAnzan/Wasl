import React, { useState } from 'react';
import { HelpCircle, ShieldCheck, Share2, Check, X, Languages } from 'lucide-react';
import { EngineStatus } from '../ml/signRecognizer';

export type UILang = 'ar' | 'en';

interface HeaderProps {
  lang: UILang;
  onToggleLang: () => void;
  engineStatus: EngineStatus;
}

export const Header: React.FC<HeaderProps> = ({ lang, onToggleLang, engineStatus }) => {
  const [showHelp, setShowHelp] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const isAr = lang === 'ar';

  const handleShare = async () => {
    const shareUrl = window.location.href;
    const shareTitle = isAr
      ? 'وصل — تواصل بلغة الإشارة العربية مع الطبيب'
      : 'Wasl — Arabic Sign Language Medical Communication';
    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, url: shareUrl });
        return;
      }
    } catch {
      // Fallback to clipboard copy
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Ignore if clipboard blocked
    }
  };

  const statusText = () => {
    if (engineStatus === 'ready') {
      return isAr ? 'الذكاء الاصطناعي جاهز' : 'On-device AI Ready';
    }
    if (engineStatus === 'loading') {
      return isAr ? 'جارٍ التهيئة...' : 'Initializing AI...';
    }
    if (engineStatus === 'fallback') {
      return isAr ? 'مطابقة بصرية محلية' : 'Local Visual Match';
    }
    return isAr ? 'معالجة محلية' : 'On-Device';
  };

  return (
    <>
      <header className="pt-1 pb-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          {/* Right-aligned Title & Subtitle */}
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-[#38B2AC] sm:text-4xl">
              {isAr ? 'وصل' : 'Wasl'}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#8A9E9E] sm:text-base">
              {isAr
                ? 'اعمل إشارة الحرف بيدك، صوّرها وارفعها، والنص يظهر للدكتور.'
                : 'Make a hand sign, snap and upload it — the Arabic text appears for your doctor.'}
            </p>
          </div>

          {/* Compact Utility Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="hidden items-center gap-1 rounded-xl border border-[#203434] bg-[#122020] px-2.5 py-1.5 text-[11px] font-semibold text-[#8A9E9E] sm:inline-flex"
              title={
                isAr
                  ? 'جميع الصور تُحلَّل داخل متصفحك ولا تُرسل لأي خادم خارجي'
                  : 'All images stay in your browser and are never uploaded to external servers'
              }
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#38B2AC]" />
              <span>{statusText()}</span>
            </span>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1 rounded-xl border border-[#203434] bg-[#122020] px-2.5 py-1.5 text-xs font-semibold text-[#8A9E9E] transition hover:border-[#38B2AC] hover:text-[#F0F5F5]"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#38B2AC]" />
                  <span className="text-[#38B2AC]">{isAr ? 'نُسخ الرابط' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  <span>{isAr ? 'مشاركة' : 'Share'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowHelp(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#203434] bg-[#122020] px-2.5 py-1.5 text-xs font-semibold text-[#8A9E9E] transition hover:border-[#38B2AC] hover:text-[#F0F5F5]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>{isAr ? 'كيف يعمل؟' : 'Help'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-1 rounded-xl border border-[#203434] bg-[#122020] px-2.5 py-1.5 text-xs font-semibold text-[#F0F5F5] transition hover:border-[#38B2AC] hover:text-[#38B2AC]"
              aria-label="Toggle UI language"
            >
              <Languages className="h-3.5 w-3.5 text-[#38B2AC]" />
              <span>{isAr ? 'EN' : 'عربي'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* How it works modal */}
      {showHelp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setShowHelp(false)}
        >
          <div
            className="w-full max-w-lg rounded-[16px] border border-[#203434] bg-[#122020] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#F0F5F5]">
                {isAr ? 'طريقة استخدام منصة وصل' : 'How to Use Wasl'}
              </h2>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="rounded-lg p-1.5 text-[#8A9E9E] transition hover:bg-[#0D1919] hover:text-[#F0F5F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ol className="space-y-3 text-sm leading-relaxed text-[#8A9E9E]">
              <li className="flex gap-3 rounded-[12px] border border-[#1D3030] bg-[#0D1919] p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#38B2AC] text-xs font-extrabold text-[#071414]">
                  1
                </span>
                <div>
                  <strong className="block text-[#F0F5F5]">
                    {isAr ? 'ارفع صورة الإشارة' : 'Upload or Capture Sign Photo'}
                  </strong>
                  {isAr
                    ? 'يقوم المريض بعمل إشارة الحرف باليد، ثم يرفع الصورة أو يلتقطها بالكاميرا.'
                    : 'Make the hand sign for an Arabic letter, take a photo, and upload it.'}
                </div>
              </li>
              <li className="flex gap-3 rounded-[12px] border border-[#1D3030] bg-[#0D1919] p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#38B2AC] text-xs font-extrabold text-[#071414]">
                  2
                </span>
                <div>
                  <strong className="block text-[#F0F5F5]">
                    {isAr ? 'التعرف التلقائي وإضافة الحرف' : 'Recognize Letter & Display'}
                  </strong>
                  {isAr
                    ? 'يتعرف النظام على الحرف العربي تلقائياً ويضيفه في بطاقة «النص للطبيب» مع إمكانية اختيار بديل قريب أو حذف حرف.'
                    : 'The system recognizes the Arabic letter and places it on the doctor’s text card.'}
                </div>
              </li>
              <li className="flex gap-3 rounded-[12px] border border-[#1D3030] bg-[#0D1919] p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#38B2AC] text-xs font-extrabold text-[#071414]">
                  3
                </span>
                <div>
                  <strong className="block text-[#F0F5F5]">
                    {isAr ? 'تكوين الكلمة والاطلاع على الحروف العربية' : 'Form Words & Reference Guide'}
                  </strong>
                  {isAr
                    ? 'اضغط «+ كوّن كلمة» بعد انتهاء حروف الكلمة للانتقال للكلمة التالية. ويمكن للطبيب مراجعة بطاقة «الحروف العربية» بالأسفل.'
                    : 'Click "+ Form Word" to commit the spelled word, or browse the Arabic letters chart below.'}
                </div>
              </li>
            </ol>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="rounded-[12px] bg-[#38B2AC] px-5 py-2 text-sm font-extrabold text-[#071414] transition hover:bg-[#2FA19B]"
              >
                {isAr ? 'حسناً، فهمت' : 'Got it'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
