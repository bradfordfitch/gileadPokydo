// Floating Project Navigation
// This script dynamically creates a floating navigation bar for scenario pages
// Include this script at the bottom of scenario pages after the data div is available

(function initFloatingNav() {
  // Get project and scenario data from the data div (should exist on all scenario pages)
  const dataEl = document.getElementById('data');
  if (!dataEl) {
    console.warn('FloatingNav: No data element found');
    return;
  }

  const projectId = dataEl.getAttribute('data-project-id');
  const scenarioId = dataEl.getAttribute('data-scenario-id');
  const projectName = dataEl.getAttribute('data-project-name');
  const scenarioName = dataEl.getAttribute('data-scenario-name');

  if (!projectId || !scenarioId) {
    console.warn('FloatingNav: Missing project or scenario ID');
    return;
  }

  // Determine current page and flow from URL
  const currentPath = window.location.pathname;
  const baseUrl = `/user/projects/${projectId}/scenarios/${scenarioId}`;

  // Define navigation structure for each flow
  const headcountFlow = [
    { id: 'headcount', label: 'Define Headcount', path: `${baseUrl}/headcount` },
    { id: 'seats', label: 'Seat Allocation', path: `${baseUrl}/headcount/seats` },
    { id: 'assumptions', label: 'Design Assumptions', path: `${baseUrl}/headcount/assumptions` },
    { id: 'program', label: 'Program', path: `${baseUrl}/headcount/program` }
  ];

  const areaFlow = [
    { id: 'assumptions', label: 'Design Assumptions', path: `${baseUrl}/area` },
    { id: 'program', label: 'Program', path: `${baseUrl}/area/program` }
  ];

  // Determine which flow we're in and current position
  let currentFlow = null;
  let currentIndex = -1;

  if (currentPath.includes('/headcount')) {
    currentFlow = headcountFlow;
    // Determine current page in headcount flow
    if (currentPath.endsWith('/headcount/program')) {
      currentIndex = 3;
    } else if (currentPath.endsWith('/headcount/assumptions')) {
      currentIndex = 2;
    } else if (currentPath.endsWith('/headcount/seats')) {
      currentIndex = 1;
    } else if (currentPath.endsWith('/headcount') || currentPath.endsWith('/headcount/')) {
      currentIndex = 0;
    }
  } else if (currentPath.includes('/area')) {
    currentFlow = areaFlow;
    // Determine current page in area flow
    if (currentPath.endsWith('/area/program')) {
      currentIndex = 1;
    } else if (currentPath.endsWith('/area') || currentPath.endsWith('/area/')) {
      currentIndex = 0;
    }
  }

  if (!currentFlow || currentIndex === -1) {
    console.warn('FloatingNav: Could not determine current flow or page');
    return;
  }

  // Get the program page info for this flow
  const programPage = currentFlow.find(item => item.id === 'program');
  const programUrl = programPage ? programPage.path : null;
  const isOnProgramPage = currentFlow[currentIndex].id === 'program';

  // Determine if next page is the program page
  const nextPage = currentIndex < currentFlow.length - 1 ? currentFlow[currentIndex + 1] : null;
  const nextIsProgram = nextPage && nextPage.id === 'program';

  // Show Continue only if there's a next page AND it's not the program page
  const continueUrl = (nextPage && !nextIsProgram) ? nextPage.path : null;

  // Determine previous page for Back button
  // On first page of flow, go back to project details; otherwise go to previous page in flow
  const projectUrl = `/user/projects/${projectId}`;
  let prevUrl, prevLabel;
  if (currentIndex === 0) {
    prevUrl = projectUrl;
    prevLabel = 'Project';
  } else {
    const prevPage = currentFlow[currentIndex - 1];
    prevUrl = prevPage.path;
    // Use a shorter label for the button
    const labelMap = {
      'headcount': 'Headcount',
      'seats': 'Seats',
      'assumptions': 'Assumptions',
      'program': 'Program'
    };
    prevLabel = labelMap[prevPage.id] || prevPage.label;
  }

  // Show Program button only if we're not already on the program page
  const showProgramButton = !isOnProgramPage;

  // Check if we're on the headcount page (first page of headcount flow) with no population
  // In this case, we need to hide Continue and Program buttons until user enters headcount
  const isHeadcountPage = currentPath.includes('/headcount') &&
    (currentPath.endsWith('/headcount') || currentPath.endsWith('/headcount/'));
  const planningPopulation = parseInt(dataEl.getAttribute('data-planningPopulation') || '0', 10);
  const hideActionButtons = isHeadcountPage && planningPopulation === 0;

  // Build the navigation HTML
  const navHTML = buildNavigationHTML(projectId, projectName, scenarioName, currentFlow, currentIndex, continueUrl, showProgramButton, programUrl, hideActionButtons, prevUrl, prevLabel);

  // Insert into the page
  document.body.insertAdjacentHTML('beforeend', navHTML);

  // Add CSS if not already present
  if (!document.getElementById('floating-nav-styles')) {
    const styleEl = document.createElement('style');
    styleEl.id = 'floating-nav-styles';
    styleEl.textContent = getFloatingNavStyles();
    document.head.appendChild(styleEl);
  }

  // Set up event listeners
  setupEventListeners();

  // Expose function to show action buttons (called by headcount.js when user enters headcount)
  window.floatingNav = window.floatingNav || {};
  window.floatingNav.showActionButtons = function() {
    const continueBtn = document.getElementById('floatingContinueBtn');
    const programBtn = document.getElementById('floatingProgramBtn');
    if (continueBtn) continueBtn.classList.remove('floating-nav-hidden');
    if (programBtn) programBtn.classList.remove('floating-nav-hidden');
  };

  function buildNavigationHTML(projectId, projectName, scenarioName, flow, currentIdx, continueUrl, showProgramButton, programUrl, hideActionButtons, prevUrl, prevLabel) {
    // Build breadcrumb items
    const breadcrumbItems = flow.map((item, idx) => {
      const isCurrent = idx === currentIdx;
      if (isCurrent) {
        return `
          <span class="nav-item current-nav-item" id="floatNav${capitalize(item.id)}">
            <span class="fw-bold">${item.label}</span>
            <span class="current-indicator"><span class="current-dot"></span>Current</span>
          </span>`;
      } else {
        return `<a href="${item.path}" class="nav-item" id="floatNav${capitalize(item.id)}">${item.label}</a>`;
      }
    }).join('<i class="bi bi-chevron-right text-muted"></i>');

    // Hidden class for action buttons on headcount page with no population
    const hiddenClass = hideActionButtons ? ' floating-nav-hidden' : '';

    // Build back button (always shown - goes to project on first page, previous page otherwise)
    const backButton = `<a class="btn btn-outline-secondary floating-nav-btn" id="floatingBackBtn" href="${prevUrl}">
        <i class="bi bi-arrow-left-circle"></i> ${prevLabel}
      </a>`;

    // Build continue button (only if next page is not program)
    const continueButton = continueUrl
      ? `<a class="btn btn-success floating-nav-btn${hiddenClass}" id="floatingContinueBtn" href="${continueUrl}">
          <i class="bi bi-arrow-right-circle"></i> Continue
        </a>`
      : '';

    // Build program button (only if not on program page)
    const programButton = showProgramButton && programUrl
      ? `<a class="btn btn-primary floating-nav-btn${hiddenClass}" id="floatingProgramBtn" href="${programUrl}">
          <i class="bi bi-grid-1x2"></i> Program
        </a>`
      : '';

    // Build collapsed view - wrapped in pill container
    const collapsedHTML = `
      <div id="floatingNavCollapsed" class="floating-nav-collapsed">
        <div class="floating-nav-pill">
          ${backButton}
          <button class="btn btn-secondary floating-nav-btn" id="navToggleBtn">
            <i class="bi bi-compass"></i> Navigation
          </button>
          ${continueButton}
          ${programButton}
        </div>
      </div>`;

    // Build expanded view
    const expandedHTML = `
      <div id="floatingNavExpanded" class="floating-nav-expanded">
        <div class="floating-nav-header">
          <span class="floating-nav-title fw-bold">Project Navigation</span>
          <button class="btn btn-link floating-nav-hide-mobile" id="navHideBtnMobile">
            <i class="bi bi-x-lg"></i>
          </button>
        </div>
        <div class="floating-nav-breadcrumb">
          <a href="/user/projects/${projectId}" class="nav-item nav-item-project" id="floatNavProject">Project: <span id="floatProjectName">${escapeHtml(projectName)}</span></a>
          <i class="bi bi-chevron-right text-muted chevron-after-project"></i>
          <span class="nav-item nav-item-scenario text-muted" id="floatNavScenario">Scenario: <span id="floatScenarioName">${escapeHtml(scenarioName)}</span></span>
          <i class="bi bi-chevron-right text-muted chevron-after-scenario"></i>
          ${breadcrumbItems}
        </div>
        <button class="floating-nav-hide" id="navHideBtn" aria-label="Close">
          <i class="bi bi-x-lg"></i>
        </button>
      </div>`;

    return collapsedHTML + expandedHTML;
  }

  function setupEventListeners() {
    const collapsedNav = document.getElementById('floatingNavCollapsed');
    const expandedNav = document.getElementById('floatingNavExpanded');
    const navToggleBtn = document.getElementById('navToggleBtn');
    const navHideBtn = document.getElementById('navHideBtn');
    const navHideBtnMobile = document.getElementById('navHideBtnMobile');

    if (!collapsedNav || !expandedNav || !navToggleBtn) return;

    // Toggle to expanded view
    navToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      collapsedNav.classList.add('hidden');
      expandedNav.classList.add('visible');
    });

    // Hide (collapse) the navigation - shared function
    function collapseNav(e) {
      e.stopPropagation();
      expandedNav.classList.remove('visible');
      collapsedNav.classList.remove('hidden');
    }

    // Add hide listeners to both buttons
    if (navHideBtn) navHideBtn.addEventListener('click', collapseNav);
    if (navHideBtnMobile) navHideBtnMobile.addEventListener('click', collapseNav);

    // Close expanded nav when clicking outside
    document.addEventListener('click', (e) => {
      if (expandedNav.classList.contains('visible') &&
          !expandedNav.contains(e.target) &&
          !collapsedNav.contains(e.target)) {
        expandedNav.classList.remove('visible');
        collapsedNav.classList.remove('hidden');
      }
    });
  }

  function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function getFloatingNavStyles() {
    return `
      /* ==================== Floating Navigation Styles ==================== */

      /* Expand-up animation keyframes */
      @keyframes expandUp {
        0% {
          transform: scaleY(0);
          opacity: 0;
        }
        100% {
          transform: scaleY(1);
          opacity: 1;
        }
      }

      @keyframes buttonExpandUp {
        0% {
          transform: scaleY(0);
          opacity: 0;
        }
        100% {
          transform: scaleY(1);
          opacity: 1;
        }
      }

      /* Collapsed state - centered */
      .floating-nav-collapsed {
        position: fixed;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 1040;
        opacity: 1;
        visibility: visible;
        transition: opacity 0.3s ease, visibility 0.3s ease;
      }

      .floating-nav-collapsed.hidden {
        opacity: 0;
        visibility: hidden;
      }

      /* Pill container for buttons */
      .floating-nav-pill {
        display: flex;
        gap: 10px;
        background-color: #F0F8FF;
        border: 1px solid #DFE3E7;
        border-radius: 50px;
        padding: 8px 10px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        /* Animation */
        transform-origin: bottom center;
        animation: expandUp 0.3s ease-out forwards;
      }

      .floating-nav-btn {
        min-width: 120px;
        white-space: nowrap;
        border-radius: 50px;
        /* Animation - starts hidden */
        transform-origin: bottom center;
        opacity: 0;
        transform: scaleY(0);
        animation: buttonExpandUp 0.25s ease-out forwards;
      }

      /* Staggered animation delays for buttons */
      .floating-nav-btn:nth-child(1) {
        animation-delay: 0.1s;
      }

      .floating-nav-btn:nth-child(2) {
        animation-delay: 0.15s;
      }

      .floating-nav-btn:nth-child(3) {
        animation-delay: 0.2s;
      }

      .floating-nav-btn:nth-child(4) {
        animation-delay: 0.25s;
      }

      /* Hidden state for action buttons (used on headcount page before user enters data) */
      .floating-nav-btn.floating-nav-hidden {
        display: none !important;
      }

      /* Expanded state - full width bar */
      .floating-nav-expanded {
        position: fixed;
        bottom: 20px;
        left: 240px; /* Account for sidebar */
        right: 20px;
        z-index: 1040;
        background: #f8f9fa;
        border: 1px solid #dee2e6;
        border-radius: 8px;
        padding: 15px 20px 25px 20px; /* Extra bottom padding for indicator */
        box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        display: flex;
        align-items: center;
        gap: 15px;
        opacity: 0;
        visibility: hidden;
        transform: translateY(20px);
        transition: opacity 0.3s ease, transform 0.3s ease, visibility 0.3s ease;
      }

      .floating-nav-expanded.visible {
        opacity: 1;
        visibility: visible;
        transform: translateY(0);
      }

      .floating-nav-header {
        flex-shrink: 0;
        display: flex;
        align-items: center;
      }

      .floating-nav-title {
        font-size: 0.9rem;
      }

      /* Breadcrumb items */
      .floating-nav-breadcrumb {
        display: flex;
        align-items: center;
        gap: 10px;
        flex: 1;
        overflow: visible;
      }

      .floating-nav-breadcrumb .nav-item {
        text-decoration: none;
        color: #333;
        white-space: nowrap;
        font-size: 0.85rem;
      }

      .floating-nav-breadcrumb a.nav-item:hover {
        text-decoration: underline;
        color: #0d6efd;
      }

      .floating-nav-breadcrumb .nav-item.text-muted {
        color: #6c757d !important;
      }

      /* Current page indicator - use relative/absolute to keep text aligned */
      .current-nav-item {
        position: relative;
      }

      .current-indicator {
        position: absolute;
        top: 100%; /* Position below the text */
        left: 50%;
        transform: translateX(-50%);
        font-size: 0.7rem;
        color: #666;
        display: flex;
        align-items: center;
        white-space: nowrap;
        margin-top: 2px;
      }

      .current-dot {
        display: inline-block;
        width: 8px;
        height: 8px;
        background: #ffc107; /* Yellow */
        border-radius: 50%;
        margin-right: 4px;
      }

      .floating-nav-hide {
        flex-shrink: 0;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        background: #F8CF63;
        border: none;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: transform 0.2s, background 0.2s;
      }

      .floating-nav-hide:hover {
        transform: scale(1.1);
        background: #f5c342;
      }

      .floating-nav-hide i {
        font-size: 0.9rem;
        color: #333;
        font-weight: bold;
      }

      /* Mobile hide button - hidden by default on desktop */
      .floating-nav-hide-mobile {
        display: none !important;
      }

      /* Responsive adjustments */
      @media (max-width: 1400px) {
        /* Hide Project and Scenario on medium-large screens */
        .nav-item-project,
        .nav-item-scenario,
        .chevron-after-project,
        .chevron-after-scenario {
          display: none;
        }
      }

      @media (max-width: 992px) {
        .floating-nav-expanded {
          left: 20px;
        }

        /* Further simplify on smaller screens */
        .floating-nav-title {
          font-size: 0.8rem;
        }

        .floating-nav-breadcrumb .nav-item {
          font-size: 0.8rem;
        }
      }

      @media (max-width: 768px) {
        .floating-nav-expanded {
          flex-direction: column;
          align-items: stretch;
          padding: 12px 15px;
        }

        .floating-nav-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          width: 100%;
          margin-bottom: 10px;
        }

        /* Hide desktop hide button, show mobile one */
        .floating-nav-hide {
          display: none !important;
        }

        .floating-nav-hide-mobile {
          display: block !important;
          text-decoration: none;
          color: #6c757d;
          padding: 0;
          border: none;
          background: none;
        }

        .floating-nav-hide-mobile:hover {
          color: #333;
        }

        .floating-nav-breadcrumb {
          flex-wrap: wrap;
          gap: 8px;
        }

        /* Hide all chevrons on mobile */
        .floating-nav-breadcrumb .bi-chevron-right {
          display: none;
        }

        /* Style breadcrumb items as pills on mobile */
        .floating-nav-breadcrumb .nav-item {
          background: #e9ecef;
          padding: 4px 10px;
          border-radius: 15px;
          font-size: 0.75rem;
        }

        .floating-nav-breadcrumb .nav-item.current-nav-item {
          background: #ffc107;
          color: #000;
          padding-bottom: 4px;
        }

        .floating-nav-breadcrumb .current-nav-item .current-indicator {
          display: none;
        }

        /* Show all items on mobile (as pills) */
        .nav-item-project,
        .nav-item-scenario {
          display: inline-block;
        }

        .chevron-after-project,
        .chevron-after-scenario {
          display: none;
        }
      }
    `;
  }
})();
