import { en, type TranslationDict } from './en';
import { ta } from './ta';
import type { Language } from '../types/lifeos';

export const translations: Record<Language, TranslationDict> = { en, ta };

export { en, ta };
export type { TranslationDict };
