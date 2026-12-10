const canvas = document.getElementById('waterCanvas');
const ctx = canvas.getContext('2d');

let w, h, img;
const scale = 1;
const standardDepth = 10;
const amplitude = 2;
const wavelength = 4;
let timeSurface;
let poolSurface;
// will be time array in future
let angleOfSun = Math.PI / 2;
let waterRefractionIndex = 1.33;
let maxLight = 1;
const waves = [
    { amplitude: 2, wavelength: 130, angle: Math.PI / 4, offset: 0},
    { amplitude: 1, wavelength: 270, angle: Math.PI / 2, offset: 0},
    { amplitude: 3, wavelength: 30, angle: Math.PI / 3, offset: 0},
]
let rafId;

window.addEventListener('resize', resizeCanvas);
resizeCanvas();
setup();

function resizeCanvas() {
    w = canvas.width = Math.ceil(window.innerWidth / scale);
    h = canvas.height = Math.ceil(window.innerHeight / scale);
    img = ctx.createImageData(w, h);
    draw(0);
}

function setup() {
    timeSurface = []
    poolSurface = [];
    for (let t = 0; t < 100; t++) {
        timeSurface.push([]);
        poolSurface.push([]);
        for (let y = 0; y < h; y++) {
            timeSurface[t].push([]);
            poolSurface[t].push([]);
            for (let x = 0; x < w; x++) {
                timeSurface[t][y].push(buildWaterSurface(x, y, t));
                poolSurface[t][y].push(0);
            }
        }
    }
    for (let t = 0; t < timeSurface.length; t++) {
        for (let y = 0; y < timeSurface[t].length; y++) {
            for (let x = 0; x < timeSurface[t][y].length; x++) {
                calculateWaterEffect(x, y, t);
                if (poolSurface[t][y][x] > maxLight) maxLight = poolSurface[t][y][x];
            }
        }
    }
    startDrawAnimation();
}

function startDrawAnimation() {
  const start = performance.now();

  function frame(now) {
    const elapsed = Math.round((now - start) / 1000); // seconds since start
    console.log(elapsed);
    draw(elapsed % 100);
    rafId = requestAnimationFrame(frame);
  }

  rafId = requestAnimationFrame(frame);
}

function stopDrawAnimation() {
  cancelAnimationFrame(rafId);
}

function draw(t) {
    console.log(t);
    if(t === undefined || !timeSurface || !timeSurface[0]) return;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const index = (y * w + x) * 4;
            img.data[index] = 0;     // Red
            img.data[index + 1] = 0; // Green
            img.data[index + 2] = 255 * (poolSurface[t % poolSurface.length][y][x] / maxLight); // Blue
            img.data[index + 3] = 255; // Alpha
        }
    }

    ctx.putImageData(img, 0, 0);
}

function buildWaterSurface(x, y, t) {
    // need amplitude, angle, frequency, wavelength and offset per wave
    let variation = 0;

    for(let wave of waves) {
        const amplitude = wave.amplitude || 1;
        const wavelength = wave.wavelength || 10;
        const k = 2 * Math.PI / wavelength;
        const omega = wave.angle || Math.PI / 4;
        const frequency = 1 / wavelength;
        const angularFrequency = 2 * Math.PI * frequency;
        const offset = wave.offset || 0;
        variation += amplitude * Math.sin(x * k * Math.cos(omega) + y * k * Math.sin(omega) - angularFrequency * t + offset);
    }
    
    return standardDepth + variation;
}

function calculateWaterEffect(x, y, t) {
   // fire a photon and see where it lands
   let newTheta = Math.asin(Math.sin(angleOfSun) / waterRefractionIndex);
   let lightOnPixel = y + timeSurface[t][y][x] / Math.tan(newTheta);
   if (Math.floor(lightOnPixel) >= 0 && Math.floor(lightOnPixel) < h) {
       poolSurface[t][Math.floor(lightOnPixel)][x] += 0.35;
   }
}