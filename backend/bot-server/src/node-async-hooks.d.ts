/** tsc 不加载 `@types/node`；这里只声明本服务用到的 AsyncLocalStorage。 */
declare module "node:async_hooks" {
  export class AsyncLocalStorage<T> {
    run<R>(store: T, callback: () => R): R;
    getStore(): T | undefined;
  }
}
