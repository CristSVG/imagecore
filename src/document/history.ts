/** Undo and redo over whole states. A state counts once it is committed. */
export class History {
  private past: string[] = [];
  private future: string[] = [];

  constructor(private current: string) {}

  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }

  commit(state: string) {
    if (state === this.current) return;
    this.past.push(this.current);
    if (this.past.length > 200) this.past.shift();
    this.current = state;
    this.future = [];
  }

  undo(): string | null {
    const state = this.past.pop();
    if (state === undefined) return null;
    this.future.push(this.current);
    return (this.current = state);
  }

  redo(): string | null {
    const state = this.future.pop();
    if (state === undefined) return null;
    this.past.push(this.current);
    return (this.current = state);
  }
}
