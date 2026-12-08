import React, { useEffect, useRef, useState } from 'react';
import { Search, X, Sparkles, Plus, Image as ImageIcon } from 'lucide-react';
import { ARABIC_SIGNS, ArabicSign } from '../data/arabicSigns';
import { UILang } from './Header';

interface ReferenceGuideProps {
  lang: UILang;
  highlightedSignId: string | null;
  onInsertLetter: (sign: ArabicSign) => void;
  onTestRecognition: (sign: ArabicSign) => void;
}

type CategoryFilter = 'all' | 'basic' | 'extended';

export const ReferenceGuide: React.FC<ReferenceGuideProps> = ({
  lang,
  highlightedSignId,
  onInsertLetter,
  onTestRecognition,
}) => {
  const isAr = lang === 'ar';
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [selectedSign, setSelectedSign] = useState<ArabicSign | null>(null);
  const [showPoster, setShowPoster] = useState(false);

  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (highlightedSignId && itemRefs.current[highlightedSignId]) {
      itemRefs.current[highlightedSignId]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [highlightedSignId]);

  const filteredSigns = ARABIC_SIGNS.filter((sign) => {
    if (category !== 'all' && sign.category !== category) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      sign.char.includes(q) ||
      sign.displayLabel.includes(q) ||
      sign.nameAr.includes(q) ||
      sign.nameEn.toLowerCase().includes(q)
    );
  });

  return (
    <>
      <section
        aria-label={isAr ? 'الحروف العربية' : 'Arabic Sign Reference Card'}
        className="rounded-[16px] border border-[#203434] bg-[#122020] p-5 sm:p-6"
      >
        {/* Header */}
        <div className="mb-4">
          <h2 className="text-lg font-bold text-[#F0F5F5]">
            {isAr ? 'الحروف العربية' : 'Arabic Letters'}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#8A9E9E] sm:text-sm">
            {isAr
              ? 'أبجدية الأصابع العربية: الحرف مع إشارة اليد. بعض الإشارات فيها حركة (الأسهم).'
              : 'Arabic finger alphabet: each letter with its hand sign. Arrows indicate motion.'}
          </p>
        </div>

        {/* Search & Filter */}
        <div className="mb-4 space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 right-3 h-4 w-4 text-[#8A9E9E]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? 'ابحث عن حرف (مثلاً: أ، باء، سين)...' : 'Search letter or name...'}
              className="w-full rounded-[12px] border border-[#1D3030] bg-[#0D1919] py-2 pr-9 pl-3 text-xs font-medium text-[#F0F5F5] placeholder-[#8A9E9E] outline-none transition focus:border-[#38B2AC]"
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5 rounded-[12px] border border-[#1D3030] bg-[#0D1919] p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`rounded-lg py-1.5 transition ${
                category === 'all'
                  ? 'bg-[#38B2AC] text-[#071414]'
                  : 'text-[#8A9E9E] hover:text-[#F0F5F5]'
              }`}
            >
              {isAr ? 'الكل (38)' : 'All (38)'}
            </button>
            <button
              type="button"
              onClick={() => setCategory('basic')}
              className={`rounded-lg py-1.5 transition ${
                category === 'basic'
                  ? 'bg-[#38B2AC] text-[#071414]'
                  : 'text-[#8A9E9E] hover:text-[#F0F5F5]'
              }`}
            >
              {isAr ? 'الأساسية (28)' : 'Basic (28)'}
            </button>
            <button
              type="button"
              onClick={() => setCategory('extended')}
              className={`rounded-lg py-1.5 transition ${
                category === 'extended'
                  ? 'bg-[#38B2AC] text-[#071414]'
                  : 'text-[#8A9E9E] hover:text-[#F0F5F5]'
              }`}
            >
              {isAr ? 'الإضافية (10)' : 'Extra (10)'}
            </button>
          </div>
        </div>

        {/* 4-column Responsive Grid of Letter Tiles */}
        <div dir="rtl" className="grid grid-cols-4 gap-2.5 sm:gap-3">
          {filteredSigns.map((sign) => {
            const isHighlighted = sign.id === highlightedSignId;
            return (
              <button
                key={sign.id}
                ref={(el) => {
                  itemRefs.current[sign.id] = el;
                }}
                type="button"
                data-testid={`ref-sign-${sign.id}`}
                onClick={() => setSelectedSign(sign)}
                className={`group flex flex-col items-center rounded-[14px] border bg-[#0D1919] p-2 text-center transition hover:-translate-y-0.5 hover:border-[#38B2AC] ${
                  isHighlighted
                    ? 'wasl-highlight-ring border-[#38B2AC] ring-2 ring-[#38B2AC]/40'
                    : 'border-[#1D3030]'
                }`}
              >
                <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-[10px] bg-[#FFFFFF] p-1.5">
                  <img
                    src={sign.image}
                    alt={`${sign.nameAr} (${sign.displayLabel})`}
                    loading="lazy"
                    className="h-full w-full object-contain transition-transform group-hover:scale-105"
                  />
                </div>
                <span
                  className={`mt-1.5 text-center text-base font-extrabold leading-tight sm:text-lg ${
                    isHighlighted ? 'text-[#38B2AC]' : 'text-[#F0F5F5]'
                  }`}
                >
                  {sign.displayLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Footer button to inspect full original poster */}
        <div className="mt-4 border-t border-[#203434] pt-3.5">
          <button
            type="button"
            onClick={() => setShowPoster(true)}
            className="flex w-full items-center justify-center gap-2 rounded-[12px] border border-[#263B3B] bg-[#0D1919] px-3 py-2.5 text-xs font-bold text-[#8A9E9E] transition hover:border-[#38B2AC] hover:text-[#F0F5F5]"
          >
            <ImageIcon className="h-4 w-4 text-[#38B2AC]" />
            <span>{isAr ? 'عرض اللوحة المرجعية الكاملة' : 'View Full Reference Chart'}</span>
          </button>
        </div>
      </section>

      {/* Single Sign Detail Modal */}
      {selectedSign && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setSelectedSign(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-[16px] border border-[#203434] bg-[#122020] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#203434] px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#38B2AC] text-xl font-extrabold text-[#071414]">
                  {selectedSign.displayLabel}
                </span>
                <div>
                  <h3 className="text-base font-bold text-[#F0F5F5]">
                    {selectedSign.nameAr}{' '}
                    <span className="text-xs font-medium text-[#8A9E9E]">
                      ({selectedSign.nameEn})
                    </span>
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSign(null)}
                className="rounded-lg p-1.5 text-[#8A9E9E] transition hover:bg-[#0D1919] hover:text-[#F0F5F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5">
              <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[12px] bg-[#FFFFFF] p-3">
                <img
                  src={selectedSign.image}
                  alt={selectedSign.nameAr}
                  className="h-full w-full object-contain"
                />
              </div>

              <div className="mt-4 rounded-[12px] border border-[#1D3030] bg-[#0D1919] p-3.5 text-sm leading-relaxed text-[#F0F5F5]">
                <strong className="mb-1 block text-xs font-bold text-[#38B2AC]">
                  {isAr ? 'وصف حركة اليد:' : 'How to form this sign:'}
                </strong>
                {isAr ? selectedSign.gestureGuideAr : selectedSign.gestureGuideEn}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="modal-test-recognition"
                  onClick={() => {
                    const target = selectedSign;
                    setSelectedSign(null);
                    onTestRecognition(target);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-[12px] bg-[#38B2AC] px-3 py-2.5 text-xs font-extrabold text-[#071414] transition hover:bg-[#2FA19B] sm:text-sm"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{isAr ? 'تجربة التعرف بالصورة' : 'Test Recognition'}</span>
                </button>
                <button
                  type="button"
                  data-testid="modal-insert-letter"
                  onClick={() => {
                    const target = selectedSign;
                    setSelectedSign(null);
                    onInsertLetter(target);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-[12px] border border-[#263B3B] bg-[#0D1919] px-3 py-2.5 text-xs font-bold text-[#F0F5F5] transition hover:border-[#38B2AC] hover:text-[#38B2AC] sm:text-sm"
                >
                  <Plus className="h-4 w-4" />
                  <span>{isAr ? 'إضافة الحرف للنص' : 'Insert Letter'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Poster Modal */}
      {showPoster && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setShowPoster(false)}
        >
          <div
            className="relative max-h-[92vh] max-w-3xl overflow-auto rounded-[16px] border border-[#203434] bg-[#122020] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#F0F5F5]">
                {isAr ? 'أبجدية الأصابع الإشارية العربية' : 'Arabic Sign Alphabet Chart'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPoster(false)}
                className="rounded-lg p-1.5 text-[#8A9E9E] transition hover:bg-[#0D1919] hover:text-[#F0F5F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={`${import.meta.env.BASE_URL}signs/full-chart.webp`}
              alt="أبجدية الأصابع الإشارية العربية"
              className="h-auto w-full rounded-[12px]"
            />
          </div>
        </div>
      )}
    </>
  );
};
