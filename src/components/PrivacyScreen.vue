<script setup>
  import MenuScreen from "./MenuScreen.vue"

  defineProps({ visible: Boolean })
</script>

<template>
  <MenuScreen :visible="visible" :width="900">
    <p class="eyebrow rise" style="--i: 1">Your data</p>
    <h1 class="screen-title rise" style="--i: 2"><span>Privacy</span><span class="outline">Policy</span></h1>
    <section class="rise" style="--i: 3">
      <h2 class="caps">Guesses</h2>
      <p>When you finish a round, your guess is saved: which photosphere it was, your score, where you placed your marker and whether you were playing on Hard. Daily Challenge scores are saved with only the day and the score. Nothing else is sent with them, so they cannot be linked back to you. Because of this, there is also no way to find or remove one player's guesses.</p>
      <p>They are used to work out how difficult each photosphere is, to draw the player guess heatmaps, and to show how everyone scored on each Daily Challenge.</p>
    </section>
    <section class="rise" style="--i: 4">
      <h2 class="caps">Your browser</h2>
      <p>Your settings, scores, saved games and daily results are kept in your browser's local storage. They stay on your device unless you share a link, and clearing your site data removes them.</p>
    </section>
    <section class="rise" style="--i: 5">
      <h2 class="caps">Cookies and accounts</h2>
      <p>Horizon Wayfinder does not use cookies, and there are no accounts.</p>
    </section>
    <section class="rise" style="--i: 6">
      <h2 class="caps">Cloudflare</h2>
      <p>The site is hosted on Cloudflare Pages, which handles your connection like any web host does. Cloudflare Web Analytics counts visits without using cookies. See <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener">Cloudflare's privacy policy</a> for how they handle that data.</p>
    </section>
    <section class="rise" style="--i: 7">
      <h2 class="caps">Contact</h2>
      <p>Horizon Wayfinder is made by Ewan Howell. For anything about your data, email <a href="mailto:contact@ewanhowell.com">contact@ewanhowell.com</a>.</p>
      <p class="updated">Last updated 4 December 2026</p>
    </section>
  </MenuScreen>
</template>

<style scoped>
  section {
    margin: 0 0 clamp(18px, 3vh, 28px);
  }

  h2 {
    margin: 0 0 8px;
    font-size: 22px;
    color: var(--accent);
  }

  p {
    margin: 0 0 10px;
    line-height: 1.6;
    color: var(--muted);
  }

  a {
    color: var(--text);
  }

  a:hover {
    color: var(--accent);
  }

  .updated {
    margin-top: 18px;
    font-size: 13px;
  }
</style>
