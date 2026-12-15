<script setup lang="ts">
import type { Ref } from 'vue'
import type { DemoData, DemoParams, Scenario } from '../demo'
import { clearCache, createRequestService, RequestCanceledError, useRequest } from '@uni-helper/uni-use'
import { computed, onScopeDispose, ref, watch } from 'vue'
import { describeError, useDemoLog, useDemoService, useDemoTimers } from '../demo'
import RequestState from './RequestState.vue'

const props = defineProps<{
  scene: Scenario
}>()
const { entries, log, clear } = useDemoLog()
const timers = useDemoTimers()
const keyword = ref('uni-app')
const ready = ref(false)
const abortable = ref(false)
const forceFailure = ref(false)
const pollingInterval = ref(1500)
const focusEnabled = ref(true)
const wait = ref(800)
const leading = ref(props.scene === 'throttle')
const trailing = ref(true)
const maxWait = ref(2000)
const failureCount = ref('2')
const alwaysFail = ref(false)
const cacheId = ref('用户 A')
const userId = ref('1')
const inputCount = ref(0)
const promiseResult = ref('点击 runAsync 后在这里显示 Promise 的结果。')
const shallowChanges = ref(0)
const deepChanges = ref(0)
const cacheUpdated = ref(0)
const now = ref(Date.now())
const networkCalls = ref(0)
let failuresRemaining = 0
let triggers = 0
const transport = useDemoService(log, {
  abortable: () => props.scene !== 'race' || abortable.value,
  failure: () => {
    if (props.scene === 'retry') {
      if (alwaysFail.value) {
        return true
      }
      if (failuresRemaining > 0) {
        failuresRemaining -= 1
        return true
      }
    }
    return forceFailure.value
  },
})
const actions: Record<string, () => void> = {}
const views: {
  title: string
  request: {
    data: Ref<unknown>
    loading: Ref<boolean>
    error: Ref<unknown>
    params: Ref<unknown[]>
  }
}[] = []
const extra = ref('')
let taskAvailable: (() => boolean) | undefined
function observe<T>(promise: Promise<T>, label = 'runAsync'): void {
  void promise.then((value) => {
    promiseResult.value = `${label} 成功：${JSON.stringify(value)}`
    log(`${label} Promise 已兑现`)
  }, (reason) => {
    const message = reason instanceof RequestCanceledError
      ? 'RequestCanceledError：本次执行已取消或尚未就绪'
      : describeError(reason)
    promiseResult.value = `${label} 拒绝：${message}`
    log(promiseResult.value)
  })
}
function perform(name: string): void {
  actions[name]?.()
}
function recordTrigger(): void {
  inputCount.value = ++triggers
}
const lifecycle = {
  onBefore: (params: unknown[]) => log(`onBefore · ${JSON.stringify(params)}`),
  onSuccess: () => log('onSuccess · 状态已更新'),
  onError: (reason: unknown) => log(`onError · ${describeError(reason)}`),
  onFinally: () => log('onFinally · 本次执行结束'),
}
if (props.scene === 'basic') {
  const request = useRequest<DemoData, DemoParams>(transport.service, {
    defaultParams: ['自动初始化'],
    ...lifecycle,
  })
  views.push({ title: '自动执行 + 手动控制', request })
  actions.run = () => request.run(keyword.value)
  actions.async = () => observe(request.runAsync(keyword.value))
  actions.refresh = () => request.refresh()
  actions.refreshAsync = () => observe(request.refreshAsync(), 'refreshAsync')
  actions.fail = () => request.run('失败请求', 500, true)
  actions.cancel = () => {
    request.cancel()
    log('cancel · 不触发 onError / onFinally')
  }
  actions.mutate = () => {
    request.mutate(old => old && { ...old, label: `${old.label}（本地修改）` })
    log('mutate · 仅修改数据，service 调用次数不变')
  }
}
else if (props.scene === 'ready') {
  const explicit = useRequest(() => transport.service(`显式依赖：${keyword.value}`), {
    ready,
    refreshDeps: [keyword],
    ...lifecycle,
  })
  const automatic = useRequest(() => transport.service(`自动收集：${keyword.value}`), { ready, refreshDeps: true })
  const custom = useRequest(() => transport.service(`自定义动作：${keyword.value}`), {
    ready,
    refreshDeps: [keyword],
    refreshDepsAction: () => {
      log('refreshDepsAction · 执行自定义刷新')
      custom.refresh()
    },
  })
  views.push({ title: 'refreshDeps: [keyword]', request: explicit }, { title: 'refreshDeps: true', request: automatic }, { title: 'refreshDepsAction', request: custom })
  actions.ready = () => {
    ready.value = !ready.value
    log(`ready → ${ready.value}`)
  }
  actions.change = () => {
    keyword.value = keyword.value === 'uni-app'
      ? 'uni-app-x'
      : 'uni-app'
  }
  actions.blocked = () => observe(explicit.runAsync(), '手动执行（受 ready 限制）')
}
else if (props.scene === 'race') {
  const request = useRequest<DemoData, DemoParams>(transport.service, { manual: true, ...lifecycle })
  views.push({ title: '只保留最后一次执行', request })
  actions.slow = () => observe(request.runAsync('慢请求 A', 2500), 'A')
  actions.fast = () => observe(request.runAsync('快请求 B', 300), 'B')
  actions.race = () => {
    timers.clear()
    actions.slow()
    timers.later(actions.fast, 100)
  }
  actions.cancel = () => {
    request.cancel()
    log('cancel · 立即结束等待并隔离迟到结果')
  }
}
else if (props.scene === 'format') {
  const initialData = ref('访客 · initialData 初始值')
  const request = useRequest<DemoData, DemoParams, string>(transport.service, {
    manual: true,
    loadingDelay: 500,
    initialData,
    formatResult: raw => `${raw.label} · 已格式化 #${raw.sequence}`,
    ...lifecycle,
  })
  const seed = (): DemoData => ({
    label: '初始对象',
    sequence: 0,
    delay: 0,
    time: '尚未请求',
    nested: { count: 0 },
  })
  const shallow = useRequest<DemoData, DemoParams>(transport.service, {
    manual: true,
    initialData: seed(),
    shallow: true,
  })
  const deep = useRequest<DemoData, DemoParams>(transport.service, {
    manual: true,
    initialData: seed(),
    shallow: false,
  })
  watch(() => shallow.data.value?.nested.count, () => {
    shallowChanges.value += 1
  })
  watch(() => deep.data.value?.nested.count, () => {
    deepChanges.value += 1
  })
  watch(initialData, (value) => {
    extra.value = value
  }, { immediate: true })
  views.push({ title: 'loadingDelay: 500 + formatResult', request }, { title: 'shallow: true（默认）', request: shallow }, { title: 'shallow: false', request: deep })
  actions.fast = () => observe(request.runAsync('快请求', 150))
  actions.slow = () => observe(request.runAsync('慢请求', 1800))
  actions.initial = () => {
    initialData.value = '外部更新 initialData ref'
    log('外部 ref 修改，同步到 data')
  }
  actions.nested = () => {
    if (shallow.data.value)
      shallow.data.value.nested.count += 1
    if (deep.data.value)
      deep.data.value.nested.count += 1
    log('原地修改 nested.count；观察监听触发次数')
  }
  actions.replace = () => {
    shallow.mutate(old => old && {
      ...old,
      nested: { count: old.nested.count + 1 },
    })
    deep.mutate(old => old && {
      ...old,
      nested: { count: old.nested.count + 1 },
    })
    log('mutate 替换对象；浅层和深层监听都会触发')
  }
}
else if (props.scene === 'polling') {
  const request = useRequest<DemoData, DemoParams>(transport.service, {
    manual: true,
    pollingInterval,
    pollingWhenHidden: false,
    pollingErrorRetryCount: 2,
    ...lifecycle,
  })
  views.push({ title: '请求完成后再等待轮询间隔', request })
  actions.start = () => {
    request.run('轮询数据', 450)
    log('轮询开始 / 重新开始')
  }
  actions.cancel = () => {
    request.cancel()
    log('轮询已停止，显示页面也不会恢复')
  }
  actions.pause = () => {
    pollingInterval.value = pollingInterval.value > 0
      ? 0
      : 1500
    log(`pollingInterval → ${pollingInterval.value}ms`)
  }
  actions.interval = () => {
    pollingInterval.value = pollingInterval.value === 1500
      ? 3000
      : 1500
    log(`pollingInterval → ${pollingInterval.value}ms`)
  }
}
else if (props.scene === 'focus') {
  const request = useRequest<DemoData, DemoParams>(transport.service, {
    defaultParams: ['页面显示刷新', 250],
    refreshOnWindowFocus: focusEnabled,
    focusTimespan: 5000,
    ...lifecycle,
  })
  views.push({ title: 'onShow 刷新（最短间隔 5 秒）', request })
  actions.focus = () => {
    focusEnabled.value = !focusEnabled.value
    log(`refreshOnWindowFocus → ${focusEnabled.value}`)
  }
  actions.refresh = () => request.refresh()
}
else if (props.scene === 'debounce' || props.scene === 'throttle') {
  const options = props.scene === 'debounce'
    ? {
        debounceWait: wait,
        debounceLeading: leading,
        debounceTrailing: trailing,
        debounceMaxWait: maxWait,
      }
    : { throttleWait: wait, throttleLeading: leading, throttleTrailing: trailing }
  const request = useRequest<DemoData, DemoParams>(transport.service, {
    manual: true,
    ...options,
    ...lifecycle,
  })
  views.push({
    title: props.scene === 'debounce'
      ? '合并到最后一次参数的搜索'
      : '限制实际 service 的调用频率',
    request,
  })
  actions.input = () => {
    recordTrigger()
    request.run(keyword.value, 200)
  }
  actions.burst = () => {
    timers.clear();
    [
      'u',
      'un',
      'uni',
      'uni-',
      'uni-a',
      'uni-app',
    ].forEach((value, index) => {
      timers.later(() => {
        keyword.value = value
        actions.input()
      }, index * 120)
    })
  }
  actions.continuous = () => {
    timers.clear()
    for (let i = 0; i < 18; i++) {
      timers.later(() => {
        keyword.value = `连续输入 ${i + 1}`
        actions.input()
      }, i * 200)
    }
  }
  actions.asyncBurst = () => {
    timers.clear()
    for (let i = 0; i < 3; i++) {
      timers.later(() => {
        recordTrigger()
        observe(request.runAsync(`参数 ${i + 1}`, 200), `调用 ${i + 1}`)
      }, i * 100)
    }
  }
  actions.cancel = () => {
    timers.clear()
    request.cancel()
    log('取消等待队列与活动请求')
  }
  actions.wait = () => {
    wait.value = wait.value === 800
      ? 1500
      : 800
  }
}
else if (props.scene === 'retry') {
  const request = useRequest<DemoData, DemoParams>(transport.service, {
    manual: true,
    retryCount: 3,
    retryInterval: 1000,
    ...lifecycle,
  })
  views.push({ title: '最多重试 3 次，每次间隔 1000ms', request })
  actions.start = () => {
    request.cancel()
    failuresRemaining = Math.max(0, Number.parseInt(failureCount.value, 10) || 0)
    log(`新一轮：先失败 ${failuresRemaining} 次；runAsync 先返回首次失败，重试在后台继续`)
    observe(request.runAsync('重试数据', 350))
  }
  actions.cancel = () => {
    request.cancel()
    log('已取消后续重试')
  }
}
else if (props.scene === 'cache') {
  const prefix = `playground:lab:${Date.now()}:`
  const keys = new Set<string>()
  const sharedService = (id: string) => transport.service(id, 900)
  const options = {
    manual: true,
    staleTime: 5000,
    cacheTime: 15000,
    cacheKey: (params?: [
      string,
    ]) => {
      const key = `${prefix}${params?.[0] ?? '用户 A'}`
      keys.add(key)
      return key
    },
  }
  const a = useRequest(sharedService, options)
  const b = useRequest(sharedService, options)
  views.push({ title: '实例 A', request: a }, { title: '实例 B', request: b })
  watch(a.data, () => {
    cacheUpdated.value = Date.now()
  })
  actions.both = () => {
    log(`同时请求 A / B · ${cacheId.value}；观察 service 仅执行一次`)
    observe(Promise.all([
      a.runAsync(cacheId.value),
      b.runAsync(cacheId.value),
    ]), '双实例')
  }
  actions.a = () => observe(a.runAsync(cacheId.value), '实例 A')
  actions.b = () => observe(b.runAsync(cacheId.value), '实例 B')
  actions.mutate = () => {
    a.mutate(old => old && { ...old, label: `${old.label}（共享修改）` })
    log('A.mutate · B 同步，无新请求')
  }
  actions.clear = () => {
    clearCache(`${prefix}${cacheId.value}`)
    cacheUpdated.value = 0
    log('clearCache 当前 key · 显示值保留，下次重新请求')
  }
  actions.clearAll = () => {
    clearCache([...keys])
    cacheUpdated.value = 0
    log('clearCache 当前演示的全部 key · 下次重新请求')
  }
  actions.cancelA = () => {
    a.cancel()
    log('A 取消；B 仍在使用时不会中止共享 service')
  }
  actions.cancelBoth = () => {
    a.cancel()
    b.cancel()
    log('全部取消 · 中止共享 service')
  }
  const clock = setInterval(() => {
    now.value = Date.now()
  }, 250)
  onScopeDispose(() => {
    clearInterval(clock)
    clearCache([...keys])
  })
}
else if (props.scene === 'network') {
  interface User {
    id: number
    name: string
    email: string
  }
  const endpoint = (id: string): string => `https://jsonplaceholder.typicode.com/users/${encodeURIComponent(id)}`
  const service = createRequestService<User, [
    string,
  ]>((id) => {
    networkCalls.value += 1
    log(`uni.request → ${endpoint(id)}`)
    return {
      url: endpoint(id),
      timeout: 10000,
      complete: result => log(`uni.complete · ${describeError(result) || '完成'}`),
    }
  })
  const request = useRequest(service, { manual: true, ...lifecycle })
  const legacyUrl = ref(endpoint('1'))
  const legacy = useRequest<User>(legacyUrl, {}, {
    immediate: false,
    onSuccess: () => log('旧 API onSuccess'),
    onError: reason => log(`旧 API onError · ${describeError(reason)}`),
  })
  views.push({ title: 'service 模式 · createRequestService', request }, {
    title: '原有 URL 模式 · execute / abort',
    request: {
      data: legacy.data,
      loading: legacy.isLoading,
      error: legacy.error,
      params: ref([]),
    },
  })
  taskAvailable = () => !!request.task.value
  actions.load = () => observe(request.runAsync(userId.value))
  actions.cancel = () => {
    request.cancel()
    log('cancel → 原始 RequestTask.abort()（请求尚未完成时）')
  }
  actions.legacy = () => {
    legacyUrl.value = endpoint(userId.value)
    networkCalls.value += 1
    log('旧 API execute · 返回可等待的请求状态')
    observe(Promise.resolve(legacy.execute()).then(() => legacy.data.value), 'execute')
  }
  actions.abort = () => {
    legacy.abort()
    log('旧 API abort · await 正常结束')
  }
  onScopeDispose(() => legacy.abort())
}
function openAway(): void {
  uni.navigateTo({ url: '/pages/request/away' })
}
const calls = computed(() => props.scene === 'network'
  ? networkCalls.value
  : transport.calls.value)
const cacheAge = computed(() => !cacheUpdated.value
  ? '尚无缓存 / 已清除'
  : `${Math.floor((now.value - cacheUpdated.value) / 1000)} 秒前写入；5 秒后陈旧，15 秒后回收`)
const hasTask = computed(() => {
  void calls.value
  return taskAvailable?.() ?? false
})
const config = computed(() => {
  const snippets: Record<Scenario, string> = {
    basic: 'useRequest(service, {\n  defaultParams: [\'自动初始化\'],\n  onBefore, onSuccess, onError, onFinally,\n})\n// run / runAsync / refresh / refreshAsync / cancel / mutate',
    ready: 'useRequest(() => service(keyword.value), {\n  ready, refreshDeps: [keyword],\n})\n// 对比：refreshDeps: true\n// 对比：refreshDepsAction: () => request.refresh()',
    race: `useRequest(service, { manual: true })\n// A: 2500ms → 100ms 后启动 B: 300ms\n// service 返回的 Promise ${abortable.value ? '提供' : '不提供'} abort()`,
    format: 'useRequest(service, {\n  manual: true, loadingDelay: 500, initialData,\n  formatResult: raw => raw.label + " · 已格式化 #" + raw.sequence,\n})\n// 下面对比 shallow: true / false',
    polling: `useRequest(service, {\n  manual: true, pollingInterval: ${pollingInterval.value},\n  pollingWhenHidden: false,\n  pollingErrorRetryCount: 2,\n})`,
    focus: `useRequest(service, {\n  refreshOnWindowFocus: ${focusEnabled.value},\n  focusTimespan: 5000,\n})\n// 页面 onShow/onHide；App 事件存在时也监听`,
    debounce: `useRequest(service, {\n  manual: true, debounceWait: ${wait.value},\n  debounceLeading: ${leading.value}, debounceTrailing: ${trailing.value},\n  debounceMaxWait: ${maxWait.value},\n})`,
    throttle: `useRequest(service, {\n  manual: true, throttleWait: ${wait.value},\n  throttleLeading: ${leading.value}, throttleTrailing: ${trailing.value},\n})`,
    retry: 'useRequest(service, {\n  manual: true, retryCount: 3, retryInterval: 1000,\n})\n// runAsync 拒绝本次错误，后台重试更新 data/error\n// 不指定 retryInterval 时默认 2s / 4s / 8s…，最多 30s',
    cache: 'const options = {\n  manual: true, cacheKey: params => "user:" + params?.[0],\n  staleTime: 5000, cacheTime: 15000,\n}\nconst a = useRequest(service, options)\nconst b = useRequest(service, options)',
    network: 'const service = createRequestService<User, [string]>(id => ({\n  url: endpoint(id),\n}))\nconst request = useRequest(service, { manual: true })\n// 旧 API：useRequest(url, {}, { immediate: false })',
  }
  return snippets[props.scene]
})
const hints: Record<Scenario, string> = {
  basic: '进入场景自动请求一次。修改参数后点 run 或 runAsync，再用 refresh 对比参数复用。模拟失败后再次成功，观察 error 清除。',
  ready: '先在 ready=false 时尝试手动执行，然后打开 ready。编辑关键词，观察三个实例如何刷新。关闭 ready 会取消活动请求。',
  race: '点击“一键制造竞态”。A 的 Promise 会被拒绝，最终数据保持为 B。关闭底层中止时，A 仍会返回，但不会覆盖 B。',
  format: '快请求 150ms 内结束，不显示 loading；慢请求会在 500ms 后显示。比较原地修改嵌套字段和 mutate 替换对象时的监听行为。',
  polling: '点击开始后每次完成再等待间隔。可以把间隔设为 0、切换快慢，或进入临时页面观察隐藏暂停。开启持续失败，第三次连续失败后停止。',
  focus: '进入临时页面再返回，触发真实 onHide / onShow。重复快速返回受 5 秒限流；停留 6 秒后返回可再次刷新。',
  debounce: '输入关键词，或模拟 6 次快速输入。默认只发最后一次。持续输入 3.4 秒可观察 maxWait；合并的 runAsync 都返回最后一次参数的结果。',
  throttle: '模拟密集触发，对比“触发次数”和“service 次数”。800ms 窗口内默认执行首次与末次，可分别关闭 leading / trailing。',
  retry: '默认先失败 2 次，第 3 次成功。增加失败次数可观察重试耗尽；开启持续失败后最多执行 4 次。取消可停止等待中的重试。',
  cache: '先同时请求两个实例，再在 5 秒内重复读取。等待 5 秒后读取可观察旧值先显示、后台更新；等待 15 秒后再次请求。切换用户验证 key 隔离。',
  network: '此场景发出真实网络请求，使用公共测试接口。成功时返回 response.data，并暴露原始 task。小程序需配置合法域名。HTTP 非 2xx 沿用 uni.request 的 success 语义。',
}
</script>

<template>
  <view class="demo">
    <view class="guide">
      <text class="guide-label">试一试</text><text>{{ hints[scene] }}</text>
    </view>
    <view class="metrics">
      <view><text class="metric-value">{{ calls }}</text><text class="metric-label">service 调用</text></view>
      <view v-if="scene !== 'network'">
        <text class="metric-value">{{ transport.completed.value }}</text><text class="metric-label">底层已返回</text>
      </view>
      <view v-if="scene !== 'network'">
        <text class="metric-value">{{ transport.aborted.value }}</text><text class="metric-label">底层已中止</text>
      </view>
      <view v-if="scene === 'debounce' || scene === 'throttle'">
        <text class="metric-value">{{ inputCount }}</text><text class="metric-label">输入 / 触发</text>
      </view>
    </view>

    <template v-if="scene === 'basic'">
      <text class="field-label">请求参数</text><input v-model="keyword" class="input" placeholder="输入任意参数">
      <view class="buttons">
        <button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" class="primary" @click="perform('run')">
          run 执行
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('async')">
          runAsync 执行
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('refresh')">
          refresh
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('refreshAsync')">
          refreshAsync
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('mutate')">
          mutate 修改
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('fail')">
          模拟失败
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('cancel')">
          取消
        </button>
      </view>
    </template>
    <template v-else-if="scene === 'ready'">
      <view class="setting">
        <text>请求就绪 ready</text><switch :checked="ready" color="#476ce1" @change="perform('ready')" />
      </view>
      <input v-model="keyword" class="input" placeholder="改变关键词，触发依赖刷新">
      <view class="buttons">
        <button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" class="primary" @click="perform('change')">
          切换关键词
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('blocked')">
          尝试手动执行
        </button>
      </view>
    </template>
    <template v-else-if="scene === 'race'">
      <view class="setting">
        <text>service 提供 abort() 中止能力</text><switch :checked="abortable" color="#476ce1" @change="abortable = !abortable" />
      </view>
      <view class="buttons">
        <button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" class="primary" @click="perform('race')">
          一键制造竞态
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('slow')">
          慢请求 A · 2500ms
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('fast')">
          快请求 B · 300ms
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('cancel')">
          取消当前请求
        </button>
      </view>
    </template>
    <template v-else-if="scene === 'format'">
      <view class="buttons">
        <button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" class="primary" @click="perform('fast')">
          快请求 · 150ms
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('slow')">
          慢请求 · 1800ms
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('initial')">
          外部修改初始 ref
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('nested')">
          原地修改嵌套字段
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('replace')">
          mutate 替换对象
        </button>
      </view>
      <text class="note">外部 initialData ref：{{ extra }}</text>
      <text class="note">嵌套字段监听次数：shallow {{ shallowChanges }} / deep {{ deepChanges }}</text>
    </template>
    <template v-else-if="scene === 'polling'">
      <view class="setting">
        <text>持续模拟失败</text><switch :checked="forceFailure" color="#476ce1" @change="forceFailure = !forceFailure" />
      </view>
      <view class="buttons">
        <button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" class="primary" @click="perform('start')">
          开始 / 重启轮询
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('cancel')">
          停止轮询
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('pause')">
          {{ pollingInterval ? '间隔设为 0' : '恢复间隔' }}
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('interval')">
          切换 1.5s / 3s
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="openAway">
          进入临时页面
        </button>
      </view>
      <text class="note">当前间隔 {{ pollingInterval }}ms · 隐藏暂停 · 允许连续失败后再试 2 次</text>
    </template>
    <template v-else-if="scene === 'focus'">
      <view class="setting">
        <text>页面显示时刷新</text><switch :checked="focusEnabled" color="#476ce1" @change="perform('focus')" />
      </view>
      <view class="buttons">
        <button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" class="primary" @click="openAway">
          进入临时页面再返回
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('refresh')">
          手动刷新作对比
        </button>
      </view>
      <text class="note">请使用页面跳转观察生命周期。切换浏览器标签页不会模拟 uni 页面的 onShow。</text>
    </template>
    <template v-else-if="scene === 'debounce' || scene === 'throttle'">
      <input v-model="keyword" class="input" placeholder="输入关键词" @input="perform('input')">
      <view class="setting">
        <text>首次执行 leading</text><switch :checked="leading" color="#476ce1" @change="leading = !leading" />
      </view>
      <view class="setting">
        <text>末次执行 trailing</text><switch :checked="trailing" color="#476ce1" @change="trailing = !trailing" />
      </view>
      <view v-if="scene === 'debounce'" class="setting">
        <text>最长等待 2000ms</text><switch :checked="maxWait > 0" color="#476ce1" @change="maxWait = maxWait ? 0 : 2000" />
      </view>
      <view class="buttons">
        <button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" class="primary" @click="perform('burst')">
          模拟 6 次快速输入
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('continuous')">
          持续触发 3.4 秒
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('asyncBurst')">
          合并 3 次 runAsync
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('wait')">
          切换 800 / 1500ms
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('cancel')">
          取消等待与请求
        </button>
      </view>
      <text class="note">当前等待 {{ wait }}ms。两端都关闭时请求不会执行，runAsync 会拒绝。</text>
    </template>
    <template v-else-if="scene === 'retry'">
      <text class="field-label">先失败几次（0–10）</text><input v-model="failureCount" class="input" type="number" placeholder="2">
      <view class="setting">
        <text>始终失败（观察重试耗尽）</text><switch :checked="alwaysFail" color="#476ce1" @change="alwaysFail = !alwaysFail" />
      </view>
      <view class="buttons">
        <button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" class="primary" @click="perform('start')">
          开始新一轮
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('cancel')">
          取消重试
        </button>
      </view>
    </template>
    <template v-else-if="scene === 'cache'">
      <view class="buttons">
        <button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" :class="{ primary: cacheId === '用户 A' }" @click="cacheId = '用户 A'">
          用户 A
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" :class="{ primary: cacheId === '用户 B' }" @click="cacheId = '用户 B'">
          用户 B
        </button>
      </view>
      <text class="note">当前 key：{{ cacheId }} · {{ cacheAge }}</text>
      <view class="buttons">
        <button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" class="primary" @click="perform('both')">
          同时请求 A / B
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('a')">
          A 读取
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('b')">
          B 读取
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('mutate')">
          A 修改，B 同步
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('clear')">
          清除当前 key
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('clearAll')">
          清除演示全部 key
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('cancelA')">
          仅取消 A
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('cancelBoth')">
          全部取消
        </button>
      </view>
    </template>
    <template v-else-if="scene === 'network'">
      <text class="field-label">用户编号（1–10）</text><input v-model="userId" class="input" type="number" placeholder="1">
      <view class="buttons">
        <button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" class="primary" @click="perform('load')">
          service 请求
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('cancel')">
          取消 service
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('legacy')">
          旧 API execute
        </button><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" @click="perform('abort')">
          旧 API abort
        </button>
      </view>
      <text class="note">底层 RequestTask：{{ hasTask ? '已暴露（shallowRef 保持原始身份）' : '尚未创建' }}</text>
    </template>

    <view class="states">
      <RequestState v-for="view in views" :key="view.title" :title="view.title" :request="view.request" />
    </view>
    <view class="promise">
      <text class="mini-heading">Promise 观察</text><text selectable>{{ promiseResult }}</text>
    </view>
    <view class="code-panel">
      <text class="mini-heading">本场景配置</text><text class="code" selectable>{{ config }}</text>
    </view>
    <view class="log-panel">
      <view class="log-heading">
        <text class="mini-heading">事件日志 · 最新在前</text><button hover-class="press-feedback" :hover-start-time="0" :hover-stay-time="150" class="clear-button" @click="clear">
          清空
        </button>
      </view>
      <text v-if="!entries.length" class="empty-log">等待操作，最多保留 40 条事件。</text>
      <view v-for="entry in entries" :key="entry.id" class="log-entry">
        <text class="log-time">{{ entry.time }}</text><text>{{ entry.message }}</text>
      </view>
    </view>
  </view>
</template>

<style scoped>
.demo { display: flex; flex-direction: column; gap: 24rpx; }
.guide { display: flex; flex-direction: column; gap: 10rpx; padding: 24rpx; background: #eef3ff; color: #516388; font-size: 26rpx; line-height: 1.8; border-radius: 16rpx; }
.guide-label { font-size: 22rpx; color: #476ce1; font-weight: 600; }
.metrics { display: flex; flex-wrap: wrap; gap: 12rpx; }
.metrics > view { flex: 1; min-width: 100rpx; padding: 22rpx 12rpx; text-align: center; border: 1px solid #e8ecf3; border-radius: 16rpx; }
.metric-value { display: block; font-size: 40rpx; font-weight: 600; color: #355ccd; font-family: monospace; }
.metric-label { display: block; margin-top: 10rpx; font-size: 21rpx; color: #8591a5; }
.field-label { font-size: 24rpx; color: #7b879b; margin-bottom: -12rpx; }
.input { width: 100%; box-sizing: border-box; height: 88rpx; padding: 18rpx 24rpx; background: #fff; border: 1px solid #dce3ef; border-radius: 14rpx; font-size: 28rpx; color: #26374f; }
.buttons { display: flex; flex-wrap: wrap; gap: 14rpx; }
.buttons button { margin: 0; padding: 0 24rpx; font-size: 25rpx; line-height: 76rpx; color: #526079; background: #f1f4f9; border-radius: 12rpx; }
.buttons button::after, .clear-button::after { border: none; }
.buttons button.primary { color: #fff; background: #476ce1; }
.setting { display: flex; justify-content: space-between; align-items: center; gap: 20rpx; font-size: 25rpx; color: #526079; padding: 8rpx 0; }
.setting switch { flex-shrink: 0; transform: scale(0.8); transform-origin: right center; }
.note { display: block; padding: 18rpx 22rpx; border-left: 3px solid #ccd7f3; color: #7b879b; font-size: 23rpx; line-height: 1.8; background: #fafbfe; }
.states { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18rpx; }
.promise { padding: 22rpx; border: 1px dashed #d9e1ef; border-radius: 14rpx; font-size: 23rpx; line-height: 1.8; color: #7b879b; overflow-wrap: anywhere; }
.mini-heading { display: block; font-size: 22rpx; font-weight: 600; margin-bottom: 14rpx; }
.code-panel { background: #1d2940; color: #dbe5fb; padding: 26rpx; border-radius: 16rpx; }
.code-panel .mini-heading { color: #90a5ce; }
.code { display: block; white-space: pre-wrap; overflow-wrap: anywhere; font-size: 23rpx; line-height: 1.9; font-family: monospace; }
.log-panel { border: 1px solid #e6ebf3; border-radius: 16rpx; padding: 22rpx; }
.log-heading { display: flex; align-items: center; justify-content: space-between; }
.log-heading .mini-heading { margin-bottom: 0; color: #6e7d96; }
.clear-button { margin: 0; padding: 0 16rpx; font-size: 22rpx; line-height: 50rpx; background: #f3f5f9; color: #8290a6; }
.log-entry { display: flex; gap: 16rpx; padding: 16rpx 0; border-bottom: 1px solid #f0f3f8; font-size: 23rpx; line-height: 1.7; color: #5d6b81; overflow-wrap: anywhere; }
.log-time { flex-shrink: 0; font-family: monospace; color: #9aa6ba; }
.empty-log { display: block; padding-top: 20rpx; color: #9aa6ba; font-size: 23rpx; }
@media (min-width: 900px) { .states { grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); } }
</style>
