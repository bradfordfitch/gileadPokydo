const sId = document.getElementById("data").getAttribute("data-scenario-id");
const pId = document.getElementById("data").getAttribute("data-project-id");

document.addEventListener("DOMContentLoaded", function () {
    const searchInput = document.getElementById("searchForSpace");
    const resultsContainer = document.createElement("div");

    // Positioning changes
    resultsContainer.style.top = `${searchInput.offsetTop + searchInput.offsetHeight}px`;
    resultsContainer.style.left = `${searchInput.offsetLeft}px`;
    resultsContainer.style.width = `${searchInput.offsetWidth}px`; // Set width to match the input

    resultsContainer.id = "searchResults";
    resultsContainer.style.position = "absolute";
    resultsContainer.style.backgroundColor = "white";
    resultsContainer.style.maxHeight = "200px";
    resultsContainer.style.overflowY = "auto";
    resultsContainer.style.border = "1px solid #ccc";
    resultsContainer.style.display = "none";
    resultsContainer.style.zIndex = "1000"; // Ensure it's on top of other elements
    searchInput.parentNode.insertBefore(resultsContainer, searchInput.nextSibling);

    searchInput.addEventListener("input", function (e) {
        const searchTerm = e.target.value;
        if (searchTerm.length < 3) {
            resultsContainer.style.display = "none";
            return;
        }
        fetch(`/searchSpaces/${sId}?term=${searchTerm}`)
            .then((response) => response.json())
            .then((spaces) => {
                resultsContainer.innerHTML = "";
                if (spaces.length === 0) {
                    resultsContainer.innerHTML = '<div style="padding: 10px;">No results</div>';
                } else {
                    spaces.forEach((space) => {
                        const resultDiv = document.createElement("div");
                        resultDiv.style.padding = "10px";
                        resultDiv.style.cursor = "pointer";
                        resultDiv.style.borderBottom = "1px solid #eee"; // Divider
                        resultDiv.innerHTML = `
                            <span style="float: left;">${space.name}</span>
                            <span class="badge bg-secondary" style="float: right;">${space.style}</span>
                            <span class="badge bg-primary" style="float: right; margin-right: 5px;">${space.size.dimensionL ? space.size.dimensionL : ''}${space.size.dimensionL && space.size.dimensionW ? ' x ' : ''}${space.size.dimensionW ? space.size.dimensionW : ''}</span>
                            <div style="clear: both;"></div>
                        `;
                        resultDiv.addEventListener("click", () => {
                            
                            window.location.href = `/user/projects/${pId}/scenarios/${sId}/spaces/${space._id}`;
                        });
                        
                        resultsContainer.appendChild(resultDiv);
                    });
                }
                resultsContainer.style.display = "block";
            });
    });

    document.addEventListener("click", function (e) {
        if (!searchInput.contains(e.target) && !resultsContainer.contains(e.target)) {
            resultsContainer.style.display = "none";
        }
    });

    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
            resultsContainer.style.display = "none";
        }
    });
});
