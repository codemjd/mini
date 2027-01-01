import type { WorldEvent } from "./types";

/** In-memory reference implementation; production persistence will use Supabase. */
export class IdempotentEventStore {
  private readonly byId = new Map<string, WorldEvent>();

  append(events: readonly WorldEvent[]): number {
    let inserted = 0;
    for (const event of events) {
      const existing = this.byId.get(event.id);
      if (existing) {
        if (JSON.stringify(existing) !== JSON.stringify(event)) {
          throw new Error(`Idempotency conflict for event ${event.id}`);
        }
        continue;
      }
      this.byId.set(event.id, structuredClone(event));
      inserted++;
    }
    return inserted;
  }

  listAfter(tick: number): WorldEvent[] {
    return [...this.byId.values()].filter(e => e.tick > tick).sort((a,b) => a.tick-b.tick || a.id.localeCompare(b.id));
  }

  get size(): number { return this.byId.size; }
}
