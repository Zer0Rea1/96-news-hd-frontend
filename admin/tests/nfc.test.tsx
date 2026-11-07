import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { profileUrl, type Reporter } from "../src/domain";
import { reporterFixtures } from "./fixtures";
import NfcTools from "../src/components/NfcTools";
import { reporterFromNfc, type NfcReader, type NfcRecord } from "../src/nfc";
const rows: Reporter[] = Array.from({length:9},(_,index)=>({...reporterFixtures[0],id:`00000000-0000-4000-8000-${String(index+1).padStart(12,"0")}`,name:`Reporter ${index+1}`,city:index%2?"Lahore":"Karachi",status:"active",issue_date:"2020-01-01",expiry_date:"2099-01-01"}));
let loaded=rows, loads=0;
mock.module("../src/api",()=>({configured:true,supabase:{auth:{getSession:async()=>({data:{session:{access_token:"test-owner",user:{email:"owner@example.test"}}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({error:null})}},request:async(path:string)=>path==="/admin/session"?{owner:true}:{},loadReporters:async(signal?:AbortSignal)=>{loads++;if(signal?.aborted)throw new DOMException("Cancelled","AbortError");return loaded;}}));
const {default:AdminEntry}=await import("../src/Admin");
const readers: FakeReader[]=[];
let scanFailure: Error | null=null, holdWrite=false;
class FakeReader implements NfcReader {
 onreading: NfcReader["onreading"]=null;onreadingerror:NfcReader["onreadingerror"]=null;
 signal?:AbortSignal;writeSignal?:AbortSignal;payload:unknown;overwrite?:boolean;finishWrite?:()=>void;
 constructor(){readers.push(this);}
 async scan({signal}:{signal:AbortSignal}){this.signal=signal;if(scanFailure)throw scanFailure;}
 async write(message:Parameters<NfcReader["write"]>[0],options:Parameters<NfcReader["write"]>[1]){this.payload=message;this.writeSignal=options.signal;this.overwrite=options.overwrite;if(holdWrite)await new Promise<void>(resolve=>{this.finishWrite=resolve;});}
}
function record(url:string,type="url"):NfcRecord {const encoded=new TextEncoder().encode(url);return {recordType:type,data:new DataView(encoded.buffer,encoded.byteOffset,encoded.byteLength)};}
let root:Root | undefined,matched:string[]=[];
async function mount(directory=false){const container=document.createElement("div");document.body.append(container);root=createRoot(container);await act(async()=>{root!.render(directory?<MemoryRouter initialEntries={["/admin"]}><Routes><Route path="/admin/*" element={<AdminEntry/>}/></Routes></MemoryRouter>:<NfcTools reporters={rows} onScanStart={()=>{}} onRead={async(id,signal)=>{expect(signal.aborted).toBe(false);matched.push(id);const reporter=rows.find(row=>row.id===id);if(!reporter)throw new Error("Reporter not found");return reporter;}}/>);});}
function button(text:string){const found=[...document.querySelectorAll("button")].find(button=>button.textContent===text);if(!found)throw new Error("Missing button "+text);return found;}
async function click(text:string){await act(async()=>button(text).click());}
async function input(label:string,value:string){const element=document.querySelector(`[aria-label="${label}"]`)!;const prototype=element.tagName==="SELECT"?window.HTMLSelectElement.prototype:window.HTMLInputElement.prototype;await act(async()=>{Object.getOwnPropertyDescriptor(prototype,"value")!.set!.call(element,value);element.dispatchEvent(new Event(element.tagName==="SELECT"?"change":"input",{bubbles:true}));});}
async function read(reader:FakeReader,records:NfcRecord[]){await act(async()=>{await reader.onreading?.({message:{records}});});}
beforeEach(()=>{Object.defineProperty(window,"isSecureContext",{value:true,configurable:true});Object.defineProperty(window,"NDEFReader",{value:FakeReader,configurable:true});Object.assign(HTMLElement.prototype,{scrollIntoView(){}});readers.length=0;scanFailure=null;holdWrite=false;matched=[];loaded=rows;loads=0;});
afterEach(async()=>{if(root)await act(async()=>root!.unmount());root=undefined;document.body.innerHTML="";delete (window as any).NDEFReader;delete (window as any).isSecureContext;delete (document as any).hidden;});
test("card parser accepts permanent URL/text records and rejects foreign, malformed, oversized and ambiguous links",()=>{
 const url=profileUrl(rows[0].id);expect(reporterFromNfc([record(url)])).toBe(rows[0].id);expect(reporterFromNfc([record(url,"text"),record(url)])).toBe(rows[0].id);
 for(const value of ["https://evil.example/p/"+rows[0].id,"http://profile.96newshd.com/p/"+rows[0].id,url+"?redirect=evil",url+"#private",url+"/other","https://user:password@profile.96newshd.com/p/"+rows[0].id,"javascript:alert(1)","x".repeat(1025),"https://profile.96newshd.com/p/invalid"])expect(()=>reporterFromNfc([record(value)])).toThrow();
 expect(()=>reporterFromNfc([record(url),record(profileUrl(rows[1].id))])).toThrow("more than one reporter");
 expect(()=>reporterFromNfc([{recordType:"mime",data:record(url).data}])).toThrow();
});
test("unsupported or insecure browsers show a clear message and never start NFC",async()=>{
 delete (window as any).NDEFReader;await mount();expect((button("Scan NFC card") as HTMLButtonElement).disabled).toBe(true);expect(document.body.textContent).toContain("Chrome on an Android phone");expect(readers).toHaveLength(0);
 await act(async()=>root!.unmount());root=undefined;document.body.innerHTML="";Object.defineProperty(window,"isSecureContext",{value:false,configurable:true});await mount();expect(document.body.textContent).toContain("HTTPS");
});
test("writing stores only the chosen public URL and requires explicit replacement of existing contents",async()=>{
 await mount();expect((button("Write profile to NFC") as HTMLButtonElement).disabled).toBe(true);await input("Reporter to write to NFC",rows[0].id);await click("Write profile to NFC");
 expect(readers[0].payload).toEqual({records:[{recordType:"url",data:profileUrl(rows[0].id)}]});expect(readers[0].overwrite).toBe(false);expect(document.body.textContent).toContain("Profile link written");expect(JSON.stringify(readers[0].payload)).not.toContain(rows[0].cnic);
 await act(async()=>document.querySelector('input[type="checkbox"]')!.dispatchEvent(new MouseEvent("click",{bubbles:true})));await click("Write profile to NFC");expect(readers[1].overwrite).toBe(true);expect((document.querySelector('input[type="checkbox"]') as HTMLInputElement).checked).toBe(false);
});
test("permission errors are recoverable and successful scans stop after one matching reporter",async()=>{
 await mount();scanFailure=Object.assign(new Error("Denied"),{name:"NotAllowedError"});await click("Scan NFC card");expect(document.body.textContent).toContain("permission was denied");expect(readers[0].signal?.aborted).toBe(true);
 scanFailure=null;await click("Scan NFC card");const reader=readers[1];await read(reader,[record(profileUrl(rows[1].id))]);expect(matched).toEqual([rows[1].id]);expect(reader.signal?.aborted).toBe(true);expect(reader.onreading).toBeNull();expect(document.body.textContent).toContain("Reporter found: Reporter 2");
});
test("foreign cards never trigger a lookup or navigation",async()=>{
 await mount();await click("Scan NFC card");const before=window.location.href;await read(readers[0],[record("https://evil.example/p/"+rows[0].id)]);expect(matched).toHaveLength(0);expect(window.location.href).toBe(before);expect(document.body.textContent).toContain("No valid 96 News HD");
});
test("cancel and unmount abort pending hardware operations and ignore late write completion",async()=>{
 await mount();holdWrite=true;await input("Reporter to write to NFC",rows[0].id);await click("Write profile to NFC");const writer=readers[0];expect(writer.writeSignal?.aborted).toBe(false);await click("Cancel NFC");expect(writer.writeSignal?.aborted).toBe(true);await act(async()=>writer.finishWrite?.());expect(document.body.textContent).not.toContain("Profile link written");
 await click("Scan NFC card");const scanner=readers[1];await act(async()=>root!.unmount());root=undefined;expect(scanner.signal?.aborted).toBe(true);expect(scanner.onreading).toBeNull();
});
test("real directory clears hidden filters, refreshes status, selects the correct page and highlights/focuses the scanned reporter",async()=>{
 await mount(true);expect(document.querySelector('[aria-label="Search reporters"]')).toBeTruthy();await input("Search reporters","not present");await input("Filter by city","Karachi");loaded=rows.map((row,index)=>index===7?{...row,status:"revoked" as const}:row);const before=loads;
 await click("Scan NFC card");await read(readers[0],[record(profileUrl(rows[7].id))]);expect(loads).toBe(before+1);expect((document.querySelector('[aria-label="Search reporters"]') as HTMLInputElement).value).toBe("");expect((document.querySelector('[aria-label="Filter by city"]') as HTMLSelectElement).value).toBe("all");
 const highlight=document.querySelector("tr.nfc-match");expect(highlight?.textContent).toContain(rows[7].name);expect(highlight?.textContent).toContain("Revoked");expect(document.querySelector(".table-footer")?.textContent).toContain("2 / 2");expect(document.activeElement).toBe(highlight);
});

test("leaving the foreground stops NFC listening",async()=>{
 await mount();await click("Scan NFC card");const reader=readers[0];Object.defineProperty(document,"hidden",{value:true,configurable:true});await act(async()=>document.dispatchEvent(new Event("visibilitychange")));expect(reader.signal?.aborted).toBe(true);expect(reader.onreading).toBeNull();expect(document.body.textContent).toContain("page is no longer visible");
});
