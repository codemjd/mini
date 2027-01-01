import { describe, expect, it, vi } from "vitest";
import { advanceMonth, type WorldState } from "../src/engine";
import {
  commitCampaignTick,
  type CampaignRpcClient,
  type RpcResult,
} from "../src/persistence/supabaseCampaignStore";

const initial: WorldState = {
  schemaVersion: 2,
  scenario: "europe-1936",
  date: "1936-01-01",
  tick: 0,
  seed: 1936,
  countries: {
    test: {
      id: "test",
      name: "Test Britain",
      currency: "GBP",
      currencyUnitsPerMajorUnit: 240,
      treasuryUnits: 24000,
      monthlyIncomeUnits: 6000,
      monthlyExpensesUnits: 4800,
      stability: 70,
      manpower: 10,
    },
  },
};

function makeClient(response: RpcResult = {
  data: { ok: true, idempotent: false, tick: 1, date: "1936-02-01", event_count: 2, state_version: 2 }, 
  error: null,
}): CampaignRpcClient {
  return { rpc: vi.fn(async () => response) };
}

const inputBase = {
  campaignId: "00000000-0000-4000-8000-000000000001",
  expectedTick: 0,
  expectedDate: initial.date,
  commitKey: "campaign-1:tick-1",
  checksum: "sha256:test-checksum",
};

describe("Supabase campaign persistence adapter", () => {
  it("sends a complete tick to the atomic database RPC", async () => {
    const client = makeClient();
    const advanced = advanceMonth(initial);
    const result = await commitCampaignTick(client, {
      ...inputBase,
      events: advanced.events,
      snapshot: advanced.state,
    });

    expect(result).toEqual({
      ok: true,
      idempotent: false,
      tick: 1,
      date: "1936-02-01",
      eventCount: 2,
      stateVersion: 2,
    });
    expect(client.rpc).toHaveBeenCalledWith(
      "commit_campaign_tick",
      expect.objectContaining({
        p_expected_tick: 0,
        p_snapshot: expect.objectContaining({ schemaVersion: 2 }),
        p_next_date: "1936-02-01",
        p_commit_key: "campaign-1:tick-1",
        p_events: expect.arrayContaining([
          expect.objectContaining({
            idempotency_key: "tick:1:month",
            payload: expect.objectContaining({
              event_tick: 1,
              event_date: "1936-02-01",
            }),
          }),
        ]),
      }),
    );
  });

  it("rejects unsupported snapshot schema versions before persistence", async () => {
    const client = makeClient();
    const advanced = advanceMonth(initial);
    const unsupportedSnapshot = {
      ...advanced.state,
      schemaVersion: 1,
    } as unknown as WorldState;

    await expect(commitCampaignTick(client, {
      ...inputBase,
      events: advanced.events,
      snapshot: unsupportedSnapshot,
    })).rejects.toThrow(/unsupported snapshot schemaVersion/);

    expect(client.rpc).not.toHaveBeenCalled();
  });

  it("does not call the database when the snapshot tick is inconsistent", async () => {
    const client = makeClient();
    const advanced = advanceMonth(initial);

    await expect(commitCampaignTick(client, {
      ...inputBase,
      events: advanced.events,
      snapshot: { ...advanced.state, tick: 2 },
    })).rejects.toThrow(/snapshot tick/);

    expect(client.rpc).not.toHaveBeenCalled();
  });

  it("rejects duplicated event keys before persistence", async () => {
    const client = makeClient();
    const advanced = advanceMonth(initial);
    const duplicateEvents = [advanced.events[0]!, advanced.events[0]!];

    await expect(commitCampaignTick(client, {
      ...inputBase,
      events: duplicateEvents,
      snapshot: advanced.state,
    })).rejects.toThrow(/unique/);

    expect(client.rpc).not.toHaveBeenCalled();
  });

  it("rejects a snapshot that skips or repeats a calendar month", async () => {
    const client = makeClient();
    const advanced = advanceMonth(initial);

    await expect(commitCampaignTick(client, {
      ...inputBase,
      expectedDate: "1936-02-01",
      events: advanced.events,
      snapshot: advanced.state,
    })).rejects.toThrow(/next campaign month/);

    expect(client.rpc).not.toHaveBeenCalled();
  });

  it("preserves database errors and their SQLSTATE", async () => {
    const client = makeClient({
      data: null,
      error: { message: "tick_conflict", code: "40001" },
    });
    const advanced = advanceMonth(initial);

    await expect(commitCampaignTick(client, {
      ...inputBase,
      events: advanced.events,
      snapshot: advanced.state,
    })).rejects.toMatchObject({
      name: "CampaignPersistenceError",
      code: "40001",
    });
  });
});
