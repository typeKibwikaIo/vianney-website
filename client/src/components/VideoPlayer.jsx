import { useEffect, useRef, useState } from 'react';
import { getEmbed, embedPoster } from '../lib/media.js';
import { PlayIcon, PauseIcon, VolumeIcon, MuteIcon, FullscreenIcon, ExitFullscreenIcon } from './Icons.jsx';

const fmt = (s) => {
  if (!Number.isFinite(s)) return '0:00';
  const m = Math.floor(s / 60); const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
};

/**
 * Accessible video player for direct files, with YouTube/Vimeo embed support.
 * Never starts with sound on its own: `autoPlay` is only used after a user click (viewer).
 */
export default function VideoPlayer({ src, poster, title = 'Video', autoPlay = false, ratio = '16/9', className = '' }) {
  const embed = getEmbed(src);
  const [started, setStarted] = useState(autoPlay);

  if (embed) {
    const posterUrl = poster || embedPoster(src);
    return (
      <div className={`player ${className}`} style={{ aspectRatio: ratio }}>
        {started ? (
          <iframe src={`${embed.src}&autoplay=1`} title={title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
        ) : (
          <button className="poster-btn" onClick={() => setStarted(true)} aria-label={`Play ${title}`}>
            {posterUrl && <img src={posterUrl} alt="" />}
            <span className="big-play"><PlayIcon size={28} /></span>
          </button>
        )}
      </div>
    );
  }
  return <FilePlayer src={src} poster={poster} title={title} autoPlay={autoPlay} ratio={ratio} className={className} />;
}

function FilePlayer({ src, poster, title, autoPlay, ratio, className }) {
  const wrap = useRef(null);
  const video = useRef(null);
  const idleTimer = useRef(null);
  const [started, setStarted] = useState(autoPlay);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [fs, setFs] = useState(false);
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    const onFs = () => setFs(document.fullscreenElement === wrap.current);
    document.addEventListener('fullscreenchange', onFs);
    return () => { document.removeEventListener('fullscreenchange', onFs); clearTimeout(idleTimer.current); };
  }, []);

  useEffect(() => {
    if (started) { video.current?.play().catch(() => {}); wrap.current?.focus({ preventScroll: true }); }
  }, [started]);

  const toggle = () => {
    const v = video.current; if (!v) return;
    if (v.paused) v.play().catch(() => {}); else v.pause();
  };
  const seek = (t) => { const v = video.current; if (v) v.currentTime = Math.max(0, Math.min(duration || 0, t)); };
  const setVol = (val) => { const v = video.current; if (!v) return; v.volume = val; v.muted = val === 0; setVolume(val); setMuted(val === 0); };
  const toggleMute = () => { const v = video.current; if (!v) return; v.muted = !v.muted; setMuted(v.muted); };
  const toggleFs = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (wrap.current?.requestFullscreen) wrap.current.requestFullscreen();
    else video.current?.webkitEnterFullscreen?.();
  };
  const poke = () => {
    setIdle(false); clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => setIdle(true), 2500);
  };

  const onKey = (e) => {
    if (e.target.tagName === 'INPUT' && e.key !== ' ') return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'k') { e.preventDefault(); toggle(); }
    else if (k === 'arrowright') { e.preventDefault(); e.stopPropagation(); seek(time + 5); }
    else if (k === 'arrowleft') { e.preventDefault(); e.stopPropagation(); seek(time - 5); }
    else if (k === 'm') toggleMute();
    else if (k === 'f') toggleFs();
    poke();
  };

  if (!started) {
    return (
      <div className={`player ${className}`} style={{ aspectRatio: ratio }}>
        <button className="poster-btn" onClick={() => setStarted(true)} aria-label={`Play ${title}`}>
          {poster ? <img src={poster} alt="" loading="lazy" /> : <video src={`${src}#t=0.5`} preload="metadata" muted playsInline style={{ position: 'absolute', inset: 0, objectFit: 'cover' }} />}
          <span className="big-play"><PlayIcon size={28} /></span>
        </button>
      </div>
    );
  }

  const pct = duration ? (time / duration) * 100 : 0;
  return (
    <div
      ref={wrap}
      className={`player ${playing ? 'is-playing' : ''} ${idle ? 'is-idle' : ''} ${className}`}
      style={{ aspectRatio: fs ? 'auto' : ratio }}
      onMouseMove={poke}
      onKeyDown={onKey}
      tabIndex={-1}
      role="group"
      aria-label={`${title} video player`}
    >
      <video
        ref={video}
        src={src}
        poster={poster || undefined}
        playsInline
        preload="metadata"
        onClick={toggle}
        onPlay={() => { setPlaying(true); poke(); }}
        onPause={() => { setPlaying(false); setIdle(false); }}
        onWaiting={() => setLoading(true)}
        onCanPlay={() => setLoading(false)}
        onPlaying={() => setLoading(false)}
        onLoadStart={() => setLoading(true)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onEnded={() => setPlaying(false)}
      />
      {loading && <div className="loading"><div className="spinner" /></div>}
      <div className="player-controls">
        <button onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>{playing ? <PauseIcon /> : <PlayIcon />}</button>
        <span className="time">{fmt(time)} / {fmt(duration)}</span>
        <input
          className="range progress" type="range" min="0" max={duration || 0} step="0.1" value={time}
          style={{ '--pct': `${pct}%` }}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Seek" aria-valuetext={`${fmt(time)} of ${fmt(duration)}`}
        />
        <button onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'}>{muted || volume === 0 ? <MuteIcon /> : <VolumeIcon />}</button>
        <input
          className="range volume" type="range" min="0" max="1" step="0.05" value={muted ? 0 : volume}
          style={{ '--pct': `${(muted ? 0 : volume) * 100}%` }}
          onChange={(e) => setVol(Number(e.target.value))} aria-label="Volume"
        />
        <button onClick={toggleFs} aria-label={fs ? 'Exit full screen' : 'Full screen'}>{fs ? <ExitFullscreenIcon /> : <FullscreenIcon />}</button>
      </div>
    </div>
  );
}
