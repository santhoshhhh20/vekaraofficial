import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks=vi.hoisted(()=>({list:vi.fn(),consume:vi.fn()}));
vi.mock("@/modules/orders/repositories/orders.repository",()=>({listCustomerOrders:mocks.list}));
vi.mock("@/lib/supabase/server-client",()=>({createServiceSupabaseClient:()=>({from:()=>({update:()=>({eq:()=>({is:()=>({then:(fn: (v: unknown)=>unknown)=>Promise.resolve({error:null}).then(fn), select:()=>({maybeSingle:mocks.consume})})})})})})}));
import { listOrdersForCustomer } from "@/modules/orders/services/orders.service";
import { consumeEmailToken } from "@/modules/users/repositories/custom-auth.repository";
import { checkoutSchema } from "@/lib/validation";
import { apiError, apiSuccess } from "@/lib/api";
describe("D-01 order cursor injection",()=>{
 it.each(["2026-12-09),id.neq.null", "%", "\\", "'", "2026-99-99T00:00:00Z"])("rejects %s before querying orders",async createdAt=>{
  const cursor=Buffer.from(JSON.stringify({createdAt,id:"10000000-0000-4000-8000-000000000001"})).toString("base64url");
  await expect(listOrdersForCustomer("fixture",10,cursor)).rejects.toMatchObject({code:"INVALID_CURSOR"});
  expect(mocks.list).not.toHaveBeenCalled();
 });
});
describe("B-03 single-use auth challenges",()=>{
 it("rejects a challenge already consumed by a concurrent request",async()=>{
  mocks.consume.mockResolvedValue({data:null,error:null});
  await expect(consumeEmailToken("fixture")).rejects.toThrow();
 });
});
describe("C-01 checkout mass assignment",()=>{
 it.each(["total_paise","discount_paise","price","user_id","status"])("rejects extra %s",field=>{
  expect(checkoutSchema.safeParse({address_id:"10000000-0000-4000-8000-000000000001",email:"buyer@example.invalid",phone:"+919999999999",[field]:1}).success).toBe(false);
 });
});
describe("I-01 API privacy and envelope",()=>{
 it("returns all envelope keys and prevents shared caching",async()=>{
  const response=apiSuccess({fixture:true});
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(await response.json()).toEqual({ok:true,data:{fixture:true},error:null});
 });
 it("includes Retry-After on rate limits",async()=>{
  const response=apiError("RATE_LIMITED","Try later",429);
  expect(response.headers.get("retry-after")).toBeTruthy();
  expect(await response.json()).toEqual({ok:false,data:null,error:{code:"RATE_LIMITED",message:"Try later"}});
 });
});
