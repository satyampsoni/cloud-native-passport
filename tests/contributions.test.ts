import { describe, expect, it } from "vitest";
import { checkLink, guessKind } from "@/lib/contributions";
import { demoRepo } from "@/lib/data/demo-repo";

describe("contribution links", () => {
  it("accepts public links and adds https when missing", () => {
    const r = checkLink("medium.com/@me/my-meetup?utm_source=x#top");
    expect(r.ok && r.url).toBe("https://medium.com/@me/my-meetup");
  });
  it("rejects GitHub, local and non-web links", () => {
    for (const bad of ["https://github.com/me/repo", "https://gist.github.com/x", "http://localhost:3000", "ftp://x.com/a", "not a link"]) {
      expect(checkLink(bad).ok, bad).toBe(false);
    }
  });
  it("treats the same post with tracking or www as one link", () => {
    const a = checkLink("https://www.linkedin.com/posts/abc/?utm_medium=share");
    const b = checkLink("https://linkedin.com/posts/abc");
    expect(a.ok && b.ok && a.key === b.key).toBe(true);
  });
  it("guesses the kind from the address", () => {
    expect(guessKind("https://youtu.be/x")).toBe("video");
    expect(guessKind("https://x.com/a/status/1")).toBe("twitter");
    expect(guessKind("https://www.linkedin.com/posts/a")).toBe("linkedin");
    expect(guessKind("https://dev.to/a/b")).toBe("blog");
  });
});

describe("demo contributions", () => {
  it("needs the matching email, counts each link once and shows on the dashboard", async () => {
    const reg = await demoRepo.register({ givenName: "Contrib", surname: "Tester", email: "contrib@example.com", organisation: "", homeProject: "Argo" }, null);
    if (reg.result !== "created") throw new Error("register failed");
    const link = checkLink("https://dev.to/contrib/meetup-recap");
    if (!link.ok) throw new Error("bad link");
    const links = [{ kind: "blog" as const, url: link.url, key: link.key }];
    expect((await demoRepo.submitContributions(reg.passportNumber, "wrong@example.com", links)).result).toBe("not-found");
    expect((await demoRepo.submitContributions(reg.passportNumber, "contrib@example.com", links)).result).toBe("not-issued");
    const row = await demoRepo.getByPassportNumber(reg.passportNumber);
    await demoRepo.issue([row!.passportId]);
    expect(await demoRepo.submitContributions(reg.passportNumber, "CONTRIB@example.com", links)).toMatchObject({ result: "ok", added: 1, duplicates: 0 });
    expect(await demoRepo.submitContributions(reg.passportNumber, "contrib@example.com", links)).toMatchObject({ result: "ok", added: 0, duplicates: 1 });
    const stats = await demoRepo.communityStats();
    const me = stats.people.find((p) => p.passportNumber === reg.passportNumber);
    expect(me).toMatchObject({ contributions: 1, byKind: { blog: 1 } });
  });
});
