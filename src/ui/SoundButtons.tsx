import { useState } from 'react';
import { isMusicOn, setMusicOn } from './music';
import { isMuted, setMuted } from './sound';

/** 상단 바의 배경음악·효과음 켜고 끄기 버튼 (로비·대국 화면 공통) */
export function SoundButtons() {
  const [muted, setMutedState] = useState(isMuted());
  const [music, setMusicState] = useState(isMusicOn());
  return (
    <div className="appbar-actions">
      <button
        className={`icon-btn ${music ? 'on' : ''}`}
        onClick={() => {
          setMusicOn(!music);
          setMusicState(!music);
        }}
        aria-pressed={music}
        aria-label={music ? '배경음악 끄기' : '배경음악 켜기'}
      >
        <span aria-hidden="true">🎵</span>
        <small>{music ? '음악 켬' : '음악 끔'}</small>
      </button>
      <button
        className={`icon-btn ${!muted ? 'on' : ''}`}
        onClick={() => {
          setMuted(!muted);
          setMutedState(!muted);
        }}
        aria-pressed={!muted}
        aria-label={muted ? '효과음 켜기' : '효과음 끄기'}
      >
        <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
        <small>{muted ? '효과음 끔' : '효과음 켬'}</small>
      </button>
    </div>
  );
}
