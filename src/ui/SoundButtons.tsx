import { useState } from 'react';
import { TEXT_SIZES, setTextSize, textSize } from '../prefs';
import { isMusicOn, setMusicOn } from './music';
import { isMuted, setMuted } from './sound';

/** 상단 바의 배경음악·효과음 켜고 끄기 버튼 (로비·대국 화면 공통) */
/** textSizeButton: 로비에서만 글자 크기 버튼도 함께 (대국 화면 바는 자리가 좁아서) */
export function SoundButtons({ textSizeButton = false }: { textSizeButton?: boolean }) {
  const [size, setSize] = useState(textSize());
  const sizeInfo = TEXT_SIZES.find((t) => t.id === size)!;
  const [muted, setMutedState] = useState(isMuted());
  const [music, setMusicState] = useState(isMusicOn());
  return (
    <div className="appbar-actions">
      {textSizeButton && (
        <button
          className="icon-btn on text-size-btn"
          onClick={() => {
            const i = TEXT_SIZES.findIndex((t) => t.id === size);
            const next = TEXT_SIZES[(i + 1) % TEXT_SIZES.length].id;
            setTextSize(next);
            setSize(next);
          }}
          aria-label={`글자 크기 바꾸기 (지금 ${sizeInfo.label})`}
        >
          <span aria-hidden="true" className={`text-size-mark ${size}`}>가</span>
          <small>글자 {sizeInfo.label}</small>
        </button>
      )}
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
