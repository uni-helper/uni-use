import { getCurrentScope, onScopeDispose } from 'vue'

/**
 * 在 effect 作用域内注册 onScopeDispose 回调
 *
 * 不在作用域内时不执行任何操作。
 *
 * @param fn 作用域停止时执行的函数
 */
export function tryOnScopeDispose(fn: () => void): boolean {
  if (getCurrentScope()) {
    onScopeDispose(fn)
    return true
  }
  return false
}
