export const bowlStart = [-.57, .012, .37];
export const bowlRadius = .233;
const bowlRimY = .192;
export const drawer = { x: .83, z: -.54, travel: .76, handle: .424, floor: .109 };

const lerp = (a, b, t) => a + (b - a) * t;
const interpolatePoint = (a, b, t) => a.map((value, i) => lerp(value, b[i], t));

function frame(time, gripper, aperture, extension = drawer.travel, bowl = bowlStart) {
  return { time, gripper, aperture, extension, bowl };
}

export const originalFrames = [
  frame(0, [1.04, .64, .24], .105, 0),
  frame(.13, [drawer.x, .32, drawer.z + drawer.handle], .108, 0),
  frame(.21, [drawer.x, .139, drawer.z + drawer.handle], .064, 0),
  frame(.39, [drawer.x, .139, drawer.z + drawer.handle + drawer.travel], .064),
  frame(.47, [drawer.x, .55, .63], .108),
  frame(.60, [bowlStart[0], .42, bowlStart[2]], .106),
  frame(.70, [bowlStart[0], .086, bowlStart[2]], .073),
  frame(.78, [bowlStart[0], .395, bowlStart[2]], .108),
  frame(.87, [bowlStart[0], .093, bowlStart[2]], .068),
  frame(1, [bowlStart[0], .435, bowlStart[2]], .103),
];

export function editingFrame(offsetMillimeters) {
  return frame(0, [bowlStart[0] + offsetMillimeters / 1000, .435, bowlStart[2]], .106);
}

export function continuation(offsetMillimeters) {
  const offset = offsetMillimeters / 1000;
  const x = bowlStart[0] + offset;
  const z = bowlStart[2];
  const isGrasped = Math.abs(Math.abs(offset) - bowlRadius) <= .037;
  const contact = bowlRimY + bowlStart[1] - .034;
  const start = editingFrame(offsetMillimeters);

  if (!isGrasped) {
    return {
      success: false,
      duration: 2240,
      frames: [
        start,
        frame(.26, [x, contact, z], .105),
        frame(.42, [x, contact, z], .030),
        frame(.70, [x, .52, z], .030),
        frame(1, [x, .52, z], .030),
      ],
    };
  }

  const raisedBowlY = .43;
  const lift = raisedBowlY - bowlStart[1];
  const targetZ = drawer.z + drawer.travel + .055;
  const target = [drawer.x, drawer.floor, targetZ];
  const loweredY = contact + target[1] - bowlStart[1];

  return {
    success: true,
    duration: 3600,
    frames: [
      start,
      frame(.18, [x, contact, z], .105),
      frame(.28, [x, contact, z], .033),
      frame(.45, [x, contact + lift, z], .033, drawer.travel, [bowlStart[0], raisedBowlY, z]),
      frame(.70, [target[0] + offset, contact + lift, targetZ], .033, drawer.travel, [target[0], raisedBowlY, targetZ]),
      frame(.83, [target[0] + offset, loweredY, targetZ], .033, drawer.travel, target),
      frame(.89, [target[0] + offset, loweredY, targetZ], .106, drawer.travel, target),
      frame(1, [target[0] + offset, .64, targetZ], .106, drawer.travel, target),
    ],
  };
}

export function positionAt(frames, time) {
  const nextIndex = frames.findIndex((pose) => pose.time >= time);
  if (nextIndex === 0) return frames[0];
  if (nextIndex < 0) return frames[frames.length - 1];

  const a = frames[nextIndex - 1];
  const b = frames[nextIndex];
  const t = (time - a.time) / (b.time - a.time);
  const eased = t * t * (3 - 2 * t);
  return {
    time,
    gripper: interpolatePoint(a.gripper, b.gripper, eased),
    aperture: lerp(a.aperture, b.aperture, eased),
    extension: lerp(a.extension, b.extension, eased),
    bowl: interpolatePoint(a.bowl, b.bowl, eased),
  };
}
