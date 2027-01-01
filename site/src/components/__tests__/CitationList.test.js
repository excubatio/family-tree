import { describe, expect, it } from 'vitest';
import { mount, RouterLinkStub } from '@vue/test-utils';
import CitationList from '@/components/CitationList.vue';
import { makeFixture } from '@/test/fixture';
import { seedFamilyData } from '@/data/family';

const { data, getPerson } = makeFixture();
seedFamilyData(data);

function mountList(citations, compact = false) {
  return mount(CitationList, {
    props: { citations, compact },
    global: {
      stubs: { RouterLink: RouterLinkStub },
    },
  });
}

describe('CitationList', () => {
  it('shows the source title as a link, the page detail, and citation media', () => {
    const edward = getPerson('buff:I_EDW_1');
    const wrapper = mountList(edward.birth.citations);
    const sourceLink = wrapper.findComponent(RouterLinkStub);
    expect(sourceLink.props('to')).toBe('/source/buff:S_1');
    expect(wrapper.text()).toContain('U.S. Census, 1920');
    expect(wrapper.text()).toContain('1920 federal census, household 44');
    expect(wrapper.text()).toContain('View Gravestone photograph');
  });

  it('says "Image not published" for citation media that is unavailable', () => {
    const edward = getPerson('buff:I_EDW_1');
    const wrapper = mountList(edward.birth.citations);
    expect(wrapper.text()).toContain('Image not published');
  });

  it('labels citations without a source as "Unrecorded source"', () => {
    const wrapper = mountList([
      {
        source_id: null,
        page: 'A note without a source record',
        text: null,
        media_ids: [],
        notes: [],
        external_refs: [],
      },
    ]);
    expect(wrapper.text()).toContain('Unrecorded source');
    expect(wrapper.text()).toContain('A note without a source record');
  });

  it('shows transcription text when present', () => {
    const wrapper = mountList([
      {
        source_id: 'patten:S_2',
        page: null,
        text: 'Transcribed entry from the family Bible.',
        media_ids: [],
        notes: [],
        external_refs: [],
      },
    ]);
    expect(wrapper.text()).toContain('Transcribed entry from the family Bible.');
  });

  it('says "No recorded source" when the citation list is empty', () => {
    const wrapper = mountList([]);
    expect(wrapper.text()).toContain('No recorded source');
  });
});
