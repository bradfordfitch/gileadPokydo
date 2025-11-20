// Handle filter selection change and live search functionality
document.addEventListener('DOMContentLoaded', function() {
    const filterSelect = document.getElementById('filterSelect');
    const searchInput = document.getElementById('searchForChat');
    const searchResults = document.getElementById('chatSearchResults');

    // Handle filter selection change
    if (filterSelect) {
        filterSelect.addEventListener('change', function() {
            const selectedFilter = this.value;
            window.location.href = `/poky/chats?filter=${selectedFilter}&page=1`;
        });
    }

    // Live search functionality
    if (searchInput && searchResults) {
        console.log("Search elements found, setting up listeners");
        let searchTimeout;

        // Handle search input with debouncing
        searchInput.addEventListener('input', function() {
            console.log("Search input event triggered, value:", this.value);
            clearTimeout(searchTimeout);
            const searchValue = this.value.trim();

            if (searchValue === '') {
                console.log("Empty search value, hiding results");
                searchResults.style.display = 'none';
                searchResults.innerHTML = '';
                return;
            }

            searchTimeout = setTimeout(async () => {
                console.log("Making search request for:", searchValue);
                try {
                    const response = await axios.get(`/poky/chats/search?q=${encodeURIComponent(searchValue)}`);
                    console.log("Search response received:", response.data);
                    displaySearchResults(response.data.results);
                } catch (error) {
                    console.error('Search error:', error);
                    searchResults.style.display = 'none';
                }
            }, 300); // 300ms debounce delay
        });

        // Close search results when clicking outside
        document.addEventListener('click', function(e) {
            if (!searchInput.contains(e.target) && !searchResults.contains(e.target)) {
                searchResults.style.display = 'none';
            }
        });

        // Show results when clicking back into search box if there's a value
        searchInput.addEventListener('focus', function() {
            if (this.value.trim() !== '' && searchResults.children.length > 0) {
                searchResults.style.display = 'block';
            }
        });
    } else {
        console.error("Search elements not found!", { searchInput, searchResults });
    }

    // Display search results
    function displaySearchResults(results) {
        console.log("displaySearchResults called with", results.length, "results");
        console.log("searchResults element:", searchResults);

        if (!searchResults) {
            console.error("searchResults element is null!");
            return;
        }

        if (results.length === 0) {
            searchResults.innerHTML = '<div class="p-3 text-muted text-center">No chats found</div>';
            searchResults.style.display = 'block';
            console.log("Displayed 'no results' message");
            return;
        }

        let html = '';
        results.forEach(result => {
            const lastActivity = new Date(result.lastActivity).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric'
            });

            html += `
                <a href="/poky/chats/${result._id}" class="d-block text-decoration-none text-dark p-3 border-bottom search-result-item">
                    <div class="fw-bold">${escapeHtml(result.name)}</div>
                    ${result.description ? `<div class="text-muted small">${escapeHtml(result.description)}</div>` : ''}
                    <div class="text-muted small mt-1">${lastActivity}</div>
                </a>
            `;
        });

        searchResults.innerHTML = html;
        searchResults.style.display = 'block';
        console.log("Displayed", results.length, "search results, display style:", searchResults.style.display);
    }

    // Escape HTML to prevent XSS
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // Initialize Bootstrap tooltips
    const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
    tooltipTriggerList.map(function (tooltipTriggerEl) {
        return new bootstrap.Tooltip(tooltipTriggerEl);
    });

    // Rename chat functionality
    // Auto-focus input when rename modal opens
    document.querySelectorAll('[id^="renameModal"]').forEach(modal => {
        modal.addEventListener('shown.bs.modal', function () {
            const input = this.querySelector('.rename-input');
            if (input) {
                input.focus();
                input.select(); // Select all text for easy replacement
            }
        });
    });

    // Handle rename submission via button click
    document.querySelectorAll('.rename-submit-btn').forEach(button => {
        button.addEventListener('click', async function() {
            const chatId = this.getAttribute('data-chat-id');
            const input = document.getElementById(`chatName${chatId}`);
            const newName = input.value.trim();

            if (!newName) {
                if (typeof showAlert === 'function') {
                    showAlert('Chat name cannot be empty', 'danger');
                }
                return;
            }

            // Disable button during request
            const originalText = this.textContent;
            this.disabled = true;
            this.textContent = 'Renaming...';

            try {
                const response = await axios.put(`/poky/chats/${chatId}/rename`, { name: newName });

                if (response.data.success) {
                    // Update the chat name in the UI
                    const chatCard = document.querySelector(`[href="/poky/chats/${chatId}"] .card-title`);
                    if (chatCard) {
                        chatCard.textContent = response.data.name;
                    }

                    // Close modal
                    const modalElement = document.getElementById(`renameModal${chatId}`);
                    const modal = bootstrap.Modal.getInstance(modalElement);
                    modal.hide();

                    if (typeof showAlert === 'function') {
                        showAlert('Chat renamed successfully!', 'success');
                    }
                }
            } catch (error) {
                console.error('Rename error:', error);
                if (typeof showAlert === 'function') {
                    showAlert(error.response?.data?.error || 'Failed to rename chat', 'danger');
                }
            } finally {
                this.disabled = false;
                this.textContent = originalText;
            }
        });
    });

    // Handle Enter key press in rename inputs
    document.querySelectorAll('.rename-input').forEach(input => {
        input.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                const chatId = this.getAttribute('data-chat-id');
                const submitBtn = document.querySelector(`.rename-submit-btn[data-chat-id="${chatId}"]`);
                if (submitBtn) {
                    submitBtn.click();
                }
            }
        });
    });
});
