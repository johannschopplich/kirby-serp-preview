// @vitest-environment happy-dom
import { shallowMount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import Field from '../../src/panel/components/Field.vue'

const currentContent = vi.hoisted(() => ({
  value: {} as Record<string, unknown>,
}))

const KField = defineComponent(
  (_, { slots }) =>
    () =>
      h('div', slots.default?.()),
)

vi.mock('kirbyuse', () => ({
  useContent: () => ({ currentContent }),
  useHelpers: () => ({ debounce: (callback: unknown) => callback }),
  usePanel: () => ({
    api: { post: vi.fn() },
    view: { title: 'Home | Preview' },
    t: (key: string) => key,
  }),
}))

it('keeps disabled off k-field', () => {
  const wrapper = shallowMount(Field, {
    props: {
      name: 'serp',
      label: 'SERP Preview',
      siteUrl: 'https://example.com',
      previewPath: '/',
    },
    attrs: { disabled: true },
    global: { stubs: { 'k-button': true, 'k-field': true } },
  })

  expect(wrapper.attributes('disabled')).toBeUndefined()
})

it('titles the snippet with currentContent.title over panel.view.title', () => {
  currentContent.value = { title: 'Home' }
  const wrapper = shallowMount(Field, {
    props: {
      name: 'serp',
      label: 'SERP Preview',
      siteUrl: 'https://example.com',
      siteTitle: 'Example',
      titleSeparator: '|',
      previewPath: '/',
    },
    global: { stubs: { 'k-button': true, 'k-field': KField } },
  })

  expect(wrapper.find('h3').text()).toBe('Home | Example')
})

it('insets a favicon under 48px', async () => {
  const image = await loadFavicon('/favicon.png', 47)

  expect(image.classes('ksp-h-[18px]')).toBe(true)
})

it.each([
  ['/favicon.png', 48],
  ['/favicon.svg', 32],
  ['/favicon.svg?v=2', 32],
  ['data:image/svg+xml,<svg/>', 32],
])('fills the circle with the favicon %s at %ipx', async (faviconUrl, naturalWidth) => {
  const image = await loadFavicon(faviconUrl, naturalWidth)

  expect(image.classes('ksp-h-[18px]')).toBe(false)
})

async function loadFavicon(faviconUrl: string, naturalWidth: number) {
  const wrapper = shallowMount(Field, {
    props: {
      name: 'serp',
      label: 'SERP Preview',
      siteUrl: 'https://example.com',
      faviconUrl,
      previewPath: '/',
    },
    global: { stubs: { 'k-button': true, 'k-field': KField } },
  })

  const image = wrapper.find('img')
  Object.defineProperty(image.element, 'naturalWidth', { value: naturalWidth })
  await image.trigger('load')
  return image
}
