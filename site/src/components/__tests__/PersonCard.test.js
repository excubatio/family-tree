import { describe, expect, it } from 'vitest';
import { mount, RouterLinkStub } from '@vue/test-utils';
import PersonCard from '@/components/PersonCard.vue';
import { makeFixture } from '@/test/fixture';

const { getPerson } = makeFixture();

function mountCard(props) {
  return mount(PersonCard, {
    props,
    global: {
      stubs: { RouterLink: RouterLinkStub },
    },
  });
}

describe('PersonCard', () => {
  it('shows a placeholder person as "Living" with a privacy note and no dates', () => {
    const wrapper = mountCard({ person: getPerson('buff:I_PRIV_9') });
    expect(wrapper.text()).toContain('Living');
    expect(wrapper.text()).toContain('details kept private');
    expect(wrapper.text()).not.toContain('1950');
    expect(wrapper.text()).not.toContain('1921');
  });

  it('shows a deceased person with name and lifespan, linking to the profile', () => {
    const wrapper = mountCard({ person: getPerson('buff:I_EDW_1') });
    expect(wrapper.text()).toContain('Edward Harrell Woodbery');
    expect(wrapper.text()).toContain('1921 – 1994');
    const link = wrapper.findComponent(RouterLinkStub);
    expect(link.props('to')).toBe('/person/buff:I_EDW_1');
    expect(wrapper.text()).not.toContain('Open profile');
  });

  it('renders tree badges and an adopted label in text', () => {
    const wrapper = mountCard({
      person: getPerson('buff:I_EDW_1'),
      showTree: true,
      pedigree: 'adopted',
    });
    expect(wrapper.text()).toContain('Buff tree');
    expect(wrapper.text()).toContain('Adopted');
  });

  it('renders an empty "Not recorded" slot instead of guessing a person', () => {
    const wrapper = mountCard({ person: null });
    expect(wrapper.text()).toContain('Not recorded');
  });

  it('recenters the tree when primary is a tree mode, with a profile link', () => {
    const wrapper = mountCard({ person: getPerson('buff:I_EDW_1'), primary: 'tree-pedigree' });
    const links = wrapper.findAllComponents(RouterLinkStub);
    expect(links[0].props('to')).toBe('/tree/buff:I_EDW_1?mode=pedigree');
    expect(links.some((link) => link.props('to') === '/person/buff:I_EDW_1')).toBe(true);
    expect(wrapper.text()).toContain('Open profile');
  });
});
