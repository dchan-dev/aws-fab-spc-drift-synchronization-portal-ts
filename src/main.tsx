import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

type Action = 'RELEASE' | 'WATCH' | 'HOLD REVIEW' | 'GOLDEN WAFER' | 'ROUTE LIMIT' | 'RUN SPC' | 'APC GUARD';

type Tool = {
  name: string;
  layer: string;
  symptom: string;
  risk: number;
  blind: number;
  tmg: number;
  slope: number;
  fleet: number;
  resid: number;
  action: Action;
  series: number[];
};

type FdcMap = {
  name: string;
  x: string;
  y: string;
  risk: string;
  rule: string;
};

type RunbookStep = [when: string, title: string, body: string];
type Tab = 'OVERVIEW' | 'LIVE RISK BOARD' | 'FDC HEALTH-LINK' | 'DYNAMIC MATCHING' | 'YIELD TRIAGE' | 'RUNBOOK';
type SortKey = 'risk' | 'blind' | 'tmg' | 'slope' | 'fleet' | 'resid';
type RiskTone = 'pass' | 'warn' | 'danger';

const initialTools: Tool[] = [
  { name: 'CDSEM-01', layer: 'Gate ADI', symptom: 'Stable master, production anchor', risk: 18, blind: 1.2, tmg: 0.12, slope: 1.000, fleet: 0.4, resid: 0.08, action: 'RELEASE', series: [0.02,0.01,0.03,0.01,0.02,0.00,0.01,0.02,0.01,0.02] },
  { name: 'CDSEM-02', layer: 'Gate AEI', symptom: 'Emission current ramp, small mean offset', risk: 64, blind: 5.8, tmg: 0.18, slope: 1.012, fleet: 1.8, resid: 0.14, action: 'WATCH', series: [0.02,0.04,0.05,0.08,0.10,0.12,0.14,0.16,0.17,0.18] },
  { name: 'CDSEM-03', layer: 'Fin dense CD', symptom: 'Deflector DAC wobble, slope mismatch', risk: 91, blind: 7.4, tmg: 0.23, slope: 1.031, fleet: 3.2, resid: 0.16, action: 'HOLD REVIEW', series: [0.02,0.03,0.06,0.05,0.08,0.12,0.16,0.20,0.22,0.24] },
  { name: 'CDSEM-04', layer: 'M1 monitor', symptom: 'Non-critical layer, normal fleet', risk: 28, blind: 2.9, tmg: 0.14, slope: 0.995, fleet: 0.8, resid: 0.10, action: 'RELEASE', series: [0.01,0.02,0.01,0.03,0.02,0.04,0.03,0.04,0.05,0.04] },
  { name: 'CDSEM-05', layer: 'Contact/Via', symptom: 'Vacuum slow degradation, residual rising', risk: 76, blind: 6.9, tmg: 0.19, slope: 1.006, fleet: 2.4, resid: 0.21, action: 'GOLDEN WAFER', series: [0.02,0.01,0.04,0.06,0.08,0.10,0.12,0.13,0.16,0.18] },
  { name: 'CDSEM-06', layer: 'Overlay support', symptom: 'Vibration burst after facility event', risk: 72, blind: 4.3, tmg: 0.17, slope: 0.989, fleet: 2.2, resid: 0.19, action: 'ROUTE LIMIT', series: [0.01,0.00,0.03,0.02,0.12,0.03,0.13,0.05,0.15,0.06] },
  { name: 'CDSEM-07', layer: 'Gate ADI backup', symptom: 'Matching range close to limit', risk: 49, blind: 3.8, tmg: 0.16, slope: 1.018, fleet: 1.5, resid: 0.13, action: 'WATCH', series: [0.01,0.03,0.02,0.04,0.06,0.07,0.08,0.10,0.11,0.12] },
  { name: 'CDSEM-08', layer: 'Hard mask', symptom: 'Master candidate, low residual', risk: 15, blind: 0.8, tmg: 0.10, slope: 0.999, fleet: 0.3, resid: 0.07, action: 'RELEASE', series: [0.00,0.01,0.01,0.00,0.02,0.01,0.02,0.01,0.02,0.01] },
  { name: 'CDSEM-09', layer: 'Poly monitor', symptom: 'SPC age high but FDC clean', risk: 38, blind: 9.5, tmg: 0.15, slope: 1.004, fleet: 1.0, resid: 0.11, action: 'RUN SPC', series: [0.01,0.02,0.02,0.03,0.03,0.04,0.05,0.05,0.06,0.06] },
  { name: 'CDSEM-10', layer: 'Risk ramp product', symptom: 'Yield-loss watch lots routed here', risk: 82, blind: 6.2, tmg: 0.21, slope: 0.976, fleet: 2.9, resid: 0.17, action: 'APC GUARD', series: [0.02,0.04,0.07,0.09,0.11,0.13,0.15,0.18,0.20,0.23] }
];

const fdc: FdcMap[] = [
  { name: 'Gun Vacuum', x: 'Gun chamber vacuum / Torr', y: 'Residual 3 sigma and TMP rise', risk: 'False alarms and random CD noise', rule: 'If vacuum degrades while residual 3 sigma rises, tighten TMG UCL and schedule golden wafer.' },
  { name: 'Emission Current', x: 'Extraction voltage / emission current', y: 'Mean Offset step jump', risk: 'APC receives biased CD and corrects etch in wrong direction', rule: 'If emission slope changes for 3 lots, trigger virtual OOC before next SPC.' },
  { name: 'Deflector DAC', x: 'Deflector linearity / DAC stability', y: 'Mandel Slope moves away from 1', risk: 'Dense/isolated feature bias and window narrowing', rule: 'If slope <0.98 or >1.02, hold critical layers and request linearity calibration.' },
  { name: 'Stage Vibration', x: 'Stage vibration / facility vibration mG', y: 'Site-to-Site Delta Max-Min expands', risk: 'Wafer center/edge false variation and local yield signature mask', rule: 'If residual and site range rise after vibration burst, route away from tight CD layers.' }
];

const runbook: RunbookStep[] = [
  ['Day 0', 'Select POC scope', 'Pick one critical Gate/Fin layer, one product family, and 3-5 CD-SEM tools with known route history.'],
  ['Day 1', 'Extract one month data', 'Export FDC sensor history, SPC/golden wafer results, product CD lot data, APC feedback, route history, and yield-watch events.'],
  ['Day 2', 'Build metric layer', 'Compute TMG/TMP, Mandel Slope, residual 3 sigma, site-to-site range, fleet mean, fleet sigma, and blind-window duration.'],
  ['Day 3', 'Train health-link model', 'Correlate FDC features with metrology metrics. Start with correlation matrix and regression; promote to anomaly model if validated.'],
  ['Day 4', 'Define advisory rules', 'Set watch/hold/downgrade/APC guard logic with PE, PIE, EE, YEE, and module owner approval.'],
  ['Day 5', 'Shadow run', 'Run portal in advisory-only mode. Compare its warnings against actual SPC/YMS events and missed drift cases.'],
  ['Week 2', 'Pilot interlock review', 'Allow human-approved route limit or golden-wafer request when virtual TMG or fleet deviation exceeds thresholds.'],
  ['Week 4', 'Production hardening', 'Add audit trails, model monitoring, role-based access, governed data products, and KPI tracking for prevented yield loss.']
];

const tabs: Tab[] = ['OVERVIEW', 'LIVE RISK BOARD', 'FDC HEALTH-LINK', 'DYNAMIC MATCHING', 'YIELD TRIAGE', 'RUNBOOK'];
const heroChips = ['SPC BLIND WINDOW', 'DYNAMIC TOOL MATCHING', 'FDC HEALTH-LINK', 'FLEET MEAN', 'TMG <= TARGET CD x 10%', 'SLOPE 0.98-1.02', 'AMAZON TIMESTREAM', 'AWS DATAZONE', 'SAGEMAKER AI'];
const safetyChips = ['NO AUTONOMOUS EQUIPMENT COMMANDS', 'HUMAN REVIEW', 'DISPATCH ADVISORY', 'YIELD-LOSS WATCH'];
const sorters: Array<[SortKey, string]> = [['risk', 'Risk'], ['blind', 'Blind Window'], ['tmg', 'TMG'], ['slope', 'Slope'], ['fleet', 'Fleet sigma'], ['resid', 'Residual']];

const fmt = (n: number, d = 1): string => Number(n).toFixed(d);
const riskClass = (r: number): RiskTone => r >= 80 ? 'danger' : r >= 55 ? 'warn' : 'pass';
const statusText = (tool: Tool): string => tool.risk >= 80 ? 'HOLD CANDIDATE' : tool.risk >= 55 ? 'WATCH / REVIEW' : 'NORMAL RELEASE';
const hktTime = (date: Date): string => new Intl.DateTimeFormat('en-HK', { timeZone: 'Asia/Hong_Kong', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(date);

type SparklineProps = { data: number[]; width?: number; height?: number; color?: string };
function Sparkline({ data, width = 130, height = 38, color = '#35d5ff' }: SparklineProps) {
  const min = Math.min(...data, 0);
  const max = Math.max(...data, 0.24);
  const points = data.map((v, i) => {
    const x = (i / Math.max(1, data.length - 1)) * width;
    const y = height - ((v - min) / (max - min || 1)) * (height - 6) - 3;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return <svg className="spark" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="DeltaMean sparkline"><polyline points={points} fill="none" stroke={color} strokeWidth="2"/><line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke="#49657c" strokeDasharray="4 4"/></svg>;
}

function LargeLineChart({ data }: { data: number[] }) {
  const width = 620;
  const height = 188;
  const pad = 22;
  const min = Math.min(...data, -0.02);
  const max = Math.max(...data, 0.26);
  const xFor = (i: number): number => pad + (i / Math.max(1, data.length - 1)) * (width - pad * 2);
  const yFor = (v: number): number => height - pad - ((v - min) / (max - min || 1)) * (height - pad * 2);
  const points = data.map((v, i) => `${xFor(i)},${yFor(v)}`).join(' ');
  return <svg className="big-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Expanded DeltaMean trajectory chart">
    <defs><linearGradient id="lineGlow" x1="0" x2="1"><stop stopColor="#35d5ff"/><stop offset="1" stopColor="#ffd166"/></linearGradient></defs>
    {[0,1,2,3].map(i => <line key={i} x1={pad} x2={width - pad} y1={pad + i * (height - pad * 2) / 3} y2={pad + i * (height - pad * 2) / 3} stroke="#183149"/>)}
    {[0,1,2,3,4,5].map(i => <line key={`v${i}`} y1={pad} y2={height - pad} x1={pad + i * (width - pad * 2) / 5} x2={pad + i * (width - pad * 2) / 5} stroke="#13283d"/>)}
    <line x1={pad} x2={width - pad} y1={yFor(0.18)} y2={yFor(0.18)} stroke="#ff5b6e" strokeDasharray="6 6"/>
    <polyline points={points} fill="none" stroke="url(#lineGlow)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round"/>
    {data.map((v, i) => <circle key={i} cx={xFor(i)} cy={yFor(v)} r="4" fill={v > 0.18 ? '#ff5b6e' : '#35d5ff'} />)}
    <text x={pad} y={18} fill="#88a7bf" fontSize="11">DeltaMean nm trajectory / advisory threshold line</text>
  </svg>;
}

function FleetBars({ tools }: { tools: Tool[] }) {
  const width = 650;
  const height = 250;
  const pad = 34;
  const max = 3.5;
  const barW = (width - pad * 2) / tools.length - 8;
  return <svg className="big-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Fleet deviation sigma bar chart">
    <line x1={pad} x2={width - pad} y1={height - pad - (2 / max) * (height - pad * 2)} y2={height - pad - (2 / max) * (height - pad * 2)} stroke="#ffd166" strokeDasharray="5 5"/>
    <line x1={pad} x2={width - pad} y1={height - pad - (3 / max) * (height - pad * 2)} y2={height - pad - (3 / max) * (height - pad * 2)} stroke="#ff5b6e" strokeDasharray="5 5"/>
    <text x={pad} y={height - pad - (2 / max) * (height - pad * 2) - 6} fill="#ffd166" fontSize="11">WATCH &gt;2 sigma</text>
    <text x={pad} y={height - pad - (3 / max) * (height - pad * 2) - 6} fill="#ff5b6e" fontSize="11">HOLD &gt;3 sigma</text>
    {tools.map((t, i) => {
      const h = (Math.min(t.fleet, max) / max) * (height - pad * 2);
      const x = pad + i * ((width - pad * 2) / tools.length) + 4;
      const y = height - pad - h;
      const fill = t.fleet > 3 ? '#ff5b6e' : t.fleet > 2 ? '#ffd166' : '#43f28f';
      return <g key={t.name}><rect x={x} y={y} width={barW} height={h} fill={fill} opacity="0.85"/><text transform={`translate(${x + barW / 2} ${height - 8}) rotate(-34)`} textAnchor="end" fill="#88a7bf" fontSize="10">{t.name}</text></g>;
    })}
  </svg>;
}

function Header({ clock }: { clock: Date }) {
  return <header className="topbar" id="top">
    <div className="brand"><div className="aws-logo" aria-label="AWS logo block">AWS</div><div><h1>FAB SPC DRIFT SYNCHRONIZATION PORTAL</h1><p>CD-SEM / FDC / TMG / FLEET MEAN / DYNAMIC CONTROL LIMITS / YIELD-LOSS WATCH</p></div></div>
    <div className="clock"><span>LIVE HKT</span><strong>{hktTime(clock)}</strong></div>
  </header>;
}

function Hero() {
  return <section className="hero">
    <div className="hero-copy card">
      <p className="eyebrow">Factory Automation Portal</p>
      <h2>SPC Frequency / Mass Production Sync</h2>
      <p className="subhead">Advisory dashboard that aligns routine SPC cadence with mass-production drift signals from CD-SEM metrology, fleet health, FDC symptoms, and yield-loss watch queues.</p>
      <div className="chip-row">{heroChips.map(c => <span className="chip" key={c}>{c}</span>)}</div>
    </div>
    <aside className="mission card">
      <p className="eyebrow">Portal Mission</p>
      <h3>Close the blind window between routine SPC and real mass production.</h3>
      <p>Use validated metrics to highlight metrology risk before long SPC gaps turn into dispatch, APC, or yield-loss exposure. Recommendations remain reviewable and advisory-only.</p>
      <div className="chip-row compact">{safetyChips.map(c => <span className="chip safety" key={c}>{c}</span>)}</div>
    </aside>
  </section>;
}

function KPIStrip({ tools }: { tools: Tool[] }) {
  const avgBlind = tools.reduce((a, t) => a + t.blind, 0) / tools.length;
  const fleetRisk = tools.filter(t => t.fleet > 2).length;
  const yieldWatch = tools.filter(t => t.action.includes('HOLD') || t.action.includes('APC') || t.action.includes('GOLDEN')).length;
  const cards: Array<[string, string | number, string]> = [
    ['Tools Watched', tools.length, 'CD-SEM fleet'],
    ['SPC Blind Window average', `${fmt(avgBlind, 1)}h`, 'last SPC age'],
    ['Fleet OOC Risk count', fleetRisk, '>2 sigma'],
    ['FDC Health Links', fdc.length, 'symptom maps'],
    ['Dynamic Limits', 'ON', 'TMG/TMP guarded'],
    ['Yield Watch Lots', yieldWatch, 'needs triage']
  ];
  return <section className="kpi-strip">{cards.map(([label, value, meta]) => <div className="kpi card" key={label}><span>{label}</span><strong>{value}</strong><em>{meta}</em></div>)}</section>;
}

function InfoCard({ title, body }: { title: string; body: string }) {
  return <div className="card info"><h3>{title}</h3><p>{body}</p></div>;
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return <main className="panel"><div className="section-head"><span>ACTIVE PANEL</span><h2>{title}</h2></div>{children}</main>;
}

function RiskBadge({ risk }: { risk: number }) {
  const cls = riskClass(risk);
  const value = Math.round(risk);
  return <span className={`risk ${cls}`} aria-label={`Risk ${value}, status ${cls}`}>{value}<em>{cls.toUpperCase()}</em></span>;
}

function Overview() {
  return <Panel title="Control Loop for SPC Frequency Mismatch">
    <div className="grid three">
      <InfoCard title="Detect Blind-Window Drift" body="Measure time since last SPC against lot movement, route exposure, FDC symptom changes, and product criticality." />
      <InfoCard title="Convert FDC into Metrology Risk" body="Translate vacuum, emission-current, deflector, and vibration signals into virtual TMG/TMP, residual, slope, and site-range risk." />
      <InfoCard title="Protect Dispatch and APC" body="Recommend route limit, golden wafer, RUN SPC, APC guard, or hold review only after evidence is visible to owners." />
    </div>
    <div className="grid two">
      <div className="card"><h3>AWS Data Plane</h3><ul className="dense-list"><li>AWS IoT SiteWise for equipment telemetry</li><li>Amazon Timestream for high-frequency series</li><li>AWS Glue for ETL and catalog tasks</li><li>Lake Formation for governed data lake controls</li><li>AWS DataZone for discoverable fab data products</li><li>Amazon SageMaker AI for validated health-link models</li><li>Amazon Bedrock/AgentCore for governed assistant workflow</li></ul></div>
      <div className="card"><h3>Decision Boundaries</h3><pre>{`TMG_UCL = Target_CD x 10%\nMandel_Slope = 0.98 to 1.02\nSite_to_Site_Range <= 0.30 nm\nResidual_3Sigma <= 0.18 nm\nFleet_Deviation_WARN > 2 sigma from Fleet Mean\nFleet_Deviation_HOLD > 3 sigma from Fleet Mean\nShift Rule = 7 consecutive DeltaMean same side of CL\nTrend Rule = 6 consecutive DeltaMean rising/falling`}</pre></div>
    </div>
  </Panel>;
}

type LiveRiskBoardProps = {
  tools: Tool[];
  query: string;
  setQuery: React.Dispatch<React.SetStateAction<string>>;
  sortKey: SortKey;
  setSortKey: React.Dispatch<React.SetStateAction<SortKey>>;
  expanded: string | null;
  setExpanded: React.Dispatch<React.SetStateAction<string | null>>;
};

function LiveRiskBoard({ tools, query, setQuery, sortKey, setSortKey, expanded, setExpanded }: LiveRiskBoardProps) {
  const filtered = useMemo(() => tools
    .filter(t => `${t.name} ${t.layer} ${t.symptom}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => Math.abs(b[sortKey]) - Math.abs(a[sortKey])), [tools, query, sortKey]);
  const summary: Array<[string, string]> = [['SPC AGE', `${fmt(Math.max(...tools.map(t => t.blind)), 1)}h max`], ['FDC WARN', `${tools.filter(t => t.risk >= 55).length} tools`], ['FLEET OOC', `${tools.filter(t => t.fleet > 2).length} tools`], ['APC GUARD', `${tools.filter(t => t.action.includes('APC')).length} route`]];
  return <Panel title="Live Risk Board">
    <div className="mini-row">{summary.map(s => <div className="mini card" key={s[0]}><span>{s[0]}</span><strong>{s[1]}</strong></div>)}</div>
    <div className="toolbar card"><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by tool, layer, or symptom" aria-label="Search tools by name, layer, or symptom"/><div className="sorts">{sorters.map(([key, label]) => <button key={key} className={sortKey === key ? 'active' : ''} onClick={() => setSortKey(key)}>Sort: {label}</button>)}</div></div>
    <div className="risk-table card">
      <div className="thead"><span>Rank</span><span>CD-SEM / Layer</span><span>Risk</span><span>Blind</span><span>TMG</span><span>Slope</span><span>Fleet sigma</span><span>Action</span></div>
      {filtered.map((t, i) => <div className="tool-block" key={t.name}>
        <div className="trow">
          <span data-label="Rank">#{i + 1}</span><span data-label="CD-SEM / Layer"><b>{t.name}</b><small>{t.layer}<br/>{t.symptom}</small><Sparkline data={t.series} color={t.risk >= 80 ? '#ff5b6e' : t.risk >= 55 ? '#ffd166' : '#43f28f'} /></span><span data-label="Risk"><RiskBadge risk={t.risk}/></span><span data-label="Blind">{fmt(t.blind, 1)}h</span><span data-label="TMG">{fmt(t.tmg, 2)} nm</span><span data-label="Slope">{fmt(t.slope, 3)}</span><span data-label="Fleet sigma">{fmt(t.fleet, 1)}σ</span><span data-label="Action"><button className="action-btn" onClick={() => setExpanded(expanded === t.name ? null : t.name)} aria-expanded={expanded === t.name} aria-label={`${expanded === t.name ? 'Collapse' : 'Expand'} evidence detail for ${t.name}`}>{expanded === t.name ? 'Hide' : t.action}</button></span>
        </div>
        {expanded === t.name && <div className="detail"><LargeLineChart data={t.series}/><div className="metric-grid">{[['Status', statusText(t)], ['TMG vs UCL', `${fmt(t.tmg, 2)} / 0.20 nm`], ['Slope', fmt(t.slope, 3)], ['Fleet sigma', `${fmt(t.fleet, 1)}σ`], ['Residual 3 sigma', `${fmt(t.resid, 2)} nm`], ['Blind Window', `${fmt(t.blind, 1)}h`], ['Recommended', t.action], ['Evidence', t.symptom]].map(([k, v]) => <div className="metric" key={k}><span>{k}</span><strong>{v}</strong></div>)}</div></div>}
      </div>)}
    </div>
  </Panel>;
}

function FDCHealth() {
  return <Panel title="FDC Health-Link Matrix">
    <div className="grid four">{fdc.map(item => <div className="card fdc-card" key={item.name}><h3>{item.name}</h3><p><b>Hardware symptom:</b> {item.x}</p><p><b>Metrology impact:</b> {item.y}</p><p><b>Yield risk:</b> {item.risk}</p><p className="rule">{item.rule}</p></div>)}</div>
    <div className="grid two"><div className="card"><h3>Dynamic Interlock Pattern</h3><pre>{`IF FDC symptom increases\nAND virtual TMG/TMP crosses advisory UCL\nAND blind window > route threshold\nTHEN recommend: WATCH, RUN SPC, GOLDEN WAFER, ROUTE LIMIT, HOLD REVIEW, or APC GUARD\nREQUIRE: human review and fab approval`}</pre></div><div className="card"><h3>Virtual TMG Indicator</h3><p>Virtual TMG estimates tool-matching gap from FDC health and recent CD behavior before the next routine SPC point appears. It is a warning indicator for review, not an equipment-command trigger.</p></div></div>
  </Panel>;
}

function DynamicMatching({ tools }: { tools: Tool[] }) {
  return <Panel title="Dynamic Tool Matching and Fleet SPC">
    <div className="grid three"><InfoCard title="Fleet Mean Guardrail" body="Compare each tool's latest DeltaMean against fleet center and flag watch above 2 sigma or hold-candidate above 3 sigma."/><InfoCard title="Master-Slave Anchor" body="Protect the stable master CD-SEM and require human-approved anchor changes when matching degrades."/><InfoCard title="Multi-CD Linearity" body="Use slope bounds of 0.98 to 1.02 to preserve dense/isolated feature transfer across products."/></div>
    <div className="grid two"><div className="card wide-chart"><h3>Fleet Deviation Sigma</h3><FleetBars tools={tools}/></div><div className="card"><h3>Escalation Rules</h3><ul className="dense-list"><li>Watch when fleet deviation exceeds 2 sigma.</li><li>Hold-review candidate when fleet deviation exceeds 3 sigma on critical layer.</li><li>Request golden wafer if virtual TMG and residual both rise.</li><li>Apply APC guard only as recommendation for owner approval.</li><li>Do not change equipment state from the portal.</li></ul></div></div>
  </Panel>;
}

function YieldTriage() {
  return <Panel title="Yield Loss Metrology Triage">
    <div className="grid three"><InfoCard title="TMG Matrix Check" body="Check Target CD x 10% UCL, tool-to-master gap, current layer criticality, and route history."/><InfoCard title="Waveform Profile Review" body="Review profile drift, noise bursts, vacuum/emission indicators, vibration context, and sample recipe changes."/><InfoCard title="Fleet Backtrace" body="Backtrace affected lots to CD-SEM tool, layer, timestamp, FDC symptom, and fleet mean at measurement time."/></div>
    <div className="grid two"><div className="card"><h3>Evidence Pack Generated for Review</h3><pre>{`lot_route.csv\ncd_delta_mean_series.json\nfdc_symptom_windows.parquet\nfleet_mean_snapshot.json\nvirtual_tmg_scorecard.md\nyield_watch_correlation.md\naudit_recommendation.txt`}</pre></div><div className="card"><h3>Typical Root Cause Hints</h3><ul className="dense-list"><li>Emission current step jump can bias CD and APC feedback.</li><li>Deflector DAC wobble often appears as Mandel Slope mismatch.</li><li>Vacuum degradation can elevate residual 3 sigma before SPC catches up.</li><li>Facility vibration can expand site-to-site range and mask local signatures.</li></ul></div></div>
  </Panel>;
}

function Runbook() {
  return <Panel title="Implementation Runbook">
    <div className="timeline">{runbook.map(([when, title, body]) => <div className="step card" key={when}><span>{when}</span><h3>{title}</h3><p>{body}</p></div>)}</div>
    <div className="grid two"><div className="card"><h3>Promotion Gate</h3><p>Promote only after shadow-run precision/recall, owner approval, model monitoring, audit trail, RBAC, and governed data products are in place.</p></div><div className="card"><h3>Production Backlog</h3><p>Add validation dashboards, shift handoff summaries, lot-level evidence packs, model drift alarms, and integration with fab approval workflows.</p></div></div>
  </Panel>;
}

function Sop() {
  return <section className="sop card"><h2>SOP of Using Portal</h2><ol><li>Start on Overview to understand SPC blind-window drift, FDC-to-metrology risk conversion, and dispatch/APC protection.</li><li>Review KPI strip: Fleet OOC Risk, SPC Blind Window average, and Yield Watch Lots first.</li><li>Open Live Risk Board. Search a tool, layer, or symptom. Sort by Risk, Blind Window, TMG, Slope, Fleet sigma, or Residual.</li><li>Expand high-risk rows and review Status, TMG vs UCL, Slope, Fleet sigma, Residual, Blind Window, recommendation, and DeltaMean trajectory.</li><li>Use FDC Health-Link Matrix before recommending a lot hold or golden wafer check.</li><li>Use Dynamic Matching for fleet mean, master anchor, and multi-CD linearity rules.</li><li>Use Yield Triage before changing process settings or APC feedback.</li><li>Use Runbook for POC, extraction, modeling, advisory rules, shadow run, pilot, and hardening.</li><li>Treat all output as advisory only.</li><li>Replace fixture data with validated fab data before operational use.</li></ol></section>;
}

function App() {
  const [active, setActive] = useState<Tab>('OVERVIEW');
  const [query, setQuery] = useState<string>('');
  const [sortKey, setSortKey] = useState<SortKey>('risk');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [clock, setClock] = useState<Date>(new Date());
  const [tools, setTools] = useState<Tool[]>(initialTools);

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let tick = 0;
    const id = window.setInterval(() => {
      tick += 1;
      setTools(prev => prev.map((t, i) => {
        const wave = Math.sin((tick + i) * 0.7);
        const risk = Math.max(5, Math.min(99, t.risk + wave * 1.7));
        const blind = Math.max(0.2, t.blind + 0.05 + wave * 0.03);
        const last = Math.max(0, Math.min(0.28, t.series[t.series.length - 1] + wave * 0.006));
        return { ...t, risk, blind, series: [...t.series.slice(1), Number(last.toFixed(3))] };
      }));
    }, 5000);
    return () => window.clearInterval(id);
  }, []);

  return <div className="app-shell">
    <Header clock={clock}/>
    <Hero/>
    <KPIStrip tools={tools}/>
    <nav className="tabs card" aria-label="Portal panels">{tabs.map(tab => <button key={tab} className={active === tab ? 'active' : ''} onClick={() => setActive(tab)}>{tab}</button>)}</nav>
    {active === 'OVERVIEW' && <Overview/>}
    {active === 'LIVE RISK BOARD' && <LiveRiskBoard tools={tools} query={query} setQuery={setQuery} sortKey={sortKey} setSortKey={setSortKey} expanded={expanded} setExpanded={setExpanded}/>} 
    {active === 'FDC HEALTH-LINK' && <FDCHealth/>}
    {active === 'DYNAMIC MATCHING' && <DynamicMatching tools={tools}/>} 
    {active === 'YIELD TRIAGE' && <YieldTriage/>}
    {active === 'RUNBOOK' && <Runbook/>}
    <Sop/>
    <footer><p>Fab portal: advisory only. It does not autonomously command equipment, change tool state, or bypass fab approval. Replace sample data with validated fab data before operational use.</p><a href="#top">#SPC-SYNC</a></footer>
  </div>;
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root was not found.');
}

createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
