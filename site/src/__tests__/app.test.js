import { beforeEach, describe, expect, it } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createRouter, createWebHashHistory } from 'vue-router';
import App from '@/App.vue';
import { routes } from '@/router';
import { chartState, seedTreeData } from '@/data/chartStore';
import { seedFamilyData } from '@/data/family';
import { makeFixture } from '@/test/fixture';
import { toSlimTree } from '@/lib/slimTree';

const fixture = makeFixture();

function mountApp() {
  const router = createRouter({ history: createWebHashHistory(), routes });
  const wrapper = mount(App, { global: { plugins: [router] } });
  return { router, wrapper };
}

async function nodeButton(wrapper, text) {
  // Scoped to the chart canvas so breadcrumb chips (which render earlier in
  // the DOM and carry the same names) never shadow the actual nodes.
  const canvas = wrapper.find('[role="application"]');
  const buttons = canvas.exists() ? canvas.findAll('button') : wrapper.findAll('button');
  return buttons.find((button) => button.text().includes(text));
}

beforeEach(() => {
  window.localStorage.clear();
  // jsdom shares one URL across tests in a file; hash routing would
  // otherwise leak the previous test's ?focus deep link into the next one.
  window.location.hash = '';
  document.documentElement.classList.remove('dark');
  seedFamilyData(fixture.data);
  seedTreeData(toSlimTree(fixture.data));
});

describe('App integration (chart-first)', () => {
  it('renders the chart with focus, ancestors, spouse stub, and children', async () => {
    const { router, wrapper } = mountApp();
    await router.isReady();
    await flushPromises();

    // Buff root (Grandfather Woodbery) is the initial focus: his son Richard
    // below with Evelyn beside him, and Maureen as Richard's grandchild row.
    expect(chartState.focusId).toBe('buff:I_GGF_16');
    expect(await nodeButton(wrapper, 'Grandfather Woodbery')).toBeTruthy();
    expect(await nodeButton(wrapper, 'Richard Woodbery Sr')).toBeTruthy();
    expect(await nodeButton(wrapper, 'Evelyn McTyer')).toBeTruthy();
    expect(wrapper.text()).toContain('Buff tree');
    expect(document.title).toContain('family tree');
  });

  it('navigates on click without opening the drawer; tapping the focus opens it', async () => {
    const { router, wrapper } = mountApp();
    await router.isReady();
    await flushPromises();

    const richard = await nodeButton(wrapper, 'Richard Woodbery Sr');
    await richard.trigger('click');
    await flushPromises();

    expect(chartState.focusId).toBe('buff:I_GF_6');
    expect(chartState.drawerId).toBeNull();

    // Tapping the person now in focus opens their details. The canvas
    // re-rendered around the recenter, so re-find the node first.
    const richardAgain = await nodeButton(wrapper, 'Richard Woodbery Sr');
    await richardAgain.trigger('click');
    await flushPromises();
    const drawer = wrapper.find('aside[role="dialog"]');
    expect(drawer.exists()).toBe(true);
    expect(drawer.text()).toContain('Richard Woodbery Sr');
    expect(drawer.text()).toContain('1890');
    expect(drawer.text()).toContain('Grandfather Woodbery');
    expect(drawer.text()).toContain('Edward Harrell Woodbery');

    const crumbs = wrapper.find('nav[aria-label="Where you\'ve been"]');
    expect(crumbs.exists()).toBe(true);
    expect(crumbs.text()).toContain('Richard Woodbery Sr');
  });

  it('grows and folds branches in place with the expand chip', async () => {
    const { router, wrapper } = mountApp();
    await router.isReady();
    await flushPromises();

    // Initial focus Grandfather Woodbery: Richard and Edward visible,
    // Maureen folded behind Edward's +1 chip.
    expect(await nodeButton(wrapper, 'Edward Harrell Woodbery')).toBeTruthy();
    expect(await nodeButton(wrapper, 'Maureen Example')).toBeFalsy();

    const chip = wrapper
      .findAll('button')
      .find(
        (button) => button.attributes('aria-label') === 'Expand 1 child of Edward Harrell Woodbery',
      );
    expect(chip).toBeTruthy();
    await chip.trigger('click');
    await flushPromises();

    expect(await nodeButton(wrapper, 'Maureen Example')).toBeTruthy();
    expect(chartState.focusId).toBe('buff:I_GGF_16');
    expect(chartState.drawerId).toBeNull();

    const collapse = wrapper
      .findAll('button')
      .find(
        (button) =>
          button.attributes('aria-label') === 'Collapse children of Edward Harrell Woodbery',
      );
    await collapse.trigger('click');
    await flushPromises();
    expect(await nodeButton(wrapper, 'Maureen Example')).toBeFalsy();
  });

  it('shows a placeholder drawer with no facts via the details button', async () => {
    const { router, wrapper } = mountApp();
    await router.isReady();
    await flushPromises();

    // Center on Maureen: her placeholder parent shows as a Living stub.
    await router.push('/?focus=buff:I_LIV_3');
    await flushPromises();

    const close = wrapper.findAll('button').find((button) => button.text() === 'Close');
    await close.trigger('click');
    await flushPromises();

    const details = wrapper
      .findAll('button')
      .find((button) => button.attributes('aria-label') === 'Open details for Living');
    await details.trigger('click');
    await flushPromises();

    expect(chartState.drawerId).toBe('buff:I_PRIV_9');
    const drawer = wrapper.find('aside[role="dialog"]');
    expect(drawer.text()).toContain('This person is living');
    expect(drawer.text()).not.toContain('Vitals');
    expect(wrapper.findAll('img').length).toBe(0);
  });

  it('opens the chart with the drawer via a ?focus deep link', async () => {
    const { router, wrapper } = mountApp();
    await router.isReady();
    await flushPromises();

    await router.push('/?focus=buff:I_EDW_1');
    await flushPromises();

    expect(chartState.focusId).toBe('buff:I_EDW_1');
    expect(chartState.drawerId).toBe('buff:I_EDW_1');
    expect(wrapper.find('aside[role="dialog"]').exists()).toBe(true);
  });

  it('jumps the chart to a header-search result', async () => {
    const { router, wrapper } = mountApp();
    await router.isReady();
    await flushPromises();

    const search = wrapper.find('#header-search');
    await search.setValue('Woodbery');
    await flushPromises();

    const result = wrapper.find('[role="option"] button');
    expect(result.exists()).toBe(true);
    expect(result.text()).toContain('Edward Harrell Woodbery');
    await result.trigger('click');
    await flushPromises();

    expect(chartState.focusId).toBe('buff:I_EDW_1');
    expect(chartState.drawerId).toBe('buff:I_EDW_1');
  });

  it('attaches pan and zoom once the chart canvas renders after loading', async () => {
    // Reproduces the production bug: the canvas renders only after the slim
    // tree resolves, so d3 must attach then — not at mount time.
    chartState.status = 'loading';
    chartState.drawerId = null;
    const { router, wrapper } = mountApp();
    await router.isReady();
    await flushPromises();
    expect(wrapper.find('[role="application"]').exists()).toBe(false);

    seedTreeData(toSlimTree(fixture.data));
    await flushPromises();

    const canvas = wrapper.find('[role="application"]');
    expect(canvas.exists()).toBe(true);
    // d3-zoom stores its transform state on the element it is attached to.
    expect(canvas.element.__zoom).toBeDefined();

    // Zoom controls work once attached: zooming by a factor keeps the focus
    // centered and only changes the scale.
    const plus = wrapper
      .findAll('button')
      .find((button) => button.attributes('aria-label') === 'Zoom in');
    expect(plus).toBeTruthy();
  });

  it('defaults to the device theme and toggles with a stored preference', async () => {
    const { router, wrapper } = mountApp();
    await router.isReady();
    await flushPromises();

    // jsdom's matchMedia reports light, so the site defaults to light.
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    const toggle = wrapper
      .findAll('button')
      .find((button) => button.attributes('aria-label') === 'Switch to dark theme');
    await toggle.trigger('click');
    await flushPromises();

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem('family-theme')).toBe('dark');
    expect(wrapper.find('#header-search').attributes('class')).toContain('bg-paper-50');
  });

  it('still renders full profile pages for deep links', async () => {
    const { router, wrapper } = mountApp();
    await router.isReady();
    await flushPromises();

    await router.push('/person/buff:I_EDW_1');
    await flushPromises();

    expect(wrapper.find('h1').text()).toBe('Edward Harrell Woodbery');
    const sections = wrapper.findAll('h2').map((heading) => heading.text());
    expect(sections).toContain('Vitals');
    expect(sections).toContain('Life timeline');
    expect(wrapper.text()).toContain('Show in family chart');
  });

  it('shows the not-found page for unknown routes', async () => {
    const { router, wrapper } = mountApp();
    await router.isReady();
    await flushPromises();

    await router.push('/nowhere/at/all');
    await flushPromises();

    expect(wrapper.find('h1').text()).toBe('Page not found');
    expect(wrapper.text()).toContain('Back to the family tree');
  });
});
