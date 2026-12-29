import { describe, expect, it } from 'vitest';
import {
  detectGraphicsTier,
  MANUAL_SECTIONS,
  searchManualSections,
  translate,
  TRANSLATIONS
} from '@synadex/shared';

describe('i18n catalogs', () => {
  it('maintains 100% key parity across en, hi, and hi-Latn', () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    expect(Object.keys(TRANSLATIONS.hi).sort()).toEqual(enKeys);
    expect(Object.keys(TRANSLATIONS['hi-Latn']).sort()).toEqual(enKeys);
  });

  it('translates localized strings properly', () => {
    expect(translate('en', 'nav.settings')).toBe('Settings');
    expect(translate('hi', 'nav.settings')).toBe('सेटिंग्स');
    expect(translate('hi-Latn', 'common.close')).toBe('Band Karein');
  });
});

describe('offline manual content', () => {
  it('includes all 20 required anchors', () => {
    expect(MANUAL_SECTIONS).toHaveLength(20);
    const uniqueAnchors = new Set(MANUAL_SECTIONS.map((s) => s.anchor));
    expect(uniqueAnchors.size).toBe(20);
  });

  it('finds sections by keyword', () => {
    expect(searchManualSections('aes-gcm').some((s) => s.id === 'backup-restore')).toBe(true);
    expect(searchManualSections('snotee').some((s) => s.id === 'snotee')).toBe(true);
    expect(searchManualSections('zzzz-not-found')).toHaveLength(0);
  });
});

describe('graphics tier detection', () => {
  it('returns Tier 0 for reduced motion, no WebGL, or low RAM/CPU', () => {
    expect(detectGraphicsTier({ hasWebGl: true, prefersReducedMotion: true, deviceMemoryGb: 16, hardwareConcurrency: 8 })).toBe(0);
    expect(detectGraphicsTier({ hasWebGl: false, prefersReducedMotion: false, deviceMemoryGb: 16, hardwareConcurrency: 8 })).toBe(0);
    expect(detectGraphicsTier({ hasWebGl: true, prefersReducedMotion: false, deviceMemoryGb: 2, hardwareConcurrency: 8 })).toBe(0);
    expect(detectGraphicsTier({ hasWebGl: true, prefersReducedMotion: false, deviceMemoryGb: 8, hardwareConcurrency: 2 })).toBe(0);
  });

  it('returns Tier 2 only for capable hardware', () => {
    expect(detectGraphicsTier({ hasWebGl: true, prefersReducedMotion: false, deviceMemoryGb: 8, hardwareConcurrency: 8 })).toBe(2);
    expect(detectGraphicsTier({ hasWebGl: true, prefersReducedMotion: false, deviceMemoryGb: 4, hardwareConcurrency: 4 })).toBe(1);
  });
});
