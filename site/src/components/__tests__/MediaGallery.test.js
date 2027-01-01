import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import MediaGallery from '@/components/MediaGallery.vue';
import { makeFixture } from '@/test/fixture';
import { seedFamilyData } from '@/data/family';

const { data } = makeFixture();
seedFamilyData(data);

function mountGallery(mediaIds) {
  return mount(MediaGallery, { props: { mediaIds } });
}

describe('MediaGallery', () => {
  it('renders browser images as figures with alt text', () => {
    const wrapper = mountGallery(['buff:O_1']);
    const image = wrapper.find('img');
    expect(image.attributes('src')).toBe(
      'ancestry-archive/buff/people/Example_Person_1900/example.jpg',
    );
    expect(image.attributes('alt')).toBe('Gravestone photograph');
    expect(image.attributes('loading')).toBe('lazy');
  });

  it('renders PDFs as document links that open in a new tab', () => {
    const wrapper = mountGallery(['buff:O_3']);
    const link = wrapper.find('a');
    expect(link.attributes('href')).toBe('records/patten/pension.pdf');
    expect(link.attributes('target')).toBe('_blank');
    expect(link.attributes('rel')).toBe('noopener');
    expect(wrapper.text()).toContain('Pension file (PDF)');
  });

  it('renders non-browser image formats like TIFF as document links', () => {
    const wrapper = mountGallery(['buff:O_4']);
    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.text()).toContain('Tiff scan (record)');
  });

  it('shows unavailable media as "Not published", never a broken image', () => {
    const wrapper = mountGallery(['buff:O_2']);
    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.text()).toContain('Not published');
    expect(wrapper.text()).toContain('Private photograph');
  });

  it('renders nothing when there are no media ids', () => {
    const wrapper = mountGallery([]);
    expect(wrapper.find('div').exists()).toBe(false);
  });
});
