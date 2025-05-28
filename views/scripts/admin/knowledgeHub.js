document.addEventListener('DOMContentLoaded', function() {
        // Populate tag filter options
        const tagFilter = document.getElementById('tagFilter');
        const knowledgeItems = document.querySelectorAll('.knowledge-item');
        const tags = new Set();
        
        knowledgeItems.forEach(item => {
            const itemTags = item.dataset.tags.split(',').filter(tag => tag.trim());
            itemTags.forEach(tag => tags.add(tag));
        });
        
        Array.from(tags).sort().forEach(tag => {
            const option = document.createElement('option');
            option.value = tag;
            option.textContent = tag;
            tagFilter.appendChild(option);
        });
        
        // Filter functionality
        const knowledgeSearch = document.getElementById('knowledgeSearch');
        const categoryFilter = document.getElementById('categoryFilter');
        
        function filterItems() {
            const searchTerm = knowledgeSearch.value.toLowerCase();
            const categoryValue = categoryFilter.value;
            const tagValue = tagFilter.value;
            
            knowledgeItems.forEach(item => {
                const title = item.querySelector('.card-title').textContent.toLowerCase();
                const summary = item.querySelector('.card-text').textContent.toLowerCase();
                const category = item.dataset.category;
                const tags = item.dataset.tags.split(',');
                
                const matchesSearch = title.includes(searchTerm) || summary.includes(searchTerm);
                const matchesCategory = !categoryValue || category === categoryValue;
                const matchesTag = !tagValue || tags.includes(tagValue);
                
                if (matchesSearch && matchesCategory && matchesTag) {
                    item.style.display = '';
                } else {
                    item.style.display = 'none';
                }
            });
        }
        
        knowledgeSearch.addEventListener('input', filterItems);
        categoryFilter.addEventListener('change', filterItems);
        tagFilter.addEventListener('change', filterItems);

        // const searchInput = document.getElementById('knowledgeSearch');
        
        // // When filters change, reset to page 1
        // [searchInput, categoryFilter, tagFilter].forEach(element => {
        //     if (element) {
        //         element.addEventListener('change', function() {
        //             // Update URL to go back to page 1 when filtering
        //             const currentUrl = new URL(window.location);
        //             currentUrl.searchParams.set('page', '1');
        //             // Don't navigate immediately - let the existing filter logic handle it
        //         });
        //     }
        // });
});
