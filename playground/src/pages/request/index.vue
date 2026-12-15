<script setup lang="ts">
import type { Scenario } from './demo'
import { computed, ref } from 'vue'
import RequestDemo from './components/RequestDemo.vue'
import { scenarios } from './demo'

const active = ref<Scenario>('basic')
const current = computed(() => scenarios.find(item => item.id === active.value)!)
</script>

<template>
  <view class="page">
    <view class="hero">
      <text class="eyebrow">UNI-USE / PLAYGROUND</text>
      <text class="title">useRequest 实验室</text>
      <text class="intro">从第一次请求，到缓存共享。选择一个场景，操作后观察状态和事件。</text>
      <view class="hero-tags">
        <text>11 个交互场景</text>
        <text>uni-app / uni-app-x 蒸汽模式</text>
      </view>
    </view>
    <view class="catalog">
      <view v-for="item in scenarios" :key="item.id" class="scene" :class="{ selected: active === item.id }" hover-class="scene-pressed" :hover-start-time="0" :hover-stay-time="150" @click="active = item.id">
        <text class="scene-number">{{ item.number }}</text>
        <view class="scene-content">
          <text class="scene-title">{{ item.title }}</text>
          <text class="scene-caption">{{ item.caption }}</text>
        </view>
        <text v-if="active === item.id" class="scene-dot">●</text>
      </view>
    </view>
    <view class="workspace">
      <view class="section-heading">
        <text class="section-index">{{ current.number }}</text>
        <view>
          <text class="section-group">{{ current.group }}</text>
          <text class="section-title">{{ current.title }}</text>
        </view>
      </view>
      <RequestDemo :key="active" :scene="active" />
    </view>
    <text class="footer">场景 01–10 使用可控的本地异步服务；场景 11 发起真实网络请求。切换场景会清理当前实例。</text>
  </view>
</template>

<style scoped>
.page { min-height: 100vh; padding: 40rpx 28rpx 64rpx; background: #f3f5f9; color: #20304a; box-sizing: border-box; }
.hero, .catalog, .workspace, .footer { max-width: 1080px; margin-left: auto; margin-right: auto; }
.hero { padding: 18rpx 6rpx 36rpx; }
.eyebrow { color: #496bd8; font-size: 21rpx; font-weight: 600; letter-spacing: 3rpx; }
.title { display: block; margin-top: 18rpx; font-size: 48rpx; font-weight: 700; letter-spacing: -1rpx; }
.intro { display: block; margin-top: 20rpx; color: #6c7890; font-size: 27rpx; line-height: 1.8; }
.hero-tags { display: flex; flex-wrap: wrap; gap: 12rpx; margin-top: 24rpx; }
.hero-tags text { background: #e8edf8; color: #536890; padding: 8rpx 16rpx; border-radius: 10rpx; font-size: 22rpx; }
.catalog { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14rpx; }
.scene { position: relative; display: flex; gap: 14rpx; padding: 22rpx 18rpx; border: 1px solid #e3e8f0; background: #fff; border-radius: 18rpx; cursor: pointer; }
.selected { border-color: #476ce1; background: #eef2ff; }
.scene { transition: transform 120ms ease, opacity 120ms ease, box-shadow 120ms ease; }
.scene-pressed, .scene:active { transform: scale(0.98); opacity: 0.8; box-shadow: inset 0 0 0 100px rgba(71, 108, 225, 0.08); }
.scene-number { flex-shrink: 0; padding-top: 4rpx; font-family: monospace; font-size: 22rpx; color: #8b99af; }
.selected .scene-number { color: #476ce1; }
.scene-content { min-width: 0; }
.scene-title { display: block; font-size: 25rpx; font-weight: 600; }
.scene-caption { display: block; font-size: 21rpx; line-height: 1.6; color: #7b879b; margin-top: 8rpx; }
.scene-dot { position: absolute; right: 12rpx; top: 10rpx; color: #476ce1; font-size: 13rpx; }
.workspace { margin-top: 30rpx; padding: 32rpx 26rpx; background: #fff; border: 1px solid #e3e8f0; border-radius: 24rpx; box-sizing: border-box; }
.section-heading { display: flex; align-items: center; gap: 20rpx; margin-bottom: 30rpx; }
.section-index { font-size: 34rpx; font-family: monospace; color: #476ce1; background: #eef2ff; padding: 20rpx; border-radius: 18rpx; }
.section-group { display: block; color: #8591a5; font-size: 21rpx; margin-bottom: 6rpx; }
.section-title { font-size: 33rpx; font-weight: 700; }
.footer { display: block; color: #8a95a7; font-size: 22rpx; line-height: 1.8; padding: 28rpx 8rpx 0; box-sizing: border-box; }
@media (min-width: 900px) { .catalog { grid-template-columns: repeat(3, minmax(0, 1fr)); } .page { padding-left: 48px; padding-right: 48px; } }
</style>
