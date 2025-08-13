console.log("Highlighter script loaded");

document.addEventListener('DOMContentLoaded', function() {
    // Check for updated dataPoint query parameter
    const urlParams = new URLSearchParams(window.location.search);
    const updatedDataPointId = urlParams.get('highlight');
    
    if (updatedDataPointId) {
        const dataPointCard = document.querySelector('.highlightable[object-id="' + updatedDataPointId + '"]');

        if (dataPointCard) {
            // Add highlight class
            dataPointCard.classList.add('highlight-updated');
            
            // Scroll to the card with some offset
            setTimeout(() => {
                dataPointCard.scrollIntoView({ 
                    behavior: 'smooth', 
                    block: 'center' 
                });
            }, 100);
            
            // Remove highlight after 4 seconds
            setTimeout(() => {
                dataPointCard.classList.remove('highlight-updated');
            }, 4000);
            
            // Clean up URL by removing the query parameter
            const newUrl = window.location.pathname;
            window.history.replaceState({}, document.title, newUrl);
        }
    }
});