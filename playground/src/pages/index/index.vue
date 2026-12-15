<script setup lang="ts">
import { useClipboardData } from '@uni-helper/uni-use'
import { ref, watchEffect } from 'vue'

const title = ref('Hello')

const clipboardData = useClipboardData('')
watchEffect(() => {
  console.log('clipboardData', clipboardData.value)
})
function onUpdateClipboardData() {
  clipboardData.value = Math.random().toFixed(2).toString()
}

function openRequestDemo(): void {
  uni.navigateTo({ url: '/pages/request/index' })
}
</script>

<template>
  <view class="content">
    <image class="logo" src="/static/logo.png" />
    <view class="text-area">
      <text class="title">
        {{ title }}
      </text>
    </view>
    {{ clipboardData }}
    <button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="onUpdateClipboardData">
      Update Clipboard Data
    </button>
    <button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="openRequestDemo">
      useRequest 请求演示
    </button>
  </view>
</template>

<style>
.content {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.logo {
  height: 200rpx;
  width: 200rpx;
  margin-top: 200rpx;
  margin-left: auto;
  margin-right: auto;
  margin-bottom: 50rpx;
}

.text-area {
  display: flex;
  justify-content: center;
}

.title {
  font-size: 36rpx;
  color: #8f8f94;
}
</style>
