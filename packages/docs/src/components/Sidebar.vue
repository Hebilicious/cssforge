<script setup lang="ts" vapor>
import { usePage } from "vaporpress/client";
import { SIDEBAR_GROUPS } from "../nav.ts";

const page = usePage();
</script>

<template>
  <nav class="sidebar" aria-label="Documentation navigation">
    <section v-for="group in SIDEBAR_GROUPS" :key="group.text">
      <h2 class="eyebrow">{{ group.text }}</h2>
      <a
        v-for="item in group.items" :key="item.link"
        :href="item.link" :aria-current="page.path === item.link ? 'page' : undefined"
      >{{ item.text }}</a>
    </section>
  </nav>
</template>
