import { useRef, useState, type RefObject } from 'react';
import type { Game } from '../../engine/Game';
import { rooms } from '../../engine/world/campus';

export function CampusDirectory({ gameRef }: { gameRef: RefObject<Game | null> }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const map = useRef<HTMLDialogElement>(null);
  const [arrival, setArrival] = useState(0);
  return (
    <>
      {arrival > 0 && <div key={arrival} aria-hidden="true" className="campus-arrival" />}
      <button
        type="button"
        className="campus-open"
        ref={trigger}
        aria-haspopup="dialog"
        aria-label="School map"
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
        }}
        onClick={() => {
          if (map.current && gameRef.current?.openDirectory()) map.current.showModal();
        }}
      >
        🗺️ Rooms
      </button>
      <dialog ref={map} className="campus-map" aria-labelledby="map-title" onClose={() => gameRef.current?.setInputEnabled(true)}>
        <header>
          <h2 id="map-title">Where to?</h2>
          <button type="button" className="icon-btn" aria-label="Close school map" onClick={() => map.current?.close()}>
            ✕
          </button>
        </header>
        <div className="campus-grid">
          {rooms.map((room) => (
            <button
              key={room.title}
              type="button"
              style={{ borderColor: room.color }}
              onClick={() => {
                const game = gameRef.current;
                if (game) {
                  game.visitRoom(room.x, room.z);
                  setArrival((current) => current + 1);
                }
                map.current?.close();
                trigger.current?.blur();
              }}
            >
              <span aria-hidden="true">{room.icon}</span>
              <strong style={{ color: room.color }}>{room.title}</strong>
              <small>{room.hint}</small>
            </button>
          ))}
        </div>
      </dialog>
    </>
  );
}
