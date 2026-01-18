// State
let cols = [];
const COLS_COUNT = 5;

// DOM Elements
const paletteContainer = document.getElementById('palette-container');
const generateBtn = document.getElementById('generate-btn');
const template = document.getElementById('color-box-template');
const toast = document.getElementById('toast');

// Utils: Color conversion
function hslToHex(h, s, l) {
  l /= 100;
  const a = s * Math.min(l, 1 - l) / 100;
  const f = n => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
}

// Utils: WCAG Contrast
function getLuminance(r, g, b) {
  const a = [r, g, b].map(function (v) {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
}

function getContrastRatio(hex1, hex2) {
    const rgb1 = hexToRgb(hex1);
    const rgb2 = hexToRgb(hex2);
    
    if(!rgb1 || !rgb2) return 1;

    const lum1 = getLuminance(rgb1.r, rgb1.g, rgb1.b);
    const lum2 = getLuminance(rgb2.r, rgb2.g, rgb2.b);
    
    const brightest = Math.max(lum1, lum2);
    const darkest = Math.min(lum1, lum2);
    
    return (brightest + 0.05) / (darkest + 0.05);
}

// Logic: Harmony Generation
function generateHarmoniousPalette() {
    // Generate a random Base Hue
    const baseH = Math.floor(Math.random() * 360);
    const baseS = Math.floor(Math.random() * 40) + 60; // 60-100% saturation for pop
    const baseL = Math.floor(Math.random() * 40) + 30; // 30-70% lightness

    // Complementary Hue
    const compH = (baseH + 180) % 360;

    // We need 5 colors. Let's create a pattern:
    // 1. Base
    // 2. Base Lighter (Tint)
    // 3. Base Darker (Shade)
    // 4. Complement
    // 5. Complement Variant (e.g. Saturation shift)

    // Helper to clamp
    const clamp = (val, min, max) => Math.min(Math.max(val, min), max);

    const colors = [
        // 1. Base
        hslToHex(baseH, baseS, baseL),
        
        // 2. Base Tint (Lighter)
        hslToHex(baseH, baseS, clamp(baseL + 20, 0, 95)),
        
        // 3. Base Shade (Darker)
        hslToHex(baseH, baseS, clamp(baseL - 20, 5, 100)),
        
        // 4. Complement
        hslToHex(compH, baseS, baseL),
        
        // 5. Complement Tint or Analogous? Let's go with Complement Tint for consistency
        hslToHex(compH, baseS, clamp(baseL + 20, 0, 95))
    ];

    // If we have locked colors, we should preserve them (TODO feature), 
    // but for now we regenerate all as per initial MVP.
    // If I want to implement locking, I need to check DOM state.
    
    return colors;
}

// UI: Render
function renderPalette(colors) {
    // Check for existing columns to support locking in future, 
    // but first clear for MVP simplicity or check if empty
    const existingCols = paletteContainer.querySelectorAll('.color-column');
    
    if(existingCols.length === 0) {
        // Initial create
        colors.forEach(hex => {
            const clone = template.content.cloneNode(true);
            const col = clone.querySelector('.color-column');
            setupColumn(col, hex);
            paletteContainer.appendChild(col);
        });
    } else {
        // Update existing
        existingCols.forEach((col, index) => {
            const isLocked = col.getAttribute('data-locked') === 'true';
            if (!isLocked) {
                updateColumn(col, colors[index]);
            }
        });
    }
}

function setupColumn(col, hex) {
    updateColumn(col, hex);
    
    // Events
    const lockBtn = col.querySelector('.lock-btn');
    lockBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleLock(col);
    });

    const hexCode = col.querySelector('.hex-code');
    hexCode.addEventListener('click', (e) => {
        e.stopPropagation();
        copyToClipboard(col.dataset.hex);
    });
    
    col.addEventListener('click', () => {
        copyToClipboard(col.dataset.hex);
    });
}

function updateColumn(col, hex) {
    col.dataset.hex = hex;
    col.style.backgroundColor = hex;
    
    const hexText = col.querySelector('.hex-code');
    hexText.textContent = hex;

    // WCAG Check
    // Compare Background (hex) with White (#FFFFFF) and Black (#000000)
    // Pick the one with higher contrast for text color
    const contrastWhite = getContrastRatio(hex, '#FFFFFF');
    const contrastBlack = getContrastRatio(hex, '#000000');

    // Thresholds: AA Large: 3:1, AA Normal: 4.5:1, AAA: 7:1
    const textColor = contrastWhite > contrastBlack ? '#FFFFFF' : '#000000';
    col.style.color = textColor;

    // Update icons color
    // const icons = col.querySelectorAll('svg');
    // icons.forEach(icon => icon.style.stroke = textColor); // Inherits currentColor, so just setting col.style.color works

    // Update Badge
    const bestRatio = Math.max(contrastWhite, contrastBlack);
    const badge = col.querySelector('.wcag-rating');
    let rating = 'Fail';
    if(bestRatio >= 7) rating = 'AAA';
    else if(bestRatio >= 4.5) rating = 'AA';
    else if(bestRatio >= 3) rating = 'AA Large';
    
    badge.textContent = `${rating} (${bestRatio.toFixed(1)})`;
    badge.parentElement.style.borderColor = textColor; // Match border to text

    // Set Name (Placeholder for now, could use a library for name)
    const nameEl = col.querySelector('.color-name');
    nameEl.textContent = "Complementary"; // Static for now
}

function toggleLock(col) {
    const isLocked = col.getAttribute('data-locked') === 'true';
    col.setAttribute('data-locked', !isLocked);
    
    const iconUnlock = col.querySelector('.icon-unlock');
    const iconLock = col.querySelector('.icon-lock');
    
    if(!isLocked) {
        iconUnlock.classList.add('hidden');
        iconLock.classList.remove('hidden');
    } else {
        iconUnlock.classList.remove('hidden');
        iconLock.classList.add('hidden');
    }
}

// Copy
function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        showToast(`Copied ${text} to clipboard`);
    }).catch(err => {
        console.error('Failed to copy: ', err);
    });
}

function showToast(msg) {
    toast.textContent = msg;
    toast.classList.remove('hidden');
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 2000);
}

// Init
function init() {
    const initialColors = generateHarmoniousPalette();
    renderPalette(initialColors);
    
    generateBtn.addEventListener('click', () => {
        const newColors = generateHarmoniousPalette();
        renderPalette(newColors);
    });
    
    // Spacebar shortcut
    document.addEventListener('keydown', (e) => {
        if(e.code === 'Space') {
            e.preventDefault(); // Prevent scrolling
            const newColors = generateHarmoniousPalette();
            renderPalette(newColors);
        }
    });
}

init();
