/**
 * Min-Priority Queue implemented using a binary heap.
 * Stores items with numeric `priority` values; smaller priority values are dequeued first.
 */
export class MinPriorityQueue {
  constructor() {
    this._heap = [];
  }

  get size() {
    return this._heap.length;
  }

  isEmpty() {
    return this._heap.length === 0;
  }

  peek() {
    return this._heap.length > 0 ? this._heap[0] : null;
  }

  insert(value, priority) {
    if (typeof priority !== "number" || !Number.isFinite(priority)) {
      throw new TypeError("Priority must be a finite number.");
    }
    const entry = { value, priority };
    this._heap.push(entry);
    this._bubbleUp(this._heap.length - 1);
  }

  extractMin() {
    if (this._heap.length === 0) {
      return null;
    }

    const min = this._heap[0];
    const last = this._heap.pop();

    if (this._heap.length > 0 && last !== undefined) {
      this._heap[0] = last;
      this._sinkDown(0);
    }

    return min;
  }

  _bubbleUp(index) {
    let current = index;
    while (current > 0) {
      const parent = Math.floor((current - 1) / 2);
      if (this._heap[current].priority >= this._heap[parent].priority) {
        break;
      }
      const temp = this._heap[current];
      this._heap[current] = this._heap[parent];
      this._heap[parent] = temp;
      current = parent;
    }
  }

  _sinkDown(index) {
    let current = index;
    const length = this._heap.length;

    while (true) {
      const left = 2 * current + 1;
      const right = 2 * current + 2;
      let smallest = current;

      if (
        left < length &&
        this._heap[left].priority < this._heap[smallest].priority
      ) {
        smallest = left;
      }

      if (
        right < length &&
        this._heap[right].priority < this._heap[smallest].priority
      ) {
        smallest = right;
      }

      if (smallest === current) {
        break;
      }

      const temp = this._heap[current];
      this._heap[current] = this._heap[smallest];
      this._heap[smallest] = temp;
      current = smallest;
    }
  }
}
