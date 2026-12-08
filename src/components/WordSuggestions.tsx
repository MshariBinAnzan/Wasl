import React from 'react';
import { Sparkles } from 'lucide-react';
import { UILang } from './Header';

interface WordSuggestionsProps {
  lang: UILang;
  suggestions: string[];
  onSelectWord: (word: string) => void;
}

export const WordSuggestions: React.FC<WordSuggestionsProps> = ({
  lang,
  suggestions,
  onSelectWord,
}) => {
  if (suggestions.length === 0) {
    return null;
  }

  const isAr = lang === 'ar';

  return (
    <section
      aria-label={isAr ? 'كلمات مقترحة' : 'Suggested words'}
      data-testid="word-suggestions-bar"
      className="rounded-[16px] border border-[#38B2AC]/35 bg-[#122020] px-4 py-3.5 sm:px-5"
    >
      <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-[#8A9E9E]">
        <Sparkles className="h-3.5 w-3.5 text-[#38B2AC]" />
        <span>{isAr ? 'كلمات مقترحة:' : 'Suggested words:'}</span>
      </div>

      <div dir="rtl" className="flex flex-wrap gap-2">
        {suggestions.map((word) => (
          <button
            key={word}
            type="button"
            data-testid={`suggestion-chip-${word}`}
            onClick={() => onSelectWord(word)}
            className="rounded-full border border-[#263B3B] bg-[#0D1919] px-3.5 py-1.5 text-sm font-bold text-[#F0F5F5] transition hover:border-[#38B2AC] hover:bg-[#38B2AC]/15 hover:text-[#38B2AC] active:scale-[0.97]"
          >
            {word}
          </button>
        ))}
      </div>
    </section>
  );
};
