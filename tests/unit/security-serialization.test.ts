import {describe,expect,it} from "vitest";
import {isCursorTimestamp,isCursorId} from "@/lib/security/cursor";
import {escapeSheetCell,serializeJsonLd,safeRelativeRedirect} from "@/lib/security/serialization";
describe("D-03 redirect and JSON-LD boundaries",()=>{
 it.each(["//evil.com","/\\evil.com","https://evil.com","/%5cevil.com","/%255cevil.com","/%2fevil.com","/%252fevil.com","/\nevil.com"])("rejects %s",value=>expect(safeRelativeRedirect(value)).toBe("/account"));
 it("preserves a valid local destination",()=>expect(safeRelativeRedirect("/orders?status=paid")).toBe("/orders?status=paid"));
 it("escapes script breakout and all required delimiters",()=>{
  const value={name:"</script><script>&\u2028\u2029"};const output=serializeJsonLd(value);
  expect(output).not.toMatch(/[<>&\u2028\u2029]/);expect(JSON.parse(output)).toEqual(value);
 });
 it("preserves ordinary sheet text",()=>expect(escapeSheetCell("Buyer")).toBe("Buyer"));
 it("accepts database timestamp formats and rejects filter fragments",()=>{
  expect(isCursorTimestamp("2026-12-09T10:20:30.123456+00:00")).toBe(true);
  expect(isCursorTimestamp("2026-12-09T10:20:30Z,foo.eq.bar")).toBe(false);
  expect(isCursorId("-".repeat(36))).toBe(false);
 });
});
