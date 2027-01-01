import type { WorldEvent, WorldState } from "../engine/types";
import { nextMonth } from "../engine/clock";

export interface RpcError {
  message: string;
  code?: string;
}

export interface RpcResult {
  data: unknown | null;
  error: RpcError | null;
}

export interface CampaignRpcClient {
  rpc(
    functionName: "commit_campaign_tick",
    args: Record<string, unknown>,
  ): Promise<RpcResult>;
}

export interface CommitCampaignTickInput {
  campaignId: string;
  expectedTick: number;
  expectedDate: string;
  commitKey: string;
  events: WorldEvent[];
  snapshot: WorldState;
  checksum: string;
}

export interface CommitCampaignTickResult {
  ok: true;
  idempotent: boolean;
  tick: number;
  date: string;
  eventCount?: number;
  stateVersion: number;
}

export class CampaignPersistenceError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
    this.name = "CampaignPersistenceError";
  }
}

/**
 * Persists exactly one deterministic simulation tick through the database RPC.
 * The database owns atomicity, campaign locking, authorization and replay checks.
 */
export async function commitCampaignTick(
  client: CampaignRpcClient,
  input: CommitCampaignTickInput,
): Promise<CommitCampaignTickResult> {
  const {
    campaignId, expectedTick, expectedDate, commitKey, events, snapshot, checksum,
  } = input;

  if (!campaignId.trim()) throw new CampaignPersistenceError("campaignId is required");
  if (snapshot.schemaVersion !== 2) {
    throw new CampaignPersistenceError("unsupported snapshot schemaVersion");
  }
  if (!Number.isInteger(expectedTick) || expectedTick < 0 || expectedTick >= 2147483647) {
    throw new CampaignPersistenceError("expectedTick must be a non-negative supported integer");
  }
  if (!commitKey.trim() || commitKey.length > 200) {
    throw new CampaignPersistenceError("commitKey must contain 1–200 characters");
  }
  if (!checksum.trim() || checksum.length > 200) {
    throw new CampaignPersistenceError("checksum must contain 1–200 characters");
  }

  const nextTick = expectedTick + 1;
  if (snapshot.tick !== nextTick) {
    throw new CampaignPersistenceError("snapshot tick does not match expectedTick + 1");
  }
  if (snapshot.date !== nextMonth(expectedDate)) {
    throw new CampaignPersistenceError("snapshot date does not match the next campaign month");
  }

  const ids = new Set<string>();
  for (const event of events) {
    if (event.tick !== nextTick || event.date !== snapshot.date) {
      throw new CampaignPersistenceError("all events must belong to the snapshot tick and date");
    }
    if (!event.id.trim() || ids.has(event.id) || event.id === commitKey) {
      throw new CampaignPersistenceError("event idempotency keys must be unique and separate from commitKey");
    }
    ids.add(event.id);
  }

  const { data, error } = await client.rpc("commit_campaign_tick", {
    p_campaign_id: campaignId,
    p_expected_tick: expectedTick,
    p_next_date: snapshot.date,
    p_commit_key: commitKey,
    p_events: events.map((event) => ({
      idempotency_key: event.id,
      event_type: event.type,
      payload: {
        ...event.payload,
        event_tick: event.tick,
        event_date: event.date,
        ...(event.countryId ? { country_id: event.countryId } : {}),
      },
    })),
    p_snapshot: snapshot,
    p_checksum: checksum,
  });

  if (error) throw new CampaignPersistenceError(error.message, error.code);
  if (!data || typeof data !== "object") {
    throw new CampaignPersistenceError("database returned an invalid tick commit result");
  }

  const result = data as Record<string, unknown>;
  if (
    result.ok !== true ||
    typeof result.idempotent !== "boolean" ||
    result.tick !== nextTick ||
    result.date !== snapshot.date ||
    result.state_version !== snapshot.schemaVersion ||
    (result.event_count !== undefined && typeof result.event_count !== "number")
  ) {
    throw new CampaignPersistenceError("database tick commit response failed validation");
  }

  return {
    ok: true,
    idempotent: result.idempotent,
    tick: nextTick,
    date: snapshot.date,
    stateVersion: snapshot.schemaVersion,
    ...(typeof result.event_count === "number" ? { eventCount: result.event_count } : {}),
  };
}
