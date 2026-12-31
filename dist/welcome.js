/* Choose a welcome by the Beijing calendar, once per page arrival. */
(function () {
  'use strict';
  const screen = document.getElementById('welcome-screen');
  const skip = document.getElementById('welcome-skip');
  if (!screen || !skip || typeof screen.showModal !== 'function') return;

  // Treat the ordinary lunar tenth month as her birthday, using Beijing's day.
  const now = Date.now();
  const beijingDate = new Date(now + 8 * 60 * 60 * 1000);
  function isLunarBirthday() {
    try {
      const formatter = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', {
        timeZone: 'Asia/Shanghai', numberingSystem: 'latn', month: 'numeric', day: 'numeric'
      });
      if (formatter.resolvedOptions().calendar === 'chinese' && typeof formatter.formatToParts === 'function') {
        const parts = formatter.formatToParts(new Date(now));
        const month = parts.find(part => part.type === 'month')?.value;
        const day = parts.find(part => part.type === 'day')?.value;
        if (/^(?:闰)?\d+$/.test(month || '') && /^\d+$/.test(day || '')) return month === '10' && day === '4';
      }
    } catch (_) { /* Some older browsers lack the Chinese calendar. */ }

    // Offline fallback for browsers without a Chinese calendar (2026–2100).
    const dates = [
      1112,1101,1119,1109,1030,1118,1106,1026,1114,1103,1121,1110,1031,1119,1108,
      1028,1116,1105,1122,1112,1101,1120,1109,1030,1117,1106,1124,1113,1103,1122,
      1110,1031,1119,1108,1027,1115,1104,1123,1112,1101,1120,1110,1029,1117,1106,
      1125,1113,1103,1122,1111,1031,1119,1108,1028,1114,1104,1123,1113,1101,1120,
      1109,1029,1116,1105,1124,1114,1103,1122,1111,1031,1118,1107,1027,1115,1105
    ];
    const index = beijingDate.getUTCFullYear() - 2026;
    return dates[index] === (beijingDate.getUTCMonth() + 1) * 100 + beijingDate.getUTCDate();
  }
  const birthdayScene = screen.querySelector('.birthday-scene');
  const newYear = beijingDate.getUTCMonth() === 0 && beijingDate.getUTCDate() === 1;
  const birthday = !newYear && birthdayScene && isLunarBirthday();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration = newYear ? (reducedMotion ? 6500 : 11500) : birthday ? 8500 : reducedMotion ? 1600 : 5400;
  if (newYear || birthday) {
    screen.querySelector('.welcome-content').hidden = true;
    screen.querySelector('.welcome-date').hidden = true;
  }
  if (newYear) {
    const year = beijingDate.getUTCFullYear();
    screen.setAttribute('aria-labelledby', 'ny-title');
    screen.classList.add('is-new-year');
    screen.querySelector('.ny-scene').hidden = false;
    screen.querySelector('.ny-digits').textContent = year;
    screen.querySelector('#ny-enter span').textContent = year;
    screen.querySelector('#ny-enter').addEventListener('click', dismiss);
    screen.style.setProperty('--ny-duration', duration + 'ms');
    // The regular clock and site configuration are deferred. Reuse their inclusive day count.
    function personalize() {
      const start = window.UNIVERSE_CONFIG?.startDate;
      if (!start || !window.UniverseTime) return;
      const elapsed = window.UniverseTime.clock(now, start);
      if (elapsed.future) return;
      screen.querySelector('.ny-day').textContent = '相恋第 ' + elapsed.days + ' 天';
      screen.querySelector('.ny-occasion').textContent = year === Number(start.slice(0, 4)) + 1 ? '我们的第一个元旦' : '又一年，还是我们';
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', personalize, { once: true });
    else personalize();
  } else if (birthday) {
    screen.classList.add('is-birthday');
    screen.setAttribute('aria-labelledby', 'birthday-title');
    birthdayScene.hidden = false;
    screen.querySelector('.birthday-date').hidden = false;
  }

  let leaving = false;
  let stopSky;
  let autoTimer;
  let closeTimer;
  function finish() {
    clearTimeout(autoTimer);
    clearTimeout(closeTimer);
    document.body.classList.remove('welcome-active');
    if (screen.open) screen.close();
    if (!document.querySelector('dialog[open]')) {
      const home = document.querySelector('.site-header .brand');
      if (home) home.focus({ preventScroll: true });
    }
  }
  function dismiss() {
    if (leaving) return;
    leaving = true;
    screen.classList.add('welcome-leaving');
    closeTimer = setTimeout(finish, reducedMotion ? 0 : 900);
  }
  skip.addEventListener('click', dismiss);
  screen.addEventListener('cancel', (event) => { event.preventDefault(); dismiss(); });
  screen.addEventListener('close', () => {
    stopSky?.();
    clearTimeout(autoTimer);
    clearTimeout(closeTimer);
    document.body.classList.remove('welcome-active');
  });

  // Start the escape hatch before showing the modal, even on a slow connection.
  autoTimer = setTimeout(dismiss, duration);
  try {
    screen.showModal();
    document.body.classList.add('welcome-active');
    if (newYear) {
      if (!reducedMotion) stopSky = lightTheSky(screen.querySelector('.ny-sky'));
      return;
    }
    const stars = screen.querySelector('.welcome-stars');
    if (!stars) return;
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < 44; i++) {
      const star = document.createElement('i');
      star.style.setProperty('--x', `${(i * 37.7 + 5) % 100}%`);
      star.style.setProperty('--y', `${(i * 23.3 + 9) % 100}%`);
      star.style.setProperty('--size', `${i % 9 === 0 ? 3 : i % 3 === 0 ? 2 : 1}px`);
      star.style.setProperty('--duration', `${2 + (i % 5) * .7}s`);
      star.style.setProperty('--delay', `${-(i % 7) * .5}s`);
      fragment.append(star);
    }
    stars.append(fragment);
  } catch (_) {
    finish();
  }

  // Each shell follows a launch arc, then branches into independently fading sparks.
  function lightTheSky(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const tau = Math.PI * 2;
    const palette = ['#ffe5a9', '#ffa6c8', '#b3daff', '#ffd1a3'];
    const sprites = palette.map(color => {
      const dot = document.createElement('canvas');
      dot.width = dot.height = 48;
      const brush = dot.getContext('2d');
      const glow = brush.createRadialGradient(24,24,0,24,24,24);
      glow.addColorStop(0, '#fffdf4');
      glow.addColorStop(.14, color);
      glow.addColorStop(.34, color + '65');
      glow.addColorStop(1, color + '00');
      brush.fillStyle = glow;
      brush.fillRect(0,0,48,48);
      return dot;
    });
    let width, height, portrait, scale, frame, next = 0;
    const started = performance.now();
    const shells = [];
    const dust = Array.from({length:72}, () => ({
      x:Math.random(), y:Math.random(), r:Math.random(), phase:Math.random()*tau
    }));
    const beats = [
      // Seconds, landscape x/y, portrait x/y, radius, palette index, heart.
      [.85, .71,.225, .095,.17, .15, 0],
      [1.5, .9,.255, .937,.245, .108, 2],
      [2.35, .565,.335, .06,.405, .107, 1],
      [3.25, .745,.205, .166,.44, .176, 1, true],
      [4.38, .95,.38, .935,.43, .10, 3],
      [5.23, .565,.18, .04,.15, .138, 2],
      [6.12, .82,.23, .885,.14, .123, 0],
      [7.07, .635,.32, .07,.25, .138, 1],
      [8.15, .76,.20, .166,.44, .168, 3, true],
      [9.0, .565,.26, .065,.235, .127, 0],
      [9.47, .932,.25, .942,.23, .129, 2],
      [10.16, .70,.117, .147,.43, .095, 1]
    ];
    function fit() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3000000 / Math.max(1,width*height)));
      canvas.width = Math.round(width*ratio);
      canvas.height = Math.round(height*ratio);
      ctx.setTransform(ratio,0,0,ratio,0,0);
      ctx.globalCompositeOperation = 'lighter';
      portrait = width <= height*1.1;
      scale = Math.min(width,height);
      shells.length = 0;
    }
    function spawn(at, x, y, size, color, heart) {
      const cx = width*x, cy = height*y;
      const radius = size * scale;
      const count = heart ? 128 : 78;
      const embers = Array.from({length:count}, (_, i) => {
        const theta = (i + Math.random()*.55)/count*tau;
        let dx, dy;
        if (heart) {
          dx = Math.sin(theta)**3;
          dy = -(13*Math.cos(theta)-5*Math.cos(2*theta)-2*Math.cos(3*theta)-Math.cos(4*theta))/16;
        } else {
          dx = Math.cos(theta);
          dy = Math.sin(theta);
        }
        const speed = radius*(heart ? .97+Math.random()*.06 : Math.sqrt(.05+.95*Math.random()));
        return {dx:dx*speed, dy:dy*speed, life:1.38+Math.random()*.92, seed:Math.random()*tau};
      });
      if (shells.length >= 7) shells.shift();
      shells.push({at,cx,cy,radius,embers,color,heart});
    }
    function sparkle(x,y,diameter,brightness,color) {
      ctx.globalAlpha = Math.min(1,Math.max(0,brightness));
      ctx.drawImage(sprites[color],x-diameter/2,y-diameter/2,diameter,diameter);
    }
    function draw(time) {
      if (!screen.open) return;
      const t=(time-started)/1000;
      if (t>duration/1000+.95) { finish(); return; }
      ctx.clearRect(0,0,width,height);
      const dot = Math.max(.75,Math.min(1.45,scale/520));
      for (const s of dust) {
        const x=s.x*width+Math.sin(t*.5+s.phase)*8;
        const y=((s.y+t*.016*(1+s.r))%1)*height;
        sparkle(x,y,(2+6*s.r)*dot,.28+.21*Math.cos(t*2+s.phase),s.r>.45 ? 0:2);
      }
      while (next < beats.length && beats[next][0]-.79<=t) {
        const [at,x,y,px,py,size,color,heart] = beats[next++];
        if (at+2.4>t) spawn(at,portrait ? px:x,portrait ? py:y,portrait && heart ? .114:size,color,heart);
      }
      for (let i=shells.length-1;i>=0;i--) {
        const shell=shells[i];
        const {at,cx,cy,radius,embers,color,heart}=shell;
        const age=t-at;
        if (age>2.35) { shells.splice(i,1); continue; }
        if (age<0) {
          const origin=portrait ? height*.53:height*.60;
          for (let j=0;j<19;j++) {
            const p=(-age+j*.0065)/.8;
            if (p>1) continue;
            sparkle(cx+(cx<width*.5 ? 1:-1)*p*radius*.27, cy+(origin-cy)*p**1.65,
              (j===0 ? 12:4)*dot,(1-j/19)*.75,0);
          }
          continue;
        }
        if (age<.24) sparkle(cx,cy,radius*.9, .65*(1-age/.24),color);
        const spread=1-Math.exp(-3.1*age);
        const tail=Math.max(0,age-.075);
        const trail=1-Math.exp(-3.1*tail);
        const fall=radius*(heart ? .055 : .17);
        ctx.lineWidth=.95*dot;
        ctx.strokeStyle=palette[color];
        for (const e of embers) {
          if (age>e.life) continue;
          const fade = Math.min(1,(1-age/e.life)*1.63)*(.76+.24*Math.cos(age*15+e.seed));
          const x=cx+e.dx*spread, y=cy+e.dy*spread+fall*age*age;
          ctx.globalAlpha=fade*.57;
          ctx.beginPath();
          ctx.moveTo(cx+e.dx*trail,cy+e.dy*trail+fall*tail*tail);
          ctx.lineTo(x,y);
          ctx.stroke();
          sparkle(x,y, (heart?8.6:7.2)*dot,fade,color);
          if (age < .9 && e.seed < 4.1) {
            const emberAge=Math.max(0,age-.19);
            const emberSpread=1-Math.exp(-3.1*emberAge);
            sparkle(cx+e.dx*emberSpread,cy+e.dy*emberSpread+fall*emberAge*emberAge,3.6*dot,fade*.66,0);
          }
          if (age>.26 && e.seed>3) sparkle(x-3*Math.sin(e.seed), y+age*e.seed*2,3*dot,fade*.78,0);
        }
      }
      frame = requestAnimationFrame(draw);
    }
    function addFirework(event) {
      if (leaving || event.target.closest('button')) return;
      const t=(performance.now()-started)/1000;
      spawn(t, event.clientX/width, event.clientY/height,.13,1,true);
    }
    fit();
    screen.addEventListener('click',addFirework);
    window.addEventListener('resize',fit);
    frame=requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize',fit);
      screen.removeEventListener('click',addFirework);
      canvas.width=canvas.height=0;
    };
  }
})();
