import { describe, expect, it } from 'vitest';
import { makeFixture } from '@/test/fixture';
import {
  displayName,
  isPlaceholder,
  isPublishedLiving,
  personLifespan,
  visibleTimeline,
} from '@/lib/privacy';

const { getPerson } = makeFixture();

describe('privacy rules', () => {
  it('shows a placeholder person as "Living"', () => {
    const placeholder = getPerson('buff:I_PRIV_9');
    expect(isPlaceholder(placeholder)).toBe(true);
    expect(displayName(placeholder)).toBe('Living');
  });

  it('shows real names for everyone else', () => {
    expect(displayName(getPerson('buff:I_EDW_1'))).toBe('Edward Harrell Woodbery');
    expect(displayName(getPerson('buff:I_LIV_3'))).toBe('Maureen Example');
  });

  it('falls back safely for missing people and missing names', () => {
    expect(displayName(null)).toBe('Unknown');
    expect(displayName({ id: 'x', living_placeholder: false, name: null })).toBe('Unnamed');
  });

  it('gives placeholders no lifespan at all', () => {
    expect(personLifespan(getPerson('buff:I_PRIV_9'))).toBeNull();
    expect(personLifespan(null)).toBeNull();
  });

  it('gives an opted-in living person a birth year only, never a death year', () => {
    expect(isPublishedLiving(getPerson('buff:I_LIV_3'))).toBe(true);
    expect(personLifespan(getPerson('buff:I_LIV_3'))).toBe('b. 1950');
  });

  it('gives an opted-in living person without a birth year no lifespan', () => {
    const { data } = makeFixture();
    const noBirth = data.people.find((p) => p.id === 'buff:I_LIV_3');
    noBirth.birth = null;
    expect(personLifespan(noBirth)).toBeNull();
  });

  it('shows both years for a deceased person', () => {
    expect(personLifespan(getPerson('buff:I_EDW_1'))).toBe('1921 – 1994');
  });

  it('keeps approximate years approximate in lifespans', () => {
    expect(personLifespan(getPerson('buff:I_ABT_4'))).toBe('about 1882 – before 1900');
  });

  it('shows single-sided lifespans', () => {
    expect(personLifespan({ ...getPerson('buff:I_EDW_1'), death: null })).toBe('b. 1921');
    expect(personLifespan({ ...getPerson('buff:I_EDW_1'), birth: null })).toBe('d. 1994');
    expect(personLifespan({ ...getPerson('buff:I_EDW_1'), birth: null, death: null })).toBeNull();
  });

  it('filters death and burial events out of a published living person’s timeline', () => {
    const living = {
      ...getPerson('buff:I_LIV_3'),
      living_published: true,
      timeline: [
        { type: 'BIRT', label: 'Birth' },
        { type: 'DEAT', label: 'Death' },
        { type: 'BURI', label: 'Burial' },
      ],
    };
    expect(visibleTimeline(living).map((event) => event.type)).toEqual(['BIRT']);
  });

  it('leaves other timelines untouched', () => {
    const deceased = { ...getPerson('buff:I_ABT_4') };
    expect(visibleTimeline(deceased)).toHaveLength(2);
  });
});
