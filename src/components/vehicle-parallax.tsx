'use client';

import {
  LazyMotion,
  domAnimation,
  m,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';
import { useRef } from 'react';
import { useHydrated } from '@/lib/use-hydrated';

type VehicleKind =
  | 'sedan'
  | 'suv'
  | 'hatchback'
  | 'pickup'
  | 'coupe'
  | 'van'
  | 'wagon'
  | 'roadster';

type VehicleShape = {
  readonly body: string;
  readonly glass: string;
  readonly detail: string;
  readonly wheels: readonly [number, number];
};

type SceneVehicle = {
  readonly kind: VehicleKind;
  readonly x: [number, number];
  readonly y: [number, number];
  readonly reverse?: boolean;
  readonly mobile?: boolean;
};

const shapes: Record<VehicleKind, VehicleShape> = {
  sedan: {
    body: 'M22 111V98Q22 86 38 81L69 71L99 39Q108 30 124 29H190Q207 30 220 43L247 70L283 81Q299 86 300 101V111Q300 119 291 119H31Q22 119 22 111Z',
    glass: 'M83 68L108 41Q113 36 124 36H151V68H83ZM159 36H188Q199 37 208 46L227 68H159V36Z',
    detail: 'M45 82H274M154 73V101M225 74V101M169 82H190M238 82H257',
    wheels: [82, 242],
  },
  suv: {
    body: 'M20 111V72Q20 60 34 56L67 47L88 26Q96 18 111 18H213Q229 19 240 34L263 61L287 72Q300 78 301 96V111Q301 119 291 119H31Q20 119 20 111Z',
    glass: 'M80 46L99 27H150V54L80 54ZM158 26H209Q220 27 228 38L243 57L158 54Z',
    detail: 'M42 67H276M154 59V101M239 63V101M171 70H192M251 72H269',
    wheels: [78, 245],
  },
  hatchback: {
    body: 'M24 111V96Q24 83 40 78L66 69L91 37Q101 25 119 24H190Q213 25 231 45L252 69L282 81Q298 87 299 101V111Q299 119 289 119H34Q24 119 24 111Z',
    glass: 'M80 65L101 39Q107 32 120 32H150V66H80ZM158 32H187Q204 33 217 48L229 65H158V32Z',
    detail: 'M45 79H274M153 71V101M226 72V101M169 80H190M238 81H255',
    wheels: [81, 241],
  },
  pickup: {
    body: 'M20 111V79Q20 69 32 66L68 59L91 31Q98 23 112 23H169Q184 24 195 38L214 61H285Q299 61 299 75V111Q299 119 289 119H30Q20 119 20 111Z',
    glass: 'M82 56L101 32H132V59L82 56ZM141 31H166Q176 32 183 42L195 59H141V31Z',
    detail: 'M34 70H70M211 68H286V91H211M136 65V101M202 65V101M151 76H172M231 78H273',
    wheels: [82, 249],
  },
  coupe: {
    body: 'M20 111V99Q20 88 37 83L73 75L112 48Q126 38 145 37H190Q208 38 225 51L252 73L286 83Q301 88 301 102V111Q301 119 291 119H30Q20 119 20 111Z',
    glass: 'M91 71L122 49Q130 43 145 43H157V71H91ZM165 43H188Q201 44 213 54L228 70H165V43Z',
    detail: 'M42 85H280M160 76V102M229 77V102M176 84H197M242 84H260',
    wheels: [82, 247],
  },
  van: {
    body: 'M22 111V48Q22 31 39 29L65 20H214Q230 20 241 34L267 66L289 77Q301 83 301 98V111Q301 119 291 119H32Q22 119 22 111Z',
    glass: 'M36 48Q36 37 48 35L70 28H148V58H36V48ZM157 28H208Q220 29 228 40L246 62L157 58V28Z',
    detail: 'M36 66H277M151 64V103M244 67V103M73 69V101M169 75H191M254 77H272',
    wheels: [79, 247],
  },
  wagon: {
    body: 'M21 111V94Q21 82 38 77L65 68L88 34Q96 24 113 23H213Q229 24 241 39L261 67L287 78Q300 84 301 99V111Q301 119 291 119H31Q21 119 21 111Z',
    glass: 'M78 63L98 36Q103 31 114 31H151V64H78ZM159 31H207Q219 32 228 43L242 63H159V31Z',
    detail: 'M42 76H280M154 69V102M238 70V102M170 79H191M249 79H267',
    wheels: [80, 246],
  },
  roadster: {
    body: 'M20 111V99Q20 87 38 82L75 74L112 60L135 55H197Q215 56 234 67L254 76L286 84Q301 89 301 102V111Q301 119 291 119H30Q20 119 20 111Z',
    glass: 'M128 57L151 32H169L181 58L128 57Z',
    detail: 'M45 84H280M116 62L128 82M187 59L200 78M158 67V101M222 75V101M174 84H195M239 85H258',
    wheels: [82, 247],
  },
};

const vehicles: readonly SceneVehicle[] = [
  { kind: 'suv', x: [-38, 30], y: [44, -52], mobile: true },
  { kind: 'sedan', x: [42, -34], y: [58, -36], reverse: true, mobile: true },
  { kind: 'pickup', x: [-55, 45], y: [30, -45], mobile: true },
  { kind: 'coupe', x: [52, -40], y: [65, -30], reverse: true, mobile: true },
  { kind: 'hatchback', x: [-35, 55], y: [40, -60], mobile: true },
  { kind: 'van', x: [45, -45], y: [70, -25], reverse: true, mobile: true },
  { kind: 'wagon', x: [-25, 35], y: [25, -30] },
  { kind: 'roadster', x: [30, -40], y: [50, -55] },
  { kind: 'sedan', x: [-30, 30], y: [20, -35], reverse: true },
  { kind: 'suv', x: [20, -25], y: [35, -25] },
];

function VehicleDrawing({ kind, reverse }: { readonly kind: VehicleKind; readonly reverse?: boolean }) {
  const shape = shapes[kind];
  return (
    <svg
      className={reverse ? 'vehicle-parallax-svg is-reversed' : 'vehicle-parallax-svg'}
      viewBox="0 0 320 150"
      focusable="false"
    >
      <ellipse className="vehicle-parallax-shadow" cx="160" cy="132" rx="132" ry="8" />
      <path className="vehicle-parallax-body" d={shape.body} />
      <path className="vehicle-parallax-glass" d={shape.glass} />
      <path className="vehicle-parallax-detail" d={shape.detail} />
      {shape.wheels.map((cx) => (
        <g key={cx}>
          <circle className="vehicle-parallax-wheel" cx={cx} cy="113" r="21" />
          <circle className="vehicle-parallax-rim" cx={cx} cy="113" r="11" />
          <circle className="vehicle-parallax-hub" cx={cx} cy="113" r="4" />
        </g>
      ))}
      <path className="vehicle-parallax-highlight" d="M47 78Q157 46 270 75" />
    </svg>
  );
}

function ParallaxVehicle({
  vehicle,
  progress,
  position,
}: {
  readonly vehicle: SceneVehicle;
  readonly progress: MotionValue<number>;
  readonly position: number;
}) {
  // Attach transforms only after hydration: SSR inline style attributes are blocked by the nonce-only CSP.
  const hydrated = useHydrated();
  const x = useTransform(progress, [0, 1], vehicle.x);
  const y = useTransform(progress, [0, 1], vehicle.y);
  return (
    <div
      className={`vehicle-parallax-position vehicle-parallax-position-${position}`}
      data-mobile={vehicle.mobile ? 'true' : 'false'}
    >
      <m.div
        className="vehicle-parallax-item"
        data-vehicle={vehicle.kind}
        style={hydrated ? { x, y } : undefined}
      >
        <VehicleDrawing kind={vehicle.kind} reverse={vehicle.reverse} />
      </m.div>
    </div>
  );
}

export function VehicleParallax() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: sceneRef,
    offset: ['start end', 'end start'],
  });
  const progress = useSpring(scrollYProgress, { stiffness: 85, damping: 24, mass: 0.45 });

  return (
    <LazyMotion features={domAnimation}>
      <div className="vehicle-parallax" ref={sceneRef} aria-hidden="true" data-testid="vehicle-parallax">
        {vehicles.map((vehicle, index) => (
          <ParallaxVehicle
            key={`${vehicle.kind}-${index}`}
            vehicle={vehicle}
            progress={progress}
            position={index + 1}
          />
        ))}
      </div>
    </LazyMotion>
  );
}
