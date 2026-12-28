{
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Videos: play inside the page on the real site; anywhere else the link opens the video itself
  if (/github\.io$|^localhost$/.test(location.hostname)) document.querySelectorAll('a.play').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const f = document.createElement('iframe');
    f.src = a.dataset.embed; f.allow = 'autoplay; fullscreen; picture-in-picture'; f.allowFullscreen = true; f.title = a.getAttribute('aria-label');
    a.replaceWith(f);
  }));

  // One canvas helper: keeps size right, pauses off screen, draws one still frame for reduced motion
  const run = (cv, make) => {
    const g = cv.getContext('2d'); let W = 0, H = 0, draw, seen = true;
    new ResizeObserver(() => {
      const d = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; if (!W) return;
      cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); draw = make(g, W, H, cv); draw(4000);
    }).observe(cv);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(cv);
    if (!still && !cv.hasAttribute('data-still')) { const loop = t => { if (seen && draw) draw(t); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
  };
  // Tilt: where "down" really is, measured on the screen. Phones only; nothing changes until a real reading arrives.
  const tilt = { live: 0, on: false, x: 0, y: 1, gx: 0, gy: 1, t: 0, loose: 0, fill: 0, ms: .016, ease: 1 };
  const sense = e => {
    if (e.beta == null || e.gamma == null) return;
    const k = Math.PI / 180, b = e.beta * k, c = e.gamma * k, gx = Math.cos(b) * Math.sin(c), gy = Math.sin(b), o = (screen.orientation?.angle ?? window.orientation ?? 0) * k;
    tilt.x = gx * Math.cos(o) + gy * Math.sin(o); tilt.y = gy * Math.cos(o) - gx * Math.sin(o); tilt.on = true;
  };
  const settle = now => {
    const dt = Math.min(.05, (now - tilt.t) / 1000 || 0); tilt.t = now; if (!tilt.on) return dt;
    // A slower phone gets shorter strings instead of a stutter
    if (dt < .05) tilt.ms += (dt - tilt.ms) * .04; tilt.ease = Math.max(.35, Math.min(1, tilt.ease + (tilt.ms > .021 ? -.004 : tilt.ms < .0175 ? .0008 : 0)));
    // Turning the phone loosens everything for a moment; held still, it thickens again
    const turn = Math.min(1, Math.hypot(tilt.x - tilt.gx, tilt.y - tilt.gy) * 1.6); tilt.loose += (turn - tilt.loose) * Math.min(1, dt * (turn > tilt.loose ? 5 : .5)); tilt.fill = Math.min(1, tilt.fill + dt / 9);
    const k = Math.min(1, dt * 2.4); tilt.live = Math.min(1, tilt.live + dt * .8); tilt.gx += (tilt.x - tilt.gx) * k; tilt.gy += (tilt.y - tilt.gy) * k;
    return dt;
  };
  const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

  // MingKe's own Processing piece from the original site, rebuilt from the recording so it runs live.
  // Columns of points orbit one axis: short and dense near the middle, long and loose further out, every point flickering.
  // How a point behaves once the phone's tilt pulls on it. Three depths: far dust, a middle, and a few close, long, heavy ones.
  // 7-8 drift, 9-10 speed, 11 how quickly it answers, 12 pace, 13-14 its pull, remembered, 15 stretch in seconds, 16 longest string, 17 size, 18 light, 19 rhythm, 20-21 where it spreads to so no corner stays empty
  const thick = () => {
    const c = Math.random(), a = Math.random(), e = Math.random(), L = c < .62 ? 0 : c < .91 ? 1 : 2;
    return [0, 0, 0, 0, .25 + .7 * Math.random(), [.08 + .22 * a, .14 + .5 * a * a, .4 + .8 * a][L], 0, 0, [.4, .6 + 4 * e * e, 2.5 + 7 * e * e][L], [2, 7, 18][L], [.62, 1, 1.5 + .9 * e][L], [.6, .95, 1][L], .16 + .3 * Math.random(), L ? 0 : Math.random() - .5, Math.random() - .5];
  };
  const columns = (g, W, H, cv) => {
    const r = rnd(1229), C = [], S = Math.max(W, H * .62), cx = W * .53, cy = H * .5, n = W < 700 ? 96 : 150;
    for (let i = 0; i < n; i++) {
      const q = Math.pow(r(), 1.35), R = S * (.012 + .47 * q), P = [], m = 20 + Math.floor(r() * 36), len = H * (.1 + .62 * Math.min(1, q * 3.2)) * (.6 + r() * .8), gap = H * (.012 + .2 * q * r());
      const big = r() ** 2.2;
      for (let k = 0; k < m; k++) P.push([gap + len * r() ** (1.25 - .3 * q), (r() - .5) * (2 + 9 * q * r()), .4 + r() ** 1.6 * (.5 + .75 * big), r() * 6.283, 1.6 + r() * 5, .35 + .65 * r(), .25 + r() ** .8 * 3.4, ...thick()]);
      C.push([R, r() * 6.283, .1 + r() * .09, P, (r() - .5) * H * .13 * Math.min(1, q * 4), 0]);
    }
    // One soft dot, drawn once and reused
    const dot = document.createElement('canvas'); dot.width = dot.height = 32; const d = dot.getContext('2d'), G = d.createRadialGradient(16, 16, 0, 16, 16, 16);
    G.addColorStop(0, 'rgba(246,245,236,1)'); G.addColorStop(.42, 'rgba(246,245,236,.92)'); G.addColorStop(.62, 'rgba(246,245,236,.28)'); G.addColorStop(1, 'rgba(246,245,236,0)'); d.fillStyle = G; d.fillRect(0, 0, 32, 32);
    const box = cv.parentElement, m = { x: 0, y: 0 }; let tx = 0, ty = 0;
    box.onpointermove = e => { const b = cv.getBoundingClientRect(); m.x = (e.clientX - b.left) / W - .5; m.y = (e.clientY - b.top) / H - .5; };
    box.onpointerleave = () => { m.x = m.y = 0; };
    // The points come out one by one, like stars: each has its own moment, flares a little, then settles
    return t => {
      const s = t / 1000, age = still ? 99 : (performance.now() - (window.dusk ||= performance.now())) / 1000; tx += (m.x * .9 - tx) * .03; ty += (m.y * .5 - ty) * .03;
      // With a phone's tilt, every point is pulled the way gravity points: light ones lag, heavy ones run ahead.
      // Whatever leaves one side comes back on the other, so the screen stays full. Held upright, they find their columns again.
      const dt = settle(performance.now()), live = tilt.live, X = W + 16, Y = H + 16, G = H * .065 * live, gx = tilt.gx * G, gy = tilt.gy * G, lean = Math.abs(tilt.gx) / (Math.hypot(tilt.gx, tilt.gy) + .15), fill = tilt.fill * tilt.fill * (3 - 2 * tilt.fill), home = .4 * Math.max(0, 1 - lean * 2.6) ** 2;
      g.clearRect(0, 0, W, H);
      for (const c of C) {
        const [R, a0, v, P, off] = c; c[5] += dt * v * live * .9;
        const a = a0 + s * v - c[5] + tx + (window.heroP || 0) * .9, x = cx - R * Math.cos(a), y = Math.sin(a), far = .72 + .42 * y;
        for (const q of P) {
          const [h, j, z, p, f, al, born] = q;
          const lit = age > 6 ? 1 : (age - born) / .9; if (lit <= 0) continue;
          let px = x + j * y, py = cy + off + y * h * (1 + ty), edge = 1;
          if (live) {
            // Slow noise over the screen: currents that hurry, linger and wander sideways
            const u = (px + q[7]) / H, w = (py + q[8]) / H, n1 = Math.sin(u * 6.1 + s * .21 + 2.2 * Math.sin(w * 3.7 - s * .13 + p * .6)), n2 = Math.sin(w * 7.3 - s * .17 + 2 * Math.sin(u * 4.9 + s * .11) + p * .7);
            const slip = Math.max(0, Math.sin(s * q[19] + p * 3 + n2 * .8)), pace = q[12] * (.1 + 2.1 * slip * slip * slip + 2 * tilt.loose) * (1 + .5 * n1),  // it sticks, gives way slowly, and sticks again
              side = pace * .3 * n2, air = H * .003 * live;
            q[9] += (gx * pace - gy * side + air * n2 - q[7] * home - q[9]) * q[11] * dt; q[10] += (gy * pace + gx * side + air * n1 - q[10]) * q[11] * dt;
            q[13] += (q[9] - q[13]) * dt * (.45 + tilt.loose); q[14] += (q[10] - q[14]) * dt * (.45 + tilt.loose);
            q[7] += q[9] * dt; q[8] += q[10] * dt; q[7] -= Math.round(q[7] / X) * X; q[8] -= Math.round(q[8] / Y) * Y;
            const ax = px, ay = py; px += q[7] + q[20] * X * fill + 8; py += q[8] + q[21] * Y * fill + 8; px -= Math.floor(px / X) * X + 8; py -= Math.floor(py / Y) * Y + 8;
            if (ax < -6 || ax > W + 6 || ay < -6 || ay > H + 6) edge = live;
          }
          if (py < -6 || py > H + 6) continue;
          let l = lit < 1 ? .2 + .8 * lit : lit < 1.6 && age < 6 ? 1 : Math.sin(s * f + p); if (live && q[16] > 2) l += (.62 - l) * .75 * live; if (l < -.25) continue;
          const flare = lit < 1.6 && age < 6 ? Math.sin(Math.min(1, lit / 1.6) * Math.PI) : 0, k = z * (1.5 + far * 1.3) * (1 + flare * .3) * (1 + (q[17] - 1) * live); if (live) edge *= 1 + (q[18] - 1) * live; g.globalAlpha = Math.min(1, edge * al * (l + .25) * .85 * Math.min(1, lit * lit) + flare * .3);
          // The string behind it stretches while it slides and slowly draws back in while it sticks
          if (live && (age > 6 || lit > 1.6)) {
            const len = Math.min(H * .34, Math.hypot(q[13], q[14]) * q[15]), n = Math.min(q[16] * tilt.ease | 0, len / (3 + k * 1.3) | 0);
            if (n > 0) {
              const A = g.globalAlpha * live, vx = q[13] * q[15], vy = q[14] * q[15], fit = len / (Math.hypot(vx, vy) + .01), bx = (q[9] - q[13]) * q[15] * .5, by = (q[10] - q[14]) * q[15] * .5;
              for (let i = 1; i <= n; i++) { const o = i / n, c = o * (1 - o) * fit, w = k * (1 - o * .62); g.globalAlpha = A * (1 - o * .8); g.drawImage(dot, px - vx * fit * o - bx * c - w, py - vy * fit * o - by * c - w, w * 2, w * 2); }
              g.globalAlpha = A / live;
            }
          }
          g.drawImage(dot, px - k, py - k, k * 2, k * 2);
        }
      }
      g.globalAlpha = 1;
    };
  };

  // Threads between two hands, from IT LINGERS
  const silk = (g, W, H) => {
    const T = []; for (let f = 0; f < 5; f++) for (let s = 0; s < 16; s++) T.push([f, Math.random() * 6.3, .7 + Math.random() * .6, (Math.random() - .5) * 13, .4 + Math.random() * .9, .15 + Math.random() * .5]);
    return t => {
      const s = t / 1000, o = .5 + .5 * Math.sin(s * .45), x0 = W * (.26 - .14 * o), x1 = W * (.74 + .14 * o), loose = 1 - o * .85, fan = H * .062;
      g.clearRect(0, 0, W, H);
      for (const [f, a, k, off, w, al] of T) {
        g.beginPath();
        for (let i = 0; i <= 40; i++) { const u = i / 40, m = Math.sin(Math.PI * u), x = x0 + (x1 - x0) * u, y = H * .36 + (f - 2) * fan + m * (loose * H * .27 * k + off + Math.sin(u * 7 + a + s * 1.2) * H * .035 * loose); i ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.strokeStyle = `rgba(245,245,240,${al})`; g.lineWidth = w; g.stroke();
      }
    };
  };
  const kinds = { columns, silk };
  document.querySelectorAll('canvas[data-draw]').forEach(c => run(c, kinds[c.dataset.draw]));

  // Android usually gives the tilt straight away. iPhone only gives it after a tap and the system's own question,
  // so the button shows up only when no reading has come in.
  const front = document.querySelector('.hero');
  if (front && !still && window.DeviceOrientationEvent && matchMedia('(pointer:coarse)').matches) {
    const start = () => addEventListener('deviceorientation', sense); start();
    if (DeviceOrientationEvent.requestPermission) setTimeout(() => {
      if (tilt.on) return;
      const b = document.createElement('button'); b.className = 'tilt'; b.type = 'button'; b.textContent = 'Tap to tilt'; front.append(b);
      b.addEventListener('click', async () => {
        let ok = false; try { ok = await DeviceOrientationEvent.requestPermission() === 'granted'; } catch {}
        if (ok) start(); else b.textContent = 'No motion access';
        setTimeout(() => b.remove(), ok ? 0 : 1800);
      });
      addEventListener('scroll', () => b.classList.toggle('off', scrollY > innerHeight * .1), { passive: true });
    }, 1200);
  }

  // Tools: pick one to light up the works it was used in
  const pick = b => {
    const on = b.dataset.w.split(' ');
    document.querySelectorAll('.tools button').forEach(x => x.setAttribute('aria-pressed', x === b));
    document.querySelectorAll('.tools li').forEach(l => l.classList.toggle('on', on.includes(l.dataset.w)));
  };
  document.querySelectorAll('.tools button').forEach(b => b.addEventListener('click', () => pick(b)));

  // Type arrives as you scroll. The opening is the point columns alone; the name forms on the first scroll,
  // gathering out of the points, and every title and text below rises into place when it comes into view.
  const root = document.documentElement;

  // Loading. On the home page every picture is fetched and decoded while the opening is on screen: the points come out
  // and the line at the bottom fills, then the page unlocks. Elsewhere a picture fades in once it is ready.
  const pics = [...document.images], ready = i => i.decode().catch(() => {});
  pics.forEach(i => { if (!i.complete) { i.classList.add('wait'); const go = () => i.classList.remove('wait'); i.addEventListener('load', go, { once: true }); i.addEventListener('error', go, { once: true }); } });
  if (document.querySelector('.stage') && !still && !location.hash && scrollY < 10) {
    let n = 0; const all = [document.fonts.ready, ...pics.map(ready)], show = v => root.style.setProperty('--load', v);
    const open = () => { show(1); setTimeout(() => root.classList.remove('loading'), 350); };
    root.classList.add('loading'); show(0);
    all.forEach(a => a.then(() => show(++n / all.length)));
    Promise.race([Promise.all(all), new Promise(r => setTimeout(r, 6000))]).then(open);
  }
  const clamp = v => Math.max(0, Math.min(1, v)), ease = v => 1 - (1 - v) ** 3;
  const split = el => {
    if (el.children.length && !el.querySelector('br,small')) return [el];
    if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', el.textContent.trim());
    const out = [];
    [...el.childNodes].forEach(n => {
      if (n.nodeType !== 3) { if (n.nodeName === 'SMALL') out.push(n); if (n.nodeName === 'BR') n.remove(); return; }
      const line = document.createElement('span'); line.className = 'ln'; line.ariaHidden = true;
      n.textContent.split(/(\s+)/).forEach(w => {
        if (!w.trim()) { if (w && line.childNodes.length) line.append(' '); return; }
        const word = document.createElement('span'); word.className = 'wd';
        [...w].forEach(c => { const l = document.createElement('span'); l.className = 'lt'; l.textContent = c; word.append(l); out.push(l); });
        line.append(word);
      });
      n.replaceWith(line);
    });
    return out;
  };
  const clear = e => { e.style.cssText = ''; };
  const rise = (e, p, big) => {
    if (p >= 1) return clear(e);
    const q = ease(p), t = e.style; t.opacity = p <= 0 ? 0 : 1;
    if (big) t.transform = `translateY(${(1 - q) * 112}%)`; else { t.transform = `translateY(${(1 - q) * 16}px)`; t.clipPath = `inset(0 0 ${(1 - q) * 100}% 0)`; }
  };
  const lift = (e, p) => {
    if (p >= 1) return clear(e);
    const q = ease(p), t = e.style; t.opacity = p <= 0 ? 0 : 1; t.clipPath = `inset(${(1 - q) * 100}% 0 0 0)`; t.transform = `translateY(${(1 - q) * 48}px)`;
  };
  const dots = (e, p) => {
    if (p >= 1) return clear(e);
    const q = ease(p) * 78, t = e.style; t.opacity = clamp(p * 3);
    t.maskImage = t.webkitMaskImage = `radial-gradient(circle,#000 ${q}%,#0000 ${q + 12}%)`; t.maskSize = t.webkitMaskSize = '4px 4px';
  };
  if (!still) {
    root.classList.add('fx');
    const hero = document.querySelector('.hero'), stage = document.querySelector('.stage'), items = [];
    const inHero = e => hero && hero.contains(e);
    document.querySelectorAll('h1,h2,h3').forEach(e => { if (!inHero(e) && !e.closest('footer')) items.push({ e, parts: split(e), big: true, dur: 800, gap: 0 }); });
    document.querySelectorAll('.grid p,.reel p,.tools button,.tools li,.lead,.me dl>div,.facts div,.text p,.text li,.sys').forEach(e => { if (!e.closest('h3')) items.push({ e, parts: [e], big: false, dur: 700, gap: 0 }); });
        const io = new IntersectionObserver(es => es.forEach(({ target, isIntersecting, boundingClientRect: r }) => {
      const o = items.find(x => x.e === target); if (o.t0 || o.done) return;
      if (r.bottom < 0) { o.done = 1; o.parts.forEach(clear); } else if (isIntersecting) o.t0 = performance.now() + (target.matches('button') ? 0 : [...target.parentElement.children].indexOf(target) * 45);
    }), { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.pic,.reel .play,.top,.media>*').forEach(e => items.push({ e, parts: [e], pic: true, dur: 1050, gap: 0 }));
    const step = (o, x, p) => o.pic ? lift(x, p) : rise(x, p, o.big);
    items.forEach(o => { o.parts.forEach(x => step(o, x, 0)); io.observe(o.e); });

    // Covers rest in black and white. A mouse brings one into colour; on a phone the one nearest the middle does it.
    if (!matchMedia('(hover:hover)').matches) {
      const cov = [...document.querySelectorAll('.grid .pic,.reel .play')]; let queued = 0;
      const look = () => { queued = 0; const mid = innerHeight * .46; let best, d = innerHeight * .3; const R = cov.map(e => e.getBoundingClientRect()); R.forEach((r, i) => { const x = Math.abs(r.top + r.height / 2 - mid); if (x < d) { d = x; best = r.top; } }); cov.forEach((e, i) => e.classList.toggle('lit', best !== undefined && Math.abs(R[i].top - best) < 4)); };
      addEventListener('scroll', () => { if (!queued) queued = requestAnimationFrame(look); }, { passive: true }); look();
    }

    // Hover: the title rolls up and rises back in, the same move it arrived with
    if (matchMedia('(hover:hover)').matches) items.forEach(o => {
      const a = o.big && o.e.closest('.grid a,.nx a'); if (!a) return;
      a.addEventListener('mouseenter', () => { if (o.done) o.parts.forEach((l, i) => l.className === 'lt' && l.animate([{ transform: 'none' }, { transform: 'translateY(-112%)', offset: .42, easing: 'steps(1,end)' }, { transform: 'translateY(112%)', offset: .43, easing: 'cubic-bezier(.2,.7,.2,1)' }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.6,0,.8,.4)' })); });
    });

    // The opening
    let name, slogan, cloud, g2, pts = [], last = -1;
    const nav = hero && [...hero.querySelectorAll('header a')].slice(1);
    const build = () => {
      if (!cloud) return; const b = hero.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), W = b.width, H = b.height;
      cloud.width = W * d; cloud.height = H * d; g2.setTransform(d, 0, 0, d, 0, 0);
      const o = document.createElement('canvas'); o.width = W; o.height = H; const c = o.getContext('2d', { willReadFrequently: true });
      const st = getComputedStyle(name[0].closest('h1')); c.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`; c.fillStyle = '#fff';
      name.forEach(l => { l.style.cssText = ''; const q = l.getBoundingClientRect(), m = c.measureText(l.textContent); c.fillText(l.textContent, q.left - b.left, q.top - b.top + (q.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent); });
      const px = c.getImageData(0, 0, W, H).data, step = Math.max(3, parseFloat(st.fontSize) / 24), cols = Array.from({ length: 46 }, () => W * (.04 + .92 * Math.random())); pts = [];
      for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) if (px[((y | 0) * (W | 0) + (x | 0)) * 4 + 3] > 120) pts.push([x, y, cols[Math.random() * 46 | 0], Math.random() * H * 1.3 - H * .15, Math.random(), .5 + Math.random() * .8]);
      last = -1;
    };
    const frame = now => {
      for (const o of items) if (o.t0 && !o.done && now >= o.t0) {
        let left = 0; o.parts.forEach((x, i) => { const p = clamp((now - o.t0 - i * o.gap) / o.dur); step(o, x, p); if (p < 1) left = 1; }); if (!left) o.done = 1;
      }
      if (hero) {
        const P = clamp(scrollY / Math.max(1, stage.offsetHeight - innerHeight)); window.heroP = P;
        if (Math.abs(P - last) > .0004) {
          last = P; const n = clamp((P - .05) / .6);
          const W = cloud.clientWidth, H = cloud.clientHeight, solid = clamp((n - .82) / .18); g2.clearRect(0, 0, W, H); g2.fillStyle = '#f6f5ec';
          if (n > 0 && solid < 1) for (const [x, y, sx, sy, r, z] of pts) { const p = clamp((n / .84 - r * .35) / .65), e = p * p * (3 - 2 * p), ex = clamp((e - .25) / .75); g2.globalAlpha = clamp(p * 4) * (1 - solid); const k = z * (1 + .5 * e); g2.fillRect(sx + (x - sx) * ex * ex * (3 - 2 * ex), sy + (y - sy) * e, k * 1.5, k * 1.5); }
          name.forEach(l => { l.style.cssText = solid < 1 ? `opacity:${solid}` : ''; });
          dots(slogan, clamp((P - .62) / .22));
          nav.forEach((a, i) => { a.style.opacity = clamp((P - .5 - i * .06) / .2); a.style.pointerEvents = P < .5 ? 'none' : ''; });
          hero.classList.toggle('past', P >= 1);
          hero.querySelector('.cue').style.opacity = 1 - clamp(P / .12);
        }
      }
      requestAnimationFrame(frame);
    };
    if (hero) {
      name = split(hero.querySelector('h1')); slogan = hero.querySelector('p');
      cloud = document.createElement('canvas'); cloud.className = 'cloud'; g2 = cloud.getContext('2d'); hero.insertBefore(cloud, hero.querySelector('header'));
      let w = 0; new ResizeObserver(() => { if (hero.clientWidth !== w) { w = hero.clientWidth; build(); } }).observe(hero);
      document.fonts.ready.then(() => { build(); });
      nav.forEach(a => a.addEventListener('focus', () => { a.style.opacity = 1; }));
    }
    requestAnimationFrame(frame);
  }
}
