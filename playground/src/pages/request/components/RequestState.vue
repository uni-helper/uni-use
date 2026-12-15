<script setup lang="ts">
import type { Ref } from 'vue'
import { computed } from 'vue'
import { describeError } from '../demo'

const props = defineProps<{
  title?: string
  request: { data: Ref<unknown>, loading: Ref<boolean>, error: Ref<unknown>, params: Ref<unknown[]> }
}>()

const status = computed(() => props.request.loading.value
  ? '执行中'
  : props.request.error.value
    ? '失败'
    : props.request.data.value !== undefined
      ? '已就绪'
      : '待执行')
const json = computed(() => JSON.stringify(props.request.data.value, null, 2) ?? '尚无数据')
const params = computed(() => JSON.stringify(props.request.params.value))
const error = computed(() => describeError(props.request.error.value))
</script>

<template>
  <view class="state">
    <view class="state-heading">
      <text class="state-title">{{ title || '请求状态' }}</text>
      <text class="badge" :class="{ busy: request.loading.value, failed: !!error }">{{ status }}</text>
    </view>
    <text class="params">loading: {{ request.loading.value }} · params: {{ params }}</text>
    <text v-if="error" class="error">{{ error }}</text>
    <text class="json" selectable>{{ json }}</text>
  </view>
</template>

<style scoped>
.state { padding: 28rpx; background: #f4f7fb; border: 1px solid #e5eaf2; border-radius: 20rpx; }
.state-heading { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; }
.state-title { font-size: 27rpx; font-weight: 600; color: #22324b; }
.badge { flex-shrink: 0; padding: 6rpx 14rpx; border-radius: 10rpx; background: #e2eee9; color: #267258; font-size: 22rpx; }
.busy { background: #e2eaff; color: #315dd9; }
.failed { background: #ffebeb; color: #b73d3d; }
.params { display: block; margin-top: 18rpx; font-size: 23rpx; color: #68778e; overflow-wrap: anywhere; }
.json { display: block; margin-top: 20rpx; white-space: pre-wrap; overflow-wrap: anywhere; font-family: monospace; font-size: 24rpx; line-height: 1.7; color: #34445c; }
.error { display: block; margin-top: 16rpx; color: #b73d3d; font-size: 25rpx; }
</style>
