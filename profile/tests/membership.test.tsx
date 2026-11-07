import { afterEach, expect, mock, test } from "bun:test";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
let calls: any[]=[];
mock.module("../src/member-api",()=>({memberRequest:async(path: string,options: RequestInit)=>{calls.push({path,options});return {};}}));
const {default: MembershipRenewal}=await import("../src/components/MembershipRenewal");
let root: Root | undefined;const originalFetch=globalThis.fetch;
afterEach(async()=>{if(root)await act(async()=>root!.unmount());root=undefined;document.body.innerHTML="";globalThis.fetch=originalFetch;calls=[];});
async function mount(status: string|null=null){globalThis.fetch=(async()=>Response.json({roles:[{id:"role-2",name:"Bureau chief",fee:6500,version:2}],paymentsEnabled:true,instructions:"Test transfer instructions",accounts:[{name:"Test bank",number:"TEST ONLY",title:"Test receiver"}]})) as typeof fetch;const div=document.createElement("div");document.body.append(div);root=createRoot(div);await act(async()=>root!.render(<MembershipRenewal application={{version:7,renewal_status:status,rejection_reason:"Wrong receipt"}} fee={4000} designation="Reporter" onSubmitted={()=>calls.push({submitted:true})}/>));}
test("renewal keeps pending receipts locked and explains approval is required",async()=>{await mount("pending");expect(document.body.textContent).toContain("under review");expect(document.querySelector("form")).toBeNull();expect(calls).toHaveLength(0);});
test("renewal validates receipt and submits version without client-controlled dates or fees",async()=>{
 await mount("rejected");expect(document.body.textContent).toContain("Wrong receipt");const form=document.querySelector("form")!;
 await act(async()=>form.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));expect(calls).toHaveLength(0);
 const input=document.querySelector("input")!;Object.defineProperty(input,"files",{value:[new window.File(["image"],"receipt.png",{type:"image/png"})]});await act(async()=>input.dispatchEvent(new Event("change",{bubbles:true})));
 await act(async()=>form.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
 expect(calls[0].path).toBe("/payment");const body=calls[0].options.body as FormData;expect(body.get("version")).toBe("7");expect(body.has("proof")).toBe(true);expect(body.has("fee")).toBe(false);expect(body.has("expiry_date")).toBe(false);expect(calls[1]).toEqual({submitted:true});
});

async function click(text: string){const b=[...document.querySelectorAll("button")].find(b=>b.textContent===text);expect(b).toBeTruthy();await act(async()=>b!.click());}
test("member renewal button opens payment and cannot renew without a receipt",async()=>{await mount();expect(document.querySelector("form")).toBeNull();await click("Renew membership");expect(document.querySelector('input[type="file"]')).not.toBeNull();expect(calls).toHaveLength(0);});
test("role selection quotes the full role fee and never submits a city or membership dates",async()=>{
 await mount();await click("Change designation");const select=document.querySelector("select")!;expect(select.textContent).toContain("6,500");
 await act(async()=>{Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,"value")!.set!.call(select,"role-2");select.dispatchEvent(new Event("change",{bubbles:true}));});
 expect(document.querySelectorAll('input,textarea')).toHaveLength(0);
 await act(async()=>document.querySelector("form")!.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
 expect(calls[0].path).toBe("/designation-change");expect(JSON.parse(calls[0].options.body)).toEqual({version:7,role_id:"role-2",role_version:2});
});
