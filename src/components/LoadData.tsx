import { useState } from "react";
import { Upload, RotateCcw, FileJson, AlertTriangle } from "lucide-react";
import { LIMITS } from "../lib";
import { Dialog } from "./Shared";
import originalText from "../data/filings.json?raw";

function largePreset() {
 const filings=Array.from({length:600},(_,i)=>{const year=2015+Math.floor(i/60);const j=i%60;
  if(j===0)return {id:"DEMO-"+i,form:"Accounts",filed:(year+1)+"-10-20",financial_year:year+"-"+String((year+1)%100).padStart(2,"0"),unit:"lakhs",revenue:150+(year-2015)*30,profit:10+(year-2015)*3};
  return {id:"DEMO-"+i,form:"Director joined",filed:year+"-07-"+String(j%28+1).padStart(2,"0"),financial_year:null,name:"Sample director "+i};
 });
 return JSON.stringify({company:"Synthetic large dataset",note:"Fictional stress-test dataset with 600 filings.",filings});
}
export function LoadData({onClose,onLoad}:{onClose:()=>void;onLoad:(text:string,label:string)=>string|null}) {
 const [draft,setDraft]=useState("");const [error,setError]=useState<string|null>(null);const [busy,setBusy]=useState(false);
 function apply(text:string,label:string){const message=onLoad(text,label);if(message)setError(message);else onClose();}
 async function upload(file:File|undefined){if(!file)return;if(file.size>LIMITS.bytes){setError("File exceeds the 5 MiB input limit. The existing report is unchanged.");return;}
  setBusy(true);try{const text=await file.text();setDraft(text);apply(text,file.name);}catch{setError("Could not read the file. Try again.");}finally{setBusy(false);}
 }
 const presets=[{label:"Empty dataset",text:()=>JSON.stringify({company:"Empty sample",filings:[]})},{label:"Malformed JSON",text:()=>'{ "company": "Invalid", "filings": ['},{label:"Incorrect schema",text:()=>JSON.stringify({company:"Incorrect schema",records:[]})},{label:"600 filings",text:largePreset}];
 return <Dialog title="Load company data" description="Processed in your browser. Invalid replacements leave the current report intact." onClose={onClose}>
  <label className="upload-control"><Upload size={20}/><span><strong>Upload JSON file</strong><small>Up to 5 MiB · maximum 20,000 filings</small></span><input aria-label="Upload JSON file" type="file" accept=".json,application/json" disabled={busy} onChange={e=>void upload(e.target.files?.[0])}/></label>
  <label className="paste-label" htmlFor="json-input"><FileJson size={16}/> Paste JSON</label>
  <textarea id="json-input" rows={7} spellCheck={false} placeholder={'{ "company": "Company name", "filings": [] }'} value={draft} onChange={e=>{setDraft(e.target.value);setError(null);}}/>
  {error&&<div role="alert" className="load-error"><AlertTriangle size={19}/><div><strong>Could not replace report</strong><p>{error}</p><p>Last valid report preserved.</p></div></div>}
  <button className="button primary block" disabled={busy} onClick={()=>apply(draft,"Pasted JSON")}>Load report</button>
  <div className="preset-block"><h3>Try a test dataset</h3><div className="preset-grid">{presets.map(p=><button className="button secondary" disabled={busy} key={p.label} onClick={()=>{const text=p.text();setDraft(text);apply(text,p.label);}}>{p.label}</button>)}</div><button className="button secondary restore" disabled={busy} onClick={()=>apply(originalText,"Original sample")}><RotateCcw size={15}/> Restore original dataset</button></div>
 </Dialog>;
}
