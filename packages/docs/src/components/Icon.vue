<script setup lang="ts" vapor>
const paths = {
  arrow: "M4 12h16m-7-7 7 7-7 7",
  external: "M6 18 18 6M7 6h11v11",
  search: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2 5.5 5 5",
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "M5 5l14 14M5 19 19 5",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5",
  moon: "M21 14A9 9 0 0 1 10 3a9.1 9.1 0 1 0 11 11Z",
  edit: "m15 5 4 4m-1.5-6.5a2.8 2.8 0 0 1 4 4L8 20l-5 1 1-5Z",
  enter: "M20 5v9H4m5-5-5 5 5 5",
  list: "M9 6h12M9 12h12M9 18h12M3 6h.5M3 12h.5M3 18h.5",
  pause: "M8 5v14M16 5v14",
  play: "M6 4v16l13-8Z",
  github: "M12 .8a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.55v-2.15c-3.21.7-3.89-1.36-3.89-1.36-.52-1.34-1.28-1.7-1.28-1.7-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.2 1.77 1.2 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.56-.29-5.26-1.28-5.26-5.7 0-1.26.45-2.3 1.19-3.1-.12-.3-.52-1.47.11-3.06 0 0 .98-.32 3.17 1.18A11 11 0 0 1 12 6.28c.98 0 1.96.13 2.88.39 2.19-1.5 3.16-1.18 3.16-1.18.63 1.59.23 2.76.11 3.06.74.8 1.19 1.84 1.19 3.1 0 4.43-2.7 5.4-5.28 5.69.42.36.79 1.06.79 2.15v3.17c0 .3.2.66.79.55A11.5 11.5 0 0 0 12 .8Z",
};

defineProps<{ name: keyof typeof paths }>();
</script>

<template>
  <svg
    class="icon" viewBox="0 0 24 24" aria-hidden="true"
    :fill="name === 'github' ? 'currentColor' : 'none'"
    :stroke="name === 'github' ? 'none' : 'currentColor'"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"
  >
    <path :d="paths[name]" />
  </svg>
</template>
