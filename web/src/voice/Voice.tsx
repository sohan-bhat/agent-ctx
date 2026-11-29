import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { SpeakerHighIcon, SpeakerSlashIcon } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { MOMENTS, STORY_MOMENT, type Moment } from '@/story';
import carry from './carry-on.m4a';
import find from './find.m4a';
import rule from './rule.m4a';
import save from './save.m4a';
import still from './still.m4a';

const FILES: [Moment, string][] = [
  ['save', save],
  ['carry on', carry],
  ['find', find],
  ['rule', rule],
  ['still', still],
];
const LATE = 2000;
const DRIFT = 0.15;
const ROOM = 150;
const FASTEST = 1.2;
const SETTLE = 1000;

export interface VoiceApi {
  place: (at: number) => void;
  run: (running: boolean) => void;
}

export function Voice({ api, reduced, hidden, moment }: { api: Ref<VoiceApi>; reduced: boolean; hidden: boolean; moment: Moment }) {
  const [on, setOn] = useState(false);
  const shown = useRef(moment);
  const els = useRef(new Map<Moment, HTMLAudioElement>());
  const now = useRef({ on: false, running: false, at: 0, line: -1, lag: 0, rate: 1, fit: false, skip: false, played: false, begun: false, sought: 0, armed: false });

  const quiet = () => {
    for (const el of els.current.values()) if (!el.paused) el.pause();
  };

  const sync = () => {
    const s = now.current;
    if (reduced || !s.on) return;
    const index = Math.floor(s.at / STORY_MOMENT);
    if (index !== s.line) {
      quiet();
      s.line = index;
      s.lag = 0;
      s.rate = 1;
      s.fit = false;
      s.skip = false;
      s.played = false;
      s.begun = false;
    }
    const name = MOMENTS[index];
    const el = name ? els.current.get(name) : undefined;
    if (!el || s.skip) return quiet();
    if (s.played && el.ended) return;
    if (!s.running || name !== shown.current) {
      if (!el.paused) el.pause();
      return;
    }
    const into = s.at - index * STORY_MOMENT;
    if (!s.played && el.readyState < 3) {
      s.lag = into;
      s.fit = into > 0;
      return;
    }
    if (s.fit) {
      s.rate = Math.min(FASTEST, Math.max(1, el.duration / ((STORY_MOMENT - ROOM - s.lag) / 1000)));
      s.fit = false;
    }
    if (el.playbackRate !== s.rate) el.playbackRate = s.rate;
    const want = ((into - s.lag) / 1000) * s.rate;
    if (want >= el.duration) return;
    const gap = Math.abs(el.currentTime - want);
    if (el.paused) {
      if (gap > DRIFT) el.currentTime = Math.max(0, want);
      s.played = true;
      void el.play().catch(() => {});
    } else if (s.begun && !el.seeking && gap > DRIFT && performance.now() - s.sought > SETTLE) {
      el.currentTime = want;
      s.sought = performance.now();
    }
  };

  useImperativeHandle(
    api,
    () => ({
      place: (at) => {
        now.current.at = at;
        sync();
      },
      run: (running) => {
        now.current.running = running;
        sync();
      },
    }),
    [reduced],
  );

  useLayoutEffect(() => {
    shown.current = moment;
    sync();
  }, [moment]);

  useEffect(() => {
    if (!reduced) return;
    const el = els.current.get('still');
    if (!el || !now.current.on) return;
    if (hidden) el.pause();
    else if (!el.ended) void el.play().catch(() => {});
  }, [hidden, reduced]);

  useEffect(() => () => quiet(), []);

  const arm = () => {
    const s = now.current;
    if (s.armed) return;
    s.armed = true;
    for (const [name, file] of FILES) {
      if ((name === 'still') !== reduced) continue;
      const el = els.current.get(name);
      if (!el) continue;
      el.preload = 'auto';
      el.src = file;
      el.load();
    }
  };

  const toggle = () => {
    const s = now.current;
    if (s.on) {
      s.on = false;
      setOn(false);
      quiet();
      return;
    }
    arm();
    s.on = true;
    setOn(true);
    if (reduced) {
      const el = els.current.get('still');
      if (!el) return;
      el.currentTime = 0;
      void el.play().catch(() => {});
      return;
    }
    const index = Math.floor(s.at / STORY_MOMENT);
    const into = s.at - index * STORY_MOMENT;
    quiet();
    s.line = index;
    s.rate = 1;
    s.lag = into < LATE ? into : 0;
    s.fit = into < LATE && into > 0;
    s.skip = into >= LATE;
    s.played = false;
    s.begun = false;
    sync();
  };

  const playing = (name: Moment) => {
    const s = now.current;
    const index = Math.floor(s.at / STORY_MOMENT);
    const el = els.current.get(name);
    if (reduced || s.begun || !el || MOMENTS[index] !== name) return;
    s.begun = true;
    s.lag = s.at - index * STORY_MOMENT - (el.currentTime * 1000) / s.rate;
  };

  const ended = (name: Moment) => {
    if (name !== 'still' || !reduced) return;
    now.current.on = false;
    setOn(false);
  };

  return (
    <div className="site-voice" data-site="voice">
      {FILES.map(([name]) => (
        <audio
          key={name}
          preload="none"
          data-voice={name}
          onPlaying={() => playing(name)}
          onEnded={() => ended(name)}
          ref={(el) => {
            if (el) els.current.set(name, el);
            else els.current.delete(name);
          }}
        />
      ))}
      <Button variant="ghost" size="icon" className="site-voice-button" aria-label={on ? 'Turn the narration off' : 'Turn the narration on'} aria-pressed={on} onClick={toggle}>
        <span className="site-voice-dot">{on ? <SpeakerHighIcon weight="bold" /> : <SpeakerSlashIcon weight="bold" />}</span>
      </Button>
    </div>
  );
}
