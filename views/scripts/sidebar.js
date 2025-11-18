const reportIssueModal = new bootstrap.Modal(document.getElementById('reportIssueModal'));

document.getElementById('reportIssueForm').addEventListener('submit', function (event) {
    event.preventDefault();

    const issueDescription = document.getElementById('issueDescription').value;
    const currentUrl = window.location.href;

    // Prepare the payload
    const payload = {
        message: issueDescription,
        currentUrl: currentUrl
    };

    // Use Fetch API to send the data to the backend
    fetch('/report-issue', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            console.log('Issue reported successfully!');
        } else {
            console.log('There was an error reporting the issue: ' + data.error);
        }
    })
    .catch(error => console.error('Error:', error));

    // Close the modal
    reportIssueModal.hide();
    showAlert('Issue Submitted', 'primary')
});

// console.log("NAVBAR")
document.addEventListener('DOMContentLoaded', function () {
    const navbar = document.querySelector('.navbar');
    const sidebar = document.querySelector('.sidebar');
    sidebarStatus = sidebar.classList.contains('active');
    // const mainFooterContainer = document.getElementById("mainFooterContainer")
    
    const toggleButton = document.querySelector('.navbar-toggler');
    const mainContent = document.querySelector('main');

    function adjustLayout() {
        // console.log("Adjusting layout")
        if (window.innerWidth <= 992) {
            // console.log("Hiding sidebar for small screens");
            sidebar.classList.remove('active');
            navbar.classList.remove('d-none');
            mainContent.style.paddingLeft = '0px';
            // mainFooterContainer.style.paddingLeft = '0px'
        } else {
            // console.log("Showing sidebar for large screens");
            sidebar.classList.add('active');
            navbar.classList.add('d-none');
            mainContent.style.paddingLeft = '225px';
            // mainFooterContainer.style.paddingLeft = '180px'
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
        '/user/assumptions': '/user/assumptions/presets',
        '/user/projects': '/user/projects',
        '/poky': '/poky/chats',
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

const whatsNewModal = new bootstrap.Modal(document.getElementById('whatsNewModal'));

document.getElementById("whatsNewButton").addEventListener("click", () => {
    whatsNewModal.show();
})

document.addEventListener("DOMContentLoaded", () => {
    function rotateIcon(element) {
      const icon = element.querySelector("i");
      console.log(icon)
      icon.classList.toggle('rotated-90');
    }
  
    document.querySelectorAll(".whatsNewUpdate").forEach(toggle => {
        toggle.addEventListener("click", () => {
            // console.log("toggle clicked")
            rotateIcon(toggle);
        });
    });
});

// Glossary
// const glossaryModal = new bootstrap.Modal(document.getElementById('glossaryModal'));

// document.getElementById("showGlossaryButton").addEventListener("click", () => {
//     glossaryModal.show();
//     retrieveDefinitionsOnThisPage();
// })

// function rotateIcon(element) {
//     const icon = element.querySelector("i");
//     console.log(icon)
//     icon.classList.toggle('rotated-90');
// }

// document.querySelectorAll(".toggle").forEach(toggle => {
//     toggle.addEventListener("click", () => {
//         // console.log("toggle clicked")
//         rotateIcon(toggle);
//     });
// });


// if (typeof pageId !== 'undefined') {
//     // Your code that uses pageName goes here
//     console.log("Page name is:", pageId);
// } else {
//     // Handle the case where pageName is not defined
//     console.log("pageName is not defined");
// }

// const retrieveDefinitionsOnThisPage = async () => {
//     // Only proceed if pageId is defined
//     if (typeof pageId === 'undefined') {
//         console.log("pageId is not defined, cannot fetch definitions");
//         // Hide the "Definitions on this page" section if no pageId
//         document.querySelector('.toggle').classList.add('d-none');
//         return;
//     }
    
//     try {
//         // Show loading indicator
//         const termsContainer = document.getElementById('termsOnThisPage');
        
//         termsContainer.innerHTML = '<div class="spinner-border text-primary" role="status"><span class="visually-hidden">Loading...</span></div>';
        
//         // Fetch definitions from backend
//         const response = await fetch(`/api/knowledge/definitions/${pageId}`);
        
//         if (!response.ok) {
//             throw new Error(`Failed to fetch: ${response.status}`);
//         }
        
//         const definitions = await response.json();
        
//         // Clear loading indicator
//         termsContainer.innerHTML = '';
        
//         // Show or hide the toggle based on results
//         const toggleElement = document.querySelector('.toggle');
//         if (definitions.length === 0) {
//             // Hide the section if no definitions found
//             toggleElement.classList.add('d-none');
//             termsContainer.innerHTML = '<p class="text-muted">No definitions found for this page.</p>';
//         } else {
//             // Show the section if definitions are found
//             toggleElement.classList.remove('d-none');
            
//             // Create a card for each definition
//             definitions.forEach(def => {
//                 const card = document.createElement('div');
//                 card.className = 'card mb-2';
//                 card.innerHTML = `
//                     <div class="card-body">
//                         <h5 class="card-title">${def.conceptName || def.title}</h5>
//                         <p class="card-text">${def.summary}</p>
//                         ${def.tags && def.tags.length > 0 ? 
//                             `<div class="mt-2">
//                                 ${def.tags.map(tag => `<span class="badge bg-secondary me-1">${tag}</span>`).join('')}
//                             </div>` : ''}
//                     </div>
//                 `;
//                 termsContainer.appendChild(card);
//             });
//         }
//     } catch (error) {
//         console.error("Error fetching definitions:", error);
//         document.getElementById('termsOnThisPage').innerHTML = 
//             `<div class="alert alert-danger">Error loading definitions: ${error.message}</div>`;
//     }
// };

// Glossary
const glossaryModal = new bootstrap.Modal(document.getElementById('glossaryModal'));


// Function to properly highlight matched text without breaking words
function highlightMatchedText(text, searchTerm) {
    if (!text || !searchTerm || searchTerm.trim() === '') return text;
    
    try {
        // Create a temporary div to work with the HTML safely
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = text;
        
        // Extract just the text content
        const textContent = tempDiv.textContent;
        
        // Split search term into individual words
        const searchWords = searchTerm.trim().split(/\s+/)
            .filter(word => word.trim() !== '')
            .map(word => word.toLowerCase());
        
        if (searchWords.length === 0) return text;
        
        // Create a token representation of the text
        const tokens = [];
        let currentToken = '';
        let currentTokenIsWord = null;
        
        for (let i = 0; i < textContent.length; i++) {
            const char = textContent[i];
            const isWordChar = /\w/.test(char);
            
            // If this is the first character or if the character type changed
            if (currentTokenIsWord === null || currentTokenIsWord !== isWordChar) {
                if (currentToken) {
                    tokens.push({
                        text: currentToken,
                        isWord: currentTokenIsWord,
                        highlight: false
                    });
                }
                currentToken = char;
                currentTokenIsWord = isWordChar;
            } else {
                currentToken += char;
            }
        }
        
        // Add the last token
        if (currentToken) {
            tokens.push({
                text: currentToken,
                isWord: currentTokenIsWord,
                highlight: false
            });
        }
        
        // Mark tokens for highlighting
        for (let i = 0; i < tokens.length; i++) {
            if (!tokens[i].isWord) continue;
            
            const token = tokens[i].text.toLowerCase();
            
            // Check if this token matches any search word
            for (const searchWord of searchWords) {
                if (token.includes(searchWord)) {
                    tokens[i].highlight = true;
                    break;
                }
            }
        }
        
        // Rebuild the text with highlights
        let highlightedText = '';
        for (const token of tokens) {
            if (token.highlight) {
                highlightedText += `<mark>${token.text}</mark>`;
            } else {
                highlightedText += token.text;
            }
        }
        
        return highlightedText;
    } catch (e) {
        console.error('Error in highlighting:', e);
        return text; // Return the original text if an error occurs
    }
}

function createResultCard(result, isSearchResult = true) {
    const card = document.createElement('div');
    card.classList.add('card', 'mb-3');
    
    // Generate a unique ID for the collapse element based on the result ID
    const collapseId = `collapse-${result._id || Math.random().toString(36).substring(2, 10)}`;
    
    // Determine badge color based on category
    let badgeClass = 'bg-secondary';
    switch(result.category) {
        case 'definition': badgeClass = 'bg-primary'; break;
        case 'validation': badgeClass = 'bg-success'; break;
        case 'process': badgeClass = 'bg-warning'; break;
        case 'philosophy': badgeClass = 'bg-info'; break;
    }
    
    // Get the search query from the input if this is a search result
    let matchBadge = '', highlightedSummary = result.summary;
    
    if (isSearchResult) {
        const query = document.getElementById('glossaryMessageInput') ? 
                     document.getElementById('glossaryMessageInput').value : '';
        
        highlightedSummary = highlightMatchedText(result.summary, query);
        
        // Display match type badge based on the score ranges
        if (result.score !== undefined) {
            if (result.score >= 90) {
                matchBadge = '<span class="badge bg-success">Exact Match</span>';
            } else if (result.score >= 70) {
                matchBadge = '<span class="badge bg-info">Close Match</span>';
            } else if (result.score >= 50) {
                matchBadge = '<span class="badge bg-warning">Partial Match</span>';
            }
        }
    }
    
    // Check if this result is relevant to current page
    const isOnThisPage = typeof pageId !== 'undefined' && result.relevantPages && 
                        result.relevantPages.some(page => page.pageId === pageId);
    
    // Create card content with badges in header
    card.innerHTML = `
        <div class="card-header d-flex justify-content-between align-items-center">
            <h5 class="card-title mb-0">${result.conceptName || result.title}</h5>
            <div class="d-flex gap-2">
                ${matchBadge}
                ${isOnThisPage ? `<span class="badge bg-danger">On this page</span>` : ''}
                <span class="badge ${badgeClass}">${result.category.charAt(0).toUpperCase() + result.category.slice(1)}</span>
            </div>
        </div>
        <div class="card-body">
            <p class="card-text">${highlightedSummary}</p>
            ${isSearchResult && result.matchedChunk ? `
                <div class="alert alert-light">
                    <small class="text-muted">Matched content:</small>
                    <p class="mb-0">${highlightMatchedText(result.matchedChunk, document.getElementById('glossaryMessageInput').value)}</p>
                </div>
            ` : ''}
            ${result.synonyms && result.synonyms.length > 0 ? `
                <p class="text-muted mb-1">Also known as: ${result.synonyms.join(', ')}</p>
            ` : ''}
            ${result.tags && result.tags.length > 0 ? `
                <div class="mt-2">
                    ${result.tags.map(tag => `<span class="badge bg-secondary me-1">${tag}</span>`).join('')}
                </div>
            ` : ''}
            ${isSearchResult && result.score ? `
                <div class="mt-2">
                    <small class="text-muted">Relevance: ${result.score <= 1 ? Math.round(result.score * 100) : Math.min(100, Math.round(result.score))}%</small>
                </div>
            ` : ''}
            
            <div class="d-grid gap-2 mt-3">
                <button class="btn btn-outline-primary btn-sm more-info-btn" type="button" data-bs-toggle="collapse" 
                        data-bs-target="#${collapseId}" aria-expanded="false" aria-controls="${collapseId}"
                        data-item-id="${result._id}">
                    More Info <i class="bi bi-chevron-down moreInfo"></i>
                </button>
            </div>
            
            <div class="collapse mt-3" id="${collapseId}">
                <div class="card card-body bg-light detail-content" style="max-height: 300px; overflow-y: auto;">
                    <div class="spinner-border spinner-border-sm text-primary mb-2 d-none" role="status">
                        <span class="visually-hidden">Loading...</span>
                    </div>
                    <div class="content-container">
                        ${result.detailedContent || '<p class="text-muted">Loading detailed content...</p>'}
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Add an event listener to the collapse to load detailed content if not already present
    const moreInfoBtn = card.querySelector('.more-info-btn');
    if (moreInfoBtn) {
        moreInfoBtn.addEventListener('click', function() {
            const icon = this.querySelector('i');
            icon.classList.toggle('bi-chevron-down');
            icon.classList.toggle('bi-chevron-up');
            
            // Get the item ID
            const itemId = this.getAttribute('data-item-id');
            const collapseElement = document.getElementById(collapseId);
            const contentContainer = collapseElement.querySelector('.content-container');
            const spinner = collapseElement.querySelector('.spinner-border');
            
            // Only fetch the detailed content if it's not already loaded and there's an item ID
            if (itemId && (!result.detailedContent || result.detailedContent === '') && 
                contentContainer.textContent.trim() === 'Loading detailed content...') {
                
                // Show spinner
                spinner.classList.remove('d-none');
                
                // Fetch the detailed content
                fetch(`/api/knowledge/item/${itemId}`)
                    .then(response => {
                        if (!response.ok) {
                            throw new Error('Failed to fetch detailed content');
                        }
                        return response.json();
                    })
                    .then(data => {
                        // Update the content
                        if (data && data.detailedContent) {
                            contentContainer.innerHTML = data.detailedContent;
                        } else {
                            contentContainer.innerHTML = '<p class="text-muted">No detailed content available.</p>';
                        }
                    })
                    .catch(error => {
                        console.error('Error fetching detailed content:', error);
                        contentContainer.innerHTML = '<p class="text-danger">Error loading content. Please try again.</p>';
                    })
                    .finally(() => {
                        // Hide spinner
                        spinner.classList.add('d-none');
                    });
            }
        });
    }
    
    return card;
}

const retrieveDefinitionsOnThisPage = async () => {
    // Only proceed if pageId is defined
    if (typeof pageId === 'undefined') {
        console.log("pageId is not defined, cannot fetch definitions");
        // Hide the "Definitions on this page" section if no pageId
        document.querySelector('.toggle').classList.add('d-none');
        return;
    }
    
    try {
        // Show loading indicator
        const termsContainer = document.getElementById('termsOnThisPage');
        const toggleElement = document.querySelector('.toggle');
        
        termsContainer.innerHTML = '<div class="spinner-border text-primary" role="status"><span class="visually-hidden">Loading...</span></div>';
        
        // Fetch definitions from backend
        const response = await fetch(`/api/knowledge/definitions/${pageId}`);
        
        if (!response.ok) {
            throw new Error(`Failed to fetch: ${response.status}`);
        }
        
        const definitions = await response.json();
        
        // Clear loading indicator
        termsContainer.innerHTML = '';
        
        // Show or hide the toggle based on results
        if (definitions.length === 0) {
            // Hide the section if no definitions found
            toggleElement.classList.add('d-none');
            termsContainer.innerHTML = '<p class="text-muted">No definitions found for this page.</p>';
        } else {
            // Show the section if definitions are found
            toggleElement.classList.remove('d-none');
            
            // Create a card for each definition using the unified card function
            definitions.forEach(def => {
                // Pass false for isSearchResult parameter to indicate this is not a search result
                const card = createResultCard(def, false);
                termsContainer.appendChild(card);
            });
        }
    } catch (error) {
        console.error("Error fetching definitions:", error);
        document.getElementById('termsOnThisPage').innerHTML = 
            `<div class="alert alert-danger">Error loading definitions: ${error.message}</div>`;
    }
};


document.getElementById("showGlossaryButton").addEventListener("click", () => {
    glossaryModal.show();
    
    // Use Bootstrap's modal event to focus after it's fully shown
    glossaryModal._element.addEventListener('shown.bs.modal', function () {
        document.getElementById('glossaryMessageInput').focus();
    }, { once: true }); // { once: true } ensures it only runs once

    // Your existing code for retrieving definitions
    if (typeof pageId !== 'undefined') {
        console.log("Page name is:", pageId);
    } else {
        console.log("pageName is not defined");
    }
    
    retrieveDefinitionsOnThisPage();
})
function rotateIcon(element) {
    const icon = element.querySelector("i");
    icon.classList.toggle('rotated-90');
}

document.querySelectorAll(".toggle").forEach(toggle => {
    toggle.addEventListener("click", () => {
        rotateIcon(toggle);
    });
});

// Glossary search functionality
document.addEventListener('DOMContentLoaded', function() {
    // Glossary search elements
    const glossarySearchInput = document.getElementById('glossaryMessageInput');
    const searchResultsContainer = document.getElementById('searchResults');
    const aiSearchButton = document.getElementById("aiSearchBtn")

    // Add a proper outline to the search input for better visibility
    if (glossarySearchInput) {
        glossarySearchInput.classList.add('border', 'border-primary');
        glossarySearchInput.placeholder = "Search the knowledge base...";
    }

    // Track whether a vector search is in progress
    let vectorSearchInProgress = false;

    // Debounce function to prevent excessive API calls
    function debounce(func, wait) {
        let timeout;
        return function(...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), wait);
        };
    }

    // Function to perform text-based search
    const performTextSearch = debounce(async (query) => {
        if (!query || query.trim() === '') {
            searchResultsContainer.classList.add('d-none');
            return;
        }

        // console.log("Performing text search with query:", query);
        
        try {
            // Include pageId in the search if it's defined
            let url = `/api/knowledge/definitions/text-search?query=${encodeURIComponent(query)}`;
            if (typeof pageId !== 'undefined') {
                url += `&pageId=${encodeURIComponent(pageId)}`;
            }
            
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`Failed to fetch: ${response.status}`);
            }
            
            const data = await response.json();
            
            if (data.results && data.results.length > 0) {
                displaySearchResults(data.results, 'text');
            } else {
                // No results found
                searchResultsContainer.innerHTML = `
                    <div class="alert alert-info">
                        No exact matches found. Try the "AI Search" button for semantic search.
                    </div>
                `;
                searchResultsContainer.classList.remove('d-none');
            }
        } catch (error) {
            console.error('Error during text search:', error);
            searchResultsContainer.innerHTML = `
                <div class="alert alert-danger">
                    Error during search. Please try again later.
                </div>
            `;
            searchResultsContainer.classList.remove('d-none');
        }
    }, 300); // 300ms debounce

    // Function to display search results
    function displaySearchResults(results, searchType) {
        const searchResultsContainer = document.getElementById('searchResults');
        searchResultsContainer.innerHTML = '';
        
        // Create header based on search type
        const headerText = searchType === 'text' ? 'Search Results' : 'AI Semantic Search Results';
        const header = document.createElement('h5');
        header.textContent = headerText;
        header.classList.add('mb-3');
        searchResultsContainer.appendChild(header);
        
        // Sort results based on score if available
        if (results.some(result => result.score !== undefined)) {
            results.sort((a, b) => {
                // Compare scores if both have scores
                if (a.score !== undefined && b.score !== undefined) {
                    return b.score - a.score;
                }
                // If only one has a score, prioritize it
                if (a.score !== undefined) return -1;
                if (b.score !== undefined) return 1;
                
                // Fall back to title comparison if no scores
                return a.title.localeCompare(b.title);
            });
        } else if (typeof pageId !== 'undefined') {
            // If scores aren't available but pageId is, prioritize results relevant to current page
            results.sort((a, b) => {
                const aIsRelevant = a.relevantPages && a.relevantPages.some(page => page.pageId === pageId);
                const bIsRelevant = b.relevantPages && b.relevantPages.some(page => page.pageId === pageId);
                
                if (aIsRelevant && !bIsRelevant) return -1;
                if (!aIsRelevant && bIsRelevant) return 1;
                return a.title.localeCompare(b.title);
            });
        }
        
        // Create results list
        const resultsList = document.createElement('div');
        resultsList.classList.add('list-group');
        
        // Add each result using the unified card creation function
        results.forEach(result => {
            const resultItem = createResultCard(result, true);
            resultsList.appendChild(resultItem);
        });
        
        searchResultsContainer.appendChild(resultsList);
        searchResultsContainer.classList.remove('d-none');
    }

    // Properly fixed highlight function
    

    // Function to perform vector search
    async function performVectorSearch(query) {
        if (vectorSearchInProgress || !query || query.trim() === '') return;
        
        try {
            // Update UI to show search in progress
            vectorSearchInProgress = true;
            
            // Show spinner and disable the AI Search button
            if (aiSearchButton) {
                const btnText = aiSearchButton.querySelector('#searchBtnText') || aiSearchButton.querySelector('span');
                const spinner = aiSearchButton.querySelector('.spinner-grow') || aiSearchButton.querySelector('#glossaryAiSpinner');
                
                if (btnText) btnText.classList.add('d-none');
                if (spinner) spinner.classList.remove('d-none');
                aiSearchButton.disabled = true;
            }
            
            // Make the API call - include pageId if it exists
            let requestBody = { query, includeChunks: true, limit: 10 };
            if (typeof pageId !== 'undefined') {
                requestBody.pageId = pageId;
            }
            
            const response = await fetch('/api/knowledge/definitions/vector-search', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestBody)
            });
            
            if (!response.ok) {
                throw new Error(`Failed to fetch: ${response.status}`);
            }
            
            const data = await response.json();
            
            if (data.results && data.results.length > 0) {
                // Display vector search results
                displaySearchResults(data.results, 'vector');
            } else {
                // No results found
                searchResultsContainer.innerHTML = `
                    <div class="alert alert-warning">
                        No results found for semantic search either. Try different keywords.
                    </div>
                `;
                searchResultsContainer.classList.remove('d-none');
            }
        } catch (error) {
            console.error('Error during vector search:', error);
            searchResultsContainer.innerHTML = `
                <div class="alert alert-danger">
                    Error during semantic search. Please try again later.
                </div>
            `;
            searchResultsContainer.classList.remove('d-none');
        } finally {
            // Reset UI
            vectorSearchInProgress = false;
            
            // Restore the AI Search button
            if (aiSearchButton) {
                const btnText = aiSearchButton.querySelector('#searchBtnText') || aiSearchButton.querySelector('span');
                const spinner = aiSearchButton.querySelector('.spinner-grow') || aiSearchButton.querySelector('#glossaryAiSpinner');
                
                if (btnText) btnText.classList.remove('d-none');
                if (spinner) spinner.classList.add('d-none');
                aiSearchButton.disabled = false;
            }
        }
    }

    // Set up event listeners for search
    if (glossarySearchInput) {
        // Listen for input changes for text search
        glossarySearchInput.addEventListener('input', function() {
            const query = this.value.trim();
            if (query) {
                performTextSearch(query);
            } else {
                searchResultsContainer.classList.add('d-none');
            }
        });
        
        // Listen for Enter key for vector search
        glossarySearchInput.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' && !vectorSearchInProgress && this.value.trim() !== '') {
                e.preventDefault();
                performVectorSearch(this.value);
            }
        });
    }

    // Fix AI Search button click event
    aiSearchButton.addEventListener('click', function() {
        console.log("AI Search button clicked");
        if (glossarySearchInput && glossarySearchInput.value.trim() !== '') {
            performVectorSearch(glossarySearchInput.value.trim());
        }
    });
    
});




// const glossaryMessageInput = document.getElementById("glossaryMessageInput")
// const glossarySendButton = document.getElementById("aiSearchBtn")

// glossaryMessageInput.addEventListener("keydown", (event) => {
//     if (event.key === "Enter") {
//         event.preventDefault();
//         glossarySendButton.click();
//     }
// });