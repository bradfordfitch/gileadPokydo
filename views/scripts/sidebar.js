

// console.log("NAVBAR")
document.addEventListener('DOMContentLoaded', function () {
    const navbar = document.querySelector('.navbar');
    const sidebar = document.querySelector('.sidebar');
    sidebarStatus = sidebar.classList.contains('active');
    const mainFooterContainer = document.getElementById("mainFooterContainer")
    
    const toggleButton = document.querySelector('.navbar-toggler');
    const mainContent = document.querySelector('main');

    function adjustLayout() {
        console.log("Adjusting layout")
        if (window.innerWidth <= 992) {
            console.log("Hiding sidebar for small screens");
            sidebar.classList.remove('active');
            navbar.classList.remove('d-none');
            mainContent.style.paddingLeft = '0px';
            mainFooterContainer.style.paddingLeft = '0px'
        } else {
            console.log("Showing sidebar for large screens");
            sidebar.classList.add('active');
            navbar.classList.add('d-none');
            mainContent.style.paddingLeft = '225px';
            mainFooterContainer.style.paddingLeft = '180px'
        }
    }

    // Initial layout adjustment
    adjustLayout();

    // Re-adjust when window is resized
    window.addEventListener('resize', adjustLayout);

    // Toggle sidebar on hamburger icon click
    toggleButton.addEventListener('click', function() {
        sidebarStatus = !sidebarStatus; // Toggle the status
        sidebar.classList.toggle('active', sidebarStatus);
        
    });
    
    

    // Optional: Close sidebar by clicking outside of it
    document.addEventListener('click', function(event) {
        if (window.innerWidth <= 992) {
            if (!sidebar.contains(event.target) && !toggleButton.contains(event.target) && sidebar.classList.contains('active')) {
                sidebar.classList.remove('active');
                sidebarStatus = false;
                mainContent.style.paddingLeft = '0';
            }
        }
    });
    
});


document.addEventListener('DOMContentLoaded', function () {
    // Define the mapping between paths and their corresponding nav-link
    const pathToNavLink = {
        '/about': '/about',
        '/contact': '/contact',
        '/user/assumptions': '/user/assumptions',
        '/user/projects': '/user/projects'
    };

    // Get the current path
    const currentPath = window.location.pathname;
    
    // Determine the active nav-link based on the current path
    let activePath = "/"; // Start with null to indicate no match found yet
    for (const path in pathToNavLink) {
        if (currentPath.startsWith(path)) {
            activePath = pathToNavLink[path];
            break;
        }
    }
    
    // Query all nav-link elements
    const navLinks = document.querySelectorAll('#pillNav2 .nav-link');

    // Reset active class on nav-links and set active where it matches
    navLinks.forEach((link) => {
        const href = link.getAttribute('href');
        const shouldBeActive = href === activePath || (currentPath.startsWith('/user/assumptions') && href === '#');
        link.classList.toggle('active', shouldBeActive);
    });


});

    
document.addEventListener('DOMContentLoaded', function () {
    const navLinks = document.querySelectorAll('.theNav.nav-link');
    let originalActiveLink = null; // To keep track of the link that was originally active

    // Find and store the original active link
    navLinks.forEach(link => {
        if (link.classList.contains('active')) {
            originalActiveLink = link;
        }
    });

    navLinks.forEach(link => {
        // Mouse enter event
        link.addEventListener('mouseenter', () => {
            // Remove active class from all links
            navLinks.forEach(lnk => lnk.classList.remove('active'));
            // Add active class to the currently hovered link
            link.classList.add('active');
        });

        // Mouse leave event
        link.addEventListener('mouseleave', () => {
            // Remove active class from all links
            navLinks.forEach(lnk => lnk.classList.remove('active'));
            // Restore the original active class
            if (originalActiveLink) {
                originalActiveLink.classList.add('active');
            }
        });
    });
});


