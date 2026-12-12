import { describe, expect, it, vi } from "vitest";
vi.mock("server-only",()=>({}));
const mocks=vi.hoisted(()=>({append:vi.fn(),row:vi.fn()}));
vi.mock("googleapis",()=>({google:{auth:{JWT:class{}},sheets:()=>({spreadsheets:{values:{get:async()=>({data:{values:[]}}),append:mocks.append}}})}}));
vi.mock("@/lib/env",()=>({env:{GOOGLE_SERVICE_ACCOUNT_JSON:'{}',GOOGLE_SHEET_ID:'fixture'}}));
vi.mock("@/lib/email/mailer",()=>({}));
vi.mock("@/lib/twilio",()=>({}));
vi.mock("@/modules/users/services",()=>({}));
vi.mock("@/modules/admin/services",()=>({getSiteSettingValue:async()=>null}));
vi.mock("@/modules/orders/services",()=>({isOrderSheetSynced:async()=>false,markOrderSheetSynced:vi.fn()}));
vi.mock("@/modules/notifications/repositories",()=>({getOutboxRow:mocks.row,finishAttempt:vi.fn()}));
import {deliverOutboxRow} from "@/modules/notifications/services";
describe("D-02 Google Sheets formula injection",()=>{
 it.each(['=HYPERLINK("https://attacker.invalid")','+1','-1','@SUM(A1)','\t=1','\r=1'])("neutralizes %s at the provider boundary",async name=>{
  mocks.row.mockResolvedValue({id:"fixture",channel:"sheet",status:"processing",payload:{order_id:"fixture",order_number:"fixture",contact:{full_name:name},total_paise:100}});
  await deliverOutboxRow("fixture",{alreadyClaimed:true});
  expect(mocks.append.mock.lastCall?.[0].requestBody.values[0][2]).toBe("'"+name);
 });
});
