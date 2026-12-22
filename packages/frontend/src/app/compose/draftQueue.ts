export function createDraftQueue() {
  let tail: Promise<void> = Promise.resolve()
  let generation = 0
  let stopped = false

  function enqueue(task: () => Promise<void>) {
    const result = tail.then(task)
    tail = result.catch(() => undefined)
    return result
  }

  return {
    save(task: () => Promise<void>) {
      const current = generation
      if (stopped) return Promise.resolve()
      return enqueue(async () => {
        if (!stopped && current === generation) await task()
      })
    },
    clear(task: () => Promise<void>, stop = false) {
      generation += 1
      if (stop) stopped = true
      return enqueue(task)
    },
  }
}
