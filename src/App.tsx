import { useCallback, useEffect, useMemo, useState } from 'react';
import { Header, UILang } from './components/Header';
import { DoctorDisplay } from './components/DoctorDisplay';
import { WordSuggestions } from './components/WordSuggestions';
import { SignUploader } from './components/SignUploader';
import { ReferenceGuide } from './components/ReferenceGuide';
import { ArabicSign, joinArabicLetters } from './data/arabicSigns';
import { getMedicalWordSuggestions } from './data/medicalDictionary';
import {
  EngineStatus,
  getEngineStatus,
  initHandLandmarker,
  recognizeSignImage,
  RecognitionResult,
} from './ml/signRecognizer';

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

export function App() {
  const [lang, setLang] = useState<UILang>('ar');
  const [formedWords, setFormedWords] = useState<string[]>([]);
  const [currentLetters, setCurrentLetters] = useState<string[]>([]);

  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<HTMLImageElement | null>(null);
  const [recognitionResult, setRecognitionResult] = useState<RecognitionResult | null>(null);
  const [selectedPredictionIndex, setSelectedPredictionIndex] = useState(0);
  const [highlightedSignId, setHighlightedSignId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [engineStatus, setEngineStatus] = useState<EngineStatus>('idle');

  // Track whether the most recent upload added a letter to the active buffer so alternatives replace it in place
  const [canSwapLastLetter, setCanSwapLastLetter] = useState(false);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    let active = true;
    setEngineStatus('loading');
    initHandLandmarker().then(() => {
      if (active) {
        setEngineStatus(getEngineStatus());
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleFormWord = useCallback(() => {
    if (currentLetters.length === 0) return;
    const word = joinArabicLetters(currentLetters);
    if (word) {
      setFormedWords((prev) => [...prev, word]);
    }
    setCurrentLetters([]);
    setCanSwapLastLetter(false);
  }, [currentLetters]);

  const handleDeleteLastLetter = useCallback(() => {
    if (currentLetters.length > 0) {
      setCurrentLetters((prev) => prev.slice(0, -1));
      setCanSwapLastLetter(false);
      return;
    }
    // If active buffer is empty, pop the last character from the last formed word
    setFormedWords((prev) => {
      if (prev.length === 0) return prev;
      const lastWord = prev[prev.length - 1];
      const chars = Array.from(lastWord);
      chars.pop();
      const updated = chars.join('');
      if (!updated) return prev.slice(0, -1);
      return [...prev.slice(0, -1), updated];
    });
    setCanSwapLastLetter(false);
  }, [currentLetters.length]);

  const handleDeleteLetterAt = useCallback((index: number) => {
    setCurrentLetters((prev) => prev.filter((_, i) => i !== index));
    setCanSwapLastLetter(false);
  }, []);

  const handleClearAll = useCallback(() => {
    setFormedWords([]);
    setCurrentLetters([]);
    setCanSwapLastLetter(false);
  }, []);

  const handleSelectSuggestion = useCallback((word: string) => {
    setFormedWords((prev) => [...prev, word]);
    setCurrentLetters([]);
    setCanSwapLastLetter(false);
  }, []);

  const handleInsertQuickPhrase = useCallback(
    (word: string) => {
      if (currentLetters.length > 0) {
        const pending = joinArabicLetters(currentLetters);
        setFormedWords((prev) => [...prev, ...(pending ? [pending] : []), word]);
        setCurrentLetters([]);
      } else {
        setFormedWords((prev) => [...prev, word]);
      }
      setCanSwapLastLetter(false);
    },
    [currentLetters]
  );

  // Desktop keyboard shortcuts (Backspace = delete letter, Enter = form word)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteLastLetter();
      } else if (e.key === 'Enter' && currentLetters.length > 0) {
        e.preventDefault();
        handleFormWord();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDeleteLastLetter, handleFormWord, currentLetters.length]);

  const processSignSource = useCallback(
    async (fileOrUrl: File | string) => {
      setIsProcessing(true);
      setErrorMsg(null);

      let objectUrl: string | null = null;
      try {
        const src =
          typeof fileOrUrl === 'string'
            ? fileOrUrl
            : (objectUrl = URL.createObjectURL(fileOrUrl));

        const img = await loadHtmlImage(src);
        const result = await recognizeSignImage(img);
        setEngineStatus(getEngineStatus());

        setUploadedImage(img);
        setRecognitionResult(result);
        setSelectedPredictionIndex(0);

        const top = result.predictions[0];
        if (top) {
          setCurrentLetters((prev) => [...prev, top.sign.char]);
          setHighlightedSignId(top.sign.id);
          setCanSwapLastLetter(true);
        } else {
          setErrorMsg(
            lang === 'ar'
              ? 'تعذر قراءة الإشارة من الصورة. يرجى تجربة صورة أوضح لليد.'
              : 'Could not recognize a sign from this image. Please try a clearer hand photo.'
          );
        }
      } catch {
        setErrorMsg(
          lang === 'ar'
            ? 'حدث خطأ أثناء تحميل الصورة. تأكد من أن الملف صورة صالحة.'
            : 'Could not load image file. Please choose a valid image.'
        );
      } finally {
        if (objectUrl) {
          URL.revokeObjectURL(objectUrl);
        }
        setIsProcessing(false);
      }
    },
    [lang]
  );

  const handleSelectAlternative = useCallback(
    (sign: ArabicSign, index: number) => {
      setSelectedPredictionIndex(index);
      setHighlightedSignId(sign.id);
      setCurrentLetters((prev) => {
        if (canSwapLastLetter && prev.length > 0) {
          return [...prev.slice(0, -1), sign.char];
        }
        return [...prev, sign.char];
      });
      setCanSwapLastLetter(true);
    },
    [canSwapLastLetter]
  );

  const handleInsertLetterFromGuide = useCallback((sign: ArabicSign) => {
    setCurrentLetters((prev) => [...prev, sign.char]);
    setHighlightedSignId(sign.id);
    setCanSwapLastLetter(false);
  }, []);

  const handleTestRecognitionFromGuide = useCallback(
    (sign: ArabicSign) => {
      processSignSource(sign.image);
    },
    [processSignSource]
  );

  const isAr = lang === 'ar';
  const hasCurrentLetters = currentLetters.length > 0;
  const hasAnything = formedWords.length > 0 || hasCurrentLetters;
  const wordSuggestions = useMemo(
    () => getMedicalWordSuggestions(currentLetters),
    [currentLetters]
  );

  return (
    <div className="min-h-screen bg-[#0B1616] text-[#F0F5F5]">
      <div className="mx-auto max-w-2xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
        <Header
          lang={lang}
          onToggleLang={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
          engineStatus={engineStatus}
        />

        <main className="space-y-5">
          <DoctorDisplay
            lang={lang}
            formedWords={formedWords}
            currentLetters={currentLetters}
            onDeleteLetterAt={handleDeleteLetterAt}
            onInsertQuickPhrase={handleInsertQuickPhrase}
          />

          <WordSuggestions
            lang={lang}
            suggestions={wordSuggestions}
            onSelectWord={handleSelectSuggestion}
          />

          <SignUploader
            lang={lang}
            isProcessing={isProcessing}
            uploadedImage={uploadedImage}
            recognitionResult={recognitionResult}
            selectedPredictionIndex={selectedPredictionIndex}
            errorMsg={errorMsg}
            hasCurrentLetters={hasCurrentLetters}
            hasAnything={hasAnything}
            onImageSelected={(fileOrUrl) => processSignSource(fileOrUrl)}
            onSelectAlternative={handleSelectAlternative}
            onFormWord={handleFormWord}
            onDeleteLastLetter={handleDeleteLastLetter}
            onClearAll={handleClearAll}
          />

          <ReferenceGuide
            lang={lang}
            highlightedSignId={highlightedSignId}
            onInsertLetter={handleInsertLetterFromGuide}
            onTestRecognition={handleTestRecognitionFromGuide}
          />
        </main>

        <footer className="border-t border-[#203434] pt-5 text-center text-xs text-[#8A9E9E]">
          {isAr
            ? 'وصل — أداة تواصل طبية مجانية تعمل بالكامل على جهازك لحماية خصوصية المرضى'
            : 'Wasl — Free medical communication tool running 100% locally in your browser for patient privacy'}
        </footer>
      </div>
    </div>
  );
}

export default App;
