// interviewSidebar.js

document.addEventListener('DOMContentLoaded', function() {
    const showSidebarBtn = document.getElementById('showSidebar'); // Blue floating button
    const hideSidebarBtn = document.getElementById('hideSidebar'); // Arrow button in sidebar header
    const sidebar = document.getElementById('interviewSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    const main = document.querySelector('main');
    
    let sidebarHidden = false;
    
    // Function to check if we're on mobile
    function isMobile() {
        return window.innerWidth <= 768;
    }
    
    // Function to update show button visibility
    function updateShowButtonVisibility() {
        if (showSidebarBtn) {
            if (isMobile()) {
                // On mobile, show blue button when sidebar is closed
                showSidebarBtn.style.display = sidebar.classList.contains('mobile-open') ? 'none' : 'block';
            } else {
                // On desktop, show blue button only when sidebar is hidden
                showSidebarBtn.style.display = sidebarHidden ? 'block' : 'none';
            }
        }
    }
    
    // Function to hide sidebar (desktop)
    function hideSidebar() {
        sidebarHidden = true;
        sidebar.classList.add('hidden');
        main.classList.add('sidebar-hidden');
        updateShowButtonVisibility();
    }
    
    // Function to show sidebar (desktop)
    function showSidebar() {
        sidebarHidden = false;
        sidebar.classList.remove('hidden');
        main.classList.remove('sidebar-hidden');
        updateShowButtonVisibility();
    }
    
    // Function to open mobile sidebar
    function openMobileSidebar() {
        sidebar.classList.add('mobile-open');
        overlay.classList.add('active');
        document.body.style.overflow = 'hidden';
        updateShowButtonVisibility();
    }
    
    // Function to close mobile sidebar
    function closeMobileSidebar() {
        sidebar.classList.remove('mobile-open');
        overlay.classList.remove('active');
        document.body.style.overflow = '';
        updateShowButtonVisibility();
    }
    
    // Function to handle window resize
    function handleResize() {
        if (!isMobile()) {
            // If we're no longer on mobile, close mobile sidebar and apply desktop state
            closeMobileSidebar();
            if (sidebarHidden) {
                sidebar.classList.add('hidden');
                main.classList.add('sidebar-hidden');
            } else {
                sidebar.classList.remove('hidden');
                main.classList.remove('sidebar-hidden');
            }
        } else {
            // On mobile, remove desktop hidden classes and start with sidebar closed
            sidebar.classList.remove('hidden');
            main.classList.remove('sidebar-hidden');
            sidebarHidden = false; // Reset desktop hidden state
            if (!sidebar.classList.contains('mobile-open')) {
                closeMobileSidebar();
            }
        }
        updateShowButtonVisibility();
    }
    
    // Event listeners
    
    // Blue floating button - shows sidebar
    if (showSidebarBtn) {
        showSidebarBtn.addEventListener('click', function() {
            if (isMobile()) {
                openMobileSidebar();
            } else {
                showSidebar();
            }
        });
    }
    
    // Arrow button in sidebar header - hides sidebar
    if (hideSidebarBtn) {
        hideSidebarBtn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            
            if (isMobile()) {
                closeMobileSidebar();
            } else {
                hideSidebar();
            }
        });
    }
    
    // Overlay click (mobile only)
    if (overlay) {
        overlay.addEventListener('click', closeMobileSidebar);
    }
    
    // Close sidebar when clicking outside on mobile
    document.addEventListener('click', function(e) {
        if (isMobile() && 
            sidebar.classList.contains('mobile-open') && 
            !sidebar.contains(e.target) && 
            showSidebarBtn && !showSidebarBtn.contains(e.target)) {
            closeMobileSidebar();
        }
    });
    
    // Handle escape key
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            if (isMobile() && sidebar.classList.contains('mobile-open')) {
                closeMobileSidebar();
            } else if (!isMobile() && !sidebarHidden) {
                hideSidebar();
            }
        }
    });
    
    // Handle window resize
    window.addEventListener('resize', handleResize);
    
    // Initial setup
    handleResize();

    // Make sure show button visibility is correct on load
    updateShowButtonVisibility();

    // Auto-scroll collapsed content into view when expanded
    // AND enforce accordion behavior within each question
    const questionHistory = document.getElementById('questionHistory');
    if (questionHistory) {
        // Close other sections for the same question when one opens
        questionHistory.addEventListener('show.bs.collapse', function(e) {
            const openingId = e.target.id;
            // Extract index from ID (e.g., "whyWeAsk_3" -> "3")
            const index = openingId.split('_')[1];

            // Close other sections with the same index
            const siblingIds = ['whyWeAsk_', 'implications_', 'observations_']
                .map(prefix => prefix + index)
                .filter(id => id !== openingId);

            siblingIds.forEach(id => {
                const el = document.getElementById(id);
                if (el && el.classList.contains('show')) {
                    bootstrap.Collapse.getOrCreateInstance(el).hide();
                }
            });
        });

        // Scroll into view after fully expanded
        questionHistory.addEventListener('shown.bs.collapse', function(e) {
            e.target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
    }
});