<script lang="ts">
import type { SectionData } from "../types";
import {
  computed,
  onBeforeUnmount,
  ref,
  useApi,
  useContent,
  useI18n,
  usePanel,
  useSection,
  watch,
} from "kirbyuse";
import { section } from "kirbyuse/props";
import pThrottle from "p-throttle";
import { joinURL } from "ufo";

const propsDefinition = {
  ...section,
};

export default {
  inheritAttrs: false,
};
</script>

<script setup lang="ts">
const props = defineProps(propsDefinition);

const panel = usePanel();
const api = useApi();
const { t } = useI18n();
const { load } = useSection();
const { currentContent } = useContent();

// Single source of truth for the server-provided section data.
const data = ref<SectionData>({});

const label = computed(
  () => t(data.value.label) || panel.t("johannschopplich.serp-preview.label"),
);
const config = computed(() => data.value.config);

const title = computed(
  () =>
    currentContent.value[data.value.titleContentKey!] ||
    data.value.defaultTitle ||
    [panel.view.title, data.value.titleSeparator, data.value.siteTitle].join(
      " ",
    ),
);
const description = computed(
  () =>
    (data.value.descriptionContentKey
      ? currentContent.value[data.value.descriptionContentKey]
      : undefined) || data.value.defaultDescription,
);

const isFaviconInset = ref(false);

// Formatted proxies, populated only when a server-side formatter exists.
const titleProxy = ref("");
const descriptionProxy = ref("");

const throttle = pThrottle({
  limit: 1,
  interval: 250,
});

// Monotonic tokens guard against a slow response overwriting a newer value.
let titleFormatToken = 0;
const throttledFormatTitle = throttle(async (value) => {
  const token = ++titleFormatToken;
  try {
    const text = await formatProperty("title", value);
    if (token === titleFormatToken) titleProxy.value = text;
  } catch {
    // Keep the last successfully formatted value on failure.
  }
});

let descriptionFormatToken = 0;
const throttledFormatDescription = throttle(async (value) => {
  const token = ++descriptionFormatToken;
  try {
    const text = await formatProperty("description", value);
    if (token === descriptionFormatToken) descriptionProxy.value = text;
  } catch {
    // Keep the last successfully formatted value on failure.
  }
});

watch(title, (value) => {
  if (config.value?.formatters?.title) {
    throttledFormatTitle(value);
  }
});

watch(description, (value) => {
  if (config.value?.formatters?.description) {
    throttledFormatDescription(value);
  }
});

watch(
  [
    // Will be `null` in single-language setups.
    () => panel.language.code,
    // Changes when Kirby reloads the view, for example after the title dialog.
    () => props.timestamp,
  ],
  () => {
    // Re-evaluate all server-side queries.
    updateSectionData();
  },
);

// Kirby saves without reloading the view and announces the save with this event.
panel.events.on("model.update", updateSectionData);

onBeforeUnmount(() => {
  panel.events.off("model.update", updateSectionData);
});

// Guard against a stale load overwriting a newer one.
let loadToken = 0;

updateSectionData();

async function updateSectionData() {
  const token = ++loadToken;
  const response = await load({
    parent: props.parent,
    name: props.name,
  });

  if (token === loadToken) {
    data.value = response;
  }
}

// Google fills the circle with the favicon and insets only a small one at 18px.
// The 48px cut follows Google's favicon guidance. An SVG scales, whatever its
// `width` attribute reports as natural width.
function onFaviconLoad(event: Event) {
  const { naturalWidth } = event.target as HTMLImageElement;
  const isSvg = /^data:image\/svg|\.svg(?:[?#]|$)/i.test(
    data.value.faviconUrl!,
  );
  isFaviconInset.value = !isSvg && naturalWidth < 48;
}

async function formatProperty(prop: "title" | "description", value: string) {
  // Reverse Kirby's Panel path encoding (`pages/a+b` → `a/b`).
  const pageId = panel.view.path.startsWith("pages/")
    ? panel.view.path.slice(6).replaceAll("+", "/")
    : undefined;

  const response = await api.post(`__serp-preview__/format/${prop}`, {
    pageId,
    value,
  });

  return response.data.text;
}
</script>

<template>
  <k-section :label="label" class="k-serp-section">
    <div
      class="ksp-overflow-hidden ksp-rounded-[var(--input-rounded)] ksp-bg-[var(--input-color-back)] ksp-p-4"
    >
      <div class="ksp-mb-2 ksp-flex ksp-items-center ksp-gap-3">
        <span
          v-if="data.faviconUrl"
          class="ksp-h-[28px] ksp-w-[28px] ksp-inline-flex ksp-shrink-0 ksp-items-center ksp-justify-center ksp-overflow-hidden ksp-border ksp-border-[color:var(--serp-favicon-border)] ksp-rounded-full ksp-border-solid ksp-bg-[color:var(--serp-favicon-background)]"
        >
          <img
            class="ksp-block"
            :class="[
              isFaviconInset
                ? 'ksp-h-[18px] ksp-w-[18px]'
                : 'ksp-h-full ksp-w-full',
            ]"
            :src="data.faviconUrl"
            alt=""
            @load="onFaviconLoad"
          />
        </span>
        <div class="ksp-flex ksp-flex-col">
          <span class="ksp-text-sm ksp-text-[color:var(--serp-color-text)]">{{
            data.siteTitle
          }}</span>
          <span
            class="ksp-line-clamp-1 ksp-text-xs ksp-text-[color:var(--serp-color-text)]"
            >{{ joinURL(data.siteUrl, data.previewPath) }}</span
          >
        </div>
      </div>

      <h3
        class="ksp-line-clamp-1 ksp-text-xl ksp-text-[color:var(--serp-color-title)]"
      >
        {{ titleProxy || title }}
      </h3>

      <p
        v-show="description"
        class="ksp-line-clamp-2 ksp-mt-1 ksp-text-sm ksp-text-[color:var(--serp-color-text)]"
      >
        {{ descriptionProxy || description }}
      </p>
    </div>

    <k-button-group v-show="data.searchConsoleUrl" class="ksp-mt-2 ksp-w-full">
      <k-button :link="data.searchConsoleUrl" icon="open" target="_blank">
        {{ panel.t("johannschopplich.serp-preview.searchConsole") }}
      </k-button>
    </k-button-group>
  </k-section>
</template>

<style scoped>
.k-serp-section {
  --serp-favicon-background: light-dark(#f3f5f6, #fff);
  --serp-favicon-border: light-dark(#d2d2d2, #444746);
  --serp-color-title: light-dark(#1a0dab, #99c3ff);
  --serp-color-text: light-dark(#4d5156, #bfbfbf);
}
</style>
