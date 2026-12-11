export interface HistoryStack<T> {
  past: readonly T[];
  present: T;
  future: readonly T[];
  maxDepth: number;
}

export function createHistory<T>(initial: T, maxDepth = 50): HistoryStack<T> {
  const safeMax = Math.max(1, Math.floor(Number.isFinite(maxDepth) ? maxDepth : 50));
  return {
    past: [],
    present: initial,
    future: [],
    maxDepth: safeMax,
  };
}

export function pushHistory<T>(stack: HistoryStack<T>, next: T): HistoryStack<T> {
  if (Object.is(stack.present, next)) {
    return stack;
  }
  const nextPast = [...stack.past, stack.present];
  const trimmedPast =
    nextPast.length > stack.maxDepth
      ? nextPast.slice(nextPast.length - stack.maxDepth)
      : nextPast;
  return {
    past: trimmedPast,
    present: next,
    future: [],
    maxDepth: stack.maxDepth,
  };
}

export function undoHistory<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.past.length === 0) return stack;
  const previous = stack.past[stack.past.length - 1]!;
  const newPast = stack.past.slice(0, -1);
  const newFuture = [stack.present, ...stack.future];
  const trimmedFuture =
    newFuture.length > stack.maxDepth ? newFuture.slice(0, stack.maxDepth) : newFuture;
  return {
    past: newPast,
    present: previous,
    future: trimmedFuture,
    maxDepth: stack.maxDepth,
  };
}

export function redoHistory<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.future.length === 0) return stack;
  const next = stack.future[0]!;
  const newFuture = stack.future.slice(1);
  const newPast = [...stack.past, stack.present];
  const trimmedPast =
    newPast.length > stack.maxDepth
      ? newPast.slice(newPast.length - stack.maxDepth)
      : newPast;
  return {
    past: trimmedPast,
    present: next,
    future: newFuture,
    maxDepth: stack.maxDepth,
  };
}

export function canUndo<T>(stack: HistoryStack<T>): boolean {
  return stack.past.length > 0;
}

export function canRedo<T>(stack: HistoryStack<T>): boolean {
  return stack.future.length > 0;
}

export function resetHistory<T>(present: T, maxDepth = 50): HistoryStack<T> {
  return createHistory(present, maxDepth);
}
