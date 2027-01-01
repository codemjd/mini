import { describe, expect, it, vi } from "vitest";
import { advanceMonth, type WorldState } from "../src/engine";
import {
  CampaignPersistenceError,
  commitCampaignTick,
  type CampaignRpcClient,
} from "../src/persistence/supabaseCampaignStore";

const initial: WorldState = {
  schemaVersion: 1,
  scenario: "europe-1936",
  date: "1936-01-01",
  tick: 0,
  seed: 1936,
  countries: {
    test: {
      id: "test",
      name: "Test Republic",
      treasury: 100,
      monthlyIncome: 25,
      monthlyExpenses: 20,
      stability: 70,
      manpower: 10,
    },
  },
};

function makeClient(response = {
  data: { ok: true, idempotent: false, tick: 1, date: "1936-02-01", event_count: 2 },
  error: null,
}): CampaignRpcClient {
  return { rpc: vi.fn(async () => response) };
}

describe("Supabase campaign persistence adapter", () => {
  it("sends a complete tick to the atomic database RPC", async () => {
    const client = makeClient();
    const advanced = advanceMonth(initial);
    const result = await commitCampaignTick(client, {
      campaignId: "00000000-0000-4000-8000-000000000001",
      expectedTick: 0,
      commitKey: "campaign-1:tick-1",
      events: advanced.events,
      snapshot: advanced.state,
      checksum: "sha256:test-checksum",
    });

    expect(result).toEqual({
      ok: true,
      idempotent: false,
      tick: 1,
      date: "1936-02-01",
      eventCount: 2,
    });
    expect(client.rpc).toHaveBeenCalledWith(
      "commit_campaign_tick",
      expect.objectContaining({
        p_expected_tick: 0,
        p_next_date: "1936-02-01",
        p_commit_key: "campaign-1:tick-1",
      }),
    );
  });

  it("does not call the database when the snapshot tick is inconsistent", async () => {
    const client = makeClient();
    const advanced = advanceMonth(initial);

    await expect(commitCampaignTick(client, {
      campaignId: "campaign-1",
      expectedTick: 0,
      commitKey: "campaign-1:tick-1",
      events: advanced.events,
      snapshot: { ...advanced.state, tick: 2 },
      checksum: "sha256:test-checksum",
    })).rejects.toThrow(/snapshot tick/);

    expect(client.rpc).not.toHaveBeenCalled();
  });

  it("rejects duplicated event keys before persistence", async () => {
    const client = makeClient();
    const advanced = advanceMonth(initial);
    const duplicateEvents = [advanced.events[0]!, advanced.events[0]!];

    await expect(commitCampaignTick(client, {
      campaignId: "campaign-1",
      expectedTick: 0,
      commitKey: "campaign-1:tick-1",
      events: duplicateEvents,
      snapshot: advanced.state,
      checksum: "sha256:test-checksum",
    })).rejects.toThrow(/unique/);

    expect(client.rpc).not.toHaveBeenCalled();
  });

  it("preserves database errors and their SQLSTATE", async () => {
    const client = makeClient({
      data: null,
      error: { message: "tick_conflict", code: "40001" },
    });
    const advanced = advanceMonth(initial);

    await expect(commitCampaignTick(client, {
      campaignId: "campaign-1",
      expectedTick: 0,
      commitKey: "campaign-1:tick-1",
      events: advanced.events,
      snapshot: advanced.state,
      checksum: "sha256:test-checksum",
    })).rejects.toMatchObject({
      name: "CampaignPersistenceError",
      code: "40001",
    });
  });
});
