<script setup lang="ts">
import { onScopeDispose, ref } from 'vue'

const elapsed = ref(0)
const started = Date.now()
const timer = setInterval(() => {
  elapsed.value = Math.floor((Date.now() - started) / 1000)
}, 250)
onScopeDispose(() => clearInterval(timer))
function back(): void {
  uni.navigateBack()
}
</script>

<template>
  <view class="away-page">
    <text class="eyebrow">页面生命周期实验</text>
    <text class="title">请求页面现在已隐藏</text>
    <text class="seconds">{{ elapsed }}<text class="unit"> 秒</text></text>
    <text class="description">轮询场景：隐藏期间暂停轮询，返回后恢复。显示刷新场景：返回触发 onShow，刷新间隔小于 5 秒时会被限制。</text>
    <text class="description">可以停留 6 秒再返回，对比请求次数和事件时间。</text>
    <button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="back">
      返回实验室，观察结果
    </button>
  </view>
</template>

<style scoped>
.away-page { min-height: 100vh; padding: 100rpx 40rpx; box-sizing: border-box; background: #f3f5f9; }
.eyebrow { display: block; color: #476ce1; font-size: 24rpx; }
.title { display: block; color: #20304a; font-size: 40rpx; font-weight: 600; margin-top: 24rpx; }
.seconds { display: block; font-size: 100rpx; color: #476ce1; margin: 60rpx 0; font-family: monospace; }
.unit { font-size: 28rpx; }
.description { display: block; color: #7b879b; font-size: 28rpx; line-height: 1.9; margin-bottom: 24rpx; }
button { margin-top: 50rpx; background: #476ce1; color: #fff; font-size: 28rpx; border-radius: 16rpx; }
button::after { border: none; }
</style>
