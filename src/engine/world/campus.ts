import * as THREE from 'three';
import { AVAILABLE_TEACHER_IDS } from '../../domain/teachers/registry';
import { LAYOUT } from '../palette';
import { box, mat, sphere } from '../render/kit';
import { canvasTexture } from '../render/textures';
import type { BuildContext } from './types';

// New wings override the old single-room staging positions, but never opt a
// teacher into the roster. The language room works with or without its lesson.
export const studioTeachers: Partial<Record<string, { x: number; z: number }>> = {
  pippa: { x: -8.5, z: 14 },
  mira: { x: 8.5, z: 14 },
};

export const rooms = [
  { title: 'Library', icon: '📚', hint: 'Hoot', color: '#497353', x: -8.3, z: -3.5 },
  { title: 'Science lab', icon: '🔬', hint: 'Nova', color: '#286880', x: 8.2, z: -3.7 },
  { title: 'Museum', icon: '🦕', hint: 'Discoveries', color: '#805b40', x: -9, z: 4.4 },
  { title: 'Math lab', icon: '🚀', hint: 'Digit', color: '#784f91', x: 8.3, z: 6.1 },
  { title: 'Main hall', icon: '🏫', hint: 'Globe & dance', color: '#92502d', ...LAYOUT.spawn },
  { title: 'Gallery', icon: '🌻', hint: 'School doors', color: '#87602b', x: 0, z: 15.8 },
  { title: 'Shape studio', icon: '🎨', hint: 'Pippa', color: '#a63e4f', x: -8.5, z: 15.7 },
  { title: 'Languages', icon: '🌍', hint: AVAILABLE_TEACHER_IDS.some((id) => String(id) === 'mira') ? 'Mira' : 'Greetings', color: '#216b66', x: 8.5, z: 15.7 },
] as const;

export function campusSign(text: string, color: string, width: number, height: number) {
  const map = canvasTexture(512, Math.round((512 * height) / width), (c, w, h) => {
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#ffedbd';
    const rim = Math.round(h * 0.07);
    c.lineWidth = Math.max(2, rim * 0.45);
    c.strokeRect(rim, rim, w - 2 * rim, h - 2 * rim);
    c.fillStyle = '#fff8e4';
    c.font = `700 ${Math.round(h * 0.57)}px "Fredoka", sans-serif`;
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.fillText(text, w / 2, h / 2, w - 4 * rim);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map }));
}

export function buildCampus(ctx: BuildContext) {
  // Wayfinding stays on the approach side, clear of both jambs and the dance rug.
  const markers = [
    [-4.34, -5, 1.42],
    [4.34, -5, 1.42],
    [-3.65, 5, 2.45],
    [3.65, 5, 2.45],
    [0, 11.35, 2.65],
    [0, 18.5, 2.65],
    [-0.98, 16, 1.68],
    [0.98, 16, 1.68],
  ] as const;
  for (const [i, [x, z, width]] of markers.entries()) {
    const room = rooms[i]!;
    const tile = campusSign(room.title, room.color, width, width < 2 ? 0.54 : 0.77);
    tile.rotation.x = -Math.PI / 2;
    tile.position.set(x, 0.042, z);
    ctx.addStatic(tile);
  }
  for (const dir of [-1, 1]) {
    const art = dir < 0;
    const room = art ? rooms[6] : rooms[7];
    const x = dir * 8.5;
    // On a portrait phone both gallery doors can be outside the camera frustum.
    const arrow = campusSign(art ? '← Shapes' : 'Languages →', room.color, 1.65, 0.58);
    arrow.rotation.x = -Math.PI / 2;
    arrow.position.set(dir * 1.02, 0.04, 13.2);
    ctx.addStatic(arrow);
    const rug = box(7, 0.018, 5, mat(art ? '#edab92' : '#84c5ba'), x, 0.01, 15.1);
    ctx.addStatic(rug);
    ctx.addStatic(box(6.6, 0.012, 4.6, mat(art ? '#ffe1b1' : '#c8e4cf'), x, 0.026, 15.1));
    const board = campusSign(room.title, room.color, 5.4, 1.2);
    board.position.set(x, 2.7, 10.75);
    ctx.addStatic(board);
    const wood = mat('#995a32');
    // A gallery of miniature easels on one side and a greeting wall on the other.
    for (const [i, color] of ['#d35552', '#328b87', '#e09836'].entries()) {
      const cx = x + (i - 1) * 2.7;
      for (const side of [-1, 1]) {
        const leg = box(0.1, 1.95, 0.13, wood, cx + side * 0.49, 0.98, 11.8);
        leg.rotation.z = side * 0.18;
        ctx.addStatic(leg);
      }
      ctx.addStatic(box(2.1, 1.35, 0.12, wood, cx, 1.36, 11.82));
      ctx.addStatic(box(1.96, 1.21, 0.05, mat('#fff7de'), cx, 1.36, 11.92));
      ctx.collide(cx, 11.8, 2.1, 0.5);
      if (art) {
        const shape =
          i === 0
            ? sphere(0.46, mat(color), cx, 1.36, 12)
            : i === 1
              ? box(0.75, 0.75, 0.06, mat(color), cx, 1.36, 12)
              : new THREE.Mesh(new THREE.CircleGeometry(0.56, 3, Math.PI / 2), mat(color));
        shape.position.set(cx, 1.36, 12);
        if (i === 0) shape.scale.z = 0.1;
        ctx.addStatic(shape);
      } else {
        const hello = campusSign(['¡Hola!', 'Bonjour!', 'Hallo!'][i]!, color, 1.8, 0.65);
        hello.position.set(cx, 1.36, 12);
        ctx.addStatic(hello);
      }
    }
    // Low paint pots / vocabulary books along the sides leave the door and aisle free.
    const shelf = dir * 12.9;
    ctx.addStatic(box(1, 0.8, 4.4, wood, shelf, 0.4, 15.4));
    ctx.collide(shelf, 15.4, 1, 4.4);
    for (const [i, color] of ['#dd645c', '#efad38', '#639661', '#509aab', '#935e91'].entries()) {
      const z = 13.9 + i * 0.75;
      if (art) {
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.24, 0.4, 16), mat(color));
        pot.position.set(shelf, 1, z);
        ctx.addStatic(pot);
        ctx.addStatic(box(0.06, 0.6, 0.06, wood, shelf, 1.38, z));
        ctx.addStatic(sphere(0.1, mat(color), shelf, 1.7, z));
      } else {
        ctx.addStatic(box(0.65, 0.9 + (i % 2) * 0.22, 0.52, mat(color), shelf, 1.25 + (i % 2) * 0.11, z));
        ctx.addStatic(box(0.67, 0.1, 0.53, mat('#ffedbd'), shelf, 1.04, z));
      }
    }
  }
}
