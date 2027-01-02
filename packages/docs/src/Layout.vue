<script setup lang="ts" vapor>
import { computed, onMounted, onUnmounted, ref, useTemplateRef } from "vue";
import { copyCodeOnClick, observeActiveHeading } from "vaporpress/behaviors";
import { onPageUpdated, RouterView, usePage } from "vaporpress/client";
import { getEditUrl, getPager, SIDEBAR_GROUPS, TOP_NAV } from "./nav.ts";
import Icon from "./components/Icon.vue";
import Search from "./components/Search.vue";
import Sidebar from "./components/Sidebar.vue";

const page = usePage();
const home = computed(() => page.value.path === "/");
const group = computed(() =>
  SIDEBAR_GROUPS.find(({ items }) => items.some((item) => item.link === page.value.path)),
);
const pager = computed(() => getPager(page.value.path));
const drawer = useTemplateRef<HTMLDialogElement>("drawer");
const active = ref<string>();
const primary = TOP_NAV.filter((item) => !item.external);
const external = TOP_NAV.filter((item) => item.external);
let stopObserving: (() => void) | undefined;

function trackHeadings() {
  stopObserving?.();
  active.value = undefined;
  const headings = page.value.headings
    .map(({ slug }) => document.getElementById(slug))
    .filter((node): node is HTMLElement => node !== null);
  if (!headings.length) return;
  const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingBlockStart);
  stopObserving = observeActiveHeading(headings, offset + 16, (id) => {
    active.value = id;
  });
}

onPageUpdated(() => {
  drawer.value?.close();
  trackHeadings();
});
onMounted(() => {
  window.addEventListener("resize", trackHeadings);
  // VaporPress delegates to the document, so this listener serves every page.
  copyCodeOnClick({
    button: ".copy-code",
    code: (button) => button.closest(".code-frame")?.querySelector("code"),
    copied: (button, copied) => {
      button.textContent = copied ? "Copied!" : "Copy";
      button.setAttribute("aria-label", copied ? "Copied to clipboard" : "Copy code");
    },
  });
});
onUnmounted(() => {
  stopObserving?.();
  window.removeEventListener("resize", trackHeadings);
});
</script>

<template>
  <a class="skip-link" href="#content">Skip to content</a>
  <header class="site-header">
    <div class="topbar">
      <a class="brand" href="/"><img src="/favicon.svg" alt="" />CSS Forge</a>
      <nav class="primary-nav" aria-label="Primary">
        <a
          v-for="item in primary" :key="item.link" :href="item.link"
          :aria-current="item.activePrefix && page.path.startsWith(item.activePrefix) ? 'true' : undefined"
        >{{ item.text }}</a>
      </nav>
      <Search />
      <nav class="external-nav" aria-label="Packages and source">
        <a
          v-for="item in external" :key="item.link" :href="item.link"
          target="_blank" rel="noopener noreferrer" :aria-label="item.text"
        >
          <Icon v-if="item.text === 'GitHub'" name="github" />
          <template v-else>{{ item.text }} <Icon name="external" /></template>
        </a>
      </nav>
      <button class="theme-toggle icon-button" type="button" data-theme-toggle>
        <span class="to-light"><Icon name="sun" /><span class="visually-hidden">Use light theme</span></span>
        <span class="to-dark"><Icon name="moon" /><span class="visually-hidden">Use dark theme</span></span>
      </button>
      <button
        type="button" class="menu-trigger icon-button" aria-label="Open navigation"
        aria-haspopup="dialog" @click="drawer?.showModal()"
      ><Icon name="menu" /></button>
    </div>
  </header>

  <dialog
    ref="drawer" class="drawer" aria-label="Site navigation" closedby="any"
    @click.self="drawer?.close()"
  >
    <div class="drawer-header">
      <span class="brand"><img src="/favicon.svg" alt="" />CSS Forge</span>
      <button type="button" class="icon-button" aria-label="Close navigation" @click="drawer?.close()">
        <Icon name="close" />
      </button>
    </div>
    <div class="drawer-content" @click="($event.target as Element).closest('a') && drawer?.close()">
      <Sidebar />
      <nav class="external-nav" aria-label="Packages and source">
        <a
          v-for="item in external" :key="item.link" :href="item.link"
          target="_blank" rel="noopener noreferrer"
        >{{ item.text }} <Icon name="external" /></a>
      </nav>
    </div>
  </dialog>

  <main v-if="home" id="content" class="home" data-search>
    <RouterView />
  </main>
  <div v-else-if="group" class="docs-shell">
    <Sidebar />
    <div class="document">
      <div class="doc-context eyebrow">
        <span>{{ group.text }}</span>
        <details v-if="page.headings.length" class="mobile-outline">
          <summary><Icon name="list" />On this page</summary>
          <nav aria-label="On this page">
            <a
              v-for="heading in page.headings" :key="heading.slug" :href="'#' + heading.slug"
              :aria-current="active === heading.slug ? 'location' : undefined"
              @click="($event.currentTarget as Element).closest('details')?.removeAttribute('open')"
            >{{ heading.title }}</a>
          </nav>
        </details>
      </div>
      <main id="content" class="prose" data-search>
        <RouterView />
      </main>
      <a class="edit-link" :href="getEditUrl(page.path)" target="_blank" rel="noopener noreferrer">
        <Icon name="edit" />Edit this page on GitHub
      </a>
      <nav class="pager" aria-label="Previous and next pages">
        <a v-if="pager.prev" :href="pager.prev.link" rel="prev">
          <small><Icon name="arrow" />Previous</small>{{ pager.prev.text }}
        </a>
        <a v-if="pager.next" :href="pager.next.link" rel="next">
          <small>Next<Icon name="arrow" /></small>{{ pager.next.text }}
        </a>
      </nav>
    </div>
    <nav v-if="page.headings.length" class="page-outline" aria-label="On this page">
      <h2 class="eyebrow">On this page</h2>
      <a
        v-for="heading in page.headings" :key="heading.slug" :href="'#' + heading.slug"
        :class="{ nested: heading.level > 2 }"
        :aria-current="active === heading.slug ? 'location' : undefined"
      >{{ heading.title }}</a>
    </nav>
  </div>
  <main v-else id="content" class="prose not-found">
    <div class="eyebrow">Error 404</div>
    <RouterView />
  </main>

  <footer class="site-footer">
    <a class="brand" href="/"><img src="/favicon.svg" alt="" />CSS Forge</a>
    <span>Released under the MIT License.</span>
    <span>Copyright Hebilicious</span>
  </footer>
</template>
