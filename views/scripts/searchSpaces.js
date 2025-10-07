// searchSpaces.js
console.log("Hit search spaces")

document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('spaceSearch');
    const clearButton = document.getElementById('clearSearch');
    const spacesList = document.getElementById('spacesList');
    const loadingIndicator = document.getElementById('searchLoading');
    const noResultsMessage = document.getElementById('noResults');
    
    let searchTimeout;
    let originalSpaces = spacesList.innerHTML; // Store original content
    
    // Debounced search function
    function debounceSearch(query) {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            performSearch(query);
        }, 300); // 300ms delay
    }
    
    // Perform the actual search
    async function performSearch(query) {
        if (query.trim() === '') {
            resetToOriginal();
            return;
        }
        
        try {
            showLoading();
            
            const response = await fetch(`/admin/spaces/search?q=${encodeURIComponent(query)}`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            
            if (!response.ok) {
                throw new Error('Search failed');
            }
            
            const data = await response.json();
            displayResults(data.spaces);
            
        } catch (error) {
            console.error('Search error:', error);
            showError('Search failed. Please try again.');
        } finally {
            hideLoading();
        }
    }
    
    // Display search results
    function displayResults(spaces) {
        if (spaces.length === 0) {
            spacesList.innerHTML = '';
            noResultsMessage.style.display = 'block';
            return;
        }
        
        noResultsMessage.style.display = 'none';
        
        const spacesHtml = spaces.map(space => `
            <li class="list-group-item d-flex justify-content-between align-items-center">
            <span>
                ${escapeHtml(space.fullName)} - ${escapeHtml(space.size.size)} ${escapeHtml(space.size.unitOfMeasurement === 'Square Feet' ? 'SF' : 'SqM')}
                <span class="badge text-bg-secondary">${escapeHtml(space.category)}</span>
            </span>
            <a href="/admin/interview/masterSpace/${escapeHtml(space._id)}" class="btn btn-sm btn-outline-primary">Edit</a>
            </li>
        `).join('');
        
        spacesList.innerHTML = spacesHtml;
    }
    
    // Reset to original spaces list
    function resetToOriginal() {
        spacesList.innerHTML = originalSpaces;
        noResultsMessage.style.display = 'none';
    }
    
    // Show loading indicator
    function showLoading() {
        loadingIndicator.style.display = 'block';
    }
    
    // Hide loading indicator
    function hideLoading() {
        loadingIndicator.style.display = 'none';
    }
    
    // Show error message
    function showError(message) {
        spacesList.innerHTML = `
            <li class="list-group-item text-danger">
                <i class="fas fa-exclamation-triangle me-2"></i>${message}
            </li>
        `;
        noResultsMessage.style.display = 'none';
    }
    
    // Escape HTML to prevent XSS
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    // Event listeners
    searchInput.addEventListener('input', function(e) {
        const query = e.target.value;
        debounceSearch(query);
    });
    
    clearButton.addEventListener('click', function() {
        searchInput.value = '';
        resetToOriginal();
        searchInput.focus();
    });
    
    // Handle Enter key
    searchInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            clearTimeout(searchTimeout);
            performSearch(searchInput.value);
        }
    });
});