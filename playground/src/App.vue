<script setup lang="ts">
import { onHide, onLaunch, onShow } from '@dcloudio/uni-app'

onLaunch(() => {
  console.log('App Launch')
})
onShow(() => {
  console.log('App Show')
})
onHide(() => {
  console.log('App Hide')
})
</script>

<style>
button {
  transition: transform 120ms ease, opacity 120ms ease, box-shadow 120ms ease;
}

button.press-feedback:not([disabled]),
button:active:not([disabled]) {
  transform: translateY(2rpx) scale(0.97);
  opacity: 0.76;
  box-shadow: inset 0 0 0 100px rgba(20, 37, 74, 0.1);
}

button[disabled] {
  opacity: 0.42;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}

/* #ifdef H5 */
button:focus-visible {
  outline: 2px solid #476ce1;
  outline-offset: 3px;
}

@media (prefers-reduced-motion: reduce) {
  button {
    transition: none;
  }
}
/* #endif */
</style>
