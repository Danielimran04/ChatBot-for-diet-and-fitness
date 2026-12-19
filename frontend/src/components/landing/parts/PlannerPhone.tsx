import { useState } from 'react';
import { LEADS, PHONE_CHAT, PHONE_WEEK } from '../content';
import { clock12 } from '../logic';
import { Icon } from '../../Icon';

function StatusBar() {
  return (
    <div className="fpt-status" aria-hidden="true">
      <span>9:41</span>
      <span style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
        <svg width="16" height="10" viewBox="0 0 16 10"><path d="M1 9h2V7H1zM5 9h2V5H5zM9 9h2V3H9zM13 9h2V1h-2z" fill="currentColor" /></svg>
        <svg width="22" height="11" viewBox="0 0 22 11"><rect x=".5" y=".5" width="18" height="10" rx="3" fill="none" stroke="currentColor" opacity=".5" /><rect x="2" y="2" width="13" height="7" rx="1.6" fill="currentColor" /><rect x="19.5" y="3.5" width="1.6" height="4" rx=".8" fill="currentColor" opacity=".5" /></svg>
      </span>
    </div>
  );
}

/**
 * The phone in the pinned "How it works" section. `tab` picks the screen:
 * 0 = chat with Gym Bro, 1 = weekly plan, 2 = reminder email. Everything on it is tappable.
 */
export function PlannerPhone({ tab }: { tab: number }) {
  const [ask, setAsk] = useState(0);
  const [week, setWeek] = useState(PHONE_WEEK.map(d => d.gym));
  const [lead, setLead] = useState(60);
  const answer = PHONE_CHAT[ask];
  const gymDays = week.filter(Boolean).length;
  const tap = (screen: number) => (tab === screen ? 0 : -1);

  return (
    <div className="fpt-phone">
      <div className="fpt-screen">
        <StatusBar />

        {/* screen 1: chat */}
        <div className="fpt-scr" data-on={tab === 0} aria-hidden={tab !== 0}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end' }}>
            <h4>Gym Bro</h4>
            <span className="fpt-sub">AI coach</span>
          </div>
          <div className="fpt-pbox" aria-live="polite">
            <div className="fpt-pb fpt-pb-bot">What's up, bro? Ready to make progress?</div>
            <div className="fpt-pb fpt-pb-me" key={'q' + ask}>{answer.question}</div>
            <div className="fpt-pb fpt-pb-bot" key={'a' + ask} style={{ animation: 'fpt-cap .5s cubic-bezier(.2,.8,.2,1)' }}>
              <b>{answer.title}</b>
              <ul>{answer.lines.map(line => <li key={line}>{line}</li>)}</ul>
            </div>
          </div>
          <div className="fpt-chiprow" role="group" aria-label="Try a question">
            {PHONE_CHAT.map((item, i) => (
              <button key={item.ask} className="fpt-chip" aria-pressed={ask === i} tabIndex={tap(0)} onClick={() => setAsk(i)}>{item.ask}</button>
            ))}
          </div>
          <div className="fpt-inputbar" aria-hidden="true">Ask Gym Bro anything… <i><Icon name="send" size={14} /></i></div>
        </div>

        {/* screen 2: weekly plan */}
        <div className="fpt-scr" data-on={tab === 1} aria-hidden={tab !== 1}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end' }}>
            <h4>My gym week</h4>
            <span className="fpt-sub">{gymDays} gym {gymDays === 1 ? 'day' : 'days'}</span>
          </div>
          <div style={{ display: 'grid', gap: 6 }}>
            {PHONE_WEEK.map((d, i) => (
              <button key={d.day} className="fpt-wk" aria-pressed={week[i]} tabIndex={tap(1)} aria-label={`${d.day}: ${week[i] ? d.name : 'Rest'}. Tap to switch.`}
                onClick={() => setWeek(w => w.map((on, j) => (j === i ? !on : on)))}>
                <b>{d.day}</b>
                <span>{week[i] ? d.name : 'Rest and recover'}<small>{week[i] ? clock12(d.time) : 'No email'}</small></span>
                <em>{week[i] ? 'Gym' : 'Rest'}</em>
              </button>
            ))}
          </div>
        </div>

        {/* screen 3: reminder email */}
        <div className="fpt-scr" data-on={tab === 2} aria-hidden={tab !== 2}>
          <h4>Reminder email</h4>
          <div className="fpt-mail">
            <span className="fpt-mailbrand">GoFit · Gym Bro</span>
            <b>Bro Alex, don't forget!</b>
            <strong>Push day</strong>
            <span>Monday, {clock12('18:00')}</span>
            <p>Pack your bag, water bottle and towel. See you at the gym!</p>
          </div>
          <div className="fpt-sub" style={{ display: 'flex', alignItems: 'center', gap: 5 }}><Icon name="clock" size={11} /> Email me before the session</div>
          <div className="fpt-lead" role="group" aria-label="Reminder time">
            {LEADS.map(l => (
              <button key={l.minutes} className="fpt-chip" aria-pressed={lead === l.minutes} tabIndex={tap(2)} onClick={() => setLead(l.minutes)}>{l.label}</button>
            ))}
          </div>
          <div className="fpt-train" style={{ ['--fpt-soft-c' as string]: 'var(--fpt-sage)' }}>
            <Icon name="mail" size={12} /> It arrives at {clock12('18:00', lead)}
          </div>
        </div>

        <div className="fpt-tabbar" aria-hidden="true">
          <span data-on={tab === 0}><Icon name="chat" size={18} /></span>
          <span data-on={tab === 1}><Icon name="calendar" size={18} /></span>
          <span data-on={tab === 2}><Icon name="mail" size={18} /></span>
          <span><Icon name="user" size={18} /></span>
        </div>
      </div>
    </div>
  );
}
