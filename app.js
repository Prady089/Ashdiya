/* ==========================================================================
   ASHDIYAN SCROLL ANIMATION PIPELINE (Fixed-Cover)
   ========================================================================== */

const CONFIG = {
    totalFrames: 145,
    framesFolder: 'frames',
    framePrefix: 'frame_',
    frameExtension: '.webp',
    defaultWidth: 1280,
    defaultHeight: 720
};

// State Variables
const images = [];
let loadedCount = 0;
let targetFrame = 1;
let currentFrame = 1;
let isInitialized = false;
let holdTimer = null;
let autoScrolled = false;

// DOM Elements
const canvas = document.getElementById('scroll-canvas');
const ctx = canvas.getContext('2d');
const loaderScreen = document.getElementById('loader-screen');
const progressBarFill = document.getElementById('progress-bar-fill');
const loaderPercent = document.getElementById('loader-percent');
const scrollContainer = document.querySelector('.scroll-container');
const scrollIndicator = document.getElementById('scroll-indicator');
const mainHeader = document.getElementById('main-header');

/* ==========================================================================
   1. ASYNC IMAGE PRELOADER
   ========================================================================== */
function preloadImages() {
    for (let i = 1; i <= CONFIG.totalFrames; i++) {
        const img = new Image();
        // Pad frame number: frame_001, frame_012, frame_123
        const paddedNum = String(i).padStart(3, '0');
        img.src = `${CONFIG.framesFolder}/${CONFIG.framePrefix}${paddedNum}${CONFIG.frameExtension}`;
        
        img.onload = () => {
            loadedCount++;
            updateLoaderProgress();
            
            if (loadedCount === CONFIG.totalFrames) {
                initializeExperience();
            }
        };
        
        img.onerror = () => {
            console.error(`Failed to load frame ${paddedNum}`);
            // Increment anyway to prevent locking loader if a frame is missing
            loadedCount++;
            updateLoaderProgress();
            if (loadedCount === CONFIG.totalFrames) {
                initializeExperience();
            }
        };
        
        images.push(img);
    }
}

function updateLoaderProgress() {
    const percent = Math.floor((loadedCount / CONFIG.totalFrames) * 100);
    progressBarFill.style.width = `${percent}%`;
    loaderPercent.textContent = `${percent}%`;
}

/* ==========================================================================
   2. INITIALIZATION
   ========================================================================== */
function initializeExperience() {
    isInitialized = true;
    
    // Hide loading screen with a modern fade out
    loaderScreen.classList.add('fade-out');
    
    // Set initial canvas dimensions
    resizeCanvas();
    
    // Draw initial frame
    drawFrame(1);
    
    // Setup event listeners
    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('scroll', handleScroll, { passive: true });
    
    // Start smooth rendering loop
    requestAnimationFrame(renderLoop);
}

/* ==========================================================================
   3. HIGH-PERFORMANCE RENDER LOOP (Lerp Easing)
   ========================================================================== */
function renderLoop() {
    if (!isInitialized) return;
    
    // Smooth frame interpolation (Lerp Easing)
    // Makes scrolling feel buttery smooth and responsive
    const diff = targetFrame - currentFrame;
    
    if (Math.abs(diff) < 0.01) {
        currentFrame = targetFrame;
    } else {
        // 0.15 is the easing speed - tweak for faster/slower catchup
        currentFrame += diff * 0.15;
    }
    
    // Render current interpolated frame
    drawFrame(Math.round(currentFrame));
    
    // Keep looping
    requestAnimationFrame(renderLoop);
}

/* ==========================================================================
   4. CANVAS SCALING & DRAWING
   ========================================================================== */
function resizeCanvas() {
    if (!isInitialized) return;
    
    // Get viewport dimensions
    const width = window.innerWidth;
    const height = window.innerHeight;
    
    // Handle Retina & High-DPI displays
    const dpr = window.devicePixelRatio || 1;
    
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    
    // Scale context back to CSS size
    ctx.scale(dpr, dpr);
    
    // Redraw immediately after resize
    drawFrame(Math.round(currentFrame));
}

function drawFrame(frameIndex) {
    const img = images[frameIndex - 1];
    if (!img) return;
    
    const canvasWidth = window.innerWidth;
    const canvasHeight = window.innerHeight;
    
    // Simulating "object-fit: cover" for HTML5 Canvas
    const imgWidth = CONFIG.defaultWidth;
    const imgHeight = CONFIG.defaultHeight;
    
    const imgRatio = imgWidth / imgHeight;
    const canvasRatio = canvasWidth / canvasHeight;
    
    let drawWidth, drawHeight, drawX, drawY;
    
    if (canvasRatio > imgRatio) {
        // Canvas is wider than image
        drawWidth = canvasWidth;
        drawHeight = canvasWidth / imgRatio;
        drawX = 0;
        drawY = (canvasHeight - drawHeight) / 2;
    } else {
        // Canvas is taller than image
        drawWidth = canvasHeight * imgRatio;
        drawHeight = canvasHeight;
        drawX = (canvasWidth - drawWidth) / 2;
        drawY = 0;
    }
    
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
}

/* ==========================================================================
   5. SCROLL AND DYNAMIC TRIGGERS
   ========================================================================== */
function handleScroll() {
    if (!isInitialized) return;
    
    const scrollTop = window.scrollY;
    
    // The height of the scroll-container scrubbing track (e.g. 350vh)
    const totalScrollable = scrollContainer.getBoundingClientRect().height;
    
    // The maximum scrolltop before the next page starts entering the viewport from the bottom
    const videoScrubRange = totalScrollable - window.innerHeight;
    
    if (videoScrubRange <= 0) return;
    
    // Normalize scroll progress over the scrub range (0.0 to 1.0)
    let scrollProgress = scrollTop / videoScrubRange;
    scrollProgress = Math.max(0, Math.min(1, scrollProgress));
    
    // Video scrubbing ends at 90% of total scroll distance to provide a static hold buffer at the end
    // This allows the lerped canvas drawing to fully settle at frame 145 before unpinning occurs
    const videoEndProgress = 0.90;
    
    if (scrollProgress <= videoEndProgress) {
        const progressRatio = scrollProgress / videoEndProgress;
        targetFrame = 1 + (progressRatio * (CONFIG.totalFrames - 1));
    } else {
        targetFrame = CONFIG.totalFrames; // Hold on the final static frame
    }
    
    // Fade in the sticky navigation header ONLY after the scroll animation is complete
    if (scrollProgress >= 0.99) {
        if (mainHeader) {
            mainHeader.classList.remove('opacity-0', 'pointer-events-none');
            mainHeader.classList.add('opacity-100', 'pointer-events-auto');
        }
        
        // 20-second timer to auto-scroll down to the first section (story)
        if (!holdTimer && !autoScrolled) {
            holdTimer = setTimeout(() => {
                // Smoothly scroll to the bottom of the scroll track (aligns top of story)
                window.scrollTo({
                    top: totalScrollable,
                    behavior: 'smooth'
                });
                autoScrolled = true;
            }, 20000); // 20000ms = 20 seconds
        }
    } else {
        // Hide navigation header during scrubbing
        if (mainHeader) {
            mainHeader.classList.add('opacity-0', 'pointer-events-none');
            mainHeader.classList.remove('opacity-100', 'pointer-events-auto');
        }
        
        // Clear timer if they scroll back up
        if (holdTimer) {
            clearTimeout(holdTimer);
            holdTimer = null;
        }
        if (scrollProgress < 0.90) {
            autoScrolled = false;
        }
    }
    
    // Hide scroll indicator once user has scrolled past a tiny threshold
    if (scrollTop > 50) {
        scrollIndicator.classList.add('hidden');
    } else {
        scrollIndicator.classList.remove('hidden');
    }
}

/* ==========================================================================
   6. BOTTOM SCROLL LOCK — prevents canvas from peeking below footer
   ========================================================================== */
(function() {
    // On every scroll event, if user has hit the very bottom, clamp scroll position
    window.addEventListener('scroll', function() {
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        if (window.scrollY >= maxScroll) {
            // Instantly clamp — no animation, no bounce
            window.scrollTo({ top: maxScroll, behavior: 'instant' });
        }
    }, { passive: false });
})();

// Start the preloading sequence
preloadImages();
