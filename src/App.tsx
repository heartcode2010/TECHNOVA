import { useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowRight, ArrowUpRight, BookOpen, BriefcaseBusiness, Check,
  ChevronRight, CircleHelp, ClipboardList, GraduationCap, LayoutDashboard,
  Link2, LockKeyhole, Menu, Plus, Search, ShieldAlert, ShieldCheck,
  Smartphone, Trash2, Wrench, X, Zap
} from 'lucide-react';

type Section = 'Home' | 'ScamShield' | 'Academy' | 'FixIt' | 'Build' | 'Earn' | 'Profile';
type Scan = { id: string; input: string; score: number; level: string; reasons: string[]; date: string };
type Project = { id: string; title: string; description: string; stack: string; url: string };
type Opportunity = { id: string; title: string; organisation: string; deadline: string; status: string; link: string };
const nav: { id: Section; label: string; icon: any; group: string }[] = [
  { id: 'Home', label: 'Overview', icon: LayoutDashboard, group: 'WORKSPACE' },
  { id: 'ScamShield', label: 'ScamShield', icon: ShieldCheck, group: 'PROTECT' },
  { id: 'Academy', label: 'Cyber Academy', icon: GraduationCap, group: 'LEARN' },
  { id: 'FixIt', label: 'FixIt Support', icon: Wrench, group: 'TOOLS' },
  { id: 'Build', label: 'My Projects', icon: BriefcaseBusiness, group: 'BUILD' },
  { id: 'Earn', label: 'Opportunity Tracker', icon: Zap, group: 'EARN' },
  { id: 'Profile', label: 'Profile & Settings', icon: Activity, group: 'ACCOUNT' },
];
const lessons = [
  { id: 'phishing', level: 'FOUNDATION', title: 'Recognising phishing and social engineering', time: '12 min', body: 'Phishing is a deception technique that tries to make you reveal credentials, transfer money, install malware or open a harmful link. The message may arrive by SMS, email, WhatsApp, social media or a phone call. Attackers often imitate banks, delivery companies, schools, employers and people you trust.', points: ['Check the sender and the actual destination of links—not just the displayed name.', 'Urgency, secrecy, threats and unexpected rewards are pressure tactics.', 'Never share an OTP, PIN, password or recovery code with anyone.', 'Verify payment requests through a separate, known contact channel.'], question: 'A caller claims to be from your bank and asks you to read out an OTP to stop a suspicious transfer. What should you do?', options: ['Read the OTP if they know your name', 'End the call and contact the bank using its official app or number', 'Ask them to call back later'], answer: 1, explain: 'An OTP authorises an action. A legitimate support agent should not ask you to disclose it.' },
  { id: 'passwords', level: 'FOUNDATION', title: 'Passwords, passkeys and multi-factor security', time: '10 min', body: 'A strong account defence is layered. Use a unique password for every important account, store it in a reputable password manager, enable multi-factor authentication and protect the email account used for recovery. Reusing one password means one breach can expose several accounts.', points: ['Use long, unique passwords; do not recycle your school or banking password.', 'Prefer passkeys or authenticator-based MFA where available.', 'Save recovery codes somewhere private and offline.', 'Treat unexpected MFA prompts as a warning—deny them and change your password.'], question: 'Why is reusing the same password across accounts risky?', options: ['It makes passwords harder to type', 'One breached service can expose your other accounts', 'It prevents MFA from working'], answer: 1, explain: 'Credential stuffing uses leaked username/password pairs on other services.' },
  { id: 'mobile', level: 'PRACTICAL', title: 'Securing your Android phone', time: '14 min', body: 'Your phone is often the key to your money, identity and private conversations. Keep Android and apps updated, install apps from trusted sources, review permissions and use a strong screen lock. If your phone is lost, use the official device-finding service and contact your network provider and financial institutions quickly.', points: ['Install system and security updates promptly.', 'Review Accessibility, SMS, notification and device-admin permissions.', 'Avoid APK files sent through chats or unofficial download pages.', 'Set a SIM PIN and protect your Google account with MFA.'], question: 'An APK arrives in a WhatsApp group claiming to be a bank security update. What is safest?', options: ['Install it if several people forwarded it', 'Install it and scan afterwards', 'Do not install it; get updates only from official channels'], answer: 2, explain: 'Forwarding does not establish authenticity. Use the official Play Store or the organisation’s verified website.' },
  { id: 'wifi', level: 'PRACTICAL', title: 'Safer public Wi-Fi and digital payments', time: '11 min', body: 'Public Wi-Fi can expose you to fake hotspots and traffic interception. HTTPS helps protect traffic but does not make every site trustworthy. For sensitive banking, use your mobile network or a trusted connection, confirm the recipient before payment and keep transaction alerts enabled.', points: ['Avoid unknown Wi-Fi networks and lookalike hotspot names.', 'Never ignore browser certificate warnings on sensitive sites.', 'Confirm account name, amount and recipient before sending money.', 'Do not trust screenshots as proof of payment; verify in your own account.'], question: 'A buyer sends a transfer screenshot, but the money is not in your account. What should you do?', options: ['Release the item because the screenshot looks genuine', 'Wait until your own bank confirms the credit', 'Pay a fee to unlock the transfer'], answer: 1, explain: 'Screenshots can be fabricated. Trust your own bank balance and transaction history.' },
];
const read = <T,>(key: string, fallback: T): T => { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; } };
const save = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage may be disabled */ } };
function id() { return Math.random().toString(36).slice(2, 10); }

function scanText(input: string): Omit<Scan, 'id' | 'input' | 'date'> {
  const text = input.toLowerCase();
  const rules: [RegExp, number, string][] = [
    [/\b(otp|one.time.password|pin|password|passcode|recovery code)\b/, 32, 'Requests sensitive authentication information'],
    [/\b(urgent|immediately|within\s+\d+\s*(minute|hour)|act now|last warning|account.*blocked)\b/, 18, 'Uses urgency or threat to pressure a quick decision'],
    [/\b(fee|processing charge|activation fee|clearance|unlock.*fund|pay.*first)\b/, 20, 'Requests an upfront payment or fee'],
    [/\b(prize|won|giveaway|free gift|claim your reward|lottery)\b/, 15, 'Promises an unexpected reward'],
    [/\b(verify your account|suspend|frozen|limited access|confirm your details)\b/, 15, 'Uses account verification or suspension language'],
    [/(bit\.ly|tinyurl|t\.co|cutt\.ly|rb\.gy|is\.gd)/, 18, 'Contains a known URL-shortening domain'],
    [/(https?:\/\/|www\.)[^\s]+/, 5, 'Contains a link that needs independent verification'],
    [/\b(crypto|investment|double your money|guaranteed returns|forex signal)\b/, 14, 'Mentions high-return investment claims'],
    [/\b(send money|transfer now|pay into|account number)\b/, 12, 'Pressures the recipient toward a payment'],
  ];
  let score = 0; const reasons: string[] = [];
  for (const [pattern, points, reason] of rules) if (pattern.test(text)) { score += points; reasons.push(reason); }
  score = Math.min(100, score);
  const level = score >= 55 ? 'High risk indicators' : score >= 25 ? 'Caution advised' : 'Few indicators detected';
  if (!reasons.length) reasons.push('No matching warning patterns were detected by the local checks.');
  return { score, level, reasons };
}

function App() {
  const [active, setActive] = useState<Section>('Home');
  const [menu, setMenu] = useState(false);
  const [scans, setScans] = useState<Scan[]>(() => read('tn_scans', []));
  const [projects, setProjects] = useState<Project[]>(() => read('tn_projects', []));
  const [opportunities, setOpportunities] = useState<Opportunity[]>(() => read('tn_opportunities', []));
  const [completed, setCompleted] = useState<string[]>(() => read('tn_lessons', []));
  const [name, setName] = useState(() => read('tn_name', ''));
  const [scanInput, setScanInput] = useState('');
  const [result, setResult] = useState<Scan | null>(null);
  const [lesson, setLesson] = useState<string | null>(null);
  const [answer, setAnswer] = useState<number | null>(null);
  const [projectForm, setProjectForm] = useState(false);
  const [oppForm, setOppForm] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState('');
  useEffect(() => save('tn_scans', scans), [scans]);
  useEffect(() => save('tn_projects', projects), [projects]);
  useEffect(() => save('tn_opportunities', opportunities), [opportunities]);
  useEffect(() => save('tn_lessons', completed), [completed]);
  useEffect(() => save('tn_name', name), [name]);
  const activeLesson = lessons.find(x => x.id === lesson);
  const donePercent = Math.round(completed.length / lessons.length * 100);
  const greeting = name.trim() ? name.trim().split(' ')[0] : 'there';
  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2600); };
  const go = (section: Section) => { setActive(section); setMobileOpen(false); setLesson(null); setAnswer(null); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const recentScans = useMemo(() => scans.slice(0, 4), [scans]);
  function runScan() {
    if (scanInput.trim().length < 8) return;
    const analysis = scanText(scanInput);
    const record: Scan = { id: id(), input: scanInput.trim(), ...analysis, date: new Date().toLocaleString() };
    setScans(prev => [record, ...prev].slice(0, 50)); setResult(record);
  }
  function addProject(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = new FormData(e.currentTarget);
    const title = String(form.get('title') || '').trim(); if (!title) return;
    setProjects(prev => [{ id: id(), title, description: String(form.get('description') || '').trim(), stack: String(form.get('stack') || '').trim(), url: String(form.get('url') || '').trim() }, ...prev]);
    setProjectForm(false); notify('Project saved on this device.');
  }
  function addOpportunity(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = new FormData(e.currentTarget);
    const title = String(form.get('title') || '').trim(); if (!title) return;
    setOpportunities(prev => [{ id: id(), title, organisation: String(form.get('organisation') || '').trim(), deadline: String(form.get('deadline') || '').trim(), status: 'Interested', link: String(form.get('link') || '').trim() }, ...prev]);
    setOppForm(false); notify('Opportunity added to your tracker.');
  }
  function removeItem<T extends {id:string}>(items:T[], setter:(v:T[])=>void, itemId:string) { setter(items.filter(x => x.id !== itemId)); notify('Item removed.'); }

  return <div className="tn-app">
    <header className="tn-topbar">
      <button className="tn-icon-btn tn-mobile-toggle" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={19}/></button>
      <a className="tn-brand" href="#" onClick={e => {e.preventDefault();go('Home')}}><span className="tn-brand-symbol">T<span>.</span></span><span><b>TECHNOVA</b><small>HEARTCODE TECHNOLOGIES</small></span></a>
      <div className="tn-top-meta"><span><i/> NIGERIA FIRST · BUILT FOR EVERYWHERE</span><button onClick={() => go('Profile')}>{name ? name.split(' ')[0] : 'Set up profile'} <ArrowUpRight size={14}/></button></div>
    </header>
    <div className="tn-layout">
      {mobileOpen && <button className="tn-scrim" onClick={() => setMobileOpen(false)} aria-label="Close navigation"/>}
      <aside className={mobileOpen ? 'tn-sidebar open' : 'tn-sidebar'}>
        <div className="tn-side-brand"><span className="tn-overline">YOUR WORKSPACE</span><span className="tn-side-state"><i/> PERSONAL</span></div>
        {['WORKSPACE','PROTECT','LEARN','TOOLS','BUILD','EARN','ACCOUNT'].map(group => <div className="tn-nav-group" key={group}>
          <div className="tn-overline">{group}</div>
          {nav.filter(n => n.group === group).map(n => <button key={n.id} className={active === n.id ? 'tn-nav active' : 'tn-nav'} onClick={() => go(n.id)}><n.icon size={17}/><span>{n.label}</span>{active === n.id && <i/>}</button>)}
        </div>)}
        <div className="tn-side-bottom"><div className="tn-side-rule"/><span className="tn-overline">RELEASE 01 · LOCAL-FIRST</span><p>Your work is saved in this browser. Cloud accounts and cross-device sync are not connected yet.</p><b>© 2026 HEARTCODE TECHNOLOGIES</b></div>
      </aside>
      <main className="tn-main">
        <div className="tn-content">
          {active === 'Home' && <><div className="tn-welcome"><div><div className="tn-overline"><i/> YOUR DIGITAL WORKSPACE</div><h1>Good to have you here,<br/><em>{greeting}.</em></h1><p>Protect your digital life, build practical cyber skills and keep your work moving forward.</p><div className="tn-welcome-actions"><button className="tn-primary" onClick={() => go('ScamShield')}>Check a suspicious message <ArrowRight size={16}/></button><span>LEARN. PROTECT. BUILD. EARN. INNOVATE.</span></div></div><div className="tn-welcome-mark"><span>TN</span><small>01 / 04<br/>DIGITAL READINESS</small></div></div>
            <div className="tn-stat-grid"><div><span>CYBER LESSONS COMPLETED</span><b>{completed.length}<small> / {lessons.length}</small></b><div className="tn-progress"><i style={{width:donePercent+'%'}}/></div></div><div><span>SCANS SAVED</span><b>{scans.length.toString().padStart(2,'0')}</b><small>On this device</small></div><div><span>PROJECTS IN PASSPORT</span><b>{projects.length.toString().padStart(2,'0')}</b><small>Work in progress</small></div><div><span>OPPORTUNITIES TRACKED</span><b>{opportunities.length.toString().padStart(2,'0')}</b><small>Your applications</small></div></div>
            <section className="tn-section"><div className="tn-section-head"><div><span className="tn-overline">START WITH A PATHWAY</span><h2>What would you like to do?</h2></div><span className="tn-muted-label">CHOOSE YOUR NEXT STEP</span></div><div className="tn-path-grid">
              {[{id:'ScamShield' as Section,icon:ShieldCheck,no:'01',title:'Protect yourself',desc:'Inspect suspicious texts, links and payment requests.'},{id:'Academy' as Section,icon:GraduationCap,no:'02',title:'Learn cybersecurity',desc:'Follow practical lessons and test your understanding.'},{id:'Build' as Section,icon:BriefcaseBusiness,no:'03',title:'Build your proof',desc:'Record projects, skills and evidence of your work.'},{id:'Earn' as Section,icon:Zap,no:'04',title:'Track opportunities',desc:'Organise applications, deadlines and next actions.'}].map(x=><button className="tn-path" key={x.id} onClick={() => go(x.id)}><span className="tn-path-no">{x.no}</span><x.icon size={21}/><ArrowUpRight className="tn-path-arrow" size={17}/><h3>{x.title}</h3><p>{x.desc}</p><b>OPEN <ChevronRight size={13}/></b></button>)}
            </div></section>
            <section className="tn-section"><div className="tn-section-head"><div><span className="tn-overline">RECENT ACTIVITY</span><h2>Your latest work</h2></div></div><div className="tn-activity-list">{recentScans.length ? recentScans.map(s=><div className="tn-activity" key={s.id}><ShieldAlert size={17}/><div><b>ScamShield analysis</b><small>{s.date}</small></div><span className={s.score>=55?'risk-high':s.score>=25?'risk-mid':'risk-low'}>{s.level}</span></div>) : <div className="tn-empty-inline">No scans yet. Your saved activity will appear here.</div>}{projects.slice(0,2).map(p=><div className="tn-activity" key={p.id}><BriefcaseBusiness size={17}/><div><b>{p.title}</b><small>Project added to your passport</small></div><span className="tn-tag">PROJECT</span></div>)}</div></section>
          </>}
          {active === 'ScamShield' && <><PageIntro eyebrow="01 / PROTECT · SCAMSHIELD" title="Pause. Inspect. Verify." copy="Review suspicious messages, emails and payment requests before you act. Analysis runs locally in this browser; your text is not sent to a server."/><div className="tn-tool-panel"><label htmlFor="scan-input">PASTE THE MESSAGE, LINK OR PAYMENT REQUEST</label><textarea id="scan-input" value={scanInput} onChange={e=>setScanInput(e.target.value)} placeholder="Paste the message here. Remove personal information, account numbers and private codes first."/><div className="tn-panel-bottom"><span>{scanInput.length} characters · Minimum 8</span><button className="tn-primary" disabled={scanInput.trim().length<8} onClick={runScan}>Analyse locally <Search size={15}/></button></div></div>
            {result && <div className="tn-result"><div className="tn-result-top"><div><span className="tn-overline">ANALYSIS RESULT</span><h2>{result.level}</h2></div><div className={'tn-score '+(result.score>=55?'high':result.score>=25?'medium':'low')}><b>{result.score}</b><small>/100</small></div></div><div className="tn-score-track"><i style={{width:result.score+'%'}}/></div><p className="tn-result-disclaimer">This is a heuristic indicator, not a definitive verdict. A low score does not prove a message is safe.</p><h3>What triggered the result</h3><ul>{result.reasons.map(r=><li key={r}>{r}</li>)}</ul><div className="tn-safety-note"><LockKeyhole size={16}/><span>Never share OTPs, PINs, passwords or recovery codes. Verify through an official channel you find independently.</span></div></div>}
            <section className="tn-section"><div className="tn-section-head"><div><span className="tn-overline">YOUR HISTORY</span><h2>Recent inspections</h2></div><button className="tn-text-btn" onClick={()=>{setScans([]);setResult(null)}} disabled={!scans.length}>Clear history</button></div>{scans.length ? <div className="tn-history">{scans.map(s=><div key={s.id}><div><b>{s.input.slice(0,90)}{s.input.length>90?'…':''}</b><small>{s.date}</small></div><span className={s.score>=55?'risk-high':s.score>=25?'risk-mid':'risk-low'}>{s.score}/100</span><button className="tn-icon-btn" onClick={()=>removeItem(scans,setScans,s.id)} aria-label="Delete scan"><Trash2 size={15}/></button></div>)}</div> : <div className="tn-empty-inline">Your inspection history will appear here.</div>}</section>
          </>}
          {active === 'Academy' && <><PageIntro eyebrow="02 / LEARN · CYBER ACADEMY" title="Build the instincts. Not just the vocabulary." copy="A practical starter curriculum for everyday digital safety. Read each lesson, answer its scenario and track your progress on this device."/><div className="tn-academy-progress"><div><span className="tn-overline">YOUR LEARNING PROGRESS</span><b>{completed.length} of {lessons.length} lessons completed</b></div><div className="tn-progress"><i style={{width:donePercent+'%'}}/></div></div>
            {activeLesson ? <article className="tn-lesson"><button className="tn-back" onClick={()=>{setLesson(null);setAnswer(null)}}>← ALL LESSONS</button><span className="tn-overline">{activeLesson.level} · {activeLesson.time}</span><h2>{activeLesson.title}</h2><p>{activeLesson.body}</p><h3>What to remember</h3><ul>{activeLesson.points.map(p=><li key={p}>{p}</li>)}</ul><div className="tn-quiz"><span className="tn-overline">CHECK YOUR UNDERSTANDING</span><h3>{activeLesson.question}</h3>{activeLesson.options.map((o,i)=><button key={o} className={answer===i?'tn-option chosen':'tn-option'} onClick={()=>setAnswer(i)}>{String.fromCharCode(65+i)}. {o}</button>)}{answer!==null&&<div className={answer===activeLesson.answer?'tn-feedback correct':'tn-feedback'}><b>{answer===activeLesson.answer?'Correct.':'Not quite.'}</b><p>{activeLesson.explain}</p></div>}{answer===activeLesson.answer&&<button className="tn-primary" onClick={()=>{setCompleted(prev=>prev.includes(activeLesson.id)?prev:[...prev,activeLesson.id]);setLesson(null);setAnswer(null);notify('Lesson marked complete.')}}>{completed.includes(activeLesson.id)?'Back to lessons':'Complete lesson'} <Check size={15}/></button>}</div></article> : <div className="tn-lesson-list">{lessons.map((l,i)=><button key={l.id} className="tn-lesson-card" onClick={()=>{setLesson(l.id);setAnswer(null)}}><span className="tn-lesson-index">0{i+1}</span><span className="tn-lesson-info"><small>{l.level} · {l.time}</small><b>{l.title}</b><em>{completed.includes(l.id)?'COMPLETED':'START LESSON'}</em></span>{completed.includes(l.id)?<Check size={19}/>:<ArrowUpRight size={18}/>}</button>)}</div>}</>}
          {active === 'FixIt' && <><PageIntro eyebrow="03 / TOOLS · FIXIT SUPPORT" title="Troubleshoot with a clear head." copy="Choose a problem area and work through safe checks in order. These checklists are designed to avoid risky resets or data loss as a first step."/><FixItTool/></>}
          {active === 'Build' && <><PageIntro eyebrow="04 / BUILD · PROOF-OF-WORK PASSPORT" title="Make your work visible." copy="Record real projects, your role and the tools you used. This is your working portfolio—not a badge counter."/><div className="tn-section-head"><div><span className="tn-overline">YOUR PROJECTS</span><h2>{projects.length} saved project{projects.length===1?'':'s'}</h2></div><button className="tn-primary" onClick={()=>setProjectForm(v=>!v)}><Plus size={15}/> Add project</button></div>{projectForm&&<form className="tn-form" onSubmit={addProject}><label>PROJECT NAME<input name="title" required placeholder="e.g. Student resource portal"/></label><label>WHAT DID YOU DELIVER?<textarea name="description" required placeholder="Describe the problem, your contribution and the outcome."/></label><div className="tn-form-row"><label>TOOLS / TECHNOLOGIES<input name="stack" placeholder="React, Python, Figma…"/></label><label>LIVE LINK (OPTIONAL)<input name="url" type="url" placeholder="https://…"/></label></div><div className="tn-form-actions"><button type="button" className="tn-secondary" onClick={()=>setProjectForm(false)}>Cancel</button><button className="tn-primary" type="submit">Save project <Check size={15}/></button></div></form>}{projects.length ? <div className="tn-project-grid">{projects.map(p=><article className="tn-project-card" key={p.id}><div className="tn-project-top"><BriefcaseBusiness size={19}/><button className="tn-icon-btn" onClick={()=>removeItem(projects,setProjects,p.id)} aria-label="Delete project"><Trash2 size={15}/></button></div><h3>{p.title}</h3><p>{p.description}</p>{p.stack&&<span className="tn-project-stack">{p.stack}</span>}{p.url&&<a href={p.url} target="_blank" rel="noreferrer">View project <ArrowUpRight size={14}/></a>}<small>PERSONAL RECORD · NOT VERIFIED</small></article>)}</div> : <div className="tn-empty"><BriefcaseBusiness size={25}/><h3>Your first project starts here.</h3><p>Add a real project, explain your contribution and attach a link when one is available.</p></div>}</>}
          {active === 'Earn' && <><PageIntro eyebrow="05 / EARN · OPPORTUNITY TRACKER" title="Keep every opportunity in view." copy="Save scholarships, internships, grants, jobs and competitions you have independently verified. Track your next action and deadline in one place."/><div className="tn-section-head"><div><span className="tn-overline">YOUR PIPELINE</span><h2>{opportunities.length} tracked opportunity{opportunities.length===1?'':'ies'}</h2></div><button className="tn-primary" onClick={()=>setOppForm(v=>!v)}><Plus size={15}/> Add opportunity</button></div>{oppForm&&<form className="tn-form" onSubmit={addOpportunity}><label>OPPORTUNITY TITLE<input name="title" required placeholder="Scholarship / internship / grant"/></label><div className="tn-form-row"><label>ORGANISATION<input name="organisation" placeholder="Provider or organisation"/></label><label>DEADLINE<input name="deadline" type="date"/></label></div><label>OFFICIAL SOURCE LINK<input name="link" type="url" placeholder="https://official-provider.org"/></label><div className="tn-form-actions"><button type="button" className="tn-secondary" onClick={()=>setOppForm(false)}>Cancel</button><button className="tn-primary" type="submit">Add to tracker <Check size={15}/></button></div></form>}{opportunities.length ? <div className="tn-opportunity-list">{opportunities.map(o=><article key={o.id}><div><span className="tn-overline">{o.organisation||'PROVIDER NOT SET'}</span><h3>{o.title}</h3><p>{o.deadline?'Deadline: '+o.deadline:'No deadline entered'} · Status: {o.status}</p>{o.link&&<a href={o.link} target="_blank" rel="noreferrer">Open source <Link2 size={13}/></a>}</div><button className="tn-icon-btn" onClick={()=>removeItem(opportunities,setOpportunities,o.id)} aria-label="Remove opportunity"><Trash2 size={15}/></button></article>)}</div> : <div className="tn-empty"><ClipboardList size={25}/><h3>Your opportunity pipeline is empty.</h3><p>Add opportunities from official sources and track your next action. TECHNOVA will not fabricate live listings or deadlines.</p></div>}</>}
          {active === 'Profile' && <><PageIntro eyebrow="06 / ACCOUNT · SETTINGS" title="Make this workspace yours." copy="Your current release stores profile details and activity locally in this browser. Cloud sign-in and cross-device sync are not connected in this release."/><form className="tn-form tn-profile-form" onSubmit={e=>{e.preventDefault();notify('Profile saved on this device.')}}><label>DISPLAY NAME<input value={name} onChange={e=>setName(e.target.value)} placeholder="How should TECHNOVA address you?"/></label><div className="tn-safety-note"><LockKeyhole size={16}/><span>Privacy note: your scans, lessons, projects and opportunity tracker are saved in this browser's local storage. They are not synced to an account or backed up online.</span></div><button className="tn-primary" type="submit">Save profile <Check size={15}/></button></form><div className="tn-danger-zone"><h3>Local data controls</h3><p>Export your records before clearing this browser's TECHNOVA data.</p><button className="tn-secondary" onClick={()=>{const data={name,scans,completed,projects,opportunities,exportedAt:new Date().toISOString()};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='technova-my-data.json';a.click();URL.revokeObjectURL(url)}}>Export my data <ArrowUpRight size={14}/></button><button className="tn-danger" onClick={()=>{if(confirm('This permanently clears TECHNOVA records saved in this browser. Continue?')){['tn_scans','tn_projects','tn_opportunities','tn_lessons','tn_name'].forEach(k=>localStorage.removeItem(k));setScans([]);setProjects([]);setOpportunities([]);setCompleted([]);setName('');notify('Local TECHNOVA data cleared.')}}}>Clear local data <Trash2 size={14}/></button></div></>}
          <footer className="tn-footer"><div><b>TECHNOVA</b><span>Learn. Protect. Build. Earn. Innovate.</span></div><span>Built by Heartcode Technologies · Nigeria</span><a href="https://github.com/heartcode2010/TECHNOVA" target="_blank" rel="noreferrer">Engineering repository <ArrowUpRight size={13}/></a></footer>
        </div>
      </main>
    </div>
    {toast&&<div className="tn-toast"><Check size={15}/>{toast}</div>}
  </div>;
}

function PageIntro({eyebrow,title,copy}:{eyebrow:string;title:string;copy:string}) { return <div className="tn-page-intro"><span className="tn-overline">{eyebrow}</span><h1>{title}</h1><p>{copy}</p></div>; }

function FixItTool() {
  const [kind,setKind]=useState('Android phone');
  const [checks,setChecks]=useState<string[]>([]);
  const data:Record<string,string[]> = {
    'Android phone':['Restart the phone once and check whether the issue remains.','Check available storage in Settings; keep some free space.','Install Android and app updates from Settings / Play Store.','Review recently installed apps and permissions.','Test using Safe Mode if a third-party app may be responsible.'],
    'Windows PC':['Restart Windows and note any error message exactly.','Check power, cables and available disk space.','Run Windows Update and restart after updates complete.','Open Task Manager to identify unusually high CPU or memory use.','Back up important files before advanced repair or reset steps.'],
    'Wi-Fi / internet':['Check whether other devices can connect to the same network.','Restart the router using its power button; wait for it to reconnect.','Forget and rejoin the Wi-Fi network using the correct password.','Turn off VPN temporarily only if you understand its role.','Contact your ISP with the router lights and error details.'],
    'Website / browser':['Try a private window and another browser.','Check whether the issue affects one site or every site.','Clear cache for the affected site only.','Check date/time settings and browser updates.','Do not bypass certificate or malware warnings.'],
    'App / software':['Force close and reopen the app.','Check the app store for updates.','Review required permissions and available storage.','Record the exact error and when it occurs.','Back up app data before reinstalling or resetting.'],
  };
  return <div className="tn-tool-panel"><label>CHOOSE THE AFFECTED SYSTEM</label><select value={kind} onChange={e=>{setKind(e.target.value);setChecks([])}}>{Object.keys(data).map(k=><option key={k}>{k}</option>)}</select><div className="tn-checklist">{data[kind].map((s,i)=><label key={s}><input type="checkbox" checked={checks.includes(s)} onChange={e=>setChecks(prev=>e.target.checked?[...prev,s]:prev.filter(x=>x!==s))}/><span><b>STEP 0{i+1}</b>{s}</span></label>)}</div><div className="tn-panel-bottom"><span>{checks.length} of {data[kind].length} checks completed</span><button className="tn-secondary" onClick={()=>setChecks([])}>Reset checklist</button></div><div className="tn-safety-note"><LockKeyhole size={16}/><span>Stop if a step risks deleting files, changing security settings or exposing credentials. Back up first and seek qualified help for hardware or account recovery.</span></div></div>;
}


export default App;
