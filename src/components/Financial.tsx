import { useEffect, useMemo, useState } from "react";
import { BarChart, Bar, CartesianGrid, Cell, LineChart, Line, ResponsiveContainer, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { ChartNoAxesCombined, Table2, ChevronLeft, ChevronRight, AlertTriangle, FileText } from "lucide-react";
import { amountInUnit } from "../lib";
import type { FinancialYearView, StoryView } from "../lib";
import { money, percent, fy, refLabel, rawObject, rawValue, yearStatus, moneyTone, unavailableReason } from "./presentation";
import type { DisplayUnit } from "./presentation";
import { growthAffected } from "./storytelling";
import { RefList } from "./Shared";

interface Point { label:string; revenue:number|null; profit:number|null; row:FinancialYearView|null; }
const navy="#285c9b", green="#16816b", red="#ba3f4a", amber="#ac711a";
function points(rows: readonly FinancialYearView[],unit:DisplayUnit): Point[] {
 const result:Point[]=[];
 rows.forEach((row,i)=>{
   const prev=rows[i-1];
   if(prev&&row.startYear-prev.startYear>1) result.push({label:"Gap "+row.startYear,revenue:null,profit:null,row:null});
   result.push({label:fy(row.financialYear),revenue:amountInUnit(row.revenue.value,unit),profit:amountInUnit(row.profit.value,unit),row});
 });
 return result;
}
const flagged=(p:Point)=> !!p.row && (p.row.scenario!==null || p.row.revenue.caution?.includes("unusual"));
const revised=(p:Point)=>!!p.row?.selected?.revised;
function ChartTip({active,payload,unit}: {active?:boolean;payload?:readonly {payload?:unknown}[];unit:DisplayUnit}) {
 if(!active||!payload?.length)return null;
 const p=payload[0]?.payload as Point|undefined;
 if(!p?.row)return null;
 const r=p.row,raw=r.selected?rawObject(r.selected):null;
 return <div className="chart-tip"><strong>FY {fy(r.financialYear)}</strong><span className="tip-status">{yearStatus(r)}</span><dl><div><dt>Revenue</dt><dd>{money(r.revenue.value,unit)}</dd></div><div><dt>Profit</dt><dd>{money(r.profit.value,unit)}</dd></div></dl>{r.selected&&<><div className="tip-divider"/><p>Filing {refLabel(r.selected.ref)}</p><p>Original: {rawValue(raw?.revenue)} / {rawValue(raw?.profit)} {rawValue(raw?.unit)}</p></>}{r.scenario&&<p className="warning-text">Assumed {r.scenario.assumedUnit}; not verified</p>}{r.revenue.caution&&<p>{r.revenue.caution}</p>}</div>;
}
const axis=(n:number)=>n.toLocaleString("en-IN",{maximumFractionDigits:2,maximumSignificantDigits:4});
const xTick=(label:string)=>label.startsWith("Gap")?"…":label;
const missing=(p:Point)=>!p.row||(!p.row.selected&&p.revenue===null&&p.profit===null);
function Charts({data,unit,onInspect}:{data:Point[];unit:DisplayUnit;onInspect:(index:number)=>void}) {
 const [compact,setCompact]=useState(()=>window.matchMedia("(max-width: 1150px)").matches);
 const [selectedLabel,setSelectedLabel]=useState("");
 const selected=data.find(p=>p.label===selectedLabel)?.row;
 useEffect(()=>{const m=window.matchMedia("(max-width: 1150px)");const update=()=>setCompact(m.matches);m.addEventListener("change",update);return()=>m.removeEventListener("change",update);},[]);
 const common={data,onClick:(state:{activeLabel?:string|number})=>{if(state.activeLabel!==undefined)setSelectedLabel(String(state.activeLabel));},margin:{top:12,right:compact?18:29,left:0,bottom:4},accessibilityLayer:true};
 const formatTick=(label:string)=>{const value=xTick(label);return compact&&/^\d{4}/.test(value)?value.slice(2):value;};
 const x=<XAxis dataKey="label" tickFormatter={formatTick} tick={{fontSize:11,fill:"#42566a"}} tickLine={false} axisLine={{stroke:"#d7e0e8"}} angle={compact?-35:0} textAnchor={compact?"end":"middle"} height={compact?43:30} interval={compact?"preserveStartEnd":data.length<=9?0:"preserveStartEnd"} minTickGap={5}/>;
 const y=<YAxis tick={{fontSize:11,fill:"#42566a"}} tickLine={false} axisLine={false} tickFormatter={axis} width={49} domain={["auto","auto"]}/>;
 const grid=<CartesianGrid stroke="#e7edf3" vertical={false} strokeDasharray="3 3"/>;
 const tooltip=<Tooltip content={p=><ChartTip active={p.active} payload={p.payload} unit={unit}/>} cursor={{stroke:"#c9d4e1",strokeDasharray:"4 4"}} wrapperStyle={{zIndex:5}}/>;
 return <><div className="charts-grid">
   <div className="chart-panel"><div className="chart-heading"><h3>Revenue</h3><span>₹ {unit}</span></div><div className="chart-canvas" data-testid="revenue-chart" aria-label="Revenue by financial year">
    <ResponsiveContainer width="100%" height="100%"><LineChart {...common}>{grid}{x}{y}{tooltip}<ReferenceLine y={0} stroke="#a4b5c5"/>{data.filter(missing).map(p=><ReferenceLine key={p.label} x={p.label} stroke="#94a3b8" strokeDasharray="4 4"/>)}
      <Line type="linear" dataKey="revenue" name="Revenue" stroke={navy} strokeWidth={2.7} connectNulls={false} isAnimationActive={false}
        dot={props=>{const p=props.payload as Point|undefined;if(!p||p.revenue===null||props.cx==null||props.cy==null)return <g/>;const cx=props.cx,cy=props.cy;const select=()=>setSelectedLabel(p.label);return <g style={{cursor:"pointer"}} onClick={e=>{e.stopPropagation();select();}} onPointerUp={e=>{if(e.pointerType==="touch")select();}}><circle cx={cx} cy={cy} r={12} fill="transparent"/>{flagged(p)?<><circle cx={cx} cy={cy} r={6} fill="#fff7e5" stroke={amber} strokeWidth={2.5}/><circle cx={cx} cy={cy} r={2} fill={amber}/></>:revised(p)?<rect x={cx-4} y={cy-4} width={8} height={8} fill="white" stroke={navy} strokeWidth={2}/>:<circle cx={cx} cy={cy} r={3.4} fill="white" stroke={navy} strokeWidth={2}/>}</g>;}} activeDot={false}/>
    </LineChart></ResponsiveContainer>
   </div></div>
   <div className="chart-panel"><div className="chart-heading"><h3>Profit / loss</h3><span>₹ {unit}</span></div><div className="chart-canvas" data-testid="profit-chart" aria-label="Profit and loss by financial year">
    <ResponsiveContainer width="100%" height="100%"><BarChart {...common}>{grid}{x}{y}{tooltip}<ReferenceLine y={0} stroke="#8498ab" strokeWidth={1.2}/>{data.filter(missing).map(p=><ReferenceLine key={p.label} x={p.label} stroke="#94a3b8" strokeDasharray="4 4"/>)}
       <Bar dataKey="profit" name="Profit / loss" onClick={(_entry,index)=>{const p=data[index];if(p?.row)setSelectedLabel(p.label);}} maxBarSize={31} isAnimationActive={false} radius={[3,3,0,0]}>{data.map(p=><Cell key={p.label} fill={p.profit!==null&&p.profit<0?red:green} stroke={flagged(p)?amber:revised(p)?navy:"none"} strokeWidth={flagged(p)||revised(p)?2.3:0} strokeDasharray={revised(p)?"3 2":undefined}/>)}</Bar>
     </BarChart></ResponsiveContainer>
   </div></div>
 </div><div className="chart-inspection"><label htmlFor="chart-year">Inspect a year</label><select id="chart-year" value={selectedLabel} onChange={e=>setSelectedLabel(e.target.value)}><option value="">Choose financial year</option>{data.filter(p=>p.row).map(p=><option key={p.label} value={p.label}>FY {p.label}</option>)}</select><span className="muted small">Tap a chart point or choose a year for exact figures.</span></div>{selected&&<div className="chart-selected" role="status" data-testid="chart-selected"><div><strong>FY {fy(selected.financialYear)}</strong><span className="pill neutral">{yearStatus(selected)}</span></div><div className="chart-selected-values"><span>Revenue <strong>{money(selected.revenue.value,unit)}</strong></span><span>Profit / loss <strong className={moneyTone(selected.profit.value)}>{money(selected.profit.value,unit)}</strong></span></div>{selected.selected?<><p>Original: {rawValue(rawObject(selected.selected).revenue)} / {rawValue(rawObject(selected.selected).profit)} {rawValue(rawObject(selected.selected).unit)}</p><RefList refs={[selected.selected.ref]} onInspect={onInspect}/></>:<p>Accounts unavailable; no estimate.</p>}</div>}</>;
}
function FinancialTable({rows,unit,onInspect,onGrowth}:{rows:readonly FinancialYearView[];unit:DisplayUnit;onInspect:(index:number)=>void;onGrowth:(year:string)=>void}) {
 return <div className="table-holder"><table className="financial-table"><caption className="sr-only">Financial performance by FY in INR {unit}; missing data displayed as unavailable.</caption><thead><tr><th scope="col">Financial year</th><th scope="col">Revenue</th><th scope="col">Profit / loss</th><th scope="col" className="wide-col">Revenue YoY</th><th scope="col" className="wide-col">Margin</th><th scope="col" className="wide-col">Status</th></tr></thead><tbody>{rows.map(r=><tr key={r.financialYear} className={r.scenario||r.revenue.caution?.includes("unusual")?"flagged-row":!r.selected?"missing-row":""}>
 <th scope="row">{r.selected?<button onClick={()=>onInspect(r.selected!.ref.index)} className="row-link">{fy(r.financialYear)} <FileText size={12}/></button>:fy(r.financialYear)}<span className="mobile-only table-status">{yearStatus(r)}</span></th>
 <td title={r.revenue.value===null?unavailableReason(r.revenue):r.revenue.caution}><span>{money(r.revenue.value,unit)}</span><span className="mobile-only table-status">{growthAffected(r)&&r.revenueGrowth.value!==null?<button className="table-growth" onClick={()=>onGrowth(r.financialYear)}>YoY flagged · review</button>:<>YoY {percent(r.revenueGrowth,true)}{r.revenueGrowth.caution?" *":""}</>}</span></td><td className={moneyTone(r.profit.value)} title={r.profit.value===null?unavailableReason(r.profit):r.profit.caution}><span>{money(r.profit.value,unit)}</span><span className="mobile-only table-status">Margin {percent(r.profitMargin)}</span></td>
 <td className="wide-col" title={r.revenueGrowth.caution??(r.revenueGrowth.value===null?unavailableReason(r.revenueGrowth):undefined)}>{growthAffected(r)&&r.revenueGrowth.value!==null?<button className="table-growth" onClick={()=>onGrowth(r.financialYear)}>Flagged · review</button>:<>{percent(r.revenueGrowth,true)}{r.revenueGrowth.caution&&<span className="warning-text"> *</span>}</>}</td>
 <td className="wide-col">{percent(r.profitMargin)}</td><td className="wide-col"><span className="text-status">{yearStatus(r)}</span></td></tr>)}</tbody></table>
 <p className="table-note">— means unavailable, not zero. * Growth has a comparability caution. Select “Flagged · review” to inspect the calculation, or a filing year to see its source.</p></div>;
}

export function Financial({view,unit,onInspect,onGrowth}:{view:StoryView;unit:DisplayUnit;onInspect:(index:number)=>void;onGrowth:(year:string)=>void}) {
 const [mode,setMode]=useState<"chart"|"table">("chart");
 const [offset,setOffset]=useState(0);
 const end=Math.max(0,view.years.length-offset),start=Math.max(0,end-12);
 const rows=view.years.slice(start,end);
 const data=useMemo(()=>points(rows,unit),[rows,unit]);
 const available=rows.some(y=>y.revenue.value!==null||y.profit.value!==null);
 const flaggedRows=rows.filter(y=>y.scenario||y.revenue.caution?.includes("unusual"));
 const missingRows=rows.filter(y=>!y.selected);
 return <section id="financials" className="section-panel" aria-labelledby="financial-heading">
   <div className="section-heading"><div><h2 id="financial-heading">Financial performance</h2><p>Revenue and reported profit by financial year, not filing date.</p></div><div className="segment" aria-label="Financial view"><button aria-pressed={mode==="chart"} onClick={()=>setMode("chart")}><ChartNoAxesCombined size={16}/> Chart</button><button aria-pressed={mode==="table"} onClick={()=>setMode("table")}><Table2 size={16}/> Table</button></div></div>
   {view.years.length>12&&<div className="range-controls"><button className="button secondary compact" disabled={start===0} onClick={()=>setOffset(v=>v+12)}><ChevronLeft size={15}/>Earlier</button><span>Years {start+1}–{end} of {view.years.length}</span><button className="button secondary compact" disabled={offset===0} onClick={()=>setOffset(v=>Math.max(0,v-12))}>Later<ChevronRight size={15}/></button></div>}
   {mode==="chart"&&available?<><Charts data={data} unit={unit} onInspect={onInspect}/><div className="chart-legend"><span><i className="legend-line"/>Revenue</span><span><i className="legend-box green"/>Profit</span><span><i className="legend-box red"/>Loss</span><span><i className="legend-ring"/>Flagged / assumed</span><span><i className="legend-square"/>Revised</span><span><i className="legend-dash"/>Unavailable</span></div></>: mode==="table"&&rows.length?<FinancialTable rows={rows} unit={unit} onInspect={onInspect} onGrowth={onGrowth}/>:<div className="empty-state"><ChartNoAxesCombined size={30}/><h3>No financial values available</h3><p>Corporate records can still be reviewed in the journey and source sections.</p></div>}
   {flaggedRows.length>0&&<div className="financial-note warning-note"><AlertTriangle size={17}/><div><strong>Interpret with care · {flaggedRows.slice(0,4).map(y=>fy(y.financialYear)).join(", ")}{flaggedRows.length>4?" and more":""}</strong><p>{flaggedRows.some(y=>y.scenario)?"The selected hypothetical unit is applied throughout the report. Original values are retained.":"Unusual reported values remain unchanged. Growth comparisons involving flagged figures require review."}</p><RefList refs={flaggedRows.flatMap(y=>y.revenue.refs)} onInspect={onInspect}/></div></div>}
   {missingRows.length>0&&<p className="missing-caption">Unavailable periods: {missingRows.slice(0,5).map(y=>fy(y.financialYear)).join(", ")}{missingRows.length>5?" and others":""}. Missing values are not estimated or shown as zero.</p>}
   {mode==="chart"&&available&&<button className="text-button table-alternative" onClick={()=>setMode("table")}>View exact values and source filings <ChevronRight size={14}/></button>}
 </section>;
}
