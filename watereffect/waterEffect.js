const canvas = document.getElementById('waterCanvas');
const ctx = canvas.getContext('2d');
const buf = document.createElement('canvas');
const bctx = buf.getContext('2d');

let w, h, img, beam;
const scale = 4;
const standardDepth = 50;
let poolSurface;
let lightBuffer;

// will be time array in future
let angleOfSunY = Math.PI / 2;
let angleOfSunX = Math.PI / 2;
let waterRefractionIndex = 1.33;
let maxLight = 0.000001;
let waves = [
  // long swell — biggest, all heading roughly the same way (~0.6 rad)
  { amplitude: 2.5,  wavelength: 310, angle: 0.60,  offset: 0.0 },
  { amplitude: 2.0,  wavelength: 247, angle: 0.48,  offset: 1.7 },
  { amplitude: 1.55, wavelength: 193, angle: 0.75,  offset: 4.2 },
  { amplitude: 1.3,  wavelength: 161, angle: 0.52,  offset: 2.9 },
  { amplitude: 1.1,  wavelength: 137, angle: 0.90,  offset: 5.6 },

  // mid — wider spread
  { amplitude: 0.95, wavelength: 118, angle: 0.35,  offset: 0.8 },
  { amplitude: 0.78, wavelength: 97,  angle: 1.10,  offset: 3.5 },
  { amplitude: 0.66, wavelength: 83,  angle: 0.20,  offset: 6.0 },
  { amplitude: 0.57, wavelength: 71,  angle: 0.70,  offset: 2.2 },
  { amplitude: 0.49, wavelength: 61,  angle: 1.45,  offset: 4.9 },
  { amplitude: 0.42, wavelength: 53,  angle: -0.10, offset: 1.1 },
  { amplitude: 0.37, wavelength: 46,  angle: 1.80,  offset: 3.9 },

  // short chop — small, coming from all over
  { amplitude: 0.31, wavelength: 39,  angle: 0.40,  offset: 5.2 },
  { amplitude: 0.27, wavelength: 34,  angle: 2.30,  offset: 0.4 },
  { amplitude: 0.23, wavelength: 29,  angle: -0.60, offset: 2.6 },
  { amplitude: 0.20, wavelength: 25,  angle: 2.90,  offset: 4.5 },
  { amplitude: 0.17, wavelength: 21,  angle: 1.20,  offset: 1.9 },
  { amplitude: 0.14, wavelength: 18,  angle: -1.30, offset: 5.9 },
  { amplitude: 0.12, wavelength: 15,  angle: 3.60,  offset: 3.1 },
  { amplitude: 0.10, wavelength: 13,  angle: 0.05,  offset: 0.6 },
];
let backgroundColour = { r: 3, g: 22, b: 48 };
let lightColour = { r: 170, g: 235, b: 255 };
let rafId;
let newThetaX = Math.asin(Math.sin(angleOfSunX) / waterRefractionIndex);
let newThetaY = Math.asin(Math.sin(angleOfSunY) / waterRefractionIndex);
const tanNewThetaX = Math.tan(newThetaX);
const tanNewThetaY = Math.tan(newThetaY);

window.addEventListener('resize', resizeCanvas);
resizeCanvas();
setup();

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    w = buf.width = Math.ceil(window.innerWidth / scale);
    h = buf.height = Math.ceil(window.innerHeight / scale);
    img = ctx.createImageData(w, h);
    lightBuffer = new Float32Array(w * h);
    beam = new Float32Array(w * h);

    const cx = w * 0.5, cy = h * 0.72;
    for(let i = 0; i < w * h; i++) {
        const x = i % w;
        const y = Math.floor(i / w);
        const dx = (x - cx) / w, dy = (y - cy) / h;
        beam[i]  = Math.exp(-(dx * dx) / 0.08 - (dy * dy) / 0.018);
    }

    draw(0);
}

function setup() {
    for(let i = 0; i < waves.length; i++) {
        waves[i]['k'] = 2 * Math.PI / waves[i].wavelength;
        waves[i]['omega'] = waves[i].angle || Math.PI / 4;
        waves[i]['frequency'] = 1 / waves[i].wavelength;
        waves[i]['angularFrequency'] = Math.sqrt(40 * waves[i]['k']);
        waves[i]['kx'] = waves[i].k * Math.cos(waves[i].omega);
        waves[i]['ky'] = waves[i].k * Math.sin(waves[i].omega);
    }
    startDrawAnimation();
}

function startDrawAnimation() {
  const start = performance.now();

  function frame(now) {
    const elapsed = (now - start) / 1000; // seconds since start
    draw(elapsed);
    rafId = requestAnimationFrame(frame);
  }

  rafId = requestAnimationFrame(frame);
}

function stopDrawAnimation() {
  cancelAnimationFrame(rafId);
}

function draw(t) {
    lightBuffer.fill(0);

    // populate buffer
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const [depth, sx, sy] = buildWaterSurface(x * scale, y * scale, t);
            calculateWaterEffect(x, y, depth / scale, sx, sy);
        }
    }
    // draw from buffer
    for (let i = 0; i < lightBuffer.length; i++) {
        const c = Math.min(1, Math.max(0, lightBuffer[i] - 0.7) ** 2 * 1.5);
        const j = i * 4;
        img.data[j]     = backgroundColour.r + (lightColour.r - backgroundColour.r) * c * beam[i];
        img.data[j + 1] = backgroundColour.g + (lightColour.g - backgroundColour.g) * c * beam[i];
        img.data[j + 2] = backgroundColour.b + (lightColour.b - backgroundColour.b) * c * beam[i];
        img.data[j + 3] = 255;
    }

    bctx.putImageData(img, 0, 0);

    // upscale with a slight blur (kills pixel speckle)
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.filter = 'blur(1.5px)';
    ctx.drawImage(buf, 0, 0, canvas.width, canvas.height);

    // bloom: add a big blurred copy on top so bright lines glow
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.6;
    ctx.filter = 'blur(10px)';
    ctx.drawImage(buf, 0, 0, canvas.width, canvas.height);
    ctx.filter = 'none';
}

function buildWaterSurface(x, y, t) {
    // need amplitude, angle, frequency, wavelength and offset per wave
    let variation = 0;
    let sx = 0;
    let sy = 0;

    for(let wave of waves) {
        // work out slope of each wave at this point
        const kx = wave.kx;
        const ky = wave.ky;
        const c = wave.amplitude * Math.cos(kx * x + ky * y - wave.angularFrequency * t + wave.offset);
        sx += c * kx;
        sy += c * ky;
        //variation += wave.amplitude * Math.sin(x * kx + y * ky - wave.angularFrequency * t + wave.offset);
    }
    
    return [standardDepth + variation, sx, sy];
}

function refract(angle) {
    return angle * (1 - 1 / waterRefractionIndex);
}

function calculateWaterEffect(x, y, depth, thetaX, thetaY) {
    // fire a photon and see where it lands
    const lightOnPixelY = y + depth * refract(thetaY);
    const lightOnPixelX = x + depth * refract(thetaX);
    if (lightOnPixelY >= 0 && lightOnPixelY < h && lightOnPixelX >= 0 && lightOnPixelX < w) {
        // spread to four neighbours of hit spot

        const xFloor = Math.floor(lightOnPixelX);
        const yFloor = Math.floor(lightOnPixelY);
        lightBuffer[yFloor * w + xFloor] += (1 - (lightOnPixelX - xFloor)) * (1 - (lightOnPixelY - yFloor));
        if(xFloor + 1 < w)
            lightBuffer[yFloor * w + xFloor + 1] += (lightOnPixelX - xFloor) * (1 - (lightOnPixelY - yFloor));
        if(yFloor + 1 < h)
            lightBuffer[(yFloor + 1) * w + xFloor] += (1 - (lightOnPixelX - xFloor)) * (lightOnPixelY - yFloor);
        if(xFloor + 1 < w && yFloor + 1 < h)
            lightBuffer[(yFloor + 1) * w + xFloor + 1] += (lightOnPixelX - xFloor) * (lightOnPixelY - yFloor);
    }
}