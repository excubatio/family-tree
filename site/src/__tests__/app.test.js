import { beforeEach, describe, expect, it } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createRouter, createWebHashHistory } from 'vue-router';
import App from '@/App.vue';
import { routes } from '@/router';
import { seedFamilyData } from '@/data/family';
import { makeFixture } from '@/test/fixture';

const fixture = makeFixture();

function mountApp() {
  const router = createRouter({ history: createWebHashHistory(), routes });
  const wrapper = mount(App, { global: { plugins: [router] } });
  return { router, wrapper };
}

beforeEach(() => {
  seedFamilyData(fixture.data);
});

describe('App integration', () => {
  it('renders the home page with search and tree entrances', async () => {
    const { router, wrapper } = mountApp();
    await router.isReady();
    await flushPromises();

    expect(wrapper.find('h1').text()).toBe('Every fact, with its source.');
    expect(wrapper.text()).toContain('Find someone');
    expect(wrapper.text()).toContain('Buff family');
    expect(wrapper.text()).toContain('Patten family');
    expect(wrapper.find('input[type=search]').exists()).toBe(true);
    expect(document.title).toContain('Buff & Patten Family Archive');
  });

  it('searches names and opens a person page with sources shown', async () => {
    const { router, wrapper } = mountApp();
    await router.isReady();
    await flushPromises();

    await wrapper.find('input[type=search]').setValue('Woodbery');
    await flushPromises();
    expect(wrapper.text()).toContain('3 people found.');

    await wrapper.find('a[href^="#/person/"]').trigger('click');
    await flushPromises();

    expect(wrapper.find('h1').text()).toBe('Edward Harrell Woodbery');
    expect(wrapper.text()).toContain('1921 – 1994');
    const sections = wrapper.findAll('h2').map((heading) => heading.text());
    expect(sections).toContain('Vitals');
    expect(sections).toContain('Family');
    expect(sections).toContain('Life timeline');
    expect(wrapper.text()).toContain('U.S. Census, 1920');
    expect(document.title).toContain('Edward Harrell Woodbery');
  });

  it('shows a living placeholder as "Living" with family links but no facts', async () => {
    const { router, wrapper } = mountApp();
    await router.isReady();
    await flushPromises();

    await router.push('/person/buff:I_PRIV_9');
    await flushPromises();

    expect(wrapper.find('h1').text()).toBe('Living');
    expect(wrapper.text()).toContain('This person is living');
    const sections = wrapper.findAll('h2').map((heading) => heading.text());
    expect(sections).not.toContain('Vitals');
    expect(sections).not.toContain('Life timeline');
    expect(sections).toContain('Family');
    expect(wrapper.text()).toContain('Family with Edward Harrell Woodbery');
    expect(wrapper.find('img').exists()).toBe(false);
  });

  it('renders pedigree and descendants tree views with adopted labels', async () => {
    const { router, wrapper } = mountApp();
    await router.isReady();
    await flushPromises();

    await router.push('/tree/buff:I_EDW_1?mode=pedigree');
    await flushPromises();

    expect(wrapper.find('h1').text()).toBe('Edward Harrell Woodbery');
    expect(wrapper.findAll('h2').map((h) => h.text())).toContain('Parents');
    expect(wrapper.text()).toContain('Richard Woodbery Sr');
    expect(wrapper.text()).toContain('Grandparents');
    expect(wrapper.text()).toContain('Grandfather — father of Richard Woodbery Sr');

    await router.push('/tree/buff:I_JEN_2?mode=descendants');
    await flushPromises();
    expect(wrapper.text()).toContain('No recorded spouses or children.');

    await router.push('/tree/buff:F_EDW_1');
    await flushPromises();
    // Unknown ids fall back to the not-found card instead of crashing.
    expect(wrapper.text()).toContain('Person not found');
  });

  it('renders a source page with the people and families it supports', async () => {
    const { router, wrapper } = mountApp();
    await router.isReady();
    await flushPromises();

    await router.push('/source/buff:S_1');
    await flushPromises();

    expect(wrapper.find('h1').text()).toBe('U.S. Census, 1920');
    expect(wrapper.text()).toContain('Federal census');
    expect(wrapper.text()).toContain('Ancestry.com');
    expect(wrapper.text()).toContain('Edward Harrell Woodbery');
    expect(wrapper.text()).toContain('Family of Richard Woodbery Sr & Evelyn McTyer');
    expect(document.title).toContain('U.S. Census, 1920');
  });

  it('shows the not-found page for unknown routes', async () => {
    const { router, wrapper } = mountApp();
    await router.isReady();
    await flushPromises();

    await router.push('/nowhere/at/all');
    await flushPromises();

    expect(wrapper.find('h1').text()).toBe('Page not found');
    expect(wrapper.text()).toContain('Back to the archive home');
  });
});
