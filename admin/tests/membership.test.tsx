import { afterEach, expect, test } from "bun:test";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import PaymentSettings from "../src/components/PaymentSettings";
import MembershipRoles from "../src/components/MembershipRoles";
import Applications from "../src/components/Applications";
const role={id:"44444444-4444-4444-8444-444444444444",name:"رپورٹر",level:"city",fee:4000,fixed_province:null,active:true,version:3};
const application={id:"33333333-3333-4333-8333-333333333333",details:{name:"Applicant",role:"رپورٹر",designation_area:"Lahore",cnic:"35202-1234567-1",address:"Private address",phone:"03001234567",province:"Punjab",district:"Lahore",city:"Lahore",tehsil:""},email:"member@example.test",fee:4000,status:"pending",version:4};
const originalFetch=globalThis.fetch;let root: Root | undefined;
async function mount(component: React.ReactNode) {const div=document.createElement("div");document.body.append(div);root=createRoot(div);await act(async()=>{root!.render(component);});}
async function click(text: string) {const button=[...document.querySelectorAll("button")].find(b=>b.textContent===text);if(!button)throw new Error("Missing "+text);await act(async()=>button.click());}
afterEach(async()=>{if(root)await act(async()=>root!.unmount());root=undefined;document.body.innerHTML="";globalThis.fetch=originalFetch;});
test("role editing sends catalog version, hierarchy and server price fields and preserves input on conflict",async()=>{
 let payload: any;
 globalThis.fetch=(async(_url,options={})=>{if(options.method){payload=JSON.parse(String(options.body));return Response.json({error:"Role changed. Reload before saving."},{status:409});}return Response.json({roles:[role]});}) as typeof fetch;
 await mount(<MembershipRoles/>);await click("Edit");expect((document.querySelector('select') as HTMLSelectElement).value).toBe("city");
 await act(async()=>document.querySelector("form")!.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
 expect(payload).toMatchObject({name:role.name,fee:4000,level:"city",version:3,active:true,fixed_province:null});expect(document.body.textContent).toContain("Reload before saving");expect((document.querySelector("input") as HTMLInputElement).value).toBe(role.name);
});
test("rejection includes loaded application version and a reason, never a member-controlled expiry",async()=>{
 let payload: any;
 globalThis.fetch=(async(_url,options={})=>{if(options.method){payload=JSON.parse(String(options.body));return Response.json({error:"Application changed. Reload."},{status:409});}return Response.json({applications:[application],total:1});}) as typeof fetch;
 await mount(<Applications/>);await click("Review");const select=document.querySelector("select")!;
 await act(async()=>{Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,"value")!.set!.call(select,"reject");select.dispatchEvent(new Event("change",{bubbles:true}));});
 const textarea=document.querySelector("textarea")!;await act(async()=>{Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,"value")!.set!.call(textarea,"Wrong transaction");textarea.dispatchEvent(new Event("input",{bubbles:true}));});
 await act(async()=>document.querySelector("form")!.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
 expect(payload).toEqual({decision:"reject",version:4,reason:"Wrong transaction"});expect(document.body.textContent).toContain("Application changed");expect(textarea.value).toBe("Wrong transaction");
});

test("payment settings edit receiving accounts with optimistic version and retain drafts on errors",async()=>{
 let payload: any;
 globalThis.fetch=(async(_url,options={})=>{if(options.method){payload=JSON.parse(String(options.body));return Response.json({error:"Payment settings changed. Reload."},{status:409});}return Response.json({enabled:false,accounts:[{name:"Test bank",number:"TEST ONLY",title:"Local receiver"}],instructions:"Sample instructions",version:7});}) as typeof fetch;
 await mount(<PaymentSettings/>);
 const input=document.querySelector('input[dir="ltr"]')!;await act(async()=>{Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"value")!.set!.call(input,"UPDATED TEST");input.dispatchEvent(new Event("input",{bubbles:true}));});
 await act(async()=>document.querySelector("form")!.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
 expect(payload).toMatchObject({version:7,enabled:false,accounts:[{name:"Test bank",number:"UPDATED TEST",title:"Local receiver"}]});expect(document.body.textContent).toContain("Payment settings changed");expect((input as HTMLInputElement).value).toBe("UPDATED TEST");
});
