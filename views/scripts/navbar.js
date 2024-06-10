console.log("NAVBAR")
document.addEventListener('DOMContentLoaded', function () {
    // Define the mapping between paths and their corresponding nav-link
    const pathToNavLink = {
        '/about': '/about',
        '/contact': '/contact',
        '/services': '/services',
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

    document.querySelectorAll(".theNav.nav-link").forEach(link => {
        link.addEventListener("hover", () => {

        })
    })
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


document.addEventListener("DOMContentLoaded", () => {
    const miniNav = document.getElementById("miniNav")
    const fancyNav = document.getElementById("fancyNav")

    function adjustLayout() {
        if (window.innerWidth <= 992) {
            miniNav.classList.remove("d-none")
            fancyNav.classList.add("d-none")
        } else {
            miniNav.classList.add("d-none")
            fancyNav.classList.remove("d-none")
        }
    }

    // Initial layout adjustment
    adjustLayout();

    // Re-adjust when window is resized
    window.addEventListener('resize', adjustLayout);
})