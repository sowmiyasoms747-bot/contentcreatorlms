import { invalidate } from '@/store/queryBus';

/** Wrap a mutation so every successful call invalidates cached queries. */
export async function mutation<T>(p: Promise<T>): Promise<T> {
  const r = await p;
  invalidate();
  return r;
}
