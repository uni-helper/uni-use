import type { Mock } from 'vitest'
import type { Ref } from 'vue'
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import { useDownloadFile } from '../src/useDownloadFile'

/** h5 的 uni 桩没有 downloadFile。按需补上。 */
function stubDownloadFile(delay = 10) {
  const task = {
    abort: vi.fn(),
    onProgressUpdate: vi.fn(),
  }
  let count = 0
  const downloadFile = vi.fn((options: any) => {
    count += 1
    const current = count
    setTimeout(() => {
      options.success?.({
        tempFilePath: `/tmp/${current}.png`,
        statusCode: 200,
        errMsg: 'downloadFile:ok',
      })
      options.complete?.({ errMsg: 'downloadFile:ok' })
    }, delay)
    return task
  })
  Object.assign(uni, { downloadFile })
  return { downloadFile, task }
}

describe('useDownloadFile', () => {
  afterEach(() => {
    delete (uni as unknown as Record<string, Mock | undefined>).downloadFile
  })

  it('拿到临时文件路径', async () => {
    stubDownloadFile()

    const result = await useDownloadFile('/a.png')

    expect(result.data.value).toEqual({ tempFilePath: '/tmp/1.png' })
    expect(result.isFinished.value).toBe(true)
  })

  it('重复 execute 会等新的请求结束，不返回上一次的结果', async () => {
    stubDownloadFile()

    const download = useDownloadFile('/a.png')
    await download

    await download.execute()

    expect(download.data.value).toEqual({ tempFilePath: '/tmp/2.png' })
  })

  it('abort 会调用 task 的 abort', async () => {
    const { task } = stubDownloadFile(50)

    const download = useDownloadFile('/a.png')
    download.abort()

    expect(task.abort).toHaveBeenCalled()
    expect(download.isAborted.value).toBe(true)
  })

  it('第三个参数作为选项，自动开始并调用 onSuccess', async () => {
    const { downloadFile } = stubDownloadFile()
    const onSuccess = vi.fn()

    const download = useDownloadFile('/a.png', {}, { immediate: true, onSuccess })

    expect(downloadFile).toHaveBeenCalledOnce()
    await download
    expect(onSuccess).toHaveBeenCalledWith({ tempFilePath: '/tmp/1.png' })
  })

  it('第二个参数为 undefined 时第三个参数仍然生效', () => {
    const { downloadFile } = stubDownloadFile()

    useDownloadFile('/a.png', undefined, { immediate: false })

    expect(downloadFile).not.toHaveBeenCalled()
  })

  it('abortPrevious 为 false 时不中止旧下载', () => {
    const { task } = stubDownloadFile()

    const download = useDownloadFile('/a.png', {}, { immediate: false, abortPrevious: false })
    download.execute()
    download.execute()

    expect(task.abort).not.toHaveBeenCalled()
  })

  it('空 URL 以无效 URL 错误拒绝', async () => {
    const download = useDownloadFile('', {}, { immediate: false })

    await expect(download.execute('')).rejects.toEqual({
      errMsg: 'Invalid URL provided for uni.downloadFile.',
    })
  })

  it('downloadFile 失败时 reject 并调用 onError', async () => {
    const task = {
      abort: vi.fn(),
      onProgressUpdate: vi.fn(),
    }
    const downloadFile = vi.fn((options: {
      fail?: (res: { errMsg: string }) => void
      complete?: (res: { errMsg: string }) => void
    }) => {
      setTimeout(() => {
        options.fail?.({ errMsg: 'downloadFile:fail' })
        options.complete?.({ errMsg: 'downloadFile:fail' })
      }, 0)
      return task
    })
    Object.assign(uni, { downloadFile })
    const onError = vi.fn()
    const download = useDownloadFile('/a.png', {}, { immediate: false, onError })

    await expect(download.execute()).rejects.toEqual({ errMsg: 'downloadFile:fail' })
    expect(onError).toHaveBeenCalledWith({ errMsg: 'downloadFile:fail' })
  })

  it('initialData 决定 data 类型', () => {
    interface Result { tempFilePath: string }
    const withInitial = useDownloadFile<Result>('/a.png', {}, {
      immediate: false,
      initialData: { tempFilePath: '' },
    })
    expectTypeOf(withInitial.data).toEqualTypeOf<Ref<Result>>()

    const withoutInitial = useDownloadFile<Result>('/a.png', {}, { immediate: false })
    expectTypeOf(withoutInitial.data).toEqualTypeOf<Ref<Result | undefined>>()
  })
})
