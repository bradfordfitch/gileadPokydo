// Initialize TinyMCE for rich text editing
tinymce.init({
    selector: '#detailedContent',
    height: 400,
    menubar: false,
    plugins: [
        'advlist', 'autolink', 'lists', 'link', 'image', 'charmap', 'preview',
        'anchor', 'searchreplace', 'visualblocks', 'code', 'fullscreen',
        'insertdatetime', 'media', 'table', 'code', 'help', 'wordcount'
    ],
    toolbar: 'undo redo | blocks | ' +
        'bold italic backcolor | alignleft aligncenter ' +
        'alignright alignjustify | bullist numlist outdent indent | ' +
        'removeformat | help',
    content_style: 'body { font-family:Helvetica,Arial,sans-serif; font-size:14px }'
});

document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('knowledgeForm');
    const category = document.getElementById('category');
    const definitionFields = document.getElementById('definitionFields');
    const validationFields = document.getElementById('validationFields');
    
    // Category selection changes
    category.addEventListener('change', function() {
        // Hide all category-specific fields
        definitionFields.classList.add('d-none');
        validationFields.classList.add('d-none');
        
        // Show fields based on selected category
        if (this.value === 'definition') {
            definitionFields.classList.remove('d-none');
        } else if (this.value === 'validation') {
            validationFields.classList.remove('d-none');
        }
    });
    
    // Handle tag input
    const tagInput = document.getElementById('tagInput');
    const tagContainer = document.getElementById('tagContainer');
    const tagsHidden = document.getElementById('tags');
    const addTagBtn = document.getElementById('addTagBtn');
    let tags = [];
    
    // Initialize tags from the hidden input
    try {
        tags = JSON.parse(tagsHidden.value) || [];
        renderTags();
    } catch (e) {
        console.error("Error parsing tags:", e);
        tags = [];
    }
    
    // Add tag function
    function addTag(tag) {
        if (tag && !tags.includes(tag)) {
            tags.push(tag);
            renderTags();
            tagInput.value = '';
        }
    }
    
    // Render tags
    function renderTags() {
        tagContainer.innerHTML = '';
        tags.forEach((tag, index) => {
            const badge = document.createElement('span');
            badge.className = 'tag-badge';
            badge.innerHTML = `${tag} <span class="remove-tag" data-index="${index}">×</span>`;
            tagContainer.appendChild(badge);
        });
        tagsHidden.value = JSON.stringify(tags);
    }
    
    // Add tag button
    addTagBtn.addEventListener('click', function() {
        addTag(tagInput.value.trim());
    });
    
    // Add tag on enter
    tagInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            addTag(this.value.trim());
        }
    });
    
    // Remove tag
    tagContainer.addEventListener('click', function(e) {
        if (e.target.classList.contains('remove-tag')) {
            const index = parseInt(e.target.dataset.index);
            tags.splice(index, 1);
            renderTags();
        }
    });
    
    // Similar functionality for synonyms
    const synonymInput = document.getElementById('synonymInput');
    const synonymTags = document.getElementById('synonymTags');
    const synonymsHidden = document.getElementById('synonyms');
    const addSynonymBtn = document.getElementById('addSynonymBtn');
    let synonyms = [];
    
    // Initialize synonyms from the hidden input
    try {
        synonyms = JSON.parse(synonymsHidden.value) || [];
        renderSynonyms();
    } catch (e) {
        console.error("Error parsing synonyms:", e);
        synonyms = [];
    }
    
    function addSynonym(input) {
        if (input) {
            // Split by commas and trim whitespace
            const newSynonyms = input.split(',').map(item => item.trim()).filter(item => item);
            
            // Add each new synonym if it doesn't already exist
            newSynonyms.forEach(synonym => {
                if (!synonyms.includes(synonym)) {
                    synonyms.push(synonym);
                }
            });
            
            renderSynonyms();
            synonymInput.value = '';
        }
    }
    
    function renderSynonyms() {
        synonymTags.innerHTML = '';
        synonyms.forEach((synonym, index) => {
            const badge = document.createElement('span');
            badge.className = 'tag-badge';
            badge.innerHTML = `${synonym} <span class="remove-tag" data-index="${index}">×</span>`;
            synonymTags.appendChild(badge);
        });
        synonymsHidden.value = JSON.stringify(synonyms);
    }
    
    addSynonymBtn.addEventListener('click', function() {
        addSynonym(synonymInput.value.trim());
    });
    
    synonymInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            addSynonym(this.value.trim());
        }
    });
    
    synonymTags.addEventListener('click', function(e) {
        if (e.target.classList.contains('remove-tag')) {
            const index = parseInt(e.target.dataset.index);
            synonyms.splice(index, 1);
            renderSynonyms();
        }
    });

    // Store page data for auto-population
    const pageData = [];
    
    // Populate pageData from the datalists
    const pageNameOptions = document.querySelectorAll('#pageNamesList option');
    pageNameOptions.forEach(option => {
        pageData.push({
            pageName: option.value,
            pageId: option.getAttribute('data-pageid')
        });
    });
    
    // Function to handle page input change events
    function handlePageInputChange(event) {
        const input = event.target;
        const row = input.closest('.row');
        
        // Check if this is a page name or page ID input
        if (input.classList.contains('page-name-input')) {
            const pageIdInput = row.querySelector('.page-id-input');
            const selectedPage = pageData.find(page => page.pageName === input.value);
            
            if (selectedPage && pageIdInput.value === '') {
                pageIdInput.value = selectedPage.pageId;
            }
        } else if (input.classList.contains('page-id-input')) {
            const pageNameInput = row.querySelector('.page-name-input');
            const selectedPage = pageData.find(page => page.pageId === input.value);
            
            if (selectedPage && pageNameInput.value === '') {
                pageNameInput.value = selectedPage.pageName;
            }
        }
    }
    
    // Handle page inputs
    const pagesContainer = document.getElementById('pagesContainer');
    pagesContainer.addEventListener('change', function(event) {
        if (event.target.classList.contains('page-name-input') || 
            event.target.classList.contains('page-id-input')) {
            handlePageInputChange(event);
        }
    });
    
    pagesContainer.addEventListener('input', function(event) {
        if (event.target.classList.contains('page-name-input') || 
            event.target.classList.contains('page-id-input')) {
            setTimeout(() => handlePageInputChange(event), 100); // Small delay to allow datalist selection
        }
    });

    const addPageBtn = document.getElementById('addPageBtn');
    if (addPageBtn) {
        addPageBtn.addEventListener('click', function() {
            const pageCount = pagesContainer.querySelectorAll('.page-input').length;
            const newPage = document.createElement('div');
            newPage.className = 'page-input';
            newPage.innerHTML = `
                <div class="row">
                    <div class="col-md-5 mb-2">
                        <label class="form-label">Page Name</label>
                        <input type="text" class="form-control page-name-input" data-field="pageName" list="pageNamesList">
                    </div>
                    <div class="col-md-4 mb-2">
                        <label class="form-label">Page ID</label>
                        <input type="text" class="form-control page-id-input" data-field="pageId" list="pageIdsList">
                    </div>
                    <div class="col-md-2 mb-2">
                        <label class="form-label">Relevance (1-10)</label>
                        <input type="number" class="form-control" data-field="relevanceScore" min="1" max="10" value="10">
                    </div>
                    <div class="col-md-1 d-flex align-items-end mb-2">
                        <button type="button" class="btn btn-outline-danger remove-page">
                            <i class="bi bi-trash"></i>
                        </button>
                    </div>
                </div>
            `;
            pagesContainer.appendChild(newPage);
        });
    }
    
    // Remove page
    pagesContainer.addEventListener('click', function(e) {
        if (e.target.classList.contains('remove-page') || e.target.parentElement.classList.contains('remove-page')) {
            const button = e.target.classList.contains('remove-page') ? e.target : e.target.parentElement;
            const pageInput = button.closest('.page-input');
            
            // Only remove if it's not the last one
            if (pagesContainer.querySelectorAll('.page-input').length > 1) {
                pageInput.remove();
                // Renumber the remaining pages
                // reindexPages();
            }
        }
    });
    
    // Reindex pages after removing
    // function reindexPages() {
    //     const pages = pagesContainer.querySelectorAll('.page-input');
    //     pages.forEach((page, index) => {
    //         const inputs = page.querySelectorAll('input');
    //         inputs.forEach(input => {
    //             const name = input.getAttribute('name');
    //             const newName = name.replace(/relevantPages\[\d+\]/, `relevantPages[${index}]`);
    //             input.setAttribute('name', newName);
    //         });
    //     });
    // }
    
    // Form submission preparation
    // Add this code inside the form submit event handler before the form submission
    form.addEventListener('submit', function() {
        console.log("Form submit handler running");
        
        // Get content from TinyMCE and update the hidden textarea
        if (tinymce.get('detailedContent')) {
            const content = tinymce.get('detailedContent').getContent();
            document.getElementById('detailedContent').value = content;
        }
        
        // Ensure we always have valid JSON for tags and synonyms
        document.getElementById('tags').value = JSON.stringify(tags || []);
        document.getElementById('synonyms').value = JSON.stringify(synonyms || []);
        
        // Process relevant pages into a structured array
        const relevantPages = [];
        const pageInputs = pagesContainer.querySelectorAll('.page-input');
        
        console.log("Found page inputs:", pageInputs.length);
        
        pageInputs.forEach((pageInput, index) => {
            const nameInput = pageInput.querySelector('.page-name-input');
            const idInput = pageInput.querySelector('.page-id-input');
            const scoreInput = pageInput.querySelector('input[data-field="relevanceScore"]');
            
            console.log(`Page ${index} inputs:`, {
                nameInput: nameInput ? nameInput.value : null,
                idInput: idInput ? idInput.value : null,
                scoreInput: scoreInput ? scoreInput.value : null
            });
            
            const pageName = nameInput ? nameInput.value.trim() : "";
            const pageId = idInput ? idInput.value.trim() : "";
            const relevanceScore = scoreInput ? parseInt(scoreInput.value) || 10 : 10;
            
            if (pageName && pageId) {
                relevantPages.push({
                    pageName: pageName,
                    pageId: pageId,
                    relevanceScore: relevanceScore
                });
            }
        });
        
        console.log("Processed relevantPages:", relevantPages);
        
        // Update the hidden field with structured data
        document.getElementById('relevantPagesHidden').value = JSON.stringify(relevantPages);
        console.log("Set hidden field value:", document.getElementById('relevantPagesHidden').value);
    }, true); // Using capturing phase to run before other handlers
    
    // Handle relationships (similar to pages)
    const relationshipsContainer = document.getElementById('relationshipsContainer');
    const addRelationshipBtn = document.getElementById('addRelationshipBtn');
    
    if (addRelationshipBtn) {
        addRelationshipBtn.addEventListener('click', function() {
            const relationshipCount = relationshipsContainer.querySelectorAll('.relationship-input').length;
            const newRelationship = document.createElement('div');
            newRelationship.className = 'relationship-input';
            
            // Get all available knowledge items
            const selectOptions = document.querySelector('.related-item-select').innerHTML;
            
            newRelationship.innerHTML = `
                <div class="row">
                    <div class="col-md-6 mb-2">
                        <label class="form-label">Related Item</label>
                        <select class="form-select related-item-select" name="relationships[${relationshipCount}].relatedItem">
                            ${selectOptions}
                        </select>
                    </div>
                    <div class="col-md-5 mb-2">
                        <label class="form-label">Relationship Type</label>
                        <select class="form-select" name="relationships[${relationshipCount}].relationshipType">
                            <option value="" selected disabled>Select relationship...</option>
                            <option value="prerequisite">Prerequisite (required before)</option>
                            <option value="similar">Similar concept</option>
                            <option value="contrasts_with">Contrasts with</option>
                            <option value="part_of">Part of</option>
                            <option value="example_of">Example of</option>
                        </select>
                    </div>
                    <div class="col-md-1 d-flex align-items-end mb-2">
                        <button type="button" class="btn btn-outline-danger remove-relationship">
                            <i class="bi bi-trash"></i>
                        </button>
                    </div>
                </div>
            `;
            relationshipsContainer.appendChild(newRelationship);
        });
        
        relationshipsContainer.addEventListener('click', function(e) {
            if (e.target.classList.contains('remove-relationship') || e.target.parentElement.classList.contains('remove-relationship')) {
                const button = e.target.classList.contains('remove-relationship') ? e.target : e.target.parentElement;
                const relationshipInput = button.closest('.relationship-input');
                
                if (relationshipsContainer.querySelectorAll('.relationship-input').length > 1) {
                    relationshipInput.remove();
                    // Renumber the remaining relationships
                    reindexRelationships();
                }
            }
        });
        
        function reindexRelationships() {
            const relationships = relationshipsContainer.querySelectorAll('.relationship-input');
            relationships.forEach((relationship, index) => {
                const inputs = relationship.querySelectorAll('select');
                inputs.forEach(input => {
                    const name = input.getAttribute('name');
                    const newName = name.replace(/relationships\[\d+\]/, `relationships[${index}]`);
                    input.setAttribute('name', newName);
                });
            });
        }
    }
});