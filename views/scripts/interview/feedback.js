console.log('feedback.js loaded');

document.addEventListener('DOMContentLoaded', function() {
    // Filter change handler
    const filterSelect = document.getElementById('filterSelect');
    if (filterSelect) {
        filterSelect.addEventListener('change', function() {
            const selectedFilter = this.value;
            window.location.href = `/admin/interview/feedback?filter=${selectedFilter}&page=1`;
        });
    }

    // Toggle reviewed status
    document.querySelectorAll('.reviewed-toggle').forEach(toggle => {
        toggle.addEventListener('change', async function() {
            const feedbackId = this.getAttribute('data-feedback-id');
            try {
                const response = await axios.post(`/admin/interview/feedback/${feedbackId}/toggle`);
                if (response.data.success) {
                    console.log('Reviewed status updated');
                }
            } catch (error) {
                console.error('Error toggling reviewed status:', error);
                // Revert the toggle if there was an error
                this.checked = !this.checked;
                alert('Failed to update reviewed status');
            }
        });
    });

    // View chat history
    document.querySelectorAll('.view-chat-history').forEach(button => {
        button.addEventListener('click', async function(e) {
            e.preventDefault();
            e.stopPropagation();

            const feedbackId = this.getAttribute('data-feedback-id');
            const chatHistoryContent = document.getElementById('chatHistoryContent');

            console.log('View chat history clicked for feedback:', feedbackId);

            chatHistoryContent.innerHTML = '<div class="text-center"><div class="spinner-border" role="status"><span class="visually-hidden">Loading...</span></div></div>';

            const chatHistoryModal = new bootstrap.Modal(document.getElementById('chatHistoryModal'));
            chatHistoryModal.show();

            try {
                const response = await axios.get(`/admin/interview/feedback/${feedbackId}/chatHistory`);
                const { chatHistory, snapshotDate } = response.data;

                let html = `<p class="text-muted small">Snapshot taken: ${new Date(snapshotDate).toLocaleString()}</p><hr>`;

                chatHistory.forEach(msg => {
                    if (msg.messageType === 'user') {
                        html += `<div class="mb-3"><strong>User:</strong><div class="p-2 bg-light rounded">${msg.message}</div></div>`;
                    } else {
                        html += `<div class="mb-3"><strong>AI:</strong><div class="p-2 border rounded">${msg.message}</div></div>`;
                    }
                });

                chatHistoryContent.innerHTML = html;
            } catch (error) {
                console.error('Error loading chat history:', error);
                chatHistoryContent.innerHTML = '<div class="alert alert-danger">Failed to load chat history. ' + (error.response?.data?.error || error.message) + '</div>';
            }
        });
    });
});
