<script setup lang="ts" vapor>
import { ref } from "vue";
import { version } from "@hebilicious/cssforge/package.json";
import { REPO_URL } from "../src/nav.ts";
import Icon from "../src/components/Icon.vue";
import Specimen from "../src/components/Specimen.vue";
import AnvilAnimation from "../src/components/AnvilAnimation.vue";

defineOptions({
  __page: {
    title: "CSS Forge",
    description: "0 runtime design tokens generator for modern style systems.",
    frontmatter: {},
    headings: [],
  },
});

const paused = ref(false);
const features = [
  {
    title: "Colors",
    icon: "colors",
    details: "Create palettes, gradients and themes. Automatically convert to OKLCH.",
    link: "/tokens/colors/",
    linkText: "Explore colors",
  },
  {
    title: "Typography",
    icon: "typography",
    details: "Generate fluid typography scales as self-contained clamp() steps and as pow() tokens you can tune at runtime.",
    link: "/tokens/typography/",
    linkText: "Explore typography",
  },
  {
    title: "Spacing",
    icon: "spacing",
    details: "Organize spacing utilities with fluid and custom scales.",
    link: "/tokens/spacing/",
    linkText: "Explore spacing",
  },
  {
    title: "Primitives",
    icon: "primitives",
    details: "Define custom design tokens for any CSS property.",
    link: "/tokens/primitives/",
    linkText: "Explore primitives",
  },
  {
    title: "Zero Runtime",
    icon: "zero-runtime",
    details: "All processing happens at build time. Ship raw CSS, TypeScript, or JSON.",
    link: "/guide/usage/",
    linkText: "See how it runs",
  },
  {
    title: "Framework Agnostic",
    icon: "framework",
    details: "Use with any CSS workflow — Tailwind, vanilla CSS, or your own system.",
    link: "/guide/examples/",
    linkText: "Browse examples",
  },
] as const;
</script>

<template>
  <section class="hero">
    <div class="intro">
      <a class="release eyebrow" :href="REPO_URL + '/releases'" target="_blank" rel="noopener noreferrer">
        CSS Forge <span>v{{ version }}</span><Icon name="external" />
      </a>
      <h1>Design tokens <br />for modern <em>CSS</em></h1>
      <p class="tagline">0 runtime design tokens generator for modern style systems.</p>
      <div class="hero-actions">
        <a class="button primary" href="/guide/getting-started/">Get Started<Icon name="arrow" /></a>
        <a class="button" :href="REPO_URL" target="_blank" rel="noopener noreferrer">
          <Icon name="github" />View on GitHub
        </a>
      </div>
      <div class="code-frame install">
        <code>npm i -D @hebilicious/cssforge</code>
        <button type="button" class="copy-code" aria-label="Copy code" aria-live="polite">Copy</button>
      </div>
    </div>
    <div class="stage" data-search-ignore>
      <svg class="registration" viewBox="0 0 600 500" aria-hidden="true" fill="none" stroke="currentColor">
        <path d="M0 32h16M8 24v16m576-8h16m-8-8v16M0 468h16M8 460v16m576-8h16m-8-8v16"/>
        <path d="M25 250h550M300 14v472" stroke-dasharray="3 8" opacity=".5"/>
        <circle cx="300" cy="250" r="216" stroke-dasharray="1 9" stroke-width="6" opacity=".66"/>
        <circle cx="300" cy="250" r="203" opacity=".3"/>
      </svg>
      <div class="stage-drawing" :class="{ paused }" aria-hidden="true">
        <AnvilAnimation />
      </div>
      <button
        class="icon-button motion-control" type="button"
        :aria-label="paused ? 'Play forge animation' : 'Pause forge animation'"
        @click="paused = !paused"
      ><Icon :name="paused ? 'play' : 'pause'" /></button>
    </div>
  </section>

  <section class="features" aria-label="Features">
    <article v-for="feature in features" :key="feature.title" class="feature">
      <img :src="'/icons/' + feature.icon + '.svg'" alt="" width="88" height="72" />
      <h2>{{ feature.title }}</h2>
      <p>{{ feature.details }}</p>
      <a :href="feature.link">{{ feature.linkText }} <Icon name="arrow" /></a>
    </article>
  </section>
  <Specimen />
</template>
