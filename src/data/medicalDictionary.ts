import { joinArabicLetters } from './arabicSigns';

/**
 * Built-in Arabic medical vocabulary covering every Arabic letter,
 * focused on patient-to-doctor symptoms, body parts, and urgent needs.
 */
const RAW_MEDICAL_WORDS_AR: string[] = [
  // ا / أ / إ / آ
  'ألم', 'أذن', 'أسنان', 'إسهال', 'إمساك', 'التهاب', 'إغماء', 'أشعة', 'إسعاف', 'أنف', 'أرق', 'إرهاق',
  // ب
  'بطن', 'برد', 'بلغم', 'بول', 'بواسير',
  // ت
  'تعب', 'تنفس', 'تورم', 'تحليل', 'تطعيم', 'تشنج', 'تسمم',
  // ث
  'ثقل', 'ثدي',
  // ج
  'جرح', 'جلد', 'جسم', 'جيوب', 'جفاف',
  // ح
  'حرارة', 'حساسية', 'حلق', 'حكة', 'حرق', 'حمل', 'حمى', 'حموضة',
  // خ
  'خفقان', 'خدر', 'خلع', 'خمول',
  // د
  'دوخة', 'دواء', 'دم', 'دكتور', 'دوار',
  // ذ
  'ذراع', 'ذقن',
  // ر
  'رأس', 'رقبة', 'ركبة', 'ربو', 'رشح', 'رئة', 'رعشة',
  // ز
  'زكام', 'زغللة',
  // س
  'سعال', 'سكر', 'سخونة', 'سن', 'سقوط', 'سمع',
  // ش
  'شد', 'شلل', 'شقيقة', 'شهية', 'شفة',
  // ص
  'صداع', 'صدر', 'صيدلية', 'صوت', 'صديد',
  // ض
  'ضغط', 'ضيق', 'ضرس', 'ضلع',
  // ط
  'طوارئ', 'طبيب', 'طفح', 'طحال',
  // ظ
  'ظهر', 'ظفر',
  // ع
  'عين', 'علاج', 'عظم', 'عطش', 'عملية', 'عضلة', 'عرق',
  // غ
  'غثيان', 'غدة', 'غيبوبة', 'غازات',
  // ف
  'فم', 'فحص', 'فقر', 'فك', 'فخذ', 'فيتامين',
  // ق
  'قلب', 'قيء', 'قدم', 'قلق', 'قولون', 'قطرة',
  // ك
  'كحة', 'كتف', 'كسر', 'كلى', 'كدمة', 'كبد', 'كمامة',
  // ل / لا
  'لوز', 'لثة', 'لسان', 'لاصق',
  // م
  'معدة', 'مسكن', 'ماء', 'مفاصل', 'مضاد', 'موعد', 'مغص', 'مرهم', 'مريض',
  // ن
  'نزيف', 'نفس', 'نوم', 'نظر', 'نبض', 'نوبة',
  // هـ
  'هبوط', 'هضم', 'هزال',
  // و
  'وجع', 'ورم', 'وصفة', 'وجه', 'وزن', 'وعكة',
  // ي
  'يد', 'يمين', 'يسار',
];

export const MEDICAL_WORDS_AR: string[] = Array.from(new Set(RAW_MEDICAL_WORDS_AR));

/**
 * Normalizes Arabic character variants (أ/إ/آ -> ا, ى -> ي, ة -> ه)
 * so partial finger-spelled prefixes match smoothly.
 */
export function normalizeArabicForMatch(text: string): string {
  return text
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');
}

/**
 * Returns Arabic medical word suggestions matching the currently spelled letter sequence.
 * Exact prefix matches are ranked first, followed by normalized Alif/Ya/Ta-Marbuta matches.
 */
export function getMedicalWordSuggestions(letters: string[], maxResults = 10): string[] {
  const prefix = joinArabicLetters(letters).trim();
  if (prefix.length === 0) {
    return [];
  }

  const normalizedPrefix = normalizeArabicForMatch(prefix);
  const exactMatches: string[] = [];
  const normalizedMatches: string[] = [];
  const seen = new Set<string>();

  for (const word of MEDICAL_WORDS_AR) {
    if (word.startsWith(prefix)) {
      if (!seen.has(word)) {
        exactMatches.push(word);
        seen.add(word);
      }
    } else if (normalizeArabicForMatch(word).startsWith(normalizedPrefix)) {
      if (!seen.has(word)) {
        normalizedMatches.push(word);
        seen.add(word);
      }
    }
  }

  return [...exactMatches, ...normalizedMatches].slice(0, maxResults);
}
