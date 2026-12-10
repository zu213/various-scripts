const canvas = document.getElementById('waterCanvas');
const ctx = canvas.getContext('2d');

let w, h, img;
const scale = 1;
const standardDepth = 10;
const amplitude = 5;
const wavelength = 20;
let timeSurface;

window.addEventListener('resize', resizeCanvas);
resizeCanvas();
setup();

function resizeCanvas() {
    w = canvas.width = Math.ceil(window.innerWidth / scale);
    h = canvas.height = Math.ceil(window.innerHeight / scale);
    img = ctx.createImageData(w, h);
    draw();
}

function setup() {
    timeSurface = []
    for (let t = 0; t < 100; t++) {
        timeSurface.push([])
        for (let y = 0; y < h; y++) {
            timeSurface[t].push([])
            for (let x = 0; x < w; x++) {
                timeSurface[t][y].push(buildWaterSurface(x, y, t));
            }
        }
    }
    console.log(timeSurface);
}

function draw() {
    if(!timeSurface || !timeSurface[0]) return;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const index = (y * w + x) * 4;
            img.data[index] = 0;     // Red
            img.data[index + 1] = 0; // Green
            img.data[index + 2] = 255 * ((timeSurface[0][y][x] - 5) / 10); // Blue
            img.data[index + 3] = 255; // Alpha
        }
    }

    ctx.putImageData(img, 0, 0);
}

function buildWaterSurface(x, y, t) {
    // need amplitude, angle, frequency, wavelength and offset per wave
    const k = 2 * Math.PI / wavelength;
    const omega = Math.PI / 4;
    const frequency = 1 / wavelength;
    const angularFrequency = 2 * Math.PI * frequency;
    const offset = 0;
    return standardDepth + amplitude * Math.sin(x * k * Math.cos(omega) + y * k * Math.sin(omega) - angularFrequency * t + offset);
}

function calculateWaterEffect(x, y, t) {
   
}