/**
 * Contextual Back Button
 *
 * Replaces static back links with contextual "back" buttons that reflect
 * where the user actually came from.
 *
 * Uses a hybrid approach:
 * 1. Primary: document.referrer (instant, browser-provided)
 * 2. Fallback: sessionStorage navigation stack (if referrer empty)
 * 3. Final fallback: Static default link (data attributes)
 */

// Inject styles for hover state (only once)
if (!document.getElementById('contextualBackBtnStyles')) {
  const style = document.createElement('style');
  style.id = 'contextualBackBtnStyles';
  style.textContent = `
    #contextualBackBtn:hover .last-visited-label,
    #contextualBackBtn:focus .last-visited-label {
      color: white !important;
    }
  `;
  document.head.appendChild(style);
}

// Label patterns - order matters, more specific patterns first
const labelPatterns = [
  { pattern: /\/user\/projects\/?$/, label: 'All Projects' },
  { pattern: /\/user\/assumptions\/presets\/?$/, label: 'All Presets' },
  { pattern: /\/user\/assumptions\/presets\/[^\/]+\/?$/, label: 'Preset' },
  { pattern: /\/user\/assumptions\/default\/squareFeet\/?$/, label: 'Default Assumptions' },
  { pattern: /\/user\/assumptions\/default\/squareMeters\/?$/, label: 'Default Assumptions' },
  { pattern: /\/headcount\/program\/?$/, label: 'Program' },
  { pattern: /\/headcount\/assumptions\/?$/, label: 'Assumptions' },
  { pattern: /\/headcount\/seats\/?$/, label: 'Seats' },
  { pattern: /\/headcount\/?$/, label: 'Headcount' },
  { pattern: /\/area\/program\/?$/, label: 'Program' },
  { pattern: /\/area\/?$/, label: 'Assumptions' },
  { pattern: /\/testFits\/[^\/]+\/tracker\/?$/, label: 'Test Fit' },
  { pattern: /\/spaces\/[^\/]+\/?$/, label: 'Space' },
  { pattern: /\/user\/projects\/[^\/]+\/?$/, label: 'Project Details' },
];

function initContextualBackButton() {
  // Always push current page to stack for future pages (even if no back button on this page)
  const navStack = JSON.parse(sessionStorage.getItem('navStack') || '[]');
  if (navStack[navStack.length - 1] !== window.location.href) {
    navStack.push(window.location.href);
    // Limit stack size to prevent unbounded growth
    if (navStack.length > 20) {
      navStack.shift();
    }
    sessionStorage.setItem('navStack', JSON.stringify(navStack));
  }

  // If no back button on this page, we're done (but we still tracked the visit above)
  const backBtn = document.getElementById('contextualBackBtn');
  if (!backBtn) return;

  const fallbackUrl = backBtn.dataset.fallbackUrl;
  const fallbackLabel = backBtn.dataset.fallbackLabel;

  // Get previous URL
  let prevUrl = document.referrer;

  // Check if referrer is from same host
  if (!prevUrl || !prevUrl.includes(window.location.host)) {
    // Try sessionStorage - get second to last since we just added current page
    const stack = JSON.parse(sessionStorage.getItem('navStack') || '[]');
    prevUrl = stack[stack.length - 2] || '';
  }

  // Determine label and href
  let label = fallbackLabel;
  let href = fallbackUrl;
  let isContextual = false; // Track if we're using contextual nav vs. fallback

  if (prevUrl) {
    for (const { pattern, label: patternLabel } of labelPatterns) {
      if (pattern.test(prevUrl)) {
        label = patternLabel;
        href = prevUrl;
        isContextual = true;
        break;
      }
    }
  }

  // Update button
  backBtn.href = href;
  const labelSpan = backBtn.querySelector('.back-label');
  if (labelSpan) {
    labelSpan.textContent = label;
  }

  // Show "Last Visited" label only when using contextual navigation
  const lastVisitedLabel = backBtn.querySelector('.last-visited-label');
  if (lastVisitedLabel) {
    if (isContextual) {
      lastVisitedLabel.style.display = 'block';
    } else {
      lastVisitedLabel.style.display = 'none';
    }
  }
}

document.addEventListener('DOMContentLoaded', initContextualBackButton);
