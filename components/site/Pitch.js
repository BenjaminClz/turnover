// Dessin du terrain (rendu serveur). `scene` vient de buildPitch() dans lib/pitch.js.
export function PitchDefs({ id, scene, cx = '58%', cy = '62%' }) {
  return (
    <defs>
      <radialGradient id={`${id}-light`} gradientUnits="userSpaceOnUse" cx={scene.width * (parseFloat(cx) / 100)} cy={scene.height * (parseFloat(cy) / 100)} r={scene.width * 0.62}>
        <stop offset="0" stopColor="#1D4638" />
        <stop offset="1" stopColor="#0B1F1A" />
      </radialGradient>
    </defs>
  );
}

export function PitchGround({ id, scene, cx, cy }) {
  return (
    <>
      <PitchDefs id={id} scene={scene} cx={cx} cy={cy} />
      <path d={scene.field} fill={`url(#${id}-light)`} />
      <path d={scene.stripes} fill="#E8EEE9" opacity="0.035" />
      <path d={scene.lines} fill="#E8EEE9" opacity="0.62" />
      <path d={scene.dashes} fill="#E8EEE9" opacity="0.42" />
      <path d={scene.posts} fill="#E8EEE9" />
    </>
  );
}

// Terrain seul, purement décoratif
export function PitchArt({ id, scene, className, cx, cy, align = 'xMidYMid slice' }) {
  return (
    <svg className={className} viewBox={`0 0 ${scene.width} ${scene.height}`} preserveAspectRatio={align} aria-hidden="true">
      <PitchGround id={id} scene={scene} cx={cx} cy={cy} />
    </svg>
  );
}
