import React, {useEffect, useRef} from 'react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {parseYouTubeUrl} from '../utils/storage';

declare global {
  interface Window {
    YT?: {
      Player: new (
        id: string,
        opts: {
          events?: {
            onReady?: () => void;
            onStateChange?: (e: {data: number}) => void;
          };
        },
      ) => YTPlayerInstance;
    };
    onYouTubeIframeAPIReady?: () => void;
    __ytQueue?: Array<() => void>;
  }
}

export interface YTPlayerInstance {
  destroy: () => void;
  setLoop: (loop: boolean) => void;
  setShuffle: (shuffle: boolean) => void;
  getPlaylistIndex: () => number;
  playVideoAt: (index: number) => void;
  seekTo: (sec: number) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  previousVideo: () => void;
  nextVideo: () => void;
  getPlayerState: () => number;
}

interface YouTubeMiniPlayerProps {
  musicUrl?: string;
  mode: 'all' | 'one' | 'shuf';
  playerRef: React.MutableRefObject<YTPlayerInstance | null>;
}

function loadYTApi(cb: () => void) {
  if (window.YT && window.YT.Player) {
    cb();
    return;
  }
  window.__ytQueue = window.__ytQueue || [];
  window.__ytQueue.push(cb);
  if (!document.getElementById('yta')) {
    const s = document.createElement('script');
    s.id = 'yta';
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(s);
    window.onYouTubeIframeAPIReady = () => {
      window.__ytQueue?.splice(0).forEach((fn) => fn());
    };
  }
}

export const YouTubeMiniPlayer: React.FC<YouTubeMiniPlayerProps> = ({
  musicUrl = '',
  mode,
  playerRef,
}) => {
  const isOnline = useOnlineStatus();
  const modeRef = useRef(mode);
  const indexRef = useRef(0);
  modeRef.current = mode;

  const {listId, videoId} = parseYouTubeUrl(musicUrl);
  const key = listId || videoId || '';

  useEffect(() => {
    if (!playerRef.current) return;
    try {
      playerRef.current.setLoop(mode !== 'one');
      playerRef.current.setShuffle(mode === 'shuf');
    } catch {
      // ignore player readiness issues
    }
  }, [mode, playerRef]);

  useEffect(() => {
    if (!key || !isOnline) {
      try {
        playerRef.current?.destroy();
      } catch {
        // ignore
      }
      playerRef.current = null;
      return;
    }

    const q =
      'autoplay=1&playsinline=1&enablejsapi=1&loop=1' +
      (window.location.protocol.startsWith('http')
        ? '&origin=' + encodeURIComponent(window.location.origin)
        : '');

    loadYTApi(() => {
      try {
        const el = document.getElementById('ytf');
        if (!el || !window.YT) return;
        playerRef.current = new window.YT.Player('ytf', {
          events: {
            onReady: () => {
              try {
                playerRef.current?.setLoop(modeRef.current !== 'one');
                playerRef.current?.setShuffle(modeRef.current === 'shuf');
              } catch {
                // ignore
              }
            },
            onStateChange: (e) => {
              if (e.data === 1 && listId) {
                try {
                  indexRef.current = playerRef.current?.getPlaylistIndex() || 0;
                } catch {
                  // ignore
                }
              }
              if (e.data === 0 && modeRef.current === 'one') {
                if (listId) {
                  playerRef.current?.playVideoAt(indexRef.current);
                } else {
                  playerRef.current?.seekTo(0);
                  playerRef.current?.playVideo();
                }
              }
            },
          },
        });
      } catch {
        // ignore
      }
    });

    return () => {
      try {
        playerRef.current?.destroy();
      } catch {
        // ignore
      }
      playerRef.current = null;
    };
    // q depends on window.location
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, listId, isOnline]);

  if (!key || !isOnline) return null;

  const q =
    'autoplay=1&playsinline=1&enablejsapi=1&loop=1' +
    (window.location.protocol.startsWith('http')
      ? '&origin=' + encodeURIComponent(window.location.origin)
      : '');
  const src = listId
    ? `https://www.youtube-nocookie.com/embed/videoseries?list=${listId}&${q}`
    : `https://www.youtube-nocookie.com/embed/${videoId}?playlist=${videoId}&${q}`;

  return (
    <div id="mp">
      <iframe
        id="ytf"
        src={src}
        title="YouTube Music Player"
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
      />
    </div>
  );
};
