import { prisma } from "@calcom/prisma/__mocks__/prisma";
import { describe, expect, it, vi } from "vitest";

import { createWebhookProcedure } from "./util";

vi.mock("@calcom/prisma", () => ({ prisma, default: prisma }));

type Middleware = (opts: { ctx: unknown; input: unknown; next: () => Promise<string> }) => Promise<string>;
const captured = vi.hoisted(() => ({ middleware: undefined as unknown }));
vi.mock("../../../procedures/authedProcedure", () => ({
  default: {
    input: () => ({
      use: (fn: Middleware) => {
        captured.middleware = fn;
        return {};
      },
    }),
  },
}));

const run = (input: unknown, role = "USER") => {
  createWebhookProcedure();
  return (captured.middleware as Middleware)({
    ctx: { user: { id: 1, role } },
    input,
    next: async () => "ok",
  });
};

describe("createWebhookProcedure", () => {
  it("rejects a teamId the user does not administer (CVE-2026-16624)", async () => {
    prisma.membership.findFirst.mockResolvedValue(null);
    await expect(run({ teamId: 5 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("accepts a teamId the user administers", async () => {
    prisma.membership.findFirst.mockResolvedValue({ id: 1 } as never);
    await expect(run({ teamId: 5 })).resolves.toBe("ok");
  });

  it("rejects another team's webhook", async () => {
    prisma.webhook.findUnique.mockResolvedValue({
      id: "w",
      userId: null,
      eventTypeId: null,
      teamId: 5,
      platform: false,
    } as never);
    prisma.membership.findFirst.mockResolvedValue(null);
    await expect(run({ id: "w" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects a platform webhook for a non-admin", async () => {
    prisma.webhook.findUnique.mockResolvedValue({
      id: "w",
      userId: null,
      eventTypeId: null,
      teamId: null,
      platform: true,
    } as never);
    await expect(run({ id: "w" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(run({ id: "w" }, "ADMIN")).resolves.toBe("ok");
  });

  it("still lets a user manage their own webhook", async () => {
    prisma.webhook.findUnique.mockResolvedValue({
      id: "w",
      userId: 1,
      eventTypeId: null,
      teamId: null,
      platform: false,
    } as never);
    await expect(run({ id: "w" })).resolves.toBe("ok");
  });
});
