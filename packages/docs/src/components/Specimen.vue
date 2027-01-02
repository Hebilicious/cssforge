<script setup lang="ts" vapor>
import { ref } from "vue";
import { data } from "../specimen.data.ts";
import Icon from "./Icon.vue";

const selected = ref(0);
</script>

<template>
  <section class="specimen" aria-labelledby="outputs">
    <div class="section-title">
      <h2 id="outputs">One config, four outputs.</h2>
      <a href="/guide/output-formats/">Output formats <Icon name="arrow" /></a>
    </div>
    <div class="specimen-panes" data-search-ignore>
      <div class="code-frame">
        <div class="code-header">
          <span>cssforge.config.ts</span>
          <button class="copy-code" type="button" aria-label="Copy code" aria-live="polite">Copy</button>
        </div>
        <div v-html="data.input" />
      </div>
      <div class="code-frame">
        <div class="code-header">
          <div role="group" aria-label="Output format" class="formats">
            <button
              v-for="(output, index) in data.outputs" :key="output.label" type="button"
              :aria-pressed="index === selected" @click="selected = index"
            >{{ output.label }}</button>
          </div>
          <button class="copy-code" type="button" aria-label="Copy code" aria-live="polite">Copy</button>
        </div>
        <div :key="selected" v-html="data.outputs[selected].html" />
      </div>
    </div>
  </section>
</template>
