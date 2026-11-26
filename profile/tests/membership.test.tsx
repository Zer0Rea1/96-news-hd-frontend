import { afterEach, expect, mock, test } from "bun:test";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
let calls: any[]=[]; let signInError=""; let resendCalls: any[]=[]; let oauthCalls: any[]=[];
mock.module("../src/member-api",()=>({
  supabase:{auth:{
    getSession:async()=>({data:{session:null}}),
    onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
    signInWithOAuth:async(opts: any)=>{oauthCalls.push(opts);return {error:null};},
    signInWithPassword:async()=>signInError?{error:{message:signInError}}:{error:null},
    resend:async(opts: any)=>{resendCalls.push(opts);return {error:null};},
    signOut:async()=>({error:null})
  }},
  memberRequest:async(path: string,options: RequestInit)=>{calls.push({path,options});return {};}
}));
const {default: MembershipRenewal}=await import("../src/components/MembershipRenewal");
const {default: CardRenewal}=await import("../src/components/CardRenewal");
const {default: MemberAccount}=await import("../src/components/MemberAccount");
let root: Root | undefined;const originalFetch=globalThis.fetch;
afterEach(async()=>{if(root)await act(async()=>root!.unmount());root=undefined;document.body.innerHTML="";globalThis.fetch=originalFetch;calls=[];signInError="";resendCalls=[];oauthCalls=[];});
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
test("renewal displays the configured renewal fee instead of full role fee",async()=>{
 globalThis.fetch=(async()=>Response.json({roles:[{id:"role-2",name:"Bureau chief",fee:6500,version:2}],paymentsEnabled:true,instructions:"Test transfer instructions",accounts:[{name:"Test bank",number:"TEST ONLY",title:"Test receiver"}]})) as typeof fetch;
 const div=document.createElement("div");document.body.append(div);root=createRoot(div);
 await act(async()=>root!.render(<MembershipRenewal application={{version:7,renewal_status:null,rejection_reason:""}} fee={1000} designation="Reporter" onSubmitted={()=>calls.push({submitted:true})}/>));
 await click("Renew membership");
 expect(document.body.textContent).toContain("PKR 1,000 for 30 days");
});
test("role selection quotes the full role fee and never submits a city or membership dates",async()=>{
 await mount();await click("Change designation");const select=document.querySelector("select")!;expect(select.textContent).toContain("6,500");
 await act(async()=>{Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,"value")!.set!.call(select,"role-2");select.dispatchEvent(new Event("change",{bubbles:true}));});
 expect(document.querySelectorAll('input,textarea')).toHaveLength(0);
 await act(async()=>document.querySelector("form")!.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
 expect(calls[0].path).toBe("/designation-change");expect(JSON.parse(calls[0].options.body)).toEqual({version:7,role_id:"role-2",role_version:2});
});

test("card renewal button is hidden when more than 30 days remain before expiry",async()=>{
 const future=new Date(Date.now()+60*86400000).toISOString().slice(0,10);
 const div=document.createElement("div");document.body.append(div);root=createRoot(div);
 await act(async()=>root!.render(<CardRenewal application={{version:3,card_renewal_status:null}} expiryDate={future} onSubmitted={()=>calls.push({submitted:true})}/>));
 expect(document.body.textContent).toBe("");
 expect(document.querySelector("button")).toBeNull();
});

test("card renewal button appears when <= 30 days remain and submits receipt to /card-renewal",async()=>{
 globalThis.fetch=(async()=>Response.json({paymentsEnabled:true,instructions:"Card renewal instructions",accounts:[{name:"Test bank",number:"CARD-PAY",title:"Card title"}],cardRenewalFee:400})) as typeof fetch;
 const soon=new Date(Date.now()+15*86400000).toISOString().slice(0,10);
 const div=document.createElement("div");document.body.append(div);root=createRoot(div);
 await act(async()=>root!.render(<CardRenewal application={{version:3,card_renewal_status:null}} expiryDate={soon} fee={400} onSubmitted={()=>calls.push({submitted:true})}/>));
 expect(document.body.textContent).toContain("Renew card");
 await click("Renew card");
 expect(document.body.textContent).toContain("PKR 400 for 1-year card extension");
 const form=document.querySelector("form")!;
 const input=document.querySelector('input[type="file"]')!;
 Object.defineProperty(input,"files",{value:[new window.File(["img"],"receipt.webp",{type:"image/webp"})]});
 await act(async()=>input.dispatchEvent(new Event("change",{bubbles:true})));
 await act(async()=>form.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
 expect(calls[0].path).toBe("/card-renewal");
 const body=calls[0].options.body as FormData;
 expect(body.get("version")).toBe("3");
 expect(body.has("proof")).toBe(true);
 expect(calls[1]).toEqual({submitted:true});
});

test("card renewal shows under review when pending and shows reason when rejected",async()=>{
 globalThis.fetch=(async()=>Response.json({paymentsEnabled:true,instructions:"Card renewal instructions",accounts:[{name:"Test bank",number:"CARD-PAY",title:"Card title"}],cardRenewalFee:400})) as typeof fetch;
 const soon=new Date(Date.now()+10*86400000).toISOString().slice(0,10);
 const div=document.createElement("div");document.body.append(div);root=createRoot(div);
 await act(async()=>root!.render(<CardRenewal application={{version:3,card_renewal_status:"pending"}} expiryDate={soon} onSubmitted={()=>calls.push({submitted:true})}/>));
 expect(document.body.textContent).toContain("under review");
 expect(document.querySelector("form")).toBeNull();

 await act(async()=>root!.render(<CardRenewal application={{version:3,card_renewal_status:"rejected",card_rejection_reason:"Receipt unreadable"}} expiryDate={soon} onSubmitted={()=>calls.push({submitted:true})}/>));
 expect(document.body.textContent).toContain("Receipt unreadable");
});

test("member login puts Google first, keeps email collapsible, and offers verification resend",async()=>{
 const div=document.createElement("div");document.body.append(div);root=createRoot(div);
 await act(async()=>root!.render(<MemoryRouter><MemberAccount/></MemoryRouter>));
 expect(document.body.textContent).toContain("Continue with Google");
 await click("Continue with Google");
 expect(oauthCalls).toHaveLength(1);
 signInError="Email not confirmed";
 const email=document.querySelector('input[type="email"]') as HTMLInputElement;
 const pass=document.querySelector('input[type="password"]') as HTMLInputElement;
 await act(async()=>{
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"value")!.set!.call(email,"member@example.test");
  email.dispatchEvent(new Event("input",{bubbles:true}));
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"value")!.set!.call(pass,"password-123");
  pass.dispatchEvent(new Event("input",{bubbles:true}));
 });
 await act(async()=>document.querySelector("form")!.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
 expect(document.body.textContent).toContain("not verified yet");
 await click("Resend verification email");
 expect(resendCalls).toHaveLength(1);
 expect(resendCalls[0].email).toBe("member@example.test");
});

