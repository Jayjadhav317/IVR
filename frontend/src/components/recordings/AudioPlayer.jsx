import { useEffect, useRef, useState } from 'react';
import { PauseIcon, PlayIcon } from '../../assets/icons/index.jsx';
import { recordingStreamUrl } from '../../services/api.js';
import { formatDuration } from '../../utils/format.js';

// Only one recording plays at a time.
let activeAudio = null;

export default function AudioPlayer({ recording }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(recording.duration);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      audio.pause();
      if (activeAudio === audio) activeAudio = null;
    };
  }, []);

  function toggle() {
    const audio = audioRef.current;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    if (failed) {
      setFailed(false);
      audio.load();
    }
    if (activeAudio && activeAudio !== audio) activeAudio.pause();
    activeAudio = audio;
    audio.play().catch((err) => {
      // AbortError only means that playback was paused before it began.
      if (err.name !== 'AbortError') setFailed(true);
    });
  }

  function seek(event) {
    const next = Number(event.target.value);
    audioRef.current.currentTime = next;
    setTime(next);
  }

  function handleMetadata(event) {
    const actual = event.currentTarget.duration;
    if (Number.isFinite(actual)) setDuration(actual);
    // Apply a position chosen before the audio was loaded.
    if (time > 0) event.currentTarget.currentTime = time;
  }

  return (
    <div className="audio-player">
      <audio
        ref={audioRef}
        src={recordingStreamUrl(recording._id)}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={handleMetadata}
        onError={() => {
          setPlaying(false);
          setFailed(true);
        }}
      />
      <button
        type="button"
        className="audio-player__toggle"
        aria-label={`${playing ? 'Pause' : 'Play'} recording from ${recording.callerNumber}`}
        onClick={toggle}
      >
        {playing ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
      </button>
      {failed ? (
        <span className="audio-player__error" role="alert">Recording could not be played</span>
      ) : (
        <>
          <input
            type="range"
            min="0"
            max={duration || 0}
            step="0.1"
            value={Math.min(time, duration || 0)}
            aria-label="Playback position"
            aria-valuetext={`${formatDuration(time)} of ${formatDuration(duration)}`}
            onChange={seek}
          />
          <span className="audio-player__time">{formatDuration(time)} / {formatDuration(duration)}</span>
        </>
      )}
    </div>
  );
}
