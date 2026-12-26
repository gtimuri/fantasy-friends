'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const PLAYER_IMAGE = '/players/948261.png';

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function makeCardTexture(back = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1400;
  const ctx = canvas.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 900, 1400);
  bg.addColorStop(0, '#071a52');
  bg.addColorStop(.48, '#102d87');
  bg.addColorStop(1, '#07102e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 900, 1400);

  // Тонкие диагональные линии и световые пятна в палитре АПЛ.
  ctx.save();
  ctx.globalAlpha = .17;
  for (let i = -1400; i < 1800; i += 74) {
    ctx.strokeStyle = i % 148 ? '#7cecff' : '#f5a8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 1000, 1400);
    ctx.stroke();
  }
  ctx.restore();
  const glow = ctx.createRadialGradient(690, 300, 20, 690, 300, 620);
  glow.addColorStop(0, 'rgba(0,224,255,.35)');
  glow.addColorStop(1, 'rgba(0,224,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 900, 1400);

  ctx.strokeStyle = 'rgba(179,239,255,.9)';
  ctx.lineWidth = 8;
  roundedRect(ctx, 24, 24, 852, 1352, 48);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.18)';
  ctx.lineWidth = 2;
  roundedRect(ctx, 42, 42, 816, 1316, 34);
  ctx.stroke();

  if (!back) {
    // Фотография футболиста загружается отдельно и рисуется поверх фоновой текстуры.
    ctx.fillStyle = 'rgba(0,0,0,.24)';
    ctx.fillRect(58, 60, 784, 900);
    ctx.fillStyle = '#d7f6ff';
    ctx.font = '800 34px Arial';
    ctx.letterSpacing = '12px';
    ctx.fillText('FANTASY & FRIENDS', 76, 105);
    ctx.font = '900 30px Arial';
    ctx.fillStyle = '#d6f5ff';
    ctx.fillText('ПРЕМИАЛЬНАЯ КОЛЛЕКЦИЯ', 76, 164);
    ctx.fillStyle = '#fff';
    ctx.font = '900 90px Arial';
    ctx.fillText('МОРГАН', 76, 1080);
    ctx.font = '900 104px Arial';
    ctx.fillText('РОДЖЕРС', 76, 1190);
    ctx.font = '700 38px Arial';
    ctx.fillStyle = '#c9eaff';
    ctx.fillText('АСТОН ВИЛЛА', 80, 1260);
    ctx.fillStyle = '#d8fbff';
    ctx.font = '900 30px Arial';
    ctx.fillText('СЕЗОН 2026/27  •  ПЕРВАЯ ПОЛОВИНА', 80, 1320);
    ctx.textAlign = 'right';
    ctx.font = '900 50px Arial';
    ctx.fillStyle = '#b7f5ff';
    ctx.fillText('HOLO', 820, 105);
    ctx.textAlign = 'left';
    // Badge
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    roundedRect(ctx, 690, 1170, 132, 132, 28);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '900 48px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('F&F', 756, 1248);
    ctx.font = '700 18px Arial';
    ctx.fillText('ORIGINAL', 756, 1278);
  } else {
    ctx.fillStyle = '#d8f6ff';
    ctx.font = '800 34px Arial';
    ctx.fillText('FANTASY & FRIENDS  /  HOLO', 76, 112);
    ctx.fillStyle = '#fff';
    ctx.font = '900 72px Arial';
    ctx.fillText('КУЧУГУРЫ > ХАЛЛ', 76, 250);
    ctx.font = '700 30px Arial';
    ctx.fillStyle = '#b9dfff';
    ctx.fillText('СОСТАВ ПОЛЬЗОВАТЕЛЯ', 80, 310);

    const stats = [
      ['ПОЛЬЗОВАТЕЛЬ', 'gtimuri'],
      ['ОЧКИ ЗА СЕЗОН', '63'],
      ['ИСПОЛЬЗОВАНИЕ', '12 / 15 туров'],
      ['СТОИМОСТЬ ИГРОКА', '8.0 млн'],
    ];
    stats.forEach(([label, value], i) => {
      const y = 430 + i * 190;
      ctx.fillStyle = 'rgba(255,255,255,.085)';
      roundedRect(ctx, 72, y, 756, 142, 24);
      ctx.fill();
      ctx.fillStyle = '#b9dfff';
      ctx.font = '700 26px Arial';
      ctx.fillText(label, 106, y + 48);
      ctx.fillStyle = '#fff';
      ctx.font = '900 54px Arial';
      ctx.fillText(value, 106, y + 112);
    });
    ctx.fillStyle = '#d7f6ff';
    ctx.font = '700 30px Arial';
    ctx.fillText('АПЛ  •  ПЕРВАЯ ПОЛОВИНА СЕЗОНА 2026/27', 80, 1285);
    ctx.font = '900 42px Arial';
    ctx.textAlign = 'right';
    ctx.fillText('F&F', 818, 1330);
    ctx.textAlign = 'left';
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function makeFoilMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uPointer: { value: new THREE.Vector2(.5, .5) } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec2 uPointer;
      varying vec2 vUv;
      void main() {
        float sweep = sin((vUv.x * 7.0 + vUv.y * 3.0) + uTime * 0.55 + uPointer.x * 2.8);
        float bands = sin((vUv.x * 19.0 - vUv.y * 11.0) - uTime * 0.25);
        vec3 a = vec3(0.10, 0.78, 1.0);
        vec3 b = vec3(0.78, 0.25, 1.0);
        vec3 c = vec3(0.35, 1.0, 0.83);
        vec3 foil = mix(a, b, smoothstep(-0.7, 0.8, sweep));
        foil = mix(foil, c, smoothstep(0.25, 0.95, bands) * 0.42);
        float sheen = pow(max(0.0, sweep * 0.5 + 0.5), 5.0) * 0.34;
        float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(0.0, 0.18, 1.0-vUv.x)
                   * smoothstep(0.0, 0.18, vUv.y) * smoothstep(0.0, 0.18, 1.0-vUv.y);
        gl_FragColor = vec4(foil + sheen, (0.12 + sheen) * edge);
      }
    `,
  });
}

export default function HoloCardPreviewPage() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [flipped, setFlipped] = useState(false);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError(true);
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0, 10);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    host.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';

    scene.add(new THREE.AmbientLight(0xffffff, 2.1));
    const key = new THREE.DirectionalLight(0xffffff, 3.2);
    key.position.set(-3, 5, 7);
    scene.add(key);
    const rim = new THREE.PointLight(0x55cfff, 32, 18);
    rim.position.set(4, 1, 4);
    scene.add(rim);
    const violet = new THREE.PointLight(0xb34dff, 24, 18);
    violet.position.set(-4, -2, 3);
    scene.add(violet);

    const card = new THREE.Group();
    scene.add(card);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(3.35, 5.15, 0.075),
      new THREE.MeshPhysicalMaterial({ color: 0x172b6a, metalness: 0.86, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 })
    );
    card.add(body);

    const front = new THREE.Mesh(new THREE.PlaneGeometry(3.31, 5.11), new THREE.MeshBasicMaterial({ map: makeCardTexture(false) }));
    front.position.z = 0.039;
    card.add(front);

    const back = new THREE.Mesh(new THREE.PlaneGeometry(3.31, 5.11), new THREE.MeshBasicMaterial({ map: makeCardTexture(true) }));
    back.position.z = -0.039;
    back.rotation.y = Math.PI;
    card.add(back);

    const foilFront = new THREE.Mesh(new THREE.PlaneGeometry(3.31, 5.11), makeFoilMaterial());
    foilFront.position.z = 0.041;
    card.add(foilFront);
    const foilBack = new THREE.Mesh(new THREE.PlaneGeometry(3.31, 5.11), makeFoilMaterial());
    foilBack.position.z = -0.041;
    foilBack.rotation.y = Math.PI;
    card.add(foilBack);

    // Портрет игрока — отдельный слой поверх лицевой текстуры.
    const portrait = new THREE.TextureLoader().load(PLAYER_IMAGE, (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      const photo = new THREE.Mesh(
        new THREE.PlaneGeometry(2.85, 2.82),
        new THREE.MeshBasicMaterial({ map: texture, transparent: true })
      );
      photo.position.set(0, 0.72, 0.043);
      card.add(photo);
    });

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.5, 6.1),
      new THREE.MeshBasicMaterial({ color: 0x020817, transparent: true, opacity: 0.35 })
    );
    shadow.position.set(0.18, -0.18, -0.22);
    shadow.rotation.x = -0.08;
    card.add(shadow);

    let targetX = -0.08;
    let targetY = 0.28;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let velocityX = 0;
    let velocityY = 0;
    let pointer = new THREE.Vector2(.5, .5);
    const onDown = (event: PointerEvent) => {
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      renderer.domElement.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer = new THREE.Vector2((event.clientX - rect.left) / rect.width, 1 - (event.clientY - rect.top) / rect.height);
      if (!dragging) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      velocityY = dx * 0.008;
      velocityX = dy * 0.006;
      targetY += velocityY;
      targetX += velocityX;
      lastX = event.clientX;
      lastY = event.clientY;
    };
    const onUp = () => { dragging = false; };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointercancel', onUp);

    const resize = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.z = width < 520 ? 11.2 : 10;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    let frame = 0;
    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      frame += 0.012;
      if (!dragging) {
        targetY += velocityY;
        targetX += velocityX;
        velocityY *= 0.94;
        velocityX *= 0.94;
      }
      card.rotation.y += (targetY - card.rotation.y) * 0.12;
      card.rotation.x += (targetX - card.rotation.x) * 0.12;
      card.rotation.z += (Math.sin(frame * 0.45) * 0.025 - card.rotation.z) * 0.025;
      [foilFront.material, foilBack.material].forEach((mat) => {
        const shader = mat as THREE.ShaderMaterial;
        shader.uniforms.uTime.value = frame;
        shader.uniforms.uPointer.value.copy(pointer);
      });
      renderer.render(scene, camera);
    };
    animate();

    const flipTo = (showBack: boolean) => {
      targetY = showBack ? Math.PI : 0.28;
      targetX = showBack ? 0.06 : -0.08;
      velocityX = 0;
      velocityY = 0;
    };
    window.addEventListener('holo-flip', ((event: CustomEvent) => flipTo(event.detail === 'back')) as EventListener);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointercancel', onUp);
      window.removeEventListener('holo-flip', ((event: CustomEvent) => flipTo(event.detail === 'back')) as EventListener);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => {
            if ('map' in material && material.map) material.map.dispose();
            material.dispose();
          });
        }
      });
      portrait.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, []);

  const flip = () => {
    const next = !flipped;
    setFlipped(next);
    window.dispatchEvent(new CustomEvent('holo-flip', { detail: next ? 'back' : 'front' }));
  };
  const reset = () => {
    setFlipped(false);
    window.dispatchEvent(new CustomEvent('holo-flip', { detail: 'front' }));
  };

  return (
    <main className="relative min-h-[calc(100svh-7rem)] overflow-hidden px-4 pb-12 pt-5 text-white sm:px-8">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute left-1/2 top-1/3 h-[34rem] w-[34rem] -translate-x-1/2 rounded-full bg-[#1d4ed8]/20 blur-[130px]" />
        <div className="absolute left-[12%] top-[48%] h-64 w-64 rounded-full bg-cyan-400/10 blur-[100px]" />
        <div className="absolute right-[8%] top-[20%] h-72 w-72 rounded-full bg-fuchsia-500/10 blur-[110px]" />
      </div>
      <header className="mx-auto max-w-6xl text-center">
        <p className="text-[11px] font-black uppercase tracking-[.34em] text-cyan-200/80">Fantasy & Friends · коллекция</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">HOLO-карточка</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/55 sm:text-base">
          Потяни карточку мышкой или пальцем, чтобы вращать её. Наклон меняет голографический перелив.
        </p>
      </header>

      <section className="mx-auto mt-4 grid max-w-6xl items-center gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-10">
        <div className="relative mx-auto h-[min(66svh,650px)] min-h-[430px] w-full max-w-[560px] sm:h-[680px]">
          <div className="pointer-events-none absolute inset-x-[10%] bottom-[8%] h-20 rounded-[50%] bg-cyan-300/20 blur-3xl" />
          {webglError ? (
            <div className="flex h-full items-center justify-center rounded-3xl border border-white/10 bg-white/5 text-center text-sm text-white/60">WebGL недоступен в этом браузере.</div>
          ) : (
            <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" aria-label="Интерактивная 3D HOLO-карточка Моргана Роджерса" />
          )}
          <div className="pointer-events-none absolute bottom-2 left-0 right-0 text-center text-[10px] font-bold uppercase tracking-[.24em] text-white/35">Перетаскивай · вращай · рассматривай</div>
        </div>

        <aside className="mx-auto w-full max-w-[360px] rounded-[28px] border border-white/10 bg-[#071126]/75 p-5 shadow-[0_20px_80px_rgba(0,0,0,.3)] backdrop-blur-xl lg:mx-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-[.2em] text-cyan-200">Редкость</span>
            <span className="rounded-full border border-cyan-200/30 bg-cyan-300/10 px-3 py-1 text-[10px] font-black tracking-[.18em] text-cyan-100">HOLO</span>
          </div>
          <h2 className="mt-3 text-2xl font-black">Морган Роджерс</h2>
          <p className="mt-1 text-sm text-white/55">Астон Вилла · сезон 2026/27</p>
          <div className="my-5 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-white/[.06] p-3"><p className="text-[10px] font-bold uppercase text-white/40">Очки</p><p className="mt-1 text-2xl font-black">63</p></div>
            <div className="rounded-2xl bg-white/[.06] p-3"><p className="text-[10px] font-bold uppercase text-white/40">Использование</p><p className="mt-1 text-2xl font-black">12/15</p></div>
            <div className="col-span-2 rounded-2xl bg-white/[.06] p-3"><p className="text-[10px] font-bold uppercase text-white/40">Стоимость в F&F</p><p className="mt-1 text-2xl font-black">8.0 млн</p></div>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={reset} className="flex-1 rounded-xl border border-white/15 px-3 py-3 text-sm font-bold text-white/80 transition hover:bg-white/10">Лицевая</button>
            <button type="button" onClick={flip} className="flex-1 rounded-xl bg-cyan-300 px-3 py-3 text-sm font-black text-[#041126] transition hover:bg-cyan-200">{flipped ? 'На лицевую' : 'Оборот'}</button>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-white/40">Пользователь: <span className="font-bold text-white/70">gtimuri</span><br/>Состав: <span className="font-bold text-white/70">Кучугуры &gt; Халл</span></p>
        </aside>
      </section>
      <p className="mx-auto mt-1 max-w-2xl text-center text-[11px] leading-relaxed text-white/30">Демонстрационная страница — отдельно от игровых разделов. Карточку можно вращать как на компьютере, так и на телефоне.</p>
    </main>
  );
}
