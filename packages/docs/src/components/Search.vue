<script setup lang="ts" vapor>
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, useTemplateRef, watch } from "vue";
import { isSearchShortcut } from "vaporpress/behaviors";
import { loadSearch, markText, preloadSearchIndex, type SiteSearch } from "vaporpress/search";
import { ALL_DOC_PAGES } from "../nav.ts";
import Icon from "./Icon.vue";

const dialog = useTemplateRef<HTMLDialogElement>("dialog");
const field = useTemplateRef<HTMLInputElement>("field");
const query = ref("");
const active = ref(0);
const engine = shallowRef<SiteSearch>();
const failed = ref(false);
const suggestions = ALL_DOC_PAGES.filter((page) =>
  ["/guide/getting-started/", "/guide/configuration/", "/tokens/colors/", "/guide/usage/"].includes(page.link),
).map((page) => ({ id: page.link, title: page.text, titles: [], terms: [] }));
const results = computed(() =>
  query.value.trim() ? engine.value?.search(query.value.trim()) ?? [] : suggestions,
);

async function openSearch() {
  dialog.value?.showModal();
  field.value?.select();
  if (engine.value) return;
  failed.value = false;
  try {
    preloadSearchIndex();
    engine.value = await loadSearch();
  } catch {
    failed.value = true;
  }
}

function shortcut(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || !isSearchShortcut(event)) return;
  event.preventDefault();
  if (dialog.value?.open) field.value?.select();
  else void openSearch();
}

function option(index: number) {
  return document.getElementById(`search-result-${index}`);
}

function navigate(event: KeyboardEvent) {
  const count = results.value.length;
  if (event.isComposing || !count) return;
  if (event.key === "Enter") {
    event.preventDefault();
    option(active.value)?.click();
  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    active.value = (active.value + (event.key === "ArrowDown" ? 1 : -1) + count) % count;
    option(active.value)?.scrollIntoView({ block: "nearest" });
  }
}

watch(results, async () => {
  active.value = 0;
  await nextTick();
  option(0)?.scrollIntoView({ block: "nearest" });
});
onMounted(() => document.addEventListener("keydown", shortcut));
onUnmounted(() => document.removeEventListener("keydown", shortcut));
</script>

<template>
  <button
    class="search-trigger" type="button" aria-label="Search documentation"
    aria-haspopup="dialog" aria-keyshortcuts="/ Control+k Meta+k" @click="openSearch"
  >
    <Icon name="search" /><span>Search docs</span><kbd>/</kbd>
  </button>
  <dialog
    ref="dialog" class="search-dialog" aria-label="Search documentation"
    closedby="any" @click.self="dialog?.close()"
  >
    <div class="search-bar">
      <Icon name="search" />
      <input
        ref="field" v-model="query" autofocus type="text" inputmode="search" placeholder="Search documentation…"
        role="combobox" aria-label="Search documentation" aria-autocomplete="list"
        aria-controls="search-results" aria-expanded="true" autocomplete="off" spellcheck="false"
        :aria-activedescendant="results.length ? 'search-result-' + active : undefined"
        @keydown="navigate"
      />
      <button type="button" class="icon-button" aria-label="Close search" @click="dialog?.close()">
        <Icon name="close" />
      </button>
    </div>
    <div class="results-body">
      <p class="eyebrow" role="status">
        <template v-if="!query.trim()">Quick links</template>
        <template v-else-if="failed">Couldn’t load search. Reopen to try again.</template>
        <template v-else-if="!engine">Loading index…</template>
        <template v-else-if="results.length">{{ results.length }} {{ results.length === 1 ? 'result' : 'results' }}</template>
        <template v-else>No matches. Try another term.</template>
      </p>
      <div id="search-results" role="listbox" aria-label="Documentation results">
        <a
          v-for="(result, index) in results" :key="result.id"
          :id="'search-result-' + index" :href="result.id"
          role="option" tabindex="-1" :aria-selected="index === active"
          @pointermove="active = index" @click="dialog?.close()"
        >
          <span>
            <small v-if="result.titles.length">{{ result.titles.join(" / ") }}</small>
            <span v-html="markText(result.title, result.terms)" />
          </span>
          <Icon name="enter" />
        </a>
      </div>
    </div>
    <div class="search-help" aria-hidden="true">
      <span><kbd>↑</kbd> <kbd>↓</kbd> Navigate</span>
      <span><kbd>↵</kbd> Open</span>
      <span><kbd>Esc</kbd> Close</span>
    </div>
  </dialog>
</template>
