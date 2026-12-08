import { translateErrorMessage } from '../src/i18n/translations';
import { translateKey, useI18nStore } from '../src/store/i18nStore';

describe('MCAET Multilingual i18n (English / Hindi)', () => {
  beforeEach(() => {
    useI18nStore.getState().setLanguage('en');
  });

  test('translates portal headings and labels between English and Hindi', () => {
    expect(translateKey('en', 'nav.examinations')).toBe('Examinations');
    expect(translateKey('hi', 'nav.examinations')).toBe('परीक्षा प्रबंधन');
    expect(translateKey('hi', 'nav.certificates')).toBe('प्रमाणपत्र अनुरोध');

    useI18nStore.getState().setLanguage('hi');
    expect(useI18nStore.getState().language).toBe('hi');

    useI18nStore.getState().toggleLanguage();
    expect(useI18nStore.getState().language).toBe('en');
  });

  test('translates common institutional error messages into Hindi while keeping academic codes untouched', () => {
    const localized = translateErrorMessage('Student not eligible due to EXAM_NOT_ELIGIBLE', 'hi');
    expect(localized).toContain('पात्रता');
    expect(localized).toContain('EXAM_NOT_ELIGIBLE');
  });
});
