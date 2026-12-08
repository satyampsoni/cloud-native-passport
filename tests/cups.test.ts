import { describe, expect, it } from "vitest";
import { parseJobId, parseLpstat } from "@/lib/printing/cups";

describe("CUPS output parsing", () => {
  it("lists printers and the default", () => {
    const r = parseLpstat(
      "printer Brother_DCP_B7535DW_series is idle.  enabled since Sun Nov 29 01:29:33 2026\nprinter Zebra_ZD421 now printing Zebra_ZD421-12.  enabled since x\nprinter Old_Laser disabled since Mon\n\treason unknown",
      "system default destination: Brother_DCP_B7535DW_series",
    );
    expect(r.printers).toEqual([
      { name: "Brother_DCP_B7535DW_series", state: "idle" },
      { name: "Zebra_ZD421", state: "printing" },
      { name: "Old_Laser", state: "disabled" },
    ]);
    expect(r.defaultPrinter).toBe("Brother_DCP_B7535DW_series");
  });
  it("handles no printers", () => {
    expect(parseLpstat("lpstat: No destinations added.", "no system default destination")).toEqual({ printers: [], defaultPrinter: null });
  });
  it("reads the job id from lp", () => {
    expect(parseJobId("request id is Zebra_ZD421-57 (1 file(s))")).toBe("Zebra_ZD421-57");
    expect(parseJobId("lp: error")).toBeNull();
  });
});
