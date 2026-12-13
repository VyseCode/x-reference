export interface DomainEvent {
  type: string;
  entity: string;
  entityId: string;
  actorId?: string;
  occurredAt: string;
  clientMutationId?: string;
}

/** Realtime seam: currently a logged no-op. Later fans out to SSE/WebSocket without touching services/routes. */
export function publish(event: DomainEvent): void {
  if (process.env.NODE_ENV !== "production") {
    console.debug("[event]", event.type, event.entity, event.entityId);
  }
}
